/**
 * Integration suite: the real app against the local Supabase stack (migrations + seed).
 * Run with `npx supabase start` then `INTEGRATION=1 npm test`. Each test creates its own
 * throwaway users so the seeded admin's lockout and TOTP state are never touched.
 *
 * SUPABASE_ANON_KEY is used only to prove what the public key can NOT do: nothing in the app
 * uses it.
 */
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createClient } from '@supabase/supabase-js';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { pepperPassword } from '../../src/auth/passwords.js';
import { SupabaseAuthGateway } from '../../src/auth/supabaseGateway.js';
import { SupabaseStore } from '../../src/data/supabaseStore.js';
import type { StaffRole } from '../../src/data/types.js';
import { silentLogger } from '../../src/http/logger.js';
import { createStubProviders } from '../../src/providers/stub.js';
import { totp } from '../support/totp.js';

const url = process.env.SUPABASE_URL!;
const anonKey = process.env.SUPABASE_ANON_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

const service = createClient(url, serviceKey, noSession);
const FORWARDING_SECRET = 'integration-forwarding-secret-0123';
// The same pepper as the local API (.env), so the seeded admin keeps working in the console.
const PEPPER = process.env.PASSWORD_PEPPER || 'dev-only-password-pepper-change-me-0123456789';
const app = createApp({
  store: new SupabaseStore(service),
  auth: new SupabaseAuthGateway(url, serviceKey, service),
  providers: createStubProviders(silentLogger),
  logger: silentLogger,
  now: () => new Date(),
  sessionMaxMs: 12 * 3_600_000,
  forwardingSecret: FORWARDING_SECRET,
  passwordPepper: PEPPER,
  legacyPasswordFallback: true,
  sessionEventsCheckMs: 200,
  adminAppUrl: 'http://localhost:3000',
  corsOrigins: [],
  trustProxy: false,
  jsonBodyLimit: '100kb',
});

let ipCounter = 0;
/** A distinct client IP per request, forwarded like the admin console does. */
const client = () => ({
  'X-Client-Forwarding-Secret': FORWARDING_SECRET,
  'X-Client-Ip': `198.51.100.${(ipCounter++ % 250) + 1}`,
  'X-Client-User-Agent': 'integration-test',
});

const created: string[] = [];
const PASSWORD = 'Integration#Pass1';

/**
 * A throwaway user. The password is stored peppered, as hearthly-api stores it; `legacy`
 * stores it plain (set in the Supabase dashboard, or before peppering).
 */
async function createStaff(
  staffRole: StaffRole | null,
  role: 'admin' | 'customer' = 'admin',
  opts: { legacy?: boolean } = {},
) {
  const email = `it-${randomUUID().slice(0, 8)}@hearthly.test`;
  const { data, error } = await service.auth.admin.createUser({
    email,
    password: opts.legacy ? PASSWORD : pepperPassword(PEPPER, PASSWORD),
    email_confirm: true,
    user_metadata: { full_name: 'Integration Tester', role: 'admin' }, // trigger must ignore "admin"
  });
  if (error) throw error;
  const id = data.user.id;
  created.push(id);
  const { data: profile } = await service.from('profiles').select('role').eq('id', id).single();
  expect(profile?.role).toBe('customer'); // signup trigger never grants admin
  if (role === 'admin') {
    await service.from('profiles').update({ role: 'admin' }).eq('id', id).throwOnError();
    if (staffRole) {
      await service
        .from('staff_members')
        .insert({ user_id: id, staff_role: staffRole })
        .throwOnError();
    }
  }
  return { id, email };
}

async function signInApi(email: string, password = PASSWORD) {
  return request(app).post('/api/v1/admin/auth/sign-in').set(client()).send({ email, password });
}

/** Signs in and passes the two-step step through the API, like the admin console does. */
async function aal2Session(email: string) {
  const res = await signInApi(email);
  expect(res.status).toBe(200);
  const aal1 = res.body.data.session.access_token as string;
  const auth = { Authorization: `Bearer ${aal1}` };
  const enrol = await request(app).post('/api/v1/admin/auth/mfa/enrol').set(auth);
  expect(enrol.status).toBe(200);
  // A reload gets the same enrolment (no second pending factor).
  const again = await request(app).post('/api/v1/admin/auth/mfa/enrol').set(auth);
  expect(again.body.data.factor_id).toBe(enrol.body.data.factor_id);
  const verified = await request(app)
    .post('/api/v1/admin/auth/mfa/verify')
    .set(auth)
    .set(client())
    .send({ code: totp(enrol.body.data.secret) });
  expect(verified.status).toBe(200);
  return {
    aal1,
    aal2: verified.body.data.session.access_token as string,
    refresh: verified.body.data.session.refresh_token as string,
    factorId: enrol.body.data.factor_id as string,
    secret: enrol.body.data.secret as string,
  };
}

async function auditFor(userId: string) {
  const { data } = await service
    .from('audit_logs')
    .select('action, actor_id, metadata, ip')
    .eq('target_id', userId)
    .order('created_at', { ascending: true });
  return data ?? [];
}

beforeAll(() => {
  if (!url || !anonKey || !serviceKey) {
    throw new Error(
      'Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_ANON_KEY in .env (the anon key is ANON_KEY from `npx supabase status -o env`).',
    );
  }
});

afterAll(async () => {
  for (const id of created) await service.auth.admin.deleteUser(id);
});

describe('integration: local Supabase', () => {
  it('health', async () => {
    await request(app).get('/api/v1/health').expect(200);
  });

  it('the seeded super admin can sign in', async () => {
    const res = await signInApi('admin@hearthly.local', 'Hearthly#Admin1');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ staff_role: 'super_admin', landing: '/dashboard' });
    expect(Date.parse(res.body.data.session.expires_at)).toBeGreaterThan(Date.now());
  });

  it('first sign-in is not enrolled; aal1 gets MFA_REQUIRED; TOTP through the API gives aal2', async () => {
    const u = await createStaff('finance');
    const first = await signInApi(u.email);
    expect(first.body.data).toMatchObject({
      mfa: { enrolled: false },
      staff_role: 'finance',
      landing: '/payments',
    });

    const { aal1, aal2, refresh } = await aal2Session(u.email);
    const blocked = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', `Bearer ${aal1}`);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('MFA_REQUIRED');

    const me = await request(app).get('/api/v1/admin/me').set('Authorization', `Bearer ${aal2}`);
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({
      staff_role: 'finance',
      landing: '/payments',
      profile: { id: u.id },
    });

    const refreshed = await request(app)
      .post('/api/v1/admin/auth/refresh')
      .send({ refresh_token: refresh });
    expect(refreshed.status).toBe(200);
    const meAgain = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', `Bearer ${refreshed.body.data.session.access_token}`);
    expect(meAgain.status).toBe(200); // refresh keeps aal2

    const again = await signInApi(u.email);
    expect(again.body.data.mfa).toEqual({ enrolled: true });
    expect((await auditFor(u.id)).map((a) => a.action)).toEqual([
      'admin.sign_in.success',
      'admin.sign_in.success',
      'admin.mfa_enrolled',
      'admin.sign_in.success',
    ]);
  });

  it('a wrong two-step code is counted and audited', async () => {
    const u = await createStaff('ops');
    const { secret } = await aal2Session(u.email);
    const res = await signInApi(u.email);
    const auth = { Authorization: `Bearer ${res.body.data.session.access_token}` };
    const wrongCode = totp(secret) === '000000' ? '111111' : '000000';
    const wrong = await request(app)
      .post('/api/v1/admin/auth/mfa/verify')
      .set(auth)
      .send({ code: wrongCode });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error).toMatchObject({
      code: 'MFA_INVALID_CODE',
      details: { attempts_left: 4 },
    });
    expect((await auditFor(u.id)).map((a) => a.action)).toContain('admin.mfa_failed');
  });

  it('five wrong passwords lock the account; every attempt is audited on the account', async () => {
    const u = await createStaff('ops');
    for (const left of [4, 3, 2, 1]) {
      const res = await signInApi(u.email, 'wrong-password');
      expect(res.status).toBe(401);
      expect(res.body.error.details.attempts_left).toBe(left);
    }
    const fifth = await signInApi(u.email, 'wrong-password');
    expect(fifth.status).toBe(423);
    expect(Date.parse(fifth.body.error.details.locked_until) - Date.now()).toBeGreaterThan(
      14 * 60_000,
    );
    const locked = await signInApi(u.email); // right password, still locked
    expect(locked.status).toBe(423);

    const rows = await auditFor(u.id);
    // The client IP and agent forwarded by the caller are what gets recorded.
    expect(rows[0]).toMatchObject({
      ip: expect.stringMatching(/^198\.51\.100\./),
      metadata: expect.objectContaining({ user_agent: 'integration-test' }),
    });
    const actions = rows.map((a) => a.action);
    expect(actions).toEqual([
      ...Array(5).fill('admin.sign_in.failed'),
      'admin.sign_in.locked',
      'admin.sign_in.locked',
    ]);
  });

  it('an unregistered email is never written to audit_logs or stored in clear', async () => {
    const ghost = `ghost-${randomUUID().slice(0, 8)}@hearthly.test`;
    const res = await signInApi(ghost, 'whatever');
    expect(res.status).toBe(401);
    const { data: rows } = await service
      .from('audit_logs')
      .select('id')
      .contains('metadata', { email: ghost });
    expect(rows).toEqual([]);
    const { data: attempts } = await service
      .from('auth_attempts')
      .select('key')
      .ilike('key', `%${ghost}%`);
    expect(attempts).toEqual([]);
  });

  it('a non-admin with the right password gets NOT_ADMIN', async () => {
    const u = await createStaff(null, 'customer');
    const res = await signInApi(u.email);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NOT_ADMIN');
  });

  it('super admin lists staff and resets a lost authenticator', async () => {
    const boss = await createStaff('super_admin');
    const lost = await createStaff('verification');
    const { aal2 } = await aal2Session(boss.email);
    await aal2Session(lost.email);

    const list = await request(app)
      .get('/api/v1/admin/staff')
      .set('Authorization', `Bearer ${aal2}`);
    expect(list.status).toBe(200);
    expect(list.body.data.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          user_id: lost.id,
          staff_role: 'verification',
          mfa_enrolled: true,
        }),
      ]),
    );

    await request(app)
      .post(`/api/v1/admin/staff/${lost.id}/mfa-reset`)
      .set('Authorization', `Bearer ${aal2}`)
      .expect(204);
    const { data: leftover } = await service
      .from('admin_mfa_enrolments')
      .select('user_id')
      .eq('user_id', lost.id);
    expect(leftover).toEqual([]);
    const after = await signInApi(lost.email);
    expect(after.body.data.mfa).toEqual({ enrolled: false });

    const { data: audit } = await service
      .from('audit_logs')
      .select('action, actor_id, target_id')
      .eq('action', 'admin.staff.mfa_reset')
      .eq('target_id', lost.id);
    expect(audit).toEqual([
      { action: 'admin.staff.mfa_reset', actor_id: boss.id, target_id: lost.id },
    ]);
  });

  it('a removed staff member gets 403, can still sign out, and cannot refresh', async () => {
    const u = await createStaff('support');
    const { aal2, refresh } = await aal2Session(u.email);
    await service.from('staff_members').delete().eq('user_id', u.id).throwOnError();
    const me = await request(app).get('/api/v1/admin/me').set('Authorization', `Bearer ${aal2}`);
    expect(me.status).toBe(403);
    // What the admin console does next: sign out (allowed without admin access).
    await request(app)
      .post('/api/v1/admin/auth/sign-out')
      .set('Authorization', `Bearer ${aal2}`)
      .expect(204);
    const refreshed = await request(app)
      .post('/api/v1/admin/auth/refresh')
      .send({ refresh_token: refresh });
    expect(refreshed.status).not.toBe(200);
    expect((await auditFor(u.id)).map((a) => a.action)).toContain('admin.sign_out');
  });

  it('refresh refuses a staff member removed after sign-in', async () => {
    const u = await createStaff('support');
    const { refresh } = await aal2Session(u.email);
    await service.from('staff_members').delete().eq('user_id', u.id).throwOnError();
    const refreshed = await request(app)
      .post('/api/v1/admin/auth/refresh')
      .send({ refresh_token: refresh });
    expect(refreshed.status).toBe(403);
    expect(refreshed.body.error.code).toBe('NOT_ADMIN');
  });

  it('parallel wrong passwords cannot get past the lockout', async () => {
    const u = await createStaff('ops');
    const results = await Promise.all(
      Array.from({ length: 12 }, () => signInApi(u.email, 'wrong-password')),
    );
    const reachedSupabase = results.filter((r) => r.status === 401).length + 1; // + the locking one
    expect(results.filter((r) => r.status === 401).length).toBeLessThanOrEqual(4);
    expect(results.every((r) => r.status === 401 || r.status === 423)).toBe(true);
    expect(reachedSupabase).toBeLessThanOrEqual(5);
    expect((await signInApi(u.email)).status).toBe(423);
  });

  it('the same two-step code twice gets MFA_CODE_USED, not a 500', async () => {
    const u = await createStaff('ops');
    const { secret } = await aal2Session(u.email);
    const res = await signInApi(u.email);
    const auth = { Authorization: `Bearer ${res.body.data.session.access_token}` };
    const code = totp(secret);
    const first = await request(app)
      .post('/api/v1/admin/auth/mfa/verify')
      .set(auth)
      .set(client())
      .send({ code });
    // aal2Session already used the current code for this account, so this is a reuse too.
    expect([200, 400]).toContain(first.status);
    const second = await request(app)
      .post('/api/v1/admin/auth/mfa/verify')
      .set(auth)
      .set(client())
      .send({ code });
    expect(second.status).toBe(400);
    expect(second.body.error.code).toBe('MFA_CODE_USED');
  });

  it('the same two-step code sent in parallel is accepted once, never a 503', async () => {
    const u = await createStaff('ops');
    const res = await signInApi(u.email);
    const auth = { Authorization: `Bearer ${res.body.data.session.access_token}` };
    const enrol = await request(app).post('/api/v1/admin/auth/mfa/enrol').set(auth);
    const code = totp(enrol.body.data.secret);
    const results = await Promise.all(
      Array.from({ length: 3 }, () =>
        request(app).post('/api/v1/admin/auth/mfa/verify').set(auth).set(client()).send({ code }),
      ),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status !== 200).map((r) => r.body.error.code)).toEqual([
      'MFA_CODE_USED',
      'MFA_CODE_USED',
    ]);
  });

  it('MFA reset signs the person out: their tokens and refresh token stop working', async () => {
    const boss = await createStaff('super_admin');
    const lost = await createStaff('ops');
    const { aal2 } = await aal2Session(boss.email);
    const victim = await aal2Session(lost.email);
    await new Promise((r) => setTimeout(r, 1100)); // sessions are compared at second precision
    await request(app)
      .post(`/api/v1/admin/staff/${lost.id}/mfa-reset`)
      .set('Authorization', `Bearer ${aal2}`)
      .set(client())
      .expect(204);
    const me = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', `Bearer ${victim.aal2}`);
    expect(me.status).toBe(401);
    expect(me.body.error.details).toMatchObject({
      reason: 'session_revoked',
      revoked_because: 'mfa_reset',
    });
    const { data: trail } = await service
      .from('audit_logs')
      .select('action')
      .eq('target_id', lost.id)
      .in('action', ['admin.staff.mfa_reset', 'admin.staff.mfa_factors_removed', 'admin.sign_out'])
      .order('created_at', { ascending: true });
    expect(trail?.map((t) => t.action)).toEqual([
      'admin.staff.mfa_reset',
      'admin.staff.mfa_factors_removed',
      'admin.sign_out',
    ]);
    const self = await request(app)
      .post(`/api/v1/admin/staff/${boss.id}/mfa-reset`)
      .set('Authorization', `Bearer ${aal2}`)
      .set(client());
    expect(self.status).toBe(403);
    const refreshed = await request(app)
      .post('/api/v1/admin/auth/refresh')
      .send({ refresh_token: victim.refresh });
    expect(refreshed.status).not.toBe(200);
    const { data: sessions } = await service.rpc('staff_directory');
    expect(sessions.find((s: { user_id: string }) => s.user_id === lost.id).mfa_enrolled).toBe(
      false,
    );
  });

  it('a forged, malformed client IP never breaks the audit insert (inet column)', async () => {
    const u = await createStaff('ops');
    const res = await request(app)
      .post('/api/v1/admin/auth/sign-in')
      .set({ ...client(), 'X-Client-Ip': '999.1.1.1' })
      .send({ email: u.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
    const rows = await auditFor(u.id);
    expect(rows[0].ip).toBeNull();
  });

  it('audit_logs is append-only, even for the service role', async () => {
    const { error: updateErr } = await service
      .from('audit_logs')
      .update({ action: 'tampered' })
      .neq('action', '');
    expect(updateErr).not.toBeNull();
    const { error: deleteErr } = await service.from('audit_logs').delete().neq('action', '');
    expect(deleteErr).not.toBeNull();
  });
});

describe('integration: the public anon key cannot be used to get around the API', () => {
  const anon = () => createClient(url, anonKey, noSession);

  it('reads nothing and calls no database function', async () => {
    for (const table of [
      'profiles',
      'staff_members',
      'audit_logs',
      'settings',
      'auth_attempts',
      'rate_limits',
      'mfa_used_codes',
      'admin_mfa_enrolments',
    ]) {
      const { data, error } = await anon().from(table).select('*').limit(1);
      expect({ table, error: error?.code, data }).toEqual({ table, error: '42501', data: null });
    }
    const calls: [string, Record<string, unknown>][] = [
      ['begin_auth_attempt', { p_key: 'password:x' }],
      ['refund_auth_attempt', { p_key: 'password:x' }],
      ['clear_auth_attempts', { p_key: 'password:x' }],
      ['record_auth_failure', { p_key: 'password:x' }],
      ['hit_rate_limit', { p_key: 'signin-ip:1.2.3.4', p_limit: 1, p_window_seconds: 1 }],
      [
        'refund_rate_limit',
        { p_key: 'signin-ip:1.2.3.4', p_window_start: new Date().toISOString() },
      ],
      ['check_password', { p_email: 'admin@hearthly.local', p_candidates: ['x'] }],
      ['user_id_by_email', { p_email: 'admin@hearthly.local' }],
      ['revoke_user_sessions', { p_user_id: randomUUID(), p_reason: 'x' }],
      ['staff_directory', {}],
      ['is_admin', {}],
    ];
    for (const [fn, args] of calls) {
      const { error } = await anon().rpc(fn, args);
      expect({ fn, code: error?.code }).toEqual({ fn, code: '42501' });
    }
  });

  it('cannot create accounts (sign-ups are off)', async () => {
    const { data, error } = await anon().auth.signUp({
      email: `it-signup-${randomUUID().slice(0, 8)}@hearthly.test`,
      password: 'Signup#Pass1',
    });
    expect(error).not.toBeNull();
    expect(data.user).toBeNull();
  });

  it('the real password tried against Supabase directly never works (only through the API)', async () => {
    const u = await createStaff('ops');
    const direct = await anon().auth.signInWithPassword({ email: u.email, password: PASSWORD });
    expect(direct.error).not.toBeNull();
    expect(direct.data.session).toBeNull();
    expect((await signInApi(u.email)).status).toBe(200);
  });

  it('a password stored plain is peppered on its first sign-in through the API', async () => {
    const u = await createStaff('ops', 'admin', { legacy: true });
    const before = await anon().auth.signInWithPassword({ email: u.email, password: PASSWORD });
    expect(before.error).toBeNull(); // the old, unsafe state
    const res = await signInApi(u.email);
    expect(res.status).toBe(200);
    // The session handed out survives the re-store: the authenticator set-up works with it.
    const enrol = await request(app)
      .post('/api/v1/admin/auth/mfa/enrol')
      .set('Authorization', `Bearer ${res.body.data.session.access_token}`);
    expect(enrol.status).toBe(200);
    const after = await anon().auth.signInWithPassword({ email: u.email, password: PASSWORD });
    expect(after.error).not.toBeNull();
    expect((await signInApi(u.email)).status).toBe(200);
    const rows = await auditFor(u.id);
    expect(rows.find((r) => r.action === 'admin.sign_in.success')?.metadata).toMatchObject({
      password_peppered: true,
    });
  });

  it("a signed-in user's own token with the anon key reads nothing either", async () => {
    const u = await createStaff('ops');
    const res = await signInApi(u.email);
    const asUser = createClient(url, anonKey, {
      ...noSession,
      global: { headers: { Authorization: `Bearer ${res.body.data.session.access_token}` } },
    });
    const { error } = await asUser.from('profiles').select('id').eq('id', u.id);
    expect(error?.code).toBe('42501');
    const { error: updateErr } = await asUser
      .from('profiles')
      .update({ full_name: 'Changed directly' })
      .eq('id', u.id);
    expect(updateErr?.code).toBe('42501');
  });
});

describe('integration: per-client-IP limits in the real database', () => {
  it('a burst of 40 wrong passwords from one IP: exactly 20 are checked, the rest get 429', async () => {
    // A fresh IPv6 /64 per run, so a second run within 15 minutes starts clean.
    const hex = () => Math.floor(Math.random() * 0xffff).toString(16);
    const ip = `2001:db8:${hex()}:${hex()}::1`;
    const results = await Promise.all(
      Array.from({ length: 40 }, (_, i) =>
        request(app)
          .post('/api/v1/admin/auth/sign-in')
          .set({ ...client(), 'X-Client-Ip': ip })
          .send({ email: `burst-${i}-${randomUUID().slice(0, 6)}@hearthly.test`, password: 'x' }),
      ),
    );
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 401)).toHaveLength(20);
    // 30 get an attempt slot (10 do not); of those, 20 get a failure slot (10 do not). Which
    // request hits which limit depends on timing, so only the totals are fixed.
    const blocked = results.filter((r) => r.status === 429);
    const by = (counts: string) => blocked.filter((r) => r.body.error.details.counts === counts);
    expect(by('attempts')).toHaveLength(10);
    expect(by('failures')).toHaveLength(10);
    expect(by('attempts')[0].body.error.details).toMatchObject({ limit: 30 });
    expect(by('failures')[0].body.error.details).toMatchObject({ limit: 20 });
    expect(blocked.every((r) => Number(r.headers['retry-after']) > 0)).toBe(true);
  });
});

describe('integration: signing out ends every session, and open consoles hear about it', () => {
  it('sign-out on one device: the other device gets `ended` on its event stream and 401s', async () => {
    const u = await createStaff('ops');
    const laptop = await aal2Session(u.email);
    const phone = await signInApi(u.email);
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    try {
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const res = await fetch(`${base}/api/v1/admin/auth/session/events`, {
        headers: { Authorization: `Bearer ${laptop.aal2}` },
      });
      expect(res.status).toBe(200);
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let text = '';
      const read = async (until: string) => {
        while (!text.includes(until)) {
          const { value, done } = await reader.read();
          if (done) break;
          text += decoder.decode(value, { stream: true });
        }
      };
      await read('event: ready');
      await request(app)
        .post('/api/v1/admin/auth/sign-out')
        .set('Authorization', `Bearer ${phone.body.data.session.access_token}`)
        .expect(204);
      await read('event: ended');
      expect(text).toContain('"revoked_because":"signed_out"');
      await reader.cancel();
    } finally {
      server.closeAllConnections();
      server.close();
    }
    const me = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', `Bearer ${laptop.aal2}`);
    expect(me.status).toBe(401);
    expect(me.body.error.details).toMatchObject({ revoked_because: 'signed_out' });
    const refreshed = await request(app)
      .post('/api/v1/admin/auth/refresh')
      .send({ refresh_token: laptop.refresh });
    expect(refreshed.status).not.toBe(200);
  });
});

describe('integration: mobile session upkeep goes through the API', () => {
  it('POST /auth/refresh renews a customer session; POST /auth/sign-out ends it', async () => {
    const u = await createStaff(null, 'customer');
    const gateway = new SupabaseAuthGateway(url, serviceKey, service);
    const signedIn = await gateway.signInWithPassword(u.email, pepperPassword(PEPPER, PASSWORD));
    if (!signedIn.ok) throw new Error('could not sign the test customer in');
    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refresh_token: signedIn.session.refresh_token });
    expect(refreshed.status).toBe(200);
    const token = refreshed.body.data.session.access_token as string;
    await request(app)
      .post('/api/v1/auth/sign-out')
      .set('Authorization', `Bearer ${token}`)
      .expect(204);
    const again = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refresh_token: refreshed.body.data.session.refresh_token });
    expect(again.status).toBe(401);
  });
});
