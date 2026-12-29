/* eslint-env jest */
/**
 * Test helper: stubs global fetch with handlers keyed by "METHOD /path" (the
 * hearthly-api path after /api/v1). Unknown routes answer 404 in the
 * contract's error shape. Returns the mock, whose calls hold parsed bodies.
 */
import type { PartnerProfile, Profile } from '@/types';

export type MockRequest = {
  body: any;
  headers: Record<string, string>;
};
export type MockResponse = { status: number; body?: unknown };
type Handler = (req: MockRequest) => MockResponse | Promise<MockResponse>;

export const API = 'http://api.test/api/v1';

export const ok = (data: unknown): MockResponse => ({
  status: 200,
  body: { data },
});
export const fail = (
  status: number,
  code: string,
  details?: Record<string, unknown>,
): MockResponse => ({
  status,
  body: { error: { code, message: code, ...(details ? { details } : {}) } },
});

export function mockApi(routes: Record<string, Handler>) {
  const fetchMock = jest.fn(async (input: string, init?: RequestInit) => {
    const path = String(input).replace(API, '');
    const key = `${init?.method ?? 'GET'} ${path}`;
    const handler = routes[key];
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const body =
      typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    const res = handler
      ? await handler({ body, headers })
      : { status: 404, body: { error: { code: 'NOT_FOUND', message: key } } };
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      json: async () => res.body ?? null,
    } as Response;
  });
  (globalThis as { fetch: unknown }).fetch = fetchMock;
  return fetchMock;
}

/** Calls made to one route: parsed bodies and headers. */
export function callsTo(
  fetchMock: ReturnType<typeof mockApi>,
  method: string,
  path: string,
) {
  return fetchMock.mock.calls
    .filter(
      ([input, init]) =>
        String(input).replace(API, '') === path &&
        ((init as RequestInit | undefined)?.method ?? 'GET') === method,
    )
    .map(([, init]) => ({
      body:
        typeof (init as RequestInit)?.body === 'string'
          ? JSON.parse((init as RequestInit).body as string)
          : undefined,
      headers: ((init as RequestInit)?.headers ?? {}) as Record<string, string>,
    }));
}

/** A profile as the API returns it. */
export const profile = (over: Partial<Profile> = {}): Profile => ({
  id: 'cust-1',
  phone: '+919876543210',
  email: null,
  full_name: null,
  avatar_url: null,
  role: 'customer',
  preferred_language: 'en',
  created_at: '2026-11-17T10:00:00.000Z',
  updated_at: '2026-11-17T10:00:00.000Z',
  ...over,
});

/** A worker's application as the API returns it (a new draft). */
export const partner = (
  over: Partial<PartnerProfile> = {},
): PartnerProfile => ({
  user_id: 'partner-9',
  trade: null,
  experience_years: null,
  work_area: null,
  referral_code: null,
  kyc_name: null,
  aadhaar_masked: null,
  aadhaar_status: 'not_started',
  selfie_status: 'not_started',
  police_consent_at: null,
  police_status: 'not_started',
  skill_test_status: 'not_started',
  upi_id: null,
  upi_name: null,
  upi_status: 'not_started',
  status: 'draft',
  review_reason: null,
  helper_only: false,
  online: false,
  submitted_at: null,
  approved_at: null,
  created_at: '2026-11-17T10:00:00.000Z',
  updated_at: '2026-11-17T10:00:00.000Z',
  ...over,
});

/** A session that expires `inMs` from now. */
export const session = (n = 1, inMs = 3_600_000) => ({
  access_token: `at-${n}`,
  refresh_token: `rt-${n}`,
  expires_at: new Date(Date.now() + inMs).toISOString(),
});

// ---- The phone's storage (AsyncStorage + the Keychain/Keystore mock) -------------------
const keychainItems = (): Map<string, { password: string; options: any }> =>
  require('react-native-keychain').__items;
const asyncStorage = () =>
  require('@react-native-async-storage/async-storage').default;

/** A session as an earlier launch of this install left it (Keychain + install marker). */
export async function seedSession(s: unknown) {
  await asyncStorage().setItem('hearthly.installed.v1', '1');
  keychainItems().set('com.hearthly.session', {
    password: JSON.stringify(s),
    options: {},
  });
}

/** The session stored in the Keychain/Keystore, or null. */
export function storedSession(): any {
  const it = keychainItems().get('com.hearthly.session');
  return it ? JSON.parse(it.password) : null;
}

/** The options the session was stored with (accessibility, storage type). */
export const storedSessionOptions = () =>
  keychainItems().get('com.hearthly.session')?.options;

/** A phone with nothing stored (a fresh install). */
export async function clearDevice() {
  await asyncStorage().clear();
  keychainItems().clear();
}
