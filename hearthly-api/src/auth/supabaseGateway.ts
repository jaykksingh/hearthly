import {
  createClient,
  isAuthRetryableFetchError,
  isAuthSessionMissingError,
  type SupabaseClient,
} from '@supabase/supabase-js';
import { errors } from '../http/errors.js';
import type {
  AuthGateway,
  CreateUserResult,
  CreatedTotpFactor,
  IssuedSession,
  PasswordSignInResult,
  RefreshResult,
  SendOtpResult,
  TokenClaims,
  TotpFactor,
  TotpVerifyResult,
  VerifyOtpResult,
} from './gateway.js';

const serverAuthOptions = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
};

const expiresAt = (expiresAtS: number | undefined, expiresInS: number) =>
  new Date((expiresAtS ?? Math.floor(Date.now() / 1000) + expiresInS) * 1000).toISOString();

interface GoTrueError {
  status: number;
  code: string | undefined;
  message: string;
  retryAfterS: number | null;
}

/** Earliest `amr` timestamp (seconds), i.e. when the session was signed into. */
function sessionStart(claims: { amr?: unknown; iat?: number }): number {
  const stamps = Array.isArray(claims.amr)
    ? claims.amr
        .map((e) => (e && typeof e === 'object' ? (e as { timestamp?: unknown }).timestamp : null))
        .filter((t): t is number => typeof t === 'number')
    : [];
  const seconds = stamps.length ? Math.min(...stamps) : (claims.iat ?? 0);
  return seconds * 1000;
}

/** A session in GoTrue's token response shape. */
interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at?: number;
  user?: { id?: string };
}

const toSession = (s: TokenResponse): IssuedSession => ({
  access_token: s.access_token,
  refresh_token: s.refresh_token,
  expires_at: expiresAt(s.expires_at, s.expires_in),
});

/**
 * Supabase Auth did not answer, or answered with a server or gateway error: nothing was
 * decided, so callers must not treat it as a refusal (which would sign people out).
 */
const isOutage = (status: number) => status === 0 || status >= 500;

/** Each call to Supabase Auth gets this long (one attempt, no hidden retries). */
const AUTH_TIMEOUT_MS = 10_000;

const retryAfter = (v: string | null | undefined): number | null => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.ceil(n) : null;
};

/**
 * Supabase Auth (GoTrue) adapter. It uses only the server-side secret key (`apiKey`, the
 * service role key): the public anon key is not needed, so it can be disabled in hosted
 * projects. The key only identifies the project to Supabase's gateway; whose session a call
 * acts on comes from the user's access token.
 */
export class SupabaseAuthGateway implements AuthGateway {
  /** Shared client for token verification (caches the JWKS between requests). */
  private readonly verifier: SupabaseClient;

  constructor(
    private readonly url: string,
    private readonly apiKey: string,
    private readonly admin: SupabaseClient,
  ) {
    this.verifier = createClient(url, apiKey, serverAuthOptions);
  }

  async verifyAccessToken(token: string): Promise<TokenClaims | null> {
    // getClaims verifies asymmetric JWTs locally (JWKS) and falls back to the Auth
    // server for symmetric (HS256) projects. Either way expired or forged tokens fail.
    const { data, error } = await this.verifier.auth.getClaims(token);
    if (error) {
      // The JWKS or the Auth server could not be reached, or failed: the token was not
      // checked. Answer 503, never "your session has expired", or an outage would sign
      // everyone out of the apps.
      if (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500) {
        throw errors.authUnavailable('We could not check your session just now. Try again.');
      }
      return null;
    }
    if (!data) return null;
    const claims = data.claims;
    if (!claims.sub || claims.role !== 'authenticated') return null;
    return {
      userId: claims.sub,
      email: typeof claims.email === 'string' && claims.email ? claims.email : null,
      aal: claims.aal === 'aal2' ? 'aal2' : 'aal1',
      sessionStartedAt: sessionStart(claims),
      expiresAt: typeof claims.exp === 'number' ? claims.exp * 1000 : null,
    };
  }

  async signInWithPassword(email: string, password: string): Promise<PasswordSignInResult> {
    // A fresh client per sign-in: the session must not be shared between requests.
    const client = createClient(this.url, this.apiKey, serverAuthOptions);
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      // Supabase Auth's own per-IP limit: pass it on instead of failing with a 500.
      if (error.status === 429 || error.code === 'over_request_rate_limit') {
        return { ok: false, reason: 'rate_limited', retryAfterS: null };
      }
      // Wrong password, unknown email and unconfirmed email look the same to the caller.
      if (error.status === 400 || error.code === 'invalid_credentials') {
        return { ok: false, reason: 'invalid_credentials' };
      }
      // Unreachable (status 0 / fetch error) or a server error: the password was not checked.
      return { ok: false, reason: 'unavailable' };
    }
    const { session, user } = data;
    return {
      ok: true,
      userId: user.id,
      session: {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_at: expiresAt(session.expires_at, session.expires_in),
      },
    };
  }

  /**
   * One POST to /token (grant_type=refresh_token), without supabase-js: its refresh retries
   * for up to ~30 s on a network error and reports a 429 like an invalid token. Here only a
   * 4xx that is not a 429 means the refresh token is no longer valid.
   */
  async refreshSession(refreshToken: string): Promise<RefreshResult> {
    const res = await this.request<TokenResponse>('POST', '/token?grant_type=refresh_token', {
      body: { refresh_token: refreshToken },
    });
    if ('error' in res) {
      const e = res.error;
      if (e.status === 429)
        return { ok: false, reason: 'rate_limited', retryAfterS: e.retryAfterS };
      if (isOutage(e.status)) return { ok: false, reason: 'unavailable' };
      return { ok: false, reason: 'invalid' };
    }
    const userId = res.data.user?.id;
    if (!userId || !res.data.access_token || !res.data.refresh_token) {
      return { ok: false, reason: 'unavailable' };
    }
    return { ok: true, userId, session: toSession(res.data) };
  }

  async revokeSession(accessToken: string): Promise<void> {
    const { error } = await this.admin.auth.admin.signOut(accessToken, 'local');
    if (!error) return;
    // Already gone: the session was deleted (signed out everywhere, which deletes every
    // session of the person before this call) or the user no longer exists. Supabase Auth
    // answers 403 session_not_found (which supabase-js turns into AuthSessionMissingError)
    // or 404 user_not_found; supabase-js's own sign-out ignores them for the same reason.
    if (isAuthSessionMissingError(error)) return;
    if ((error as { code?: string }).code === 'user_not_found' || error.status === 404) return;
    throw new Error(`supabase signOut failed: ${error.message}`);
  }

  async sendPhoneOtp(phone: string): Promise<SendOtpResult> {
    // create_user false: sign-ups are off; the API creates the account first.
    const res = await this.request('POST', '/otp', {
      body: { phone, create_user: false, channel: 'sms' },
    });
    if (!('error' in res)) return { ok: true };
    const e = res.error;
    if (e.status === 429) return { ok: false, reason: 'rate_limited', retryAfterS: e.retryAfterS };
    // Supabase Auth answers a failing SMS provider with a 500, so a 500 with an answer is
    // "not sent"; no answer, a timeout or a gateway error (502-504) is an outage.
    if (e.status === 0 || e.status >= 502) return { ok: false, reason: 'unavailable' };
    return { ok: false, reason: 'send_failed' };
  }

  async verifyPhoneOtp(phone: string, code: string): Promise<VerifyOtpResult> {
    const res = await this.request<TokenResponse>('POST', '/verify', {
      body: { type: 'sms', phone, token: code },
    });
    if ('error' in res) {
      const e = res.error;
      if (e.status === 429)
        return { ok: false, reason: 'rate_limited', retryAfterS: e.retryAfterS };
      if (isOutage(e.status)) return { ok: false, reason: 'unavailable' };
      // 4xx: wrong, used or expired code ("Token has expired or is invalid").
      return { ok: false, reason: 'invalid_code' };
    }
    const userId = res.data.user?.id;
    if (!userId || !res.data.access_token) return { ok: false, reason: 'unavailable' };
    return { ok: true, userId, session: toSession(res.data) };
  }

  async createPhoneUser(
    phone: string,
    metadata: Record<string, unknown>,
  ): Promise<CreateUserResult> {
    // The phone is marked confirmed (like an ops-assisted sign-up): the account is only
    // usable after a code sent to that phone is verified.
    const { data, error } = await this.admin.auth.admin.createUser({
      phone,
      phone_confirm: true,
      user_metadata: metadata,
    });
    return this.created(data?.user?.id, error, 'phone_exists');
  }

  async createEmailUser(
    email: string,
    password: string,
    metadata: Record<string, unknown>,
  ): Promise<CreateUserResult> {
    const { data, error } = await this.admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: metadata,
    });
    return this.created(data?.user?.id, error, 'email_exists');
  }

  async deleteUser(userId: string): Promise<void> {
    const { error } = await this.admin.auth.admin.deleteUser(userId);
    if (error && error.status !== 404) {
      throw new Error(`supabase deleteUser failed: ${error.message}`);
    }
  }

  private created(
    userId: string | undefined,
    error: { status?: number; code?: string; message: string } | null,
    existsCode: 'phone_exists' | 'email_exists',
  ): CreateUserResult {
    if (!error && userId) return { ok: true, userId };
    if (error?.code === existsCode) return { ok: false, reason: 'exists' };
    if (error && (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500)) {
      throw errors.authUnavailable();
    }
    throw new Error(`supabase createUser failed: ${error?.message ?? 'no user returned'}`);
  }

  async setPassword(userId: string, password: string): Promise<void> {
    const { error } = await this.admin.auth.admin.updateUserById(userId, { password });
    if (error) throw new Error(`supabase updateUserById (password) failed: ${error.message}`);
  }

  async listTotpFactors(userId: string): Promise<TotpFactor[]> {
    const { data, error } = await this.admin.auth.admin.mfa.listFactors({ userId });
    if (error) throw new Error(`supabase listFactors failed: ${error.message}`);
    return (data?.factors ?? [])
      .filter((f) => f.factor_type === 'totp')
      .map((f) => ({ id: f.id, status: f.status === 'verified' ? 'verified' : 'unverified' }));
  }

  async deleteFactor(userId: string, factorId: string): Promise<void> {
    const { error } = await this.admin.auth.admin.mfa.deleteFactor({ id: factorId, userId });
    if (error) throw new Error(`supabase deleteFactor failed: ${error.message}`);
  }

  async enrolTotp(accessToken: string): Promise<CreatedTotpFactor> {
    const res = await this.userRequest<{
      id: string;
      totp: { qr_code: string; secret: string };
    }>(accessToken, 'POST', '/factors', {
      factor_type: 'totp',
      issuer: 'Hearthly Admin',
      // Supabase requires unique friendly names per user; stale factors are deleted first.
      friendly_name: `Hearthly Admin ${new Date().toISOString()}`,
    });
    if ('error' in res) throw new Error(`supabase enroll failed: ${res.error.message}`);
    const qr = res.data.totp.qr_code;
    return {
      factor_id: res.data.id,
      qr_code: qr.startsWith('data:') ? qr : `data:image/svg+xml;utf-8,${qr}`,
      secret: res.data.totp.secret,
    };
  }

  async verifyTotp(accessToken: string, factorId: string, code: string): Promise<TotpVerifyResult> {
    const challenge = await this.userRequest<{ id: string }>(
      accessToken,
      'POST',
      `/factors/${encodeURIComponent(factorId)}/challenge`,
      {},
    );
    if ('error' in challenge) {
      if (challenge.error.status === 429) {
        return { ok: false, reason: 'rate_limited', retryAfterS: challenge.error.retryAfterS };
      }
      // No challenge, so the code was never checked: never a wrong code, never a 500.
      return { ok: false, reason: 'unavailable' };
    }
    const verified = await this.userRequest<{
      access_token: string;
      refresh_token: string;
      expires_in: number;
      expires_at?: number;
    }>(accessToken, 'POST', `/factors/${encodeURIComponent(factorId)}/verify`, {
      challenge_id: challenge.data.id,
      code,
    });
    if ('error' in verified) {
      const e = verified.error;
      if (e.status === 429)
        return { ok: false, reason: 'rate_limited', retryAfterS: e.retryAfterS };
      // Supabase refuses a code for several reasons (wrong, already used, outside the time
      // window, rejected by a hook). For the person these are all "that code did not work",
      // never a server error. Only a 5xx or an unreachable Auth server is a real failure.
      if (e.status >= 400 && e.status < 500) return { ok: false, reason: 'invalid_code' };
      return { ok: false, reason: 'unavailable' };
    }
    const s = verified.data;
    const session: IssuedSession = {
      access_token: s.access_token,
      refresh_token: s.refresh_token,
      expires_at: expiresAt(s.expires_at, s.expires_in),
    };
    return { ok: true, session };
  }

  /** Calls a GoTrue endpoint as the user (the MFA endpoints have no admin equivalent). */
  private userRequest<T>(
    accessToken: string,
    method: 'POST',
    path: string,
    body: unknown,
  ): Promise<{ data: T } | { error: GoTrueError }> {
    return this.request<T>(method, path, { body, bearer: accessToken });
  }

  /**
   * One call to a GoTrue endpoint: no retries, a time limit, and every failure as a value
   * (status 0 when there was no answer), so callers can tell "refused" from "unavailable".
   * The key only identifies the project; whose session a call acts on comes from `bearer`.
   */
  private async request<T = unknown>(
    method: 'POST' | 'GET',
    path: string,
    opts: { body?: unknown; bearer?: string } = {},
  ): Promise<{ data: T } | { error: GoTrueError }> {
    let res: Response;
    try {
      res = await fetch(`${this.url}/auth/v1${path}`, {
        method,
        headers: {
          apikey: this.apiKey,
          Authorization: `Bearer ${opts.bearer ?? this.apiKey}`,
          'Content-Type': 'application/json',
          'X-Supabase-Api-Version': '2024-01-01',
        },
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
        signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
      });
    } catch (e) {
      return { error: { status: 0, code: 'fetch_failed', message: String(e), retryAfterS: null } };
    }
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const code =
        typeof json.code === 'string'
          ? json.code
          : typeof json.error_code === 'string'
            ? json.error_code
            : undefined;
      const message = String(json.msg ?? json.message ?? json.error_description ?? res.statusText);
      return {
        error: {
          status: res.status,
          code,
          message,
          retryAfterS: retryAfter(res.headers.get('retry-after')),
        },
      };
    }
    return { data: json as T };
  }
}
