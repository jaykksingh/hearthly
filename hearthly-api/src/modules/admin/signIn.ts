import type { Request } from 'express';
import { AuditAction, writeAudit } from '../../audit/audit.js';
import type { AuthGateway, IssuedSession, PasswordSignInResult } from '../../auth/gateway.js';
import {
  passwordCandidates,
  type PasswordCandidate,
  type PasswordPolicy,
} from '../../auth/passwords.js';
import { LOCKOUT, type StaffRole, type Store } from '../../data/types.js';
import { AppError, ErrorCode, errors } from '../../http/errors.js';
import type { Logger } from '../../http/logger.js';
import { landingFor } from './access.js';
import { reserveIpAttempt } from './clientLimits.js';
import { lockKey } from './lockKeys.js';

export interface SignInResult {
  session: IssuedSession;
  mfa: { enrolled: boolean };
  staff_role: StaffRole;
  landing: string;
}

export interface SignInDeps extends PasswordPolicy {
  store: Store;
  auth: AuthGateway;
  logger: Logger;
  forwardingSecret?: string;
}

export const accountLocked = (lockedUntil: string | null) =>
  new AppError(
    423,
    ErrorCode.ACCOUNT_LOCKED,
    `Too many wrong passwords. Sign-in is locked for ${LOCKOUT.lockMinutes} minutes.`,
    { locked_until: lockedUntil },
  );

/**
 * POST /admin/auth/sign-in (API-AUTH-08).
 *
 * 1. Per-client-IP limits: an attempt slot and a failure slot, taken atomically before
 *    anything is checked (the failure slot is given back unless the password was wrong).
 * 2. Reserve an attempt on the account's counter, also before the check, so parallel
 *    requests cannot get more than five guesses through; the sixth concurrent attempt locks.
 * 3. Check the password in the database (check_password): a wrong password is answered
 *    without calling Supabase Auth, so it cannot use up Supabase's per-IP allowance, which
 *    every request from this API shares.
 * 4. Only a matching password goes to Supabase Auth (signInWithPassword) for the session.
 *    Passwords are peppered (auth/passwords.ts); one still stored without the pepper is
 *    accepted while PASSWORD_LEGACY_FALLBACK is on and re-stored peppered straight away
 *    (with a fresh session, because Supabase ends sessions when a password changes).
 * 5. Record the outcome: failure (locks at five), success (clears the counter).
 *
 * Lock state comes from the database (one clock). Attempts are counted for every email so an
 * unknown email gets the same responses, but only attempts on a real account are written to
 * audit_logs, with that account as actor and target.
 */
export async function signIn(
  deps: SignInDeps,
  req: Request,
  input: { email: string; password: string },
): Promise<SignInResult> {
  const ip = await reserveIpAttempt(deps, req, 'signin');
  const outcome = { wrongPassword: false };
  try {
    return await checkAndSignIn(deps, req, input, outcome);
  } finally {
    if (!outcome.wrongPassword) await ip.release();
  }
}

async function checkAndSignIn(
  deps: SignInDeps,
  req: Request,
  input: { email: string; password: string },
  outcome: { wrongPassword: boolean },
): Promise<SignInResult> {
  const { store, auth, logger } = deps;
  const email = input.email;
  const key = lockKey.password(email);

  const [attempt, accountId] = await Promise.all([
    store.beginAttempt(key),
    store.findUserIdByEmail(email),
  ]);

  const audit = async (action: string, metadata: Record<string, unknown>) => {
    if (!accountId) {
      logger.info('admin sign-in attempt for an unregistered email', {
        request_id: req.id,
        outcome: action,
      });
      return;
    }
    await writeAudit(deps, req, {
      actor_id: accountId,
      action,
      target_type: 'user',
      target_id: accountId,
      metadata: { email, ...metadata },
    });
  };

  if (!attempt.allowed) {
    await audit(AuditAction.signInLocked, { locked_until: attempt.locked_until, blocked: true });
    throw accountLocked(attempt.locked_until);
  }

  let result: PasswordSignInResult;
  let used: PasswordCandidate | null = null;
  const candidates = passwordCandidates(deps, input.password);
  try {
    const check = await store.checkPassword(
      email,
      candidates.map((c) => c.value),
    );
    // Which stored value to try at Supabase Auth: the one that matched, none (wrong
    // password: Supabase is not called), or every candidate when the database cannot tell.
    const toTry =
      check.match === null ? candidates : check.match >= 0 ? [candidates[check.match]] : [];
    result = { ok: false, reason: 'invalid_credentials' };
    for (const candidate of toTry) {
      result = await auth.signInWithPassword(email, candidate.value);
      if (result.ok) used = candidate;
      if (result.ok || result.reason !== 'invalid_credentials') break;
    }
  } catch (e) {
    await store.refundAttempt(key).catch(() => {});
    throw e;
  }

  if (!result.ok && result.reason === 'rate_limited') {
    await store.refundAttempt(key);
    throw errors.rateLimited(
      result.retryAfterS ?? 60,
      'Sign-in is busy. Wait a minute and try again.',
    );
  }

  if (!result.ok && result.reason === 'unavailable') {
    // The password was never checked: not a failed attempt.
    await store.refundAttempt(key);
    throw new AppError(
      503,
      ErrorCode.AUTH_UNAVAILABLE,
      'Sign-in is unavailable right now. Try again in a minute.',
    );
  }

  if (!result.ok) {
    outcome.wrongPassword = true;
    const after = await store.recordFailure(key);
    await audit(AuditAction.signInFailed, {
      reason: 'invalid_credentials',
      attempts_left: after.attempts_left,
    });
    if (after.locked) {
      // The fifth wrong password returns ACCOUNT_LOCKED, not INVALID_CREDENTIALS (contract).
      await audit(AuditAction.signInLocked, { locked_until: after.locked_until, blocked: false });
      throw accountLocked(after.locked_until);
    }
    throw new AppError(401, ErrorCode.INVALID_CREDENTIALS, 'Wrong email or password.', {
      attempts_left: after.attempts_left,
    });
  }

  // Correct password: the attempt is settled, whatever happens next.
  await store.clearAttempts(key);

  // Stored without the pepper (dashboard, or before peppering): store it peppered now, so
  // from here on it only works through this API.
  let session = result.session;
  let passwordUpgraded = false;
  if (used && !used.peppered) {
    try {
      await auth.setPassword(result.userId, candidates[0].value);
      passwordUpgraded = true;
    } catch (e) {
      logger.error('could not re-store a password with the pepper', {
        request_id: req.id,
        error: String(e),
      });
    }
  }
  if (passwordUpgraded) {
    // Supabase Auth ends the person's sessions when the password changes, including the one
    // it has just issued, so sign in again with the value now stored.
    await auth.revokeSession(session.access_token).catch(() => {});
    const again = await auth.signInWithPassword(email, candidates[0].value);
    if (!again.ok) {
      if (again.reason === 'rate_limited') {
        throw errors.rateLimited(
          again.retryAfterS ?? 60,
          'Sign-in is busy. Wait a minute and try again.',
        );
      }
      throw new AppError(
        503,
        ErrorCode.AUTH_UNAVAILABLE,
        'Sign-in is unavailable right now. Try again in a minute.',
      );
    }
    session = again.session;
  }

  // Only admins with a staff role may continue.
  const [profile, staff] = await Promise.all([
    store.getProfile(result.userId),
    store.getStaffMember(result.userId),
  ]);
  if (profile?.role !== 'admin' || !staff) {
    // Do not leave a usable session behind for a non-admin.
    await auth.revokeSession(session.access_token);
    await writeAudit(deps, req, {
      actor_id: result.userId,
      action: AuditAction.signInFailed,
      target_type: 'user',
      target_id: result.userId,
      metadata: { email, reason: 'not_admin' },
    });
    throw new AppError(403, ErrorCode.NOT_ADMIN, 'This account does not have admin access.');
  }

  try {
    const factors = await auth.listTotpFactors(result.userId);
    const enrolled = factors.some((f) => f.status === 'verified');
    await writeAudit(deps, req, {
      actor_id: result.userId,
      action: AuditAction.signInSuccess,
      target_type: 'user',
      target_id: result.userId,
      metadata: {
        email,
        staff_role: staff.staff_role,
        mfa_enrolled: enrolled,
        ...(passwordUpgraded ? { password_peppered: true } : {}),
      },
    });
    return {
      session,
      mfa: { enrolled },
      staff_role: staff.staff_role,
      landing: landingFor(staff.staff_role),
    };
  } catch (e) {
    // Not audited (or not finished): the session must not stay usable.
    await auth.revokeSession(session.access_token).catch(() => {});
    throw e;
  }
}
