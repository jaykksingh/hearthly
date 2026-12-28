import { createHash } from 'node:crypto';
import type { Request } from 'express';
import { AuditAction, writeAudit } from '../../audit/audit.js';
import type { AuthGateway, IssuedSession } from '../../auth/gateway.js';
import type { AuthContext } from '../../auth/middleware.js';
import { LOCKOUT, type MfaEnrolment, type StaffRole, type Store } from '../../data/types.js';
import { AppError, ErrorCode } from '../../http/errors.js';
import type { Logger } from '../../http/logger.js';
import { landingFor } from './access.js';
import { reserveIpAttempt } from './clientLimits.js';
import { lockKey } from './lockKeys.js';

export interface MfaDeps {
  store: Store;
  auth: AuthGateway;
  logger: Logger;
  forwardingSecret?: string;
  /** Wait between reads while another request creates the enrolment (tests use 0). */
  enrolmentPollMs?: number;
}

/** GET /admin/auth/mfa: has the caller a verified authenticator? */
export async function mfaStatus(deps: MfaDeps, me: AuthContext) {
  const factors = await deps.auth.listTotpFactors(me.userId);
  return { enrolled: factors.some((f) => f.status === 'verified') };
}

/**
 * POST /admin/auth/mfa/enrol. Idempotent: while a pending enrolment is unexpired, every
 * call (page reloads, double requests) returns the same factor and QR code. Concurrent
 * calls are serialised by a claim in the database, so at most one unverified factor exists.
 */
export async function enrolMfa(deps: MfaDeps, me: AuthContext): Promise<MfaEnrolment> {
  const { store, auth } = deps;
  const factors = await auth.listTotpFactors(me.userId);
  if (factors.some((f) => f.status === 'verified')) {
    throw new AppError(
      409,
      ErrorCode.MFA_ALREADY_ENROLLED,
      'An authenticator is already set up. Enter its code.',
    );
  }

  for (let attempt = 0; attempt < 10; attempt++) {
    const claim = await store.claimMfaEnrolment(me.userId);
    if (claim.outcome === 'ready') return claim.enrolment;
    if (claim.outcome === 'busy') {
      await new Promise((r) => setTimeout(r, deps.enrolmentPollMs ?? 300));
      continue;
    }
    // Claimed: remove abandoned unverified factors, then create the one we will keep.
    try {
      for (const f of factors) {
        if (f.status === 'unverified') await auth.deleteFactor(me.userId, f.id);
      }
      const created = await auth.enrolTotp(me.accessToken);
      const saved = await store.completeMfaEnrolment(me.userId, claim.claim_id, created);
      if (saved) return saved;
      // Our claim was taken over (it took longer than the claim timeout): drop our factor.
      await auth.deleteFactor(me.userId, created.factor_id).catch(() => {});
    } catch (e) {
      await store.deleteMfaEnrolment(me.userId).catch(() => {});
      throw e;
    }
  }
  throw new AppError(
    409,
    ErrorCode.MFA_ENROLMENT_IN_PROGRESS,
    'Your authenticator set-up is still being prepared. Try again in a moment.',
  );
}

export interface MfaVerifyResult {
  session: IssuedSession;
  staff_role: StaffRole;
  landing: string;
}

const mfaLocked = (lockedUntil: string | null) =>
  new AppError(
    423,
    ErrorCode.MFA_LOCKED,
    `Too many wrong codes. Two-step sign-in is locked for ${LOCKOUT.lockMinutes} minutes.`,
    { locked_until: lockedUntil },
  );

const codeHash = (userId: string, code: string) =>
  createHash('sha256').update(`${userId}:${code}`).digest('hex');

/**
 * POST /admin/auth/mfa/verify (ADM-AUTH-02, -05).
 *
 * 1. Per-client-IP limit on wrong codes (checked here, counted only after a wrong code).
 * 2. The code is claimed in the database before Supabase sees it. A code accepted in the
 *    last 90 seconds, or one that a parallel request is checking (once that check accepts
 *    it), is refused with MFA_CODE_USED (400) without reaching Supabase.
 * 3. The attempt is reserved on the user's counter before the code is checked, so parallel
 *    guesses cannot get past five.
 * 4. Supabase verifies the code against the authenticator (or the pending enrolment).
 *    Any refusal is MFA_INVALID_CODE (400); a Supabase 429 is MFA_RATE_LIMITED (429).
 * 5. The aal2 session is returned only after the audit entry is written. If anything after
 *    the verification fails, including the audit write, the new session is revoked and the
 *    request fails: no audit, no access.
 */
export async function verifyMfa(
  deps: MfaDeps,
  req: Request,
  me: AuthContext & { staffRole: StaffRole },
  code: string,
): Promise<MfaVerifyResult> {
  const { store, auth } = deps;
  const key = lockKey.totp(me.userId);
  const audit = (action: string, metadata: Record<string, unknown> = {}) =>
    writeAudit(deps, req, {
      actor_id: me.userId,
      action,
      target_type: 'user',
      target_id: me.userId,
      metadata: { staff_role: me.staffRole, ...metadata },
    });

  // Slots in the client IP's limits, taken before anything is checked; the failure slot is
  // given back unless this turns out to be a wrong code.
  const ip = await reserveIpAttempt(deps, req, 'mfa');
  let failed = false;
  const hash = codeHash(me.userId, code);
  let claimed = false;
  let accepted = false;
  try {
    // The code is claimed before Supabase sees it, so overlapping requests with the same
    // code never reach Supabase together: one checks it, the others wait for the outcome.
    for (let i = 0; i < 10 && !claimed; i++) {
      const claim = await store.claimMfaCode(me.userId, hash);
      if (claim === 'claimed') claimed = true;
      else if (claim === 'used') break;
      else await new Promise((r) => setTimeout(r, deps.enrolmentPollMs ?? 300));
    }
    if (!claimed) {
      throw new AppError(
        400,
        ErrorCode.MFA_CODE_USED,
        'That code was already used. Wait for the next code in your authenticator app.',
      );
    }

    const factors = await auth.listTotpFactors(me.userId);
    const verified = factors.find((f) => f.status === 'verified');
    const pending = verified ? null : await store.pendingMfaEnrolment(me.userId);
    const factorId = verified?.id ?? pending?.factor_id;
    if (!factorId) {
      throw new AppError(
        409,
        ErrorCode.MFA_NOT_ENROLLED,
        'Set up your authenticator first. The set-up may have expired.',
      );
    }
    const enrolling = !verified;

    const attempt = await store.beginAttempt(key);
    if (!attempt.allowed) {
      await audit(AuditAction.mfaLocked, { locked_until: attempt.locked_until, blocked: true });
      throw mfaLocked(attempt.locked_until);
    }

    let result;
    try {
      result = await auth.verifyTotp(me.accessToken, factorId, code);
    } catch (e) {
      await store.refundAttempt(key).catch(() => {});
      throw e;
    }

    if (!result.ok && result.reason === 'rate_limited') {
      await store.refundAttempt(key);
      throw new AppError(
        429,
        ErrorCode.MFA_RATE_LIMITED,
        'Too many tries. Wait a few minutes before entering another code.',
        { retry_after_s: result.retryAfterS ?? 60 },
      );
    }

    if (!result.ok && result.reason === 'unavailable') {
      // The code was never checked: not a wrong code, and never a bare 500.
      await store.refundAttempt(key);
      throw new AppError(
        503,
        ErrorCode.MFA_UNAVAILABLE,
        'We could not check the code just now. Wait a moment and try again.',
      );
    }

    if (!result.ok) {
      failed = true;
      const after = await store.recordFailure(key);
      await audit(AuditAction.mfaFailed, { attempts_left: after.attempts_left, enrolling });
      if (after.locked) {
        await audit(AuditAction.mfaLocked, { locked_until: after.locked_until, blocked: false });
        throw mfaLocked(after.locked_until);
      }
      throw new AppError(400, ErrorCode.MFA_INVALID_CODE, 'That code is not right.', {
        attempts_left: after.attempts_left,
      });
    }

    try {
      await audit(enrolling ? AuditAction.mfaEnrolled : AuditAction.mfaVerified);
      await store.clearAttempts(key);
      await store.rememberMfaCode(me.userId, hash);
      accepted = true;
      if (enrolling) await store.deleteMfaEnrolment(me.userId);
    } catch (e) {
      await auth.revokeSession(result.session.access_token).catch((revokeError) => {
        deps.logger.error('could not revoke an unaudited aal2 session', {
          request_id: req.id,
          error: String(revokeError),
        });
      });
      throw e;
    }
    return {
      session: result.session,
      staff_role: me.staffRole,
      landing: landingFor(me.staffRole),
    };
  } finally {
    if (claimed && !accepted) {
      await store.releaseMfaCode(me.userId, hash).catch((e: unknown) =>
        deps.logger.error('could not give back a two-step code claim', {
          request_id: req.id,
          error: String(e),
        }),
      );
    }
    if (!failed) await ip.release();
  }
}
