import { ApiError, apiRequest } from '@/services/api';
import {
  authedRequest,
  getAuthState,
  onSessionEnded,
  restoreSession,
  setProfile,
  signOut,
  startSession,
} from '@/features/auth/session';
import {
  callsTo,
  clearDevice,
  fail,
  mockApi,
  ok,
  profile,
  session,
  storedSession,
} from '../test-utils/mockApi';

const signedIn = (s = session()) => ({
  session: s,
  user: { id: 'cust-1', phone: '+919876543210' },
  profile: profile({ full_name: 'Anita' }) as never,
});

const stored = async () => storedSession();

beforeEach(async () => {
  await clearDevice();
  await restoreSession(); // signed out
  onSessionEnded(null);
});

describe('apiRequest (hearthly-api client)', () => {
  it('returns data, sends JSON and the bearer token', async () => {
    const fetchMock = mockApi({ 'POST /things': () => ok({ id: 1 }) });
    await expect(
      apiRequest('/things', { method: 'POST', body: { a: 1 }, token: 'tok' }),
    ).resolves.toEqual({ id: 1 });
    const [call] = callsTo(fetchMock, 'POST', '/things');
    expect(call.body).toEqual({ a: 1 });
    expect(call.headers.Authorization).toBe('Bearer tok');
    expect(call.headers['Content-Type']).toBe('application/json');
  });

  it('maps the error shape, 204 and an unreachable server', async () => {
    mockApi({
      'GET /bad': () => fail(423, 'OTP_LOCKED', { locked_until: 'x' }),
      'POST /empty': () => ({ status: 204 }),
    });
    await expect(apiRequest('/bad')).rejects.toMatchObject({
      status: 423,
      code: 'OTP_LOCKED',
      details: { locked_until: 'x' },
    });
    await expect(apiRequest('/empty', { method: 'POST' })).resolves.toBeNull();
    (globalThis as { fetch: unknown }).fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    await expect(apiRequest('/any')).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });

  it('gives up on a request that never answers (timeout)', async () => {
    (globalThis as { fetch: unknown }).fetch = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new Error('aborted')),
          );
        }),
    );
    await expect(apiRequest('/slow', { timeoutMs: 20 })).rejects.toMatchObject(
      { code: 'NETWORK_ERROR' },
    );
  });
});

describe('session (CUS-AUTH-07: survives restarts, log out clears it)', () => {
  it('is kept on the phone and restored at startup', async () => {
    await startSession(signedIn());
    expect(await stored()).toMatchObject({ user: { id: 'cust-1' } });
    await restoreSession();
    expect(getAuthState()).toMatchObject({
      status: 'signedIn',
      profile: { full_name: 'Anita' },
    });
    await setProfile(profile({ full_name: 'Anita S' }) as never);
    expect((await stored()).profile.full_name).toBe('Anita S');
  });

  it('a missing or unreadable saved session starts signed out', async () => {
    const Keychain = require('react-native-keychain');
    await Keychain.setGenericPassword('session', '{not json', {
      service: 'com.hearthly.session',
    });
    expect((await restoreSession()).status).toBe('signedOut');
    await Keychain.setGenericPassword('session', JSON.stringify({ session: {} }), {
      service: 'com.hearthly.session',
    });
    expect((await restoreSession()).status).toBe('signedOut');
  });

  it('calls the API as the signed-in person', async () => {
    await startSession(signedIn());
    const fetchMock = mockApi({ 'GET /auth/me': () => ok({ id: 'cust-1' }) });
    await authedRequest('/auth/me');
    expect(
      callsTo(fetchMock, 'GET', '/auth/me')[0].headers.Authorization,
    ).toBe('Bearer at-1');
  });

  it('renews a token with under a minute left first, once for parallel calls', async () => {
    await startSession(signedIn(session(1, 30_000)));
    const fetchMock = mockApi({
      'POST /auth/refresh': () => ok({ session: session(2) }),
      'GET /auth/me': () => ok({}),
    });
    await Promise.all([
      authedRequest('/auth/me'),
      authedRequest('/auth/me'),
      authedRequest('/auth/me'),
    ]);
    expect(callsTo(fetchMock, 'POST', '/auth/refresh')).toHaveLength(1);
    expect(callsTo(fetchMock, 'POST', '/auth/refresh')[0].body).toEqual({
      refresh_token: 'rt-1',
    });
    expect(
      callsTo(fetchMock, 'GET', '/auth/me').map(c => c.headers.Authorization),
    ).toEqual(['Bearer at-2', 'Bearer at-2', 'Bearer at-2']);
    // The rotated refresh token is what is kept.
    expect((await stored()).session.refresh_token).toBe('rt-2');
  });

  it('renews once after a 401 and retries', async () => {
    await startSession(signedIn());
    let first = true;
    mockApi({
      'GET /auth/me': ({ headers }) => {
        if (first) {
          first = false;
          return fail(401, 'UNAUTHORIZED');
        }
        return headers.Authorization === 'Bearer at-2'
          ? ok({ fine: true })
          : fail(401, 'UNAUTHORIZED');
      },
      'POST /auth/refresh': () => ok({ session: session(2) }),
    });
    await expect(authedRequest('/auth/me')).resolves.toEqual({ fine: true });
    expect(getAuthState().status).toBe('signedIn');
  });

  it('a refused renewal signs the app out and says so', async () => {
    await startSession(signedIn());
    const ended = jest.fn();
    onSessionEnded(ended);
    mockApi({
      'GET /auth/me': () => fail(401, 'UNAUTHORIZED'),
      'POST /auth/refresh': () => fail(401, 'UNAUTHORIZED'),
    });
    await expect(authedRequest('/auth/me')).rejects.toBeInstanceOf(ApiError);
    expect(getAuthState().status).toBe('signedOut');
    expect(ended).toHaveBeenCalledTimes(1);
    expect(await stored()).toBeNull();
  });

  it('signed out everywhere (final 401): signs out without trying a renewal', async () => {
    await startSession(signedIn());
    const fetchMock = mockApi({
      'GET /auth/me': () =>
        fail(401, 'UNAUTHORIZED', {
          reason: 'session_revoked',
          revoked_because: 'signed_out',
        }),
    });
    await expect(authedRequest('/auth/me')).rejects.toBeInstanceOf(ApiError);
    expect(getAuthState().status).toBe('signedOut');
    expect(callsTo(fetchMock, 'POST', '/auth/refresh')).toHaveLength(0);
  });

  it('Supabase busy or down during a renewal keeps the session', async () => {
    await startSession(signedIn(session(1, 30_000)));
    const fetchMock = mockApi({
      'POST /auth/refresh': () => fail(503, 'AUTH_UNAVAILABLE'),
      'GET /auth/me': () => ok({ fine: true }),
    });
    // The token still has 30 s: it is used.
    await expect(authedRequest('/auth/me')).resolves.toEqual({ fine: true });
    expect(
      callsTo(fetchMock, 'GET', '/auth/me')[0].headers.Authorization,
    ).toBe('Bearer at-1');
    expect(getAuthState().status).toBe('signedIn');

    // Expired and offline: the error is passed on, still signed in.
    await startSession(signedIn(session(1, -1000)));
    mockApi({ 'POST /auth/refresh': () => fail(429, 'RATE_LIMITED') });
    await expect(authedRequest('/auth/me')).rejects.toMatchObject({
      code: 'RATE_LIMITED',
    });
    expect(getAuthState().status).toBe('signedIn');
  });

  it('log out forgets the session at once and ends it on the API', async () => {
    await startSession(signedIn());
    const fetchMock = mockApi({ 'POST /auth/sign-out': () => ({ status: 204 }) });
    await signOut();
    expect(getAuthState().status).toBe('signedOut');
    expect(await stored()).toBeNull();
    expect(
      callsTo(fetchMock, 'POST', '/auth/sign-out')[0].headers.Authorization,
    ).toBe('Bearer at-1');
  });

  it('log out works offline too', async () => {
    await startSession(signedIn());
    (globalThis as { fetch: unknown }).fetch = jest.fn(async () => {
      throw new TypeError('offline');
    });
    await signOut();
    expect(getAuthState().status).toBe('signedOut');
  });
});
