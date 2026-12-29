import type { Request } from 'express';
import { clientOf, ipBucket } from '../../audit/audit.js';
import type { AuthGateway, IssuedSession, VerifyOtpResult } from '../../auth/gateway.js';
import {
  LOCKOUT,
  RATE_LIMITS,
  OTP,
  type PartnerRow,
  type Profile,
  type Store,
} from '../../data/types.js';
import { AppError, ErrorCode, errors } from '../../http/errors.js';
import type { Logger } from '../../http/logger.js';
import { reserveIpAttempt } from '../admin/clientLimits.js';
import { lockKey } from '../admin/lockKeys.js';
import { partnerView, type PartnerView } from '../partner/view.js';

export interface OtpDeps {
  store: Store;
  auth: AuthGateway;
  logger: Logger;
  forwardingSecret?: string;
}

/** +91 followed by 10 digits starting 6-9 (API_CONTRACT_M1 INVALID_PHONE). */
const INDIAN_MOBILE = /^\+91[6-9]\d{9}$/;

/** The E.164 phone from a request body, or 400 INVALID_PHONE. */
export function parsePhone(value: unknown): string {
  const phone = typeof value === 'string' ? value.trim() : '';
  if (!INDIAN_MOBILE.test(phone)) {
    throw new AppError(400, ErrorCode.INVALID_PHONE, 'Enter a valid 10-digit mobile number.', {
      phone: ['Use +91 followed by a 10-digit mobile number starting with 6, 7, 8 or 9.'],
    });
  }
  return phone;
}

const digitsOf = (phone: string) => phone.slice(1);

const otpLocked = (lockedUntil: string | null) =>
  new AppError(
    423,
    ErrorCode.OTP_LOCKED,
    `Too many wrong codes. This number is locked for ${LOCKOUT.lockMinutes} minutes.`,
    { locked_until: lockedUntil },
  );

type PhoneRole = 'customer' | 'partner';

/**
 * Staff accounts never sign in with a phone code (an OTP session plus their authenticator
 * would skip the password).
 */
const staffRefused = () =>
  new AppError(403, ErrorCode.FORBIDDEN, 'This number cannot be used to sign in here.', {
    reason: 'not_allowed',
  });

/** One number, one account: a partner cannot also be a customer with the same number. */
const otherRoleRefused = (role: PhoneRole) =>
  role === 'partner'
    ? new AppError(
        403,
        ErrorCode.FORBIDDEN,
        'This number belongs to a Hearthly Partner account. Sign in as a partner.',
        { reason: 'partner_account' },
      )
    : new AppError(
        403,
        ErrorCode.FORBIDDEN,
        'This number belongs to a customer account. Sign in as a customer, or use another number.',
        { reason: 'customer_account' },
      );

export interface OtpRequest {
  phone: string;
  role: PhoneRole;
  whatsapp_opt_in: boolean;
  referral_code: string | null;
  preferred_language: 'en' | 'hi' | null;
}

/**
 * POST /auth/otp (API-AUTH-01/02).
 *
 * 1. Per-client-IP limit on sends (stops SMS pumping across many numbers).
 * 2. Staff accounts, and accounts of the other role, are refused before anything is sent. An
 *    account nobody has signed in to yet takes the role asked for now (step 4).
 * 3. The send is reserved in the database (atomic): refused while the number is locked by
 *    five wrong codes, within 30 s of the last code, or past five codes in an hour.
 * 4. A new number gets its account now (sign-ups are off in Supabase), with the role and
 *    sign-up choices in the user metadata the signup trigger reads.
 * 5. Supabase Auth sends the code. If that fails the reservation is given back, so the
 *    person can try again at once.
 */
export async function requestOtp(deps: OtpDeps, req: Request, input: OtpRequest) {
  const { store, auth, logger } = deps;
  const phone = input.phone;
  const digits = digitsOf(phone);

  await hitIpLimit(deps, req, 'otp-send-ip', RATE_LIMITS.otpSends);

  let userId = await store.findUserIdByPhone(digits);
  if (userId) await assertMaySignIn(store, userId, digits, input.role);

  const reservation = await store.beginOtpSend(digits, lockKey.otp(digits));
  if (!reservation.allowed) {
    if (reservation.reason === 'locked') throw otpLocked(reservation.locked_until);
    throw new AppError(
      429,
      ErrorCode.OTP_RESEND_TOO_SOON,
      'Please wait before asking for another code.',
      { retry_after_s: reservation.retry_after_s },
    );
  }
  let created = false;
  try {
    if (!userId) {
      const made = await auth.createPhoneUser(phone, {
        role: input.role,
        whatsapp_opt_in: input.whatsapp_opt_in,
        ...(input.referral_code ? { referral_code: input.referral_code } : {}),
        ...(input.preferred_language ? { preferred_language: input.preferred_language } : {}),
      });
      if (made.ok) {
        userId = made.userId;
        created = true;
      } else {
        // Created by a parallel request a moment ago: use that account.
        userId = await store.findUserIdByPhone(digits);
        if (!userId) throw new Error('phone account exists but could not be found');
        await takeRole(store, userId, input.role);
      }
    } else {
      await takeRole(store, userId, input.role);
    }

    const sent = await auth.sendPhoneOtp(phone);
    if (!sent.ok && sent.reason === 'rate_limited') {
      throw errors.rateLimited(
        sent.retryAfterS ?? 60,
        'Too many codes are being sent right now. Try again in a minute.',
      );
    }
    if (!sent.ok && sent.reason === 'unavailable') throw errors.authUnavailable();
    if (!sent.ok) {
      throw new AppError(
        502,
        ErrorCode.OTP_SEND_FAILED,
        'We could not send the code. Please try again.',
      );
    }
  } catch (e) {
    // Nothing was sent: give the reservation back so the person can try again at once.
    await store
      .refundOtpSend(digits, reservation.sent_at, reservation.previous_sent_at)
      .catch((refundError: unknown) =>
        logger.error('could not give back an OTP send', {
          request_id: req.id,
          error: String(refundError),
        }),
      );
    throw e;
  }

  logger.info('otp sent', { request_id: req.id, new_account: created });
  return { resend_after_s: OTP.resendSeconds };
}

async function phoneRole(store: Store, userId: string): Promise<PhoneRole> {
  const profile = await store.getProfile(userId);
  if (!profile) throw new Error('phone account has no profile');
  if (profile.role === 'admin') throw staffRefused();
  return profile.role;
}

/** Before a send is counted: refuses staff and accounts already used in the other role. */
async function assertMaySignIn(store: Store, userId: string, digits: string, asked: PhoneRole) {
  const role = await phoneRole(store, userId);
  if (role !== asked && (await store.phoneVerified(digits))) throw otherRoleRefused(role);
}

/** Once the send is allowed: an account never signed in to moves to the role asked for. */
async function takeRole(store: Store, userId: string, asked: PhoneRole) {
  const role = await phoneRole(store, userId);
  if (role !== asked && !(await store.switchUnusedRole(userId, asked))) {
    throw otherRoleRefused(role);
  }
}

export type NextStep = 'customer_onboarding' | 'partner_onboarding' | 'partner_review' | 'home';

export interface OtpVerified {
  session: IssuedSession;
  user: { id: string; phone: string };
  profile: Profile;
  partner?: PartnerView;
  is_new_user: boolean;
  next_step: NextStep;
}

/** Where the app goes after sign-in (API_CONTRACT_M1 `next_step`). */
export function nextStepFor(profile: Profile, partner: PartnerRow | null): NextStep {
  if (profile.role !== 'partner') return profile.full_name ? 'home' : 'customer_onboarding';
  if (partner?.status === 'approved') return 'home';
  return !partner || partner.status === 'draft' ? 'partner_onboarding' : 'partner_review';
}

/** A partner's application; every partner has one (signup trigger). */
export async function partnerOf(store: Store, profile: Profile): Promise<PartnerRow | null> {
  if (profile.role !== 'partner') return null;
  const partner = await store.getPartner(profile.id);
  if (!partner) throw new Error('partner account has no partner profile');
  return partner;
}

/**
 * POST /auth/otp/verify (API-AUTH-01/02).
 *
 * 1. Per-client-IP limits: an attempt slot and a wrong-code slot, taken before the check.
 * 2. The attempt is reserved on the number's counter before the code is checked (parallel
 *    guesses cannot get past five); a locked number answers OTP_LOCKED.
 * 3. No code sent in the last 10 minutes: OTP_EXPIRED (not counted). Supabase answers a
 *    wrong and an expired code the same way, so this is how the two are told apart.
 * 4. Supabase Auth checks the code. A wrong code is counted; the fifth locks the number for
 *    15 minutes and answers OTP_LOCKED. A rate limit or an outage is not counted.
 * 5. On success the session is handed out only to a customer or partner; anything that fails
 *    after the check revokes the new session.
 */
export async function verifyOtp(
  deps: OtpDeps,
  req: Request,
  phone: string,
  code: string,
): Promise<OtpVerified> {
  const { store, auth } = deps;
  const digits = digitsOf(phone);
  const key = lockKey.otp(digits);

  const ip = await reserveIpAttempt(deps, req, 'otp');
  let wrongCode = false;
  try {
    const attempt = await store.beginAttempt(key);
    if (!attempt.allowed) throw otpLocked(attempt.locked_until);

    let fresh: boolean;
    let result: VerifyOtpResult | null = null;
    try {
      fresh = await store.otpCodeFresh(digits);
      if (fresh) result = await auth.verifyPhoneOtp(phone, code);
    } catch (e) {
      await store.refundAttempt(key).catch(() => {});
      throw e;
    }

    if (!fresh || !result) {
      await store.refundAttempt(key);
      throw new AppError(400, ErrorCode.OTP_EXPIRED, 'This code has expired. Ask for a new one.');
    }
    if (!result.ok && result.reason === 'rate_limited') {
      await store.refundAttempt(key);
      throw errors.rateLimited(
        result.retryAfterS ?? 60,
        'Sign-in is busy. Wait a minute and try again.',
      );
    }
    if (!result.ok && result.reason === 'unavailable') {
      await store.refundAttempt(key);
      throw errors.authUnavailable('We could not check the code just now. Try again.');
    }
    if (!result.ok) {
      wrongCode = true;
      const after = await store.recordFailure(key);
      // The fifth wrong code answers OTP_LOCKED, not OTP_INVALID (contract).
      if (after.locked) throw otpLocked(after.locked_until);
      throw new AppError(400, ErrorCode.OTP_INVALID, 'That code is not right.', {
        attempts_left: after.attempts_left,
      });
    }

    const session = result.session;
    try {
      await store.clearAttempts(key);
      const profile = await store.getProfile(result.userId);
      if (!profile) throw new Error('verified phone account has no profile');
      if (profile.role === 'admin') throw staffRefused();
      const partner = await partnerOf(store, profile);
      const isNew = await store.markPhoneVerified(digits);
      return {
        session,
        user: { id: result.userId, phone },
        profile,
        ...(partner ? { partner: partnerView(partner) } : {}),
        is_new_user: isNew,
        next_step: nextStepFor(profile, partner),
      };
    } catch (e) {
      // No half sign-in: the new session must not stay usable.
      await auth.revokeSession(session.access_token).catch((revokeError: unknown) =>
        deps.logger.error('could not revoke a refused phone session', {
          request_id: req.id,
          error: String(revokeError),
        }),
      );
      throw e;
    }
  } finally {
    if (!wrongCode) await ip.release();
  }
}

/** One fixed-window slot per client IP (unknown IP: not limited, never a shared bucket). */
export async function hitIpLimit(
  deps: { store: Store; forwardingSecret?: string },
  req: Request,
  scope: string,
  rule: { limit: number; windowSeconds: number },
) {
  const { ip } = clientOf(req, deps.forwardingSecret);
  if (!ip) return;
  const r = await deps.store.hitRateLimit(
    `${scope}:${ipBucket(ip)}`,
    rule.limit,
    rule.windowSeconds,
  );
  if (!r.allowed) {
    throw errors.rateLimited(
      r.retry_after_s,
      'Too many requests from your network. Try again later.',
      {
        limit: rule.limit,
        window_s: rule.windowSeconds,
        counts: 'attempts',
      },
    );
  }
}
