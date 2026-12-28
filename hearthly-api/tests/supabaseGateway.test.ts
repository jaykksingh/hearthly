import { afterEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { SupabaseAuthGateway } from '../src/auth/supabaseGateway.js';

/** How the gateway maps Supabase Auth HTTP answers (stubbed fetch). */
function gateway() {
  const admin = createClient('http://supabase.test', 'service', {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return new SupabaseAuthGateway('http://supabase.test', 'anon', admin);
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

/** How Supabase Auth answers a client that sends X-Supabase-Api-Version (supabase-js does). */
const gotrue = (status: number, body: unknown) =>
  json(status, body, { 'X-Supabase-Api-Version': '2024-01-01' });

/** Routes by path suffix. */
function stubFetch(routes: Record<string, () => Response>) {
  const fn = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const key = Object.keys(routes).find((k) => url.includes(k));
    if (!key) throw new Error(`unexpected fetch ${url}`);
    return routes[key]();
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe('SupabaseAuthGateway.verifyTotp', () => {
  const challenge = () => json(200, { id: 'ch1', type: 'totp', expires_at: 1 });

  it.each([
    [422, { code: 'mfa_verification_failed', msg: 'Invalid TOTP code entered' }],
    [422, { error_code: 'mfa_verification_rejected', msg: 'rejected' }],
    [400, { code: 'mfa_challenge_expired', msg: 'expired' }],
    [403, { code: 'mfa_ip_address_mismatch', msg: 'ip' }],
  ])('a %s refusal is a wrong code, never an exception (500)', async (status, body) => {
    stubFetch({ '/challenge': challenge, '/verify': () => json(status, body) });
    await expect(gateway().verifyTotp('tok', 'f1', '123456')).resolves.toEqual({
      ok: false,
      reason: 'invalid_code',
    });
  });

  it('a 429 is a rate limit with Retry-After', async () => {
    stubFetch({
      '/challenge': challenge,
      '/verify': () => json(429, { code: 'over_request_rate_limit' }, { 'Retry-After': '17' }),
    });
    await expect(gateway().verifyTotp('tok', 'f1', '123456')).resolves.toEqual({
      ok: false,
      reason: 'rate_limited',
      retryAfterS: 17,
    });
  });

  it('a 5xx, a refused challenge or an unreachable Auth server is "unavailable", never a throw', async () => {
    stubFetch({ '/challenge': challenge, '/verify': () => json(500, { msg: 'boom' }) });
    await expect(gateway().verifyTotp('tok', 'f1', '123456')).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
    stubFetch({ '/challenge': () => json(422, { code: 'mfa_factor_not_found', msg: 'x' }) });
    await expect(gateway().verifyTotp('tok', 'f1', '123456')).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(gateway().verifyTotp('tok', 'f1', '123456')).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('success returns the aal2 session', async () => {
    const fetch = stubFetch({
      '/challenge': challenge,
      '/verify': () => json(200, { access_token: 'at2', refresh_token: 'rt2', expires_in: 3600 }),
    });
    const r = await gateway().verifyTotp('tok', 'f1', '123456');
    expect(r).toMatchObject({ ok: true, session: { access_token: 'at2', refresh_token: 'rt2' } });
    const [, init] = fetch.mock.calls[1] as unknown as [string, RequestInit];
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok');
    expect(JSON.parse(String(init.body))).toEqual({ challenge_id: 'ch1', code: '123456' });
  });
});

describe('SupabaseAuthGateway.signInWithPassword', () => {
  it('an unreachable or failing Auth server is "unavailable", not a throw', async () => {
    stubFetch({ '/token': () => json(503, { msg: 'down' }) });
    await expect(gateway().signInWithPassword('a@b.in', 'x')).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('a Supabase 429 is reported as rate_limited, not thrown', async () => {
    stubFetch({
      '/token': () =>
        json(429, { code: 'over_request_rate_limit', msg: 'Request rate limit reached' }),
    });
    await expect(gateway().signInWithPassword('a@b.in', 'x')).resolves.toMatchObject({
      ok: false,
      reason: 'rate_limited',
    });
  });

  it('invalid credentials', async () => {
    stubFetch({
      '/token': () => json(400, { code: 'invalid_credentials', msg: 'Invalid login credentials' }),
    });
    await expect(gateway().signInWithPassword('a@b.in', 'x')).resolves.toEqual({
      ok: false,
      reason: 'invalid_credentials',
    });
  });
});

describe('SupabaseAuthGateway.refreshSession (one attempt, outages are not "expired")', () => {
  const tokenBody = {
    access_token: 'at',
    refresh_token: 'rt2',
    expires_in: 3600,
    expires_at: 2_000_000_000,
    user: { id: 'u1' },
  };

  it('success returns the rotated session', async () => {
    const fetch = stubFetch({ '/token': () => json(200, tokenBody) });
    await expect(gateway().refreshSession('rt')).resolves.toEqual({
      ok: true,
      userId: 'u1',
      session: { access_token: 'at', refresh_token: 'rt2', expires_at: '2033-05-18T03:33:20.000Z' },
    });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/auth/v1/token?grant_type=refresh_token');
    expect(JSON.parse(String(init.body))).toEqual({ refresh_token: 'rt' });
  });

  it.each([
    [400, { code: 'refresh_token_not_found' }],
    [400, { code: 'refresh_token_already_used' }],
    [403, { code: 'session_expired' }],
  ])('a %s refusal means the refresh token is no longer valid', async (status, body) => {
    stubFetch({ '/token': () => json(status, body) });
    await expect(gateway().refreshSession('rt')).resolves.toEqual({ ok: false, reason: 'invalid' });
  });

  it('a 429 is a rate limit (with Retry-After), never "invalid"', async () => {
    stubFetch({
      '/token': () => json(429, { code: 'over_request_rate_limit' }, { 'Retry-After': '9' }),
    });
    await expect(gateway().refreshSession('rt')).resolves.toEqual({
      ok: false,
      reason: 'rate_limited',
      retryAfterS: 9,
    });
  });

  it('a 5xx or an unreachable server is "unavailable" at once (no retry loop), never a throw', async () => {
    const fetch = stubFetch({ '/token': () => json(503, { msg: 'down' }) });
    await expect(gateway().refreshSession('rt')).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    const failing = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    vi.stubGlobal('fetch', failing);
    const started = Date.now();
    await expect(gateway().refreshSession('rt')).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect(failing).toHaveBeenCalledTimes(1);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe('SupabaseAuthGateway.verifyAccessToken during an outage', () => {
  // A symmetric (HS256) token: getClaims asks the Auth server (GET /user).
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const hsToken = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({
    sub: 'u1',
    role: 'authenticated',
    aal: 'aal2',
    exp: Math.floor(Date.now() / 1000) + 600,
    amr: [{ method: 'password', timestamp: 1_700_000_000 }],
  })}.sig`;

  it('Auth unreachable or failing: throws 503 AUTH_UNAVAILABLE instead of "not valid"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(gateway().verifyAccessToken(hsToken)).rejects.toMatchObject({
      status: 503,
      code: 'AUTH_UNAVAILABLE',
    });
    stubFetch({ '/user': () => json(500, { msg: 'boom' }) });
    await expect(gateway().verifyAccessToken(hsToken)).rejects.toMatchObject({ status: 503 });
  });

  it('a token Auth refuses is still just "not valid" (null)', async () => {
    stubFetch({ '/user': () => json(403, { code: 'session_not_found', msg: 'gone' }) });
    await expect(gateway().verifyAccessToken(hsToken)).resolves.toBeNull();
  });

  it('a token Auth accepts gives its claims', async () => {
    stubFetch({ '/user': () => json(200, { id: 'u1', aud: 'authenticated' }) });
    await expect(gateway().verifyAccessToken(hsToken)).resolves.toMatchObject({
      userId: 'u1',
      aal: 'aal2',
      sessionStartedAt: 1_700_000_000_000,
    });
  });
});

describe('SupabaseAuthGateway.revokeSession', () => {
  it('a session that is already gone counts as revoked (sign-out after sign-out-everywhere)', async () => {
    const missing = {
      code: 'session_not_found',
      message: 'Session from session_id claim in JWT does not exist',
    };
    stubFetch({ '/logout': () => gotrue(403, missing) });
    await expect(gateway().revokeSession('tok')).resolves.toBeUndefined();
    // Older Auth servers (no API version header) put the code in error_code.
    stubFetch({ '/logout': () => json(403, { error_code: 'session_not_found', msg: 'gone' }) });
    await expect(gateway().revokeSession('tok')).resolves.toBeUndefined();
    stubFetch({
      '/logout': () => gotrue(404, { code: 'user_not_found', message: 'User not found' }),
    });
    await expect(gateway().revokeSession('tok')).resolves.toBeUndefined();
  });

  it('other failures still throw (nothing was revoked)', async () => {
    stubFetch({ '/logout': () => gotrue(403, { code: 'bad_jwt', message: 'bad' }) });
    await expect(gateway().revokeSession('tok')).rejects.toThrow(/signOut failed/);
    stubFetch({ '/logout': () => json(500, { msg: 'boom' }) });
    await expect(gateway().revokeSession('tok')).rejects.toThrow(/signOut failed/);
  });
});

describe('SupabaseAuthGateway phone OTP', () => {
  it('sends with create_user false (sign-ups are off) and maps failures', async () => {
    const fetch = stubFetch({ '/otp': () => json(200, {}) });
    await expect(gateway().sendPhoneOtp('+919876543210')).resolves.toEqual({ ok: true });
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      phone: '+919876543210',
      create_user: false,
      channel: 'sms',
    });
    stubFetch({
      '/otp': () => json(429, { code: 'over_sms_send_rate_limit' }, { 'Retry-After': '60' }),
    });
    await expect(gateway().sendPhoneOtp('+919876543210')).resolves.toEqual({
      ok: false,
      reason: 'rate_limited',
      retryAfterS: 60,
    });
    stubFetch({ '/otp': () => json(500, { msg: 'Error sending confirmation OTP to provider' }) });
    await expect(gateway().sendPhoneOtp('+919876543210')).resolves.toEqual({
      ok: false,
      reason: 'send_failed',
    });
    stubFetch({ '/otp': () => json(503, { msg: 'down' }) });
    await expect(gateway().sendPhoneOtp('+919876543210')).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('verify: session on success, a 4xx is a wrong code, 5xx unavailable', async () => {
    const fetch = stubFetch({
      '/verify': () =>
        json(200, { access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: 'u9' } }),
    });
    await expect(gateway().verifyPhoneOtp('+919876543210', '123456')).resolves.toMatchObject({
      ok: true,
      userId: 'u9',
      session: { access_token: 'a', refresh_token: 'r' },
    });
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({
      type: 'sms',
      phone: '+919876543210',
      token: '123456',
    });
    stubFetch({
      '/verify': () => json(403, { code: 'otp_expired', msg: 'Token has expired or is invalid' }),
    });
    await expect(gateway().verifyPhoneOtp('+919876543210', '000000')).resolves.toEqual({
      ok: false,
      reason: 'invalid_code',
    });
    stubFetch({ '/verify': () => json(502, {}) });
    await expect(gateway().verifyPhoneOtp('+919876543210', '000000')).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('createPhoneUser: an existing phone is "exists", not an error', async () => {
    stubFetch({
      '/admin/users': () =>
        gotrue(422, { code: 'phone_exists', message: 'Phone already registered' }),
    });
    await expect(gateway().createPhoneUser('+919876543210', { role: 'customer' })).resolves.toEqual(
      {
        ok: false,
        reason: 'exists',
      },
    );
    stubFetch({ '/admin/users': () => gotrue(200, { id: 'new-user', phone: '919876543210' }) });
    await expect(gateway().createPhoneUser('+919876543210', { role: 'customer' })).resolves.toEqual(
      {
        ok: true,
        userId: 'new-user',
      },
    );
    stubFetch({ '/admin/users': () => gotrue(422, { code: 'email_exists', message: 'taken' }) });
    await expect(gateway().createEmailUser('a@b.in', 'x', {})).resolves.toEqual({
      ok: false,
      reason: 'exists',
    });
    // Anything else is a real failure, and an unreachable server is 503.
    stubFetch({ '/admin/users': () => gotrue(400, { code: 'validation_failed', message: 'bad' }) });
    await expect(gateway().createPhoneUser('+919876543210', {})).rejects.toThrow(
      /createUser failed/,
    );
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(gateway().createPhoneUser('+919876543210', {})).rejects.toMatchObject({
      status: 503,
    });
  });
});
