import type { RequestHandler } from 'express';
import type { Profile, Role, StaffRole, Store } from '../data/types.js';
import { AppError, ErrorCode, errors } from '../http/errors.js';
import { canUse, type AdminArea } from '../modules/admin/access.js';
import type { Aal, AuthGateway, RefreshResult, TokenClaims } from './gateway.js';

export interface AuthContext {
  userId: string;
  email: string | null;
  aal: Aal;
  sessionStartedAt: number;
  /** When the access token expires (ms), when known. */
  expiresAt: number | null;
  accessToken: string;
  profile: Profile;
  /** Set by requireStaff(). */
  staffRole?: StaffRole;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
      /** The bearer token's check, shared by the request limit and authenticate(). */
      tokenCheck?: { token: string; claims: Promise<TokenClaims | null> };
    }
  }
}

/** The auth context set by authenticate(). Throws if the route forgot the middleware. */
export function authOf(req: Express.Request): AuthContext {
  if (!req.auth) throw new Error('authenticate() middleware is missing on this route');
  return req.auth;
}

export function staffRoleOf(req: Express.Request): StaffRole {
  const role = authOf(req).staffRole;
  if (!role) throw new Error('requireStaff() middleware is missing on this route');
  return role;
}

function bearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

/**
 * Checks the request's bearer token once, however many middlewares ask (the API-wide
 * request limit keys signed-in people by their user id, then authenticate() needs the
 * same claims). Null when there is no bearer token. Rejects like verifyAccessToken
 * (AUTH_UNAVAILABLE when Supabase Auth cannot be asked).
 */
export function checkBearer(
  auth: Pick<AuthGateway, 'verifyAccessToken'>,
  req: Express.Request & { get(name: string): string | undefined },
): { token: string; claims: Promise<TokenClaims | null> } | null {
  const token = bearerToken(req.get('authorization'));
  if (!token) return null;
  if (req.tokenCheck?.token !== token) {
    const claims = auth.verifyAccessToken(token);
    // Whoever awaits it handles a failure; never an unhandled rejection.
    claims.catch(() => {});
    req.tokenCheck = { token, claims };
  }
  return req.tokenCheck;
}

/**
 * The verified user id behind the bearer token, or null (no token, invalid or expired
 * token, or Supabase Auth unreachable: the caller then counts the request by IP).
 */
export async function signedInUserId(
  auth: Pick<AuthGateway, 'verifyAccessToken'>,
  req: Express.Request & { get(name: string): string | undefined },
): Promise<string | null> {
  const check = checkBearer(auth, req);
  if (!check) return null;
  try {
    return (await check.claims)?.userId ?? null;
  } catch {
    return null;
  }
}

export interface SessionPolicy {
  now: () => Date;
  sessionMaxMs: number;
}

/**
 * Why a verified token's session may no longer be used, or null when it may:
 * - session_limit: signed in more than sessionMaxMs ago (refreshing does not extend it)
 * - session_revoked: signed out everywhere after this session started (e.g. MFA reset)
 */
export function sessionProblem(
  policy: SessionPolicy,
  claims: Pick<TokenClaims, 'sessionStartedAt'>,
  sessionsValidAfter: string | null,
): 'session_limit' | 'session_revoked' | null {
  if (policy.now().getTime() - claims.sessionStartedAt > policy.sessionMaxMs) {
    return 'session_limit';
  }
  // The JWT only has whole seconds. A session that started in the same second as the
  // revocation might be older or newer; fail closed and refuse it.
  if (
    sessionsValidAfter &&
    claims.sessionStartedAt <= Math.floor(Date.parse(sessionsValidAfter) / 1000) * 1000
  ) {
    return 'session_revoked';
  }
  return null;
}

/** Whole hours of the session limit, for messages. */
export const sessionHours = (policy: Pick<SessionPolicy, 'sessionMaxMs'>) =>
  Math.round((policy.sessionMaxMs / 3_600_000) * 10) / 10;

/**
 * 401 for a session that may no longer be used. `details.reason` tells the client why, so
 * it can explain it: session_limit (with `max_hours`) or session_revoked (with
 * `revoked_because`, e.g. mfa_reset).
 */
export function sessionEnded(
  reason: 'session_limit' | 'session_revoked',
  policy: Pick<SessionPolicy, 'sessionMaxMs'>,
  revokedBecause: string | null = null,
) {
  const hours = sessionHours(policy);
  if (reason === 'session_limit') {
    return new AppError(
      401,
      ErrorCode.UNAUTHORIZED,
      `Your session reached its ${hours}-hour limit. For security, admin sessions end ${hours} hours after sign-in. Sign in again to continue.`,
      { reason, max_hours: hours },
    );
  }
  return new AppError(
    401,
    ErrorCode.UNAUTHORIZED,
    revokedBecause === 'mfa_reset'
      ? 'You were signed out because a super admin reset your two-step sign-in. Sign in again and set up your authenticator.'
      : revokedBecause === 'role_changed'
        ? 'You were signed out because a super admin changed your role. Sign in again to continue with your new access.'
        : revokedBecause === 'signed_out'
          ? 'You signed out on another device, which signs you out everywhere. Sign in again to continue.'
          : 'You were signed out of all devices by an administrator. Sign in again to continue.',
    { reason, revoked_because: revokedBecause },
  );
}

/**
 * The answer for a refresh Supabase Auth did not grant. Only an invalid refresh token is a
 * 401 (clients sign out on it); a rate limit or an outage decided nothing, so the client
 * keeps the session and tries again later.
 */
export function refreshFailed(r: Exclude<RefreshResult, { ok: true }>): AppError {
  if (r.reason === 'rate_limited') {
    return errors.rateLimited(
      r.retryAfterS ?? 30,
      'Too many sign-in requests right now. Try again shortly.',
    );
  }
  if (r.reason === 'unavailable') return errors.authUnavailable();
  return errors.unauthorized('Your session has expired. Sign in again.');
}

/** `Authorization: Bearer <supabase access_token>` -> req.auth, else 401 UNAUTHORIZED. */
export function authenticate(
  deps: { auth: AuthGateway; store: Store } & SessionPolicy,
): RequestHandler {
  return async (req, _res, next) => {
    const check = checkBearer(deps.auth, req);
    if (!check) throw errors.unauthorized();
    const { token } = check;
    const claims = await check.claims;
    if (!claims) throw errors.unauthorized('Your session has expired. Sign in again.');
    const subject = await deps.store.getAuthSubject(claims.userId);
    if (!subject) throw errors.unauthorized('Your account could not be found. Sign in again.');
    const problem = sessionProblem(deps, claims, subject.sessions_valid_after);
    if (problem) throw sessionEnded(problem, deps, subject.sessions_revoked_reason);
    req.auth = { ...claims, accessToken: token, profile: subject.profile };
    next();
  };
}

/** profiles.role must be one of `roles`, else 403 FORBIDDEN (API-AUTH-03). */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!roles.includes(authOf(req).profile.role)) throw errors.forbidden();
    next();
  };
}

/** The caller must have a staff_members row; sets req.auth.staffRole. */
export function requireStaff(deps: { store: Store }): RequestHandler {
  return async (req, _res, next) => {
    const auth = authOf(req);
    const staff = await deps.store.getStaffMember(auth.userId);
    if (!staff) throw errors.forbidden();
    auth.staffRole = staff.staff_role;
    next();
  };
}

/** The session must have passed the TOTP step (JWT aal = aal2), else 403 MFA_REQUIRED. */
export const requireAal2: RequestHandler = (req, _res, next) => {
  if (authOf(req).aal !== 'aal2') throw errors.mfaRequired();
  next();
};

/** Staff role access matrix check for an /admin route group, else 403 FORBIDDEN. */
export function requireArea(area: AdminArea): RequestHandler {
  return (req, _res, next) => {
    if (!canUse(staffRoleOf(req), area)) throw errors.forbidden();
    next();
  };
}
