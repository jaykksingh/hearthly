import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from './support/harness.js';
import { aalOf } from './support/memoryAuth.js';

const SIGN_IN = '/api/v1/admin/auth/sign-in';
const PASSWORD = 'Correct#Pass1';

describe('POST /admin/auth/sign-in', () => {
  it('returns an aal1 session, MFA state, staff role and landing; audits success', async () => {
    const { app, addUser, store } = createTestApp();
    const u = addUser({ email: 'priya@hearthly.in', staffRole: 'ops' });
    const res = await request(app)
      .post(SIGN_IN)
      .set('User-Agent', 'vitest')
      .send({ email: 'priya@hearthly.in', password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      session: {
        access_token: expect.any(String),
        refresh_token: expect.any(String),
        expires_at: '2026-11-12T11:00:00.000Z',
      },
      mfa: { enrolled: false },
      staff_role: 'ops',
      landing: '/dashboard',
    });
    expect(aalOf(res.body.data.session.access_token)).toBe('aal1');
    expect(store.audit).toHaveLength(1);
    expect(store.audit[0]).toMatchObject({
      actor_id: u.id,
      action: 'admin.sign_in.success',
      target_type: 'user',
      target_id: u.id,
      metadata: {
        email: 'priya@hearthly.in',
        staff_role: 'ops',
        mfa_enrolled: false,
        user_agent: 'vitest',
      },
    });
    expect(store.audit[0].ip).toBeTruthy();
  });

  it('reports an enrolled authenticator (verified factors only)', async () => {
    const { app, addUser, auth } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    auth.addFactor(u.id, 'unverified');
    let res = await request(app).post(SIGN_IN).send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(res.body.data.mfa).toEqual({ enrolled: false });
    auth.addFactor(u.id, 'verified');
    res = await request(app).post(SIGN_IN).send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(res.body.data.mfa).toEqual({ enrolled: true });
  });

  it.each([
    ['super_admin', '/dashboard'],
    ['ops', '/dashboard'],
    ['support', '/dashboard'],
    ['verification', '/verification'],
    ['finance', '/payments'],
  ] as const)('lands %s on %s', async (staffRole, landing) => {
    const { app, addUser } = createTestApp();
    addUser({ email: 'x@hearthly.in', staffRole });
    const res = await request(app)
      .post(SIGN_IN)
      .send({ email: 'x@hearthly.in', password: PASSWORD });
    expect(res.body.data).toMatchObject({ staff_role: staffRole, landing });
  });

  it('normalises the email (trim, lower case)', async () => {
    const { app, addUser } = createTestApp();
    addUser({ email: 'priya@hearthly.in' });
    const res = await request(app)
      .post(SIGN_IN)
      .send({ email: '  Priya@Hearthly.IN ', password: PASSWORD });
    expect(res.status).toBe(200);
  });

  it('validates the body with field errors', async () => {
    const { app } = createTestApp();
    const res = await request(app).post(SIGN_IN).send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(Object.keys(res.body.error.details)).toEqual(
      expect.arrayContaining(['email', 'password']),
    );
  });

  it('counts wrong passwords, then the fifth locks for 15 minutes; every attempt is audited on the account', async () => {
    const { app, addUser, store } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    const wrong = () =>
      request(app).post(SIGN_IN).send({ email: 'a@hearthly.in', password: 'nope' });

    for (const left of [4, 3, 2, 1]) {
      const res = await wrong();
      expect(res.status).toBe(401);
      expect(res.body.error).toMatchObject({
        code: 'INVALID_CREDENTIALS',
        details: { attempts_left: left },
      });
    }
    const fifth = await wrong();
    expect(fifth.status).toBe(423);
    expect(fifth.body.error).toMatchObject({
      code: 'ACCOUNT_LOCKED',
      details: { locked_until: '2026-11-12T10:15:00.000Z' },
    });
    expect(store.auditActions()).toEqual([
      ...Array(5).fill('admin.sign_in.failed'),
      'admin.sign_in.locked',
    ]);
    expect(store.audit.every((a) => a.actor_id === u.id && a.target_id === u.id)).toBe(true);
  });

  it('refuses even the right password while locked, without calling Supabase', async () => {
    const { app, addUser, store, auth, clock } = createTestApp();
    addUser({ email: 'a@hearthly.in' });
    for (let i = 0; i < 5; i++) {
      await request(app).post(SIGN_IN).send({ email: 'a@hearthly.in', password: 'nope' });
    }
    let signInCalls = 0;
    const real = auth.signInWithPassword.bind(auth);
    auth.signInWithPassword = async (e, p) => {
      signInCalls++;
      return real(e, p);
    };

    clock.advance(14 * 60_000);
    const blocked = await request(app)
      .post(SIGN_IN)
      .send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(blocked.status).toBe(423);
    expect(signInCalls).toBe(0);
    expect(store.audit.at(-1)).toMatchObject({
      action: 'admin.sign_in.locked',
      metadata: { blocked: true },
    });

    clock.advance(60_000 + 1);
    const after = await request(app)
      .post(SIGN_IN)
      .send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(after.status).toBe(200);
  });

  it('takes the lock state from the store only (one clock)', async () => {
    const { app, addUser, store } = createTestApp();
    addUser({ email: 'a@hearthly.in' });
    // The store says locked; the API must not second-guess it with its own clock.
    store.beginAttempt = async () => ({
      allowed: false,
      locked: true,
      locked_until: '2000-01-01T00:00:00.000Z',
      attempt_count: 5,
      attempts_left: 0,
    });
    const res = await request(app)
      .post(SIGN_IN)
      .send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(res.status).toBe(423);
    expect(res.body.error.details.locked_until).toBe('2000-01-01T00:00:00.000Z');
  });

  it('starts a fresh count after the lock expires, and a success resets it', async () => {
    const { app, addUser, clock } = createTestApp();
    addUser({ email: 'a@hearthly.in' });
    for (let i = 0; i < 5; i++) {
      await request(app).post(SIGN_IN).send({ email: 'a@hearthly.in', password: 'nope' });
    }
    clock.advance(15 * 60_000 + 1);
    let res = await request(app).post(SIGN_IN).send({ email: 'a@hearthly.in', password: 'nope' });
    expect(res.body.error.details.attempts_left).toBe(4);
    await request(app)
      .post(SIGN_IN)
      .send({ email: 'a@hearthly.in', password: PASSWORD })
      .expect(200);
    res = await request(app).post(SIGN_IN).send({ email: 'a@hearthly.in', password: 'nope' });
    expect(res.body.error.details.attempts_left).toBe(4);
  });

  it('unknown email: identical responses and lockout, but nothing in audit_logs and no email stored', async () => {
    const { app, store } = createTestApp();
    const wrong = () =>
      request(app).post(SIGN_IN).send({ email: 'Ghost@Hearthly.in', password: 'x' });
    for (const left of [4, 3, 2, 1]) {
      const res = await wrong();
      expect(res.status).toBe(401);
      expect(res.body.error).toMatchObject({
        code: 'INVALID_CREDENTIALS',
        details: { attempts_left: left },
      });
    }
    expect((await wrong()).body.error.code).toBe('ACCOUNT_LOCKED');
    expect((await wrong()).body.error.code).toBe('ACCOUNT_LOCKED');
    expect(store.audit).toEqual([]);
    const keys = [...store.attempts.keys()];
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^password:[0-9a-f]{64}$/);
    expect(keys.join()).not.toMatch(/ghost/i);
  });

  it('NOT_ADMIN for a customer or a staff-less admin; the session is revoked and audited', async () => {
    const { app, addUser, auth, store } = createTestApp();
    const customer = addUser({ email: 'c@x.in', role: 'customer' });
    addUser({ email: 'nostaff@x.in', role: 'admin', staffRole: null });
    for (const email of ['c@x.in', 'nostaff@x.in']) {
      const res = await request(app).post(SIGN_IN).send({ email, password: PASSWORD });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('NOT_ADMIN');
      expect(res.body.data).toBeUndefined();
    }
    expect(auth.revoked).toHaveLength(2);
    expect(store.audit[0]).toMatchObject({
      actor_id: customer.id,
      action: 'admin.sign_in.failed',
      metadata: { reason: 'not_admin' },
    });
  });

  it('fails closed when the audit entry cannot be written: 500, no session, session revoked', async () => {
    const { app, addUser, store, auth } = createTestApp();
    addUser({ email: 'a@hearthly.in' });
    store.failAudit = true;
    const res = await request(app)
      .post(SIGN_IN)
      .send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(res.status).toBe(500);
    expect(res.body.error).toEqual({ code: 'INTERNAL_SERVER_ERROR', message: expect.any(String) });
    expect(res.body.data).toBeUndefined();
    expect(auth.revoked).toHaveLength(1);
  });
});
