/**
 * Token renewal as a queue: while one POST /auth/refresh runs, every other request waits
 * for it and is then sent (again) with the new access token. Plus: the new session is
 * saved even when the Keychain/Keystore refuses at first, and a sign-out the app decides
 * on its own is explained on Welcome.
 */
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import {
  UNSAVED_MARKER,
  authedRequest,
  getAuthState,
  getSessionNotice,
  onSessionEnded,
  restoreSession,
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
  seedSession,
  session,
  storedSession,
  type MockResponse,
} from '../test-utils/mockApi';

// session.ts listens for the app going to the background (captured before any reset).
const appStateListener = (
  AppState.addEventListener as jest.Mock
).mock.calls.find(c => c[0] === 'change')?.[1] as (s: string) => void;

const signedIn = (s = session()) => ({
  session: s,
  user: { id: 'cust-1', phone: '+919876543210' },
  profile: profile({ full_name: 'Anita' }) as never,
});

/** A response the test releases when it wants. */
function deferred() {
  let release!: (r: MockResponse) => void;
  const promise = new Promise<MockResponse>(r => {
    release = r;
  });
  return { promise, release };
}

/** Lets pending promise callbacks run. */
const flush = async (times = 5) => {
  for (let i = 0; i < times; i++) {
    await Promise.resolve();
    await new Promise<void>(r => setImmediate(() => r()));
  }
};

/** 401 for anything but the given token. */
const acceptsOnly =
  (token: string, data: unknown = { fine: true }) =>
  ({ headers }: { headers: Record<string, string> }) =>
    headers.Authorization === `Bearer ${token}`
      ? ok(data)
      : fail(401, 'UNAUTHORIZED');

beforeEach(async () => {
  await clearDevice();
  await restoreSession();
  onSessionEnded(null);
  (Keychain.setGenericPassword as jest.Mock).mockClear();
});

describe('the 401 queue', () => {
  it('many requests get a 401 at once: one renewal, then all are sent again with the new token', async () => {
    await startSession(signedIn());
    const refresh = deferred();
    const fetchMock = mockApi({
      'GET /a': acceptsOnly('at-2', 'a'),
      'GET /b': acceptsOnly('at-2', 'b'),
      'GET /c': acceptsOnly('at-2', 'c'),
      'POST /auth/refresh': () => refresh.promise,
    });
    const all = Promise.all([
      authedRequest('/a'),
      authedRequest('/b'),
      authedRequest('/c'),
    ]);
    await flush();
    // All three were refused and wait for the one renewal.
    expect(callsTo(fetchMock, 'POST', '/auth/refresh')).toHaveLength(1);
    refresh.release(ok({ session: session(2) }));
    await expect(all).resolves.toEqual(['a', 'b', 'c']);
    expect(callsTo(fetchMock, 'POST', '/auth/refresh')).toHaveLength(1);
    for (const path of ['/a', '/b', '/c']) {
      expect(
        callsTo(fetchMock, 'GET', path).map(c => c.headers.Authorization),
      ).toEqual(['Bearer at-1', 'Bearer at-2']);
    }
    expect(storedSession().session.refresh_token).toBe('rt-2');
  });

  it('a request made while the renewal runs waits for it and never goes out with the old token', async () => {
    await startSession(signedIn());
    const refresh = deferred();
    const fetchMock = mockApi({
      'GET /a': acceptsOnly('at-2'),
      'GET /late': acceptsOnly('at-2', 'late'),
      'POST /auth/refresh': () => refresh.promise,
    });
    const first = authedRequest('/a');
    await flush();
    const late = authedRequest('/late');
    await flush();
    expect(callsTo(fetchMock, 'GET', '/late')).toHaveLength(0); // queued
    refresh.release(ok({ session: session(2) }));
    await expect(late).resolves.toBe('late');
    await first;
    expect(
      callsTo(fetchMock, 'GET', '/late').map(c => c.headers.Authorization),
    ).toEqual(['Bearer at-2']);
  });

  it('a 401 that arrives after the renewal finished is sent again with the new token, without a second renewal', async () => {
    await startSession(signedIn());
    const slow = deferred();
    const fetchMock = mockApi({
      'GET /fast': acceptsOnly('at-2', 'fast'),
      'GET /slow': ({ headers }) =>
        headers.Authorization === 'Bearer at-1'
          ? slow.promise
          : acceptsOnly('at-2', 'slow')({ headers }),
      'POST /auth/refresh': () => ok({ session: session(2) }),
    });
    const slowCall = authedRequest('/slow');
    await expect(authedRequest('/fast')).resolves.toBe('fast');
    // The renewal is done; now the slow request's old-token answer comes back.
    slow.release(fail(401, 'UNAUTHORIZED'));
    await expect(slowCall).resolves.toBe('slow');
    expect(callsTo(fetchMock, 'POST', '/auth/refresh')).toHaveLength(1);
    expect(callsTo(fetchMock, 'POST', '/auth/refresh')[0].body).toEqual({
      refresh_token: 'rt-1',
    });
    expect(getAuthState().status).toBe('signedIn');
  });

  it('a token about to expire is renewed before the first request, once for all', async () => {
    await startSession(signedIn(session(1, 20_000)));
    const fetchMock = mockApi({
      'GET /a': acceptsOnly('at-2'),
      'POST /auth/refresh': () => ok({ session: session(2) }),
    });
    await Promise.all([1, 2, 3, 4].map(() => authedRequest('/a')));
    expect(callsTo(fetchMock, 'POST', '/auth/refresh')).toHaveLength(1);
    expect(
      callsTo(fetchMock, 'GET', '/a').every(
        c => c.headers.Authorization === 'Bearer at-2',
      ),
    ).toBe(true);
  });

  it('Supabase down during the renewal: every queued request gets the error, none is re-sent, the session stays', async () => {
    await startSession(signedIn());
    const fetchMock = mockApi({
      'GET /a': acceptsOnly('at-2'),
      'GET /b': acceptsOnly('at-2'),
      'POST /auth/refresh': () => fail(503, 'AUTH_UNAVAILABLE'),
    });
    const results = await Promise.allSettled([
      authedRequest('/a'),
      authedRequest('/b'),
    ]);
    expect(results.map(r => r.status)).toEqual(['rejected', 'rejected']);
    expect(results.map(r => (r as PromiseRejectedResult).reason.code)).toEqual([
      'AUTH_UNAVAILABLE',
      'AUTH_UNAVAILABLE',
    ]);
    expect(callsTo(fetchMock, 'GET', '/a')).toHaveLength(1);
    expect(callsTo(fetchMock, 'GET', '/b')).toHaveLength(1);
    expect(getAuthState().status).toBe('signedIn');
    expect(storedSession().session.refresh_token).toBe('rt-1');
  });

  it('after a 429 on the renewal it waits the time the API asked before renewing again', async () => {
    await startSession(signedIn(session(1, -1_000)));
    const fetchMock = mockApi({
      'POST /auth/refresh': () =>
        fail(429, 'RATE_LIMITED', { retry_after_s: 30 }),
    });
    await expect(authedRequest('/a')).rejects.toMatchObject({ status: 429 });
    await expect(authedRequest('/a')).rejects.toMatchObject({
      code: 'RATE_LIMITED',
    });
    expect(callsTo(fetchMock, 'POST', '/auth/refresh')).toHaveLength(1);
    expect(getAuthState().status).toBe('signedIn');
  });

  it('the renewal refused: every queued request fails, the app signs out once and says why', async () => {
    await startSession(signedIn());
    const ended = jest.fn();
    onSessionEnded(ended);
    mockApi({
      'GET /a': () => fail(401, 'UNAUTHORIZED'),
      'GET /b': () => fail(401, 'UNAUTHORIZED'),
      'POST /auth/refresh': () => fail(401, 'UNAUTHORIZED'),
    });
    const results = await Promise.allSettled([
      authedRequest('/a'),
      authedRequest('/b'),
    ]);
    expect(results.every(r => r.status === 'rejected')).toBe(true);
    expect(getAuthState().status).toBe('signedOut');
    expect(ended).toHaveBeenCalledTimes(1);
    expect(ended).toHaveBeenCalledWith('expired');
    expect(getSessionNotice()).toBe('expired');
    expect(storedSession()).toBeNull();
  });

  it('refused even with the brand new token: signs out', async () => {
    await startSession(signedIn());
    mockApi({
      'GET /a': () => fail(401, 'UNAUTHORIZED'),
      'POST /auth/refresh': () => ok({ session: session(2) }),
    });
    await expect(authedRequest('/a')).rejects.toMatchObject({ status: 401 });
    expect(getAuthState().status).toBe('signedOut');
    expect(getSessionNotice()).toBe('expired');
  });

  it('signed out on another phone: says so', async () => {
    await startSession(signedIn());
    mockApi({
      'GET /a': () =>
        fail(401, 'UNAUTHORIZED', {
          reason: 'session_revoked',
          revoked_because: 'signed_out',
        }),
    });
    await expect(authedRequest('/a')).rejects.toMatchObject({ status: 401 });
    expect(getSessionNotice()).toBe('signed_out_elsewhere');
  });

  it('log out waits for a renewal in progress and ends the newest session', async () => {
    await startSession(signedIn());
    const refresh = deferred();
    const fetchMock = mockApi({
      'GET /a': acceptsOnly('at-2'),
      'POST /auth/refresh': () => refresh.promise,
      'POST /auth/sign-out': () => ({ status: 204 }),
    });
    const req = authedRequest('/a');
    await flush();
    const out = signOut();
    refresh.release(ok({ session: session(2) }));
    await out;
    await req.catch(() => {});
    expect(
      callsTo(fetchMock, 'POST', '/auth/sign-out')[0].headers.Authorization,
    ).toBe('Bearer at-2');
    expect(getAuthState().status).toBe('signedOut');
    expect(getSessionNotice()).toBeNull(); // the person chose it: nothing to explain
  });
});

describe('saving the renewed session', () => {
  const refuseWrites = (times: number) => {
    for (let i = 0; i < times; i++) {
      (Keychain.setGenericPassword as jest.Mock).mockRejectedValueOnce(
        new Error('Keystore unavailable'),
      );
    }
  };

  it('a refused write with an unreadable item (invalidated Keystore key): a clean item is written', async () => {
    await startSession(signedIn());
    mockApi({
      'GET /a': acceptsOnly('at-2'),
      'POST /auth/refresh': () => ok({ session: session(2) }),
    });
    refuseWrites(1);
    (Keychain.getGenericPassword as jest.Mock).mockRejectedValueOnce(
      new Error('Key permanently invalidated'),
    );
    await expect(authedRequest('/a')).resolves.toEqual({ fine: true });
    expect(Keychain.resetGenericPassword).toHaveBeenCalled();
    expect(storedSession().session.refresh_token).toBe('rt-2');
    expect(await AsyncStorage.getItem(UNSAVED_MARKER)).toBeNull();
  });

  it('still refused: kept in memory, marked, and saved when the app goes to the background', async () => {
    await startSession(signedIn());
    mockApi({
      'GET /a': acceptsOnly('at-2'),
      'POST /auth/refresh': () => ok({ session: session(2) }),
    });
    refuseWrites(1);
    await expect(authedRequest('/a')).resolves.toEqual({ fine: true });
    // Requests go on with the new session; the phone still holds the old one.
    expect(getAuthState()).toMatchObject({
      session: { refresh_token: 'rt-2' },
    });
    expect(storedSession().session.refresh_token).toBe('rt-1');
    expect(await AsyncStorage.getItem(UNSAVED_MARKER)).toBe('1');
    // The marker holds no secret.
    expect(
      JSON.stringify(await AsyncStorage.getItem(UNSAVED_MARKER)),
    ).not.toContain('rt-');

    appStateListener('background');
    await flush();
    expect(storedSession().session.refresh_token).toBe('rt-2');
    expect(await AsyncStorage.getItem(UNSAVED_MARKER)).toBeNull();
  });

  it('still refused: the next request tries the write again first', async () => {
    await startSession(signedIn());
    mockApi({
      'GET /a': acceptsOnly('at-2'),
      'POST /auth/refresh': () => ok({ session: session(2) }),
    });
    refuseWrites(1);
    await authedRequest('/a');
    expect(storedSession().session.refresh_token).toBe('rt-1');
    await authedRequest('/a');
    expect(storedSession().session.refresh_token).toBe('rt-2');
  });

  it('the app closed before it could save: if the API refuses the old session, Welcome explains', async () => {
    await seedSession(signedIn());
    await AsyncStorage.setItem(UNSAVED_MARKER, '1');
    await restoreSession();
    expect(getAuthState().status).toBe('signedIn');
    mockApi({
      'GET /auth/me': () => fail(401, 'UNAUTHORIZED'),
      'POST /auth/refresh': () => fail(401, 'UNAUTHORIZED'),
    });
    await expect(authedRequest('/auth/me')).rejects.toMatchObject({
      status: 401,
    });
    expect(getSessionNotice()).toBe('not_saved');
    expect(await AsyncStorage.getItem(UNSAVED_MARKER)).toBeNull();
  });

  it('the old session still works (within the reuse window): nothing to explain, marker cleared once saved', async () => {
    await seedSession(signedIn(session(1, -1_000)));
    await AsyncStorage.setItem(UNSAVED_MARKER, '1');
    await restoreSession();
    mockApi({
      'GET /auth/me': acceptsOnly('at-2'),
      'POST /auth/refresh': () => ok({ session: session(2) }),
    });
    await authedRequest('/auth/me');
    expect(storedSession().session.refresh_token).toBe('rt-2');
    expect(await AsyncStorage.getItem(UNSAVED_MARKER)).toBeNull();
    expect(getSessionNotice()).toBeNull();
  });

  it('nothing usable was kept: starts signed out and says why', async () => {
    await AsyncStorage.setItem('hearthly.installed.v1', '1');
    await AsyncStorage.setItem(UNSAVED_MARKER, '1');
    await restoreSession();
    expect(getAuthState().status).toBe('signedOut');
    expect(getSessionNotice()).toBe('not_saved');
  });
});
