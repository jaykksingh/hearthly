/**
 * Admin session cookies. The admin console never talks to Supabase: hearthly-api signs
 * people in and the console keeps the returned tokens in httpOnly cookies, which only
 * the server side (proxy + /bff route) can read.
 *
 * Tokens are decoded here (not verified) to route requests, e.g. "two-step still
 * pending -> /login/verify". Every API call verifies the token properly.
 */

export const ACCESS_COOKIE = "hearthly_at";
export const REFRESH_COOKIE = "hearthly_rt";

/**
 * Admin sessions end this long after sign-in (a working day), however often the token is
 * refreshed; then staff sign in again with two-step. hearthly-api enforces the same limit
 * (ADMIN_SESSION_MAX_HOURS); the cookies simply expire with it.
 */
export const SESSION_MAX_AGE_S =
  (Number(process.env.ADMIN_SESSION_MAX_HOURS) || 12) * 60 * 60;

/** Refresh the access token when it has less than this left. */
export const REFRESH_MARGIN_S = 60;

export interface SessionTokens {
  access_token: string;
  refresh_token: string;
}

export interface TokenClaims {
  sub?: string;
  email?: string;
  aal?: "aal1" | "aal2";
  exp?: number;
  iat?: number;
  /** Supabase: how and when the session was authenticated (kept across refreshes). */
  amr?: Array<{ method?: string; timestamp?: number }>;
}

function base64UrlDecode(s: string): string {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Payload of a JWT, without verifying it. Null when it is not a JWT. */
export function decodeToken(
  token: string | undefined | null,
): TokenClaims | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const claims = JSON.parse(base64UrlDecode(parts[1]));
    return claims && typeof claims === "object"
      ? (claims as TokenClaims)
      : null;
  } catch {
    return null;
  }
}

/** True when the token expires within `marginS` seconds (or has no usable exp). */
export function expiresSoon(
  token: string,
  nowMs: number = Date.now(),
  marginS: number = REFRESH_MARGIN_S,
): boolean {
  const exp = decodeToken(token)?.exp;
  return typeof exp !== "number" || exp * 1000 - nowMs < marginS * 1000;
}

/** Whole hours of the session limit, for messages. */
export const SESSION_MAX_HOURS =
  Math.round((SESSION_MAX_AGE_S / 3600) * 10) / 10;

/**
 * Cookies outlive the session by this much (the API refuses the session anyway), so the
 * console can still see that a session ended at its time limit and say so, instead of
 * finding no cookies and guessing.
 */
export const COOKIE_GRACE_S = 60 * 60;

/** When the session was signed into (ms): the earliest `amr` timestamp. */
export function sessionStartedAt(claims: TokenClaims | null): number | null {
  if (!claims) return null;
  const stamps = (claims.amr ?? [])
    .map((e) => e?.timestamp)
    .filter((t): t is number => typeof t === "number");
  const seconds = stamps.length ? Math.min(...stamps) : claims.iat;
  return typeof seconds === "number" ? seconds * 1000 : null;
}

/** Seconds left before the session's hard end (sign-in + 12 h); 0 when it has ended. */
export function sessionSecondsLeft(
  token: string,
  nowMs: number = Date.now(),
): number {
  const started = sessionStartedAt(decodeToken(token));
  if (started === null) return 0;
  return Math.max(
    0,
    Math.floor((started + SESSION_MAX_AGE_S * 1000 - nowMs) / 1000),
  );
}

/** Reads the session from a cookie store (NextRequest.cookies or next/headers cookies()). */
export function readSession(cookies: {
  get(name: string): { value: string } | undefined;
}): SessionTokens | null {
  const access_token = cookies.get(ACCESS_COOKIE)?.value;
  const refresh_token = cookies.get(REFRESH_COOKIE)?.value;
  return access_token && refresh_token ? { access_token, refresh_token } : null;
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
