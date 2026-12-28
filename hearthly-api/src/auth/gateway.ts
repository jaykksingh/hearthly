/**
 * Supabase Auth operations the API needs, behind a port so routes can be tested with
 * an in-memory fake (tests/support/memoryAuth.ts). Clients (admin console, mobile app) never
 * talk to Supabase themselves; everything goes through the API, which uses only the
 * server-side secret key.
 */
export type Aal = 'aal1' | 'aal2';

export interface TokenClaims {
  userId: string;
  email: string | null;
  aal: Aal;
  /**
   * When the session was signed into (ms). Taken from the earliest `amr` timestamp, which
   * Supabase keeps across token refreshes, so it is the start of the whole session.
   */
  sessionStartedAt: number;
  /** When this access token expires (ms), when known. */
  expiresAt: number | null;
}

export interface IssuedSession {
  access_token: string;
  refresh_token: string;
  /** ISO-8601 (contract: same shape as otp/verify). */
  expires_at: string;
}

export type PasswordSignInResult =
  | { ok: true; userId: string; session: IssuedSession }
  | { ok: false; reason: 'invalid_credentials' }
  /** Supabase Auth answered 429. */
  | { ok: false; reason: 'rate_limited'; retryAfterS: number | null }
  /** Supabase Auth could not be reached or failed (5xx): the password was not checked. */
  | { ok: false; reason: 'unavailable' };

export interface TotpFactor {
  id: string;
  status: 'verified' | 'unverified';
}

export interface CreatedTotpFactor {
  factor_id: string;
  /** SVG data URI. */
  qr_code: string;
  secret: string;
}

/** POST /token?grant_type=refresh_token, answered by Supabase Auth. */
export type RefreshResult =
  | { ok: true; userId: string; session: IssuedSession }
  /** The refresh token is no longer valid (revoked, reused, expired): sign the person out. */
  | { ok: false; reason: 'invalid' }
  /** Supabase Auth answered 429. Nothing was decided: the session may still be fine. */
  | { ok: false; reason: 'rate_limited'; retryAfterS: number | null }
  /** Supabase Auth could not be reached or failed (5xx). Nothing was decided. */
  | { ok: false; reason: 'unavailable' };

/** Sending a phone OTP through Supabase Auth (its SMS provider delivers it). */
export type SendOtpResult =
  | { ok: true }
  | { ok: false; reason: 'rate_limited'; retryAfterS: number | null }
  /** Supabase Auth could not be reached or failed with a gateway error: nothing was sent. */
  | { ok: false; reason: 'unavailable' }
  /** Supabase Auth answered, but the SMS was not sent (provider error, phone refused). */
  | { ok: false; reason: 'send_failed' };

export type VerifyOtpResult =
  | { ok: true; userId: string; session: IssuedSession }
  /** Wrong, already used or expired code (Supabase answers these the same way). */
  | { ok: false; reason: 'invalid_code' }
  | { ok: false; reason: 'rate_limited'; retryAfterS: number | null }
  /** The code could not be checked. */
  | { ok: false; reason: 'unavailable' };

/** Creating an account with the admin API. `exists`: the phone or email already has one. */
export type CreateUserResult = { ok: true; userId: string } | { ok: false; reason: 'exists' };

export type TotpVerifyResult =
  | { ok: true; session: IssuedSession }
  | { ok: false; reason: 'invalid_code' }
  | { ok: false; reason: 'rate_limited'; retryAfterS: number | null }
  /** The code could not be checked (Auth down, 5xx, or the challenge was refused). */
  | { ok: false; reason: 'unavailable' };

export interface AuthGateway {
  /**
   * Verifies the access token (signature, expiry) and returns its claims, or null when the
   * token is not valid. Throws AUTH_UNAVAILABLE (503) when Supabase Auth could not be asked
   * (outage): an outage must never look like a signed-out person.
   */
  verifyAccessToken(token: string): Promise<TokenClaims | null>;
  signInWithPassword(email: string, password: string): Promise<PasswordSignInResult>;
  /** New session from a refresh token (keeps the aal). Never throws for an Auth outage. */
  refreshSession(refreshToken: string): Promise<RefreshResult>;
  /**
   * Revokes the session behind an access token. A session that is already gone (signed out
   * everywhere, user deleted) counts as revoked: that is the goal.
   */
  revokeSession(accessToken: string): Promise<void>;
  /** Sends a one-time code by SMS to an existing account's phone (E.164). */
  sendPhoneOtp(phone: string): Promise<SendOtpResult>;
  /** Checks a phone one-time code; on success returns a new (aal1) session. */
  verifyPhoneOtp(phone: string, code: string): Promise<VerifyOtpResult>;
  /**
   * Creates a phone account (sign-ups are off in Supabase, so the API creates accounts).
   * `metadata` lands in raw_user_meta_data, which the signup trigger reads (role, language).
   */
  createPhoneUser(phone: string, metadata: Record<string, unknown>): Promise<CreateUserResult>;
  /** Creates an email + password account with the email already confirmed (staff invites). */
  createEmailUser(
    email: string,
    password: string,
    metadata: Record<string, unknown>,
  ): Promise<CreateUserResult>;
  /** Deletes an account (undoing a half-finished invite acceptance). */
  deleteUser(userId: string): Promise<void>;
  /** Stores a new password for the user (admin API). */
  setPassword(userId: string, password: string): Promise<void>;
  listTotpFactors(userId: string): Promise<TotpFactor[]>;
  deleteFactor(userId: string, factorId: string): Promise<void>;
  /** Creates an unverified TOTP factor for the session's user. */
  enrolTotp(accessToken: string): Promise<CreatedTotpFactor>;
  /** Challenge + verify. On success returns the aal2 session (this also verifies a new factor). */
  verifyTotp(accessToken: string, factorId: string, code: string): Promise<TotpVerifyResult>;
}
