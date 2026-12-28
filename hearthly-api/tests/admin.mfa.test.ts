import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from './support/harness.js';
import { aalOf } from './support/memoryAuth.js';

const MFA = '/api/v1/admin/auth/mfa';

function setup(staffRole: 'ops' | 'finance' = 'ops') {
  const t = createTestApp();
  const u = t.addUser({ email: 'priya@hearthly.in', staffRole, fullName: 'Priya' });
  const aal1 = u.aal1();
  const as = (token = aal1) => ({ Authorization: `Bearer ${token}` });
  return { ...t, u, aal1, as };
}

describe('GET /admin/auth/mfa', () => {
  it('tells an aal1 admin whether an authenticator is set up', async () => {
    const { app, auth, u, as } = setup();
    expect((await request(app).get(MFA).set(as())).body.data).toEqual({ enrolled: false });
    auth.addFactor(u.id, 'unverified');
    expect((await request(app).get(MFA).set(as())).body.data).toEqual({ enrolled: false });
    auth.addFactor(u.id, 'verified');
    expect((await request(app).get(MFA).set(as())).body.data).toEqual({ enrolled: true });
  });

  it('needs an admin with a staff role', async () => {
    const { app, addUser } = setup();
    const customer = addUser({ email: 'c@x.in', role: 'customer' });
    const res = await request(app).get(MFA).set('Authorization', `Bearer ${customer.aal1()}`);
    expect(res.status).toBe(403);
    expect((await request(app).get(MFA)).status).toBe(401);
  });
});

describe('POST /admin/auth/mfa/enrol', () => {
  it('returns the QR code and key, and the same ones on every reload', async () => {
    const { app, auth, as } = setup();
    const first = await request(app).post(`${MFA}/enrol`).set(as());
    expect(first.status).toBe(200);
    expect(first.body.data).toEqual({
      factor_id: expect.any(String),
      qr_code: expect.stringMatching(/^data:image\/svg\+xml/),
      secret: 'SECRET1',
      expires_at: '2026-11-12T10:15:00.000Z',
    });
    for (let i = 0; i < 3; i++) {
      const again = await request(app).post(`${MFA}/enrol`).set(as());
      expect(again.body.data).toEqual(first.body.data);
    }
    expect(auth.enrolCalls).toBe(1);
  });

  it('creates one pending factor even for concurrent requests (double mount, two tabs)', async () => {
    const { app, auth, u, as } = setup();
    const results = await Promise.all(
      Array.from({ length: 4 }, () => request(app).post(`${MFA}/enrol`).set(as())),
    );
    const ids = new Set(results.map((r) => r.body.data?.factor_id));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(ids.size).toBe(1);
    expect(auth.enrolCalls).toBe(1);
    expect(await auth.listTotpFactors(u.id)).toHaveLength(1);
  });

  it('replaces an expired enrolment and removes its unverified factor', async () => {
    const { app, auth, u, as, clock } = setup();
    const first = await request(app).post(`${MFA}/enrol`).set(as());
    clock.advance(15 * 60_000 + 1);
    const second = await request(app).post(`${MFA}/enrol`).set(as());
    expect(second.body.data.factor_id).not.toBe(first.body.data.factor_id);
    const factors = await auth.listTotpFactors(u.id);
    expect(factors.map((f) => f.id)).toEqual([second.body.data.factor_id]);
  });

  it('409 when an authenticator is already set up', async () => {
    const { app, auth, u, as } = setup();
    auth.addFactor(u.id, 'verified');
    const res = await request(app).post(`${MFA}/enrol`).set(as());
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MFA_ALREADY_ENROLLED');
  });
});

describe('POST /admin/auth/mfa/verify', () => {
  it('first sign-in: completes enrolment, audits it, returns the aal2 session and landing', async () => {
    const { app, auth, store, u, as, codeFor } = setup('finance');
    await request(app).post(`${MFA}/enrol`).set(as());
    const res = await request(app)
      .post(`${MFA}/verify`)
      .set(as())
      .send({ code: codeFor(u.id) });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      session: {
        access_token: expect.any(String),
        refresh_token: expect.any(String),
        expires_at: expect.any(String),
      },
      staff_role: 'finance',
      landing: '/payments',
    });
    expect(aalOf(res.body.data.session.access_token)).toBe('aal2');
    expect(store.auditActions()).toEqual(['admin.mfa_enrolled']);
    expect(store.audit[0]).toMatchObject({ actor_id: u.id, target_id: u.id });
    expect(store.enrolments.has(u.id)).toBe(false);
    expect((await auth.listTotpFactors(u.id))[0].status).toBe('verified');

    // The aal2 session opens the admin routes.
    const me = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', `Bearer ${res.body.data.session.access_token}`);
    expect(me.status).toBe(200);
  });

  it('later sign-ins: verifies against the enrolled authenticator and audits mfa_verified', async () => {
    const { app, auth, store, u, as } = setup();
    const factor = auth.addFactor(u.id, 'verified');
    const res = await request(app).post(`${MFA}/verify`).set(as()).send({ code: factor.code });
    expect(res.status).toBe(200);
    expect(store.auditActions()).toEqual(['admin.mfa_verified']);
  });

  it('wrong codes count down, audit each failure, and the fifth locks for 15 minutes', async () => {
    const { app, auth, store, u, as, clock } = setup();
    const factor = auth.addFactor(u.id, 'verified');
    for (const left of [4, 3, 2, 1]) {
      const res = await request(app).post(`${MFA}/verify`).set(as()).send({ code: '000000' });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({
        code: 'MFA_INVALID_CODE',
        details: { attempts_left: left },
      });
    }
    const fifth = await request(app).post(`${MFA}/verify`).set(as()).send({ code: '000000' });
    expect(fifth.status).toBe(423);
    expect(fifth.body.error).toMatchObject({
      code: 'MFA_LOCKED',
      details: { locked_until: '2026-11-12T10:15:00.000Z' },
    });

    // Even the right code is refused while locked.
    const right = await request(app).post(`${MFA}/verify`).set(as()).send({ code: factor.code });
    expect(right.status).toBe(423);
    expect(store.auditActions()).toEqual([
      ...Array(5).fill('admin.mfa_failed'),
      'admin.mfa_locked',
      'admin.mfa_locked',
    ]);

    clock.advance(15 * 60_000 + 1);
    expect(
      (await request(app).post(`${MFA}/verify`).set(as()).send({ code: factor.code })).status,
    ).toBe(200);
  });

  it('audit failure stops the user: 500, no session in the response, the aal2 session is revoked', async () => {
    const { app, auth, store, u, as } = setup();
    const factor = auth.addFactor(u.id, 'verified');
    store.failAudit = true;
    const res = await request(app).post(`${MFA}/verify`).set(as()).send({ code: factor.code });
    expect(res.status).toBe(500);
    expect(res.body.data).toBeUndefined();
    expect(auth.revoked).toHaveLength(1);
    expect(auth.isActive(auth.revoked[0])).toBe(false);
    expect(aalOf(auth.revoked[0])).toBe('aal2');
  });

  it('a wrong code that cannot be audited is a 500 too', async () => {
    const { app, auth, store, u, as } = setup();
    auth.addFactor(u.id, 'verified');
    store.failAudit = true;
    const res = await request(app).post(`${MFA}/verify`).set(as()).send({ code: '000000' });
    expect(res.status).toBe(500);
  });

  it('409 MFA_NOT_ENROLLED without an authenticator or pending enrolment', async () => {
    const { app, as } = setup();
    const res = await request(app).post(`${MFA}/verify`).set(as()).send({ code: '123456' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MFA_NOT_ENROLLED');
  });

  it('validates the code and reports Supabase rate limits without counting them', async () => {
    const { app, auth, u, as } = setup();
    auth.addFactor(u.id, 'verified');
    const bad = await request(app).post(`${MFA}/verify`).set(as()).send({ code: '12ab' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_FAILED');
    auth.rateLimitNextVerify = true;
    const limited = await request(app).post(`${MFA}/verify`).set(as()).send({ code: '000000' });
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('MFA_RATE_LIMITED');
    const next = await request(app).post(`${MFA}/verify`).set(as()).send({ code: '000000' });
    expect(next.body.error.details.attempts_left).toBe(4);
  });
});

describe('POST /admin/auth/refresh', () => {
  it('rotates the session and keeps the aal', async () => {
    const { app, auth, u, as } = setup();
    const factor = auth.addFactor(u.id, 'verified');
    const verified = await request(app).post(`${MFA}/verify`).set(as()).send({ code: factor.code });
    const refresh_token = verified.body.data.session.refresh_token;
    const res = await request(app).post('/api/v1/admin/auth/refresh').send({ refresh_token });
    expect(res.status).toBe(200);
    expect(aalOf(res.body.data.session.access_token)).toBe('aal2');
    // Rotation: the old refresh token is spent.
    const reused = await request(app).post('/api/v1/admin/auth/refresh').send({ refresh_token });
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('UNAUTHORIZED');
  });

  it('refuses someone whose staff role was removed, and revokes the new session', async () => {
    const { app, auth, store, u } = setup();
    const signedIn = await request(app)
      .post('/api/v1/admin/auth/sign-in')
      .send({ email: 'priya@hearthly.in', password: 'Correct#Pass1' });
    store.staff.delete(u.id);
    const res = await request(app)
      .post('/api/v1/admin/auth/refresh')
      .send({ refresh_token: signedIn.body.data.session.refresh_token });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NOT_ADMIN');
    expect(auth.revoked).toHaveLength(1);
  });
});

describe('POST /admin/auth/sign-out', () => {
  it('audits and revokes the session', async () => {
    const { app, auth, store, u } = setup();
    const token = u.aal2();
    const res = await request(app)
      .post('/api/v1/admin/auth/sign-out')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(204);
    expect(store.auditActions()).toEqual(['admin.sign_out']);
    expect(auth.isActive(token)).toBe(false);
    expect(
      (await request(app).get('/api/v1/admin/me').set('Authorization', `Bearer ${token}`)).status,
    ).toBe(401);
  });

  it('works for someone whose admin access was removed', async () => {
    const { app, auth, store, u } = setup();
    const token = u.aal2();
    store.staff.delete(u.id);
    expect(
      (await request(app).get('/api/v1/admin/me').set('Authorization', `Bearer ${token}`)).status,
    ).toBe(403);
    const res = await request(app)
      .post('/api/v1/admin/auth/sign-out')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(204);
    expect(auth.isActive(token)).toBe(false);
  });

  it('still signs out when the audit write fails (never keeps someone signed in)', async () => {
    const { app, auth, store, u } = setup();
    const token = u.aal2();
    store.failAudit = true;
    const res = await request(app)
      .post('/api/v1/admin/auth/sign-out')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(204);
    expect(auth.isActive(token)).toBe(false);
  });
});

describe('removed endpoints', () => {
  it('clients can no longer report audit events themselves', async () => {
    const { app, u } = setup();
    const res = await request(app)
      .post('/api/v1/admin/auth/events')
      .set('Authorization', `Bearer ${u.aal2()}`)
      .send({ event: 'mfa_verified' });
    expect(res.status).toBe(404);
  });
});
