import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { FORWARDING_SECRET, createTestApp } from './support/harness.js';

const SIGN_IN = '/api/v1/admin/auth/sign-in';
const MFA = '/api/v1/admin/auth/mfa';
const PASSWORD = 'Correct#Pass1';
const forwarded = (ip: string, ua = 'Firefox/1') => ({
  'X-Client-Forwarding-Secret': FORWARDING_SECRET,
  'X-Client-Ip': ip,
  'X-Client-User-Agent': ua,
});

describe('parallel attempts cannot bypass the lockout', () => {
  it('20 wrong passwords at once: at most 5 are checked, none reaches Supabase, the account locks', async () => {
    const { app, addUser, auth, store } = createTestApp();
    addUser({ email: 'a@hearthly.in' });
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        request(app)
          .post(SIGN_IN)
          .set(forwarded(`10.0.0.${i + 1}`))
          .send({ email: 'a@hearthly.in', password: 'nope' }),
      ),
    );
    expect(store.calls.get('checkPassword')).toBe(5);
    expect(auth.signInCalls).toBe(0); // wrong passwords are answered by the database check
    expect(results.filter((r) => r.status === 423)).toHaveLength(
      results.length - results.filter((r) => r.status === 401).length,
    );
    expect(results.filter((r) => r.status === 401).length).toBeLessThanOrEqual(4);
    // Locked now, even for the right password.
    const right = await request(app)
      .post(SIGN_IN)
      .send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(right.status).toBe(423);
  });

  it('20 wrong codes at once: at most 5 are checked, then two-step locks', async () => {
    const { app, addUser, auth } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    const factor = auth.addFactor(u.id, 'verified');
    let checked = 0;
    const verify = auth.verifyTotp.bind(auth);
    auth.verifyTotp = async (...args) => {
      checked++;
      await new Promise((r) => setTimeout(r, 20));
      return verify(...args);
    };
    const token = u.aal1();
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        request(app)
          .post(`${MFA}/verify`)
          .set('Authorization', `Bearer ${token}`)
          .send({ code: String(100000 + i) }),
      ),
    );
    expect(checked).toBe(5);
    expect(results.every((r) => [400, 423].includes(r.status))).toBe(true);
    const right = await request(app)
      .post(`${MFA}/verify`)
      .set('Authorization', `Bearer ${token}`)
      .send({ code: factor.code });
    expect(right.status).toBe(423);
  });
});

describe('rate limits (Supabase limits per IP; the API applies them per client IP)', () => {
  it("passes Supabase Auth's 429 on as 429 with Retry-After, without counting the attempt", async () => {
    const { app, addUser, auth } = createTestApp();
    addUser({ email: 'a@hearthly.in' });
    auth.rateLimitNextSignIn = true;
    // Only a right password reaches Supabase Auth now.
    const limited = await request(app)
      .post(SIGN_IN)
      .send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(limited.status).toBe(429);
    expect(limited.body.error).toMatchObject({
      code: 'RATE_LIMITED',
      details: { retry_after_s: 42 },
    });
    expect(limited.headers['retry-after']).toBe('42');
    const next = await request(app)
      .post(SIGN_IN)
      .send({ email: 'a@hearthly.in', password: 'nope' });
    expect(next.body.error.details.attempts_left).toBe(4); // the 429 was not counted
  });

  it('30 sign-in attempts per 5 minutes per client IP, whatever the outcome; other IPs unaffected', async () => {
    const { app, addUser, clock } = createTestApp();
    addUser({ email: 'real@hearthly.in' });
    for (let i = 0; i < 30; i++) {
      const ok = await request(app)
        .post(SIGN_IN)
        .set(forwarded('203.0.113.9'))
        .send({ email: 'real@hearthly.in', password: PASSWORD });
      expect(ok.status).toBe(200);
    }
    const blocked = await request(app)
      .post(SIGN_IN)
      .set(forwarded('203.0.113.9'))
      .send({ email: 'real@hearthly.in', password: PASSWORD });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatchObject({
      code: 'RATE_LIMITED',
      details: { limit: 30, window_s: 300, counts: 'attempts' },
    });
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    const other = await request(app)
      .post(SIGN_IN)
      .set(forwarded('198.51.100.7'))
      .send({ email: 'real@hearthly.in', password: PASSWORD });
    expect(other.status).toBe(200);
    clock.advance(5 * 60_000 + 1);
    const later = await request(app)
      .post(SIGN_IN)
      .set(forwarded('203.0.113.9'))
      .send({ email: 'real@hearthly.in', password: PASSWORD });
    expect(later.status).toBe(200);
  });

  it('20 FAILED sign-ins per 15 minutes per client IP; right passwords do not use that up', async () => {
    const { app, addUser, clock } = createTestApp();
    addUser({ email: 'real@hearthly.in' });
    const from = (ip: string, email: string, password: string) =>
      request(app).post(SIGN_IN).set(forwarded(ip)).send({ email, password });
    for (let i = 0; i < 25; i++) {
      expect((await from('203.0.113.9', 'real@hearthly.in', PASSWORD)).status).toBe(200);
    }
    clock.advance(5 * 60_000 + 1); // a new attempts window; the failure window is untouched
    // 20 failures (spraying different accounts, so no account lockout) block that IP...
    for (let i = 0; i < 20; i++) {
      expect((await from('203.0.113.9', `u${i}@x.in`, 'x')).status).toBe(401);
    }
    const blocked = await from('203.0.113.9', 'real@hearthly.in', PASSWORD);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.details).toMatchObject({
      limit: 20,
      window_s: 900,
      counts: 'failures',
    });
    clock.advance(5 * 60_000 + 1); // attempts window reset, failure window still full
    expect((await from('203.0.113.9', 'real@hearthly.in', PASSWORD)).status).toBe(429);
    clock.advance(10 * 60_000);
    expect((await from('203.0.113.9', 'real@hearthly.in', PASSWORD)).status).toBe(200);
  });

  it('a burst of 100 parallel wrong passwords from one IP: at most 20 are checked (no race past the limit)', async () => {
    const { app, auth, store } = createTestApp();
    const results = await Promise.all(
      Array.from({ length: 100 }, (_, i) =>
        request(app)
          .post(SIGN_IN)
          .set(forwarded('203.0.113.66'))
          .send({ email: `spray${i}@x.in`, password: 'guess' }),
      ),
    );
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 401)).toHaveLength(20);
    expect(statuses.filter((s) => s === 429)).toHaveLength(80);
    expect(store.calls.get('checkPassword')).toBe(20);
    expect(auth.signInCalls).toBe(0);
  });

  it('IPv6 counts per /64 network, so rotating addresses inside one connection does not help', async () => {
    const { app, addUser } = createTestApp();
    addUser({ email: 'real@hearthly.in' });
    for (let i = 0; i < 20; i++) {
      const r = await request(app)
        .post(SIGN_IN)
        .set(forwarded(`2001:db8:0:1::${(i + 1).toString(16)}`))
        .send({ email: `u${i}@x.in`, password: 'x' });
      expect(r.status).toBe(401);
    }
    const sameNetwork = await request(app)
      .post(SIGN_IN)
      .set(forwarded('2001:0db8:0000:0001:ffff:ffff:ffff:ffff'))
      .send({ email: 'real@hearthly.in', password: PASSWORD });
    expect(sameNetwork.status).toBe(429);
    const otherNetwork = await request(app)
      .post(SIGN_IN)
      .set(forwarded('2001:db8:0:2::1'))
      .send({ email: 'real@hearthly.in', password: PASSWORD });
    expect(otherNetwork.status).toBe(200);
  });

  it('no shared bucket: forwarded requests without a usable client IP are not IP-limited together', async () => {
    const { app, store } = createTestApp();
    for (let i = 0; i < 25; i++) {
      const r = await request(app)
        .post(SIGN_IN)
        .set({ 'X-Client-Forwarding-Secret': FORWARDING_SECRET }) // secret, but no X-Client-Ip
        .send({ email: `u${i}@x.in`, password: 'x' });
      expect(r.status).toBe(401);
    }
    expect([...store.rateLimits.keys()]).toEqual([]); // never keyed on the console server or "unknown"
  });

  it('Supabase Auth unreachable: 503 AUTH_UNAVAILABLE, and the attempt is not counted', async () => {
    const { app, addUser, auth } = createTestApp();
    addUser({ email: 'a@hearthly.in' });
    auth.unavailableNextSignIn = true;
    const down = await request(app)
      .post(SIGN_IN)
      .send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(down.status).toBe(503);
    expect(down.body.error.code).toBe('AUTH_UNAVAILABLE');
    const next = await request(app)
      .post(SIGN_IN)
      .send({ email: 'a@hearthly.in', password: 'nope' });
    expect(next.body.error.details.attempts_left).toBe(4);
  });
});

describe('forged or malformed client IPs never cause a 500', () => {
  it.each(['999.1.1.1', '1.2.3', '::::', 'abc', '10.0.0.256', '203.0.113.7, 1.1.1.1'])(
    'X-Client-Ip %s: the sign-in is answered normally and the audit row has no IP',
    async (ip) => {
      const { app, addUser, store } = createTestApp();
      addUser({ email: 'a@hearthly.in' });
      const r = await request(app)
        .post(SIGN_IN)
        .set(forwarded(ip))
        .send({ email: 'a@hearthly.in', password: 'nope' });
      expect(r.status).toBe(401);
      expect(store.audit[0].ip).toBeNull();
    },
  );

  it('20 wrong codes at once with random forged IPs: every answer is a proper 400/423, no 500', async () => {
    const { app, addUser, auth } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    auth.addFactor(u.id, 'verified');
    const token = u.aal1();
    const ips = Array.from({ length: 20 }, (_, i) => `${100 + i * 10}.${i * 37}.1.${i * 20}`); // some invalid (>255)
    const results = await Promise.all(
      ips.map((ip, i) =>
        request(app)
          .post(`${MFA}/verify`)
          .set('Authorization', `Bearer ${token}`)
          .set(forwarded(ip))
          .send({ code: String(100000 + i) }),
      ),
    );
    expect(results.map((r) => r.status).filter((s) => s >= 500)).toEqual([]);
    expect(results.every((r) => [400, 423].includes(r.status))).toBe(true);
  });

  it('a code check Supabase cannot do is 503 MFA_UNAVAILABLE and not counted', async () => {
    const { app, addUser, auth } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    auth.addFactor(u.id, 'verified');
    auth.unavailableNextVerify = true;
    const r = await request(app)
      .post(`${MFA}/verify`)
      .set('Authorization', `Bearer ${u.aal1()}`)
      .send({ code: '000000' });
    expect(r.status).toBe(503);
    expect(r.body.error.code).toBe('MFA_UNAVAILABLE');
    const next = await request(app)
      .post(`${MFA}/verify`)
      .set('Authorization', `Bearer ${u.aal1()}`)
      .send({ code: '000000' });
    expect(next.body.error.details.attempts_left).toBe(4);
  });
});

describe('client IP and user agent in audit logs', () => {
  it('records the browser IP and agent forwarded by the admin console', async () => {
    const { app, addUser, store } = createTestApp();
    addUser({ email: 'a@hearthly.in' });
    await request(app)
      .post(SIGN_IN)
      .set('User-Agent', 'node')
      .set(forwarded('203.0.113.50', 'Mozilla/5.0 Chrome'))
      .send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(store.audit[0].ip).toBe('203.0.113.50');
    expect(store.audit[0].metadata).toMatchObject({ user_agent: 'Mozilla/5.0 Chrome' });
  });

  it('refuses forwarded values with a wrong shared secret, loudly (no spoofing, no silent shared IP)', async () => {
    const { app, addUser, store } = createTestApp();
    addUser({ email: 'a@hearthly.in' });
    const res = await request(app)
      .post(SIGN_IN)
      .set('User-Agent', 'curl/8')
      .set({
        'X-Client-Ip': '1.2.3.4',
        'X-Client-User-Agent': 'fake',
        'X-Client-Forwarding-Secret': 'wrong-secret-xxxxxxxxx',
      })
      .send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('CONFIG_ERROR');
    expect(res.body.error.message).toMatch(/CLIENT_FORWARDING_SECRET/);
    // Nothing was checked or recorded.
    expect(store.audit).toEqual([]);
  });

  it('without the header at all (the mobile app), the connection is the client, as before', async () => {
    const { app, addUser, store } = createTestApp();
    addUser({ email: 'a@hearthly.in' });
    await request(app)
      .post(SIGN_IN)
      .set('User-Agent', 'curl/8')
      .set({ 'X-Client-Ip': '1.2.3.4' })
      .send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(store.audit[0].ip).not.toBe('1.2.3.4');
    expect(store.audit[0].metadata).toMatchObject({ user_agent: 'curl/8' });
  });
});

describe('two-step code reuse', () => {
  it('the same code again is a clear 400 MFA_CODE_USED, not a 500, and not counted', async () => {
    const { app, addUser, auth, clock } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    const factor = auth.addFactor(u.id, 'verified');
    const first = await request(app)
      .post(`${MFA}/verify`)
      .set('Authorization', `Bearer ${u.aal1()}`)
      .send({ code: factor.code });
    expect(first.status).toBe(200);
    const again = await request(app)
      .post(`${MFA}/verify`)
      .set('Authorization', `Bearer ${u.aal1()}`)
      .send({ code: factor.code });
    expect(again.status).toBe(400);
    expect(again.body.error.code).toBe('MFA_CODE_USED');
    const wrong = await request(app)
      .post(`${MFA}/verify`)
      .set('Authorization', `Bearer ${u.aal1()}`)
      .send({ code: '000000' });
    expect(wrong.body.error.details.attempts_left).toBe(4); // reuse was not counted
    clock.advance(91_000);
    const later = await request(app)
      .post(`${MFA}/verify`)
      .set('Authorization', `Bearer ${u.aal1()}`)
      .send({ code: factor.code });
    expect(later.status).toBe(200);
  });

  it('the same code sent in parallel is accepted once; the others get MFA_CODE_USED', async () => {
    const { app, addUser, auth } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    const factor = auth.addFactor(u.id, 'verified');
    const token = u.aal1();
    const results = await Promise.all(
      Array.from({ length: 4 }, () =>
        request(app)
          .post(`${MFA}/verify`)
          .set('Authorization', `Bearer ${token}`)
          .send({ code: factor.code }),
      ),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status !== 200).map((r) => r.body.error.code)).toEqual([
      'MFA_CODE_USED',
      'MFA_CODE_USED',
      'MFA_CODE_USED',
    ]);
  });

  it('checking a wrong code does not forget the code accepted just before', async () => {
    const { app, addUser, auth } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    const factor = auth.addFactor(u.id, 'verified');
    const verify = (code: string) =>
      request(app).post(`${MFA}/verify`).set('Authorization', `Bearer ${u.aal1()}`).send({ code });
    expect((await verify(factor.code)).status).toBe(200);
    expect((await verify('000000')).body.error.code).toBe('MFA_INVALID_CODE');
    expect((await verify('000000')).body.error.code).toBe('MFA_INVALID_CODE');
    expect((await verify(factor.code)).body.error.code).toBe('MFA_CODE_USED');
  });
});

describe('12-hour session limit', () => {
  it('refuses a token from a session signed into more than 12 hours ago', async () => {
    const { app, addUser, clock } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    const token = u.aal2();
    clock.advance(12 * 3_600_000 - 1000);
    expect(
      (await request(app).get('/api/v1/admin/me').set('Authorization', `Bearer ${token}`)).status,
    ).toBe(200);
    clock.advance(2000);
    const res = await request(app).get('/api/v1/admin/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.error).toMatchObject({
      code: 'UNAUTHORIZED',
      details: { reason: 'session_limit' },
    });
  });

  it('uses the configured limit in the answer (e.g. 10 hours), and /admin/me says when it ends', async () => {
    const { app, addUser, clock } = createTestApp({ sessionHours: 10 });
    const u = addUser({ email: 'a@hearthly.in' });
    const token = u.aal2();
    const me = await request(app).get('/api/v1/admin/me').set('Authorization', `Bearer ${token}`);
    expect(me.body.data.session).toEqual({
      started_at: '2026-11-12T10:00:00.000Z',
      ends_at: '2026-11-12T20:00:00.000Z',
      max_hours: 10,
    });
    clock.advance(10 * 3_600_000 + 1000);
    const res = await request(app).get('/api/v1/admin/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.error.details).toEqual({ reason: 'session_limit', max_hours: 10 });
    expect(res.body.error.message).toBe(
      'Your session reached its 10-hour limit. For security, admin sessions end 10 hours after sign-in. Sign in again to continue.',
    );
  });

  it('refreshing keeps the original sign-in time, so it cannot extend the session', async () => {
    const { app, addUser, auth, clock } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    const factor = auth.addFactor(u.id, 'verified');
    const v = await request(app)
      .post(`${MFA}/verify`)
      .set('Authorization', `Bearer ${u.aal1()}`)
      .send({ code: factor.code });
    let refresh_token = v.body.data.session.refresh_token;
    for (let h = 0; h < 11; h++) {
      clock.advance(3_600_000);
      const r = await request(app).post('/api/v1/admin/auth/refresh').send({ refresh_token });
      expect(r.status).toBe(200);
      refresh_token = r.body.data.session.refresh_token;
    }
    clock.advance(3_600_000 + 1000); // 12 h after sign-in
    const late = await request(app).post('/api/v1/admin/auth/refresh').send({ refresh_token });
    expect(late.status).toBe(401);
    expect(late.body.error.details.reason).toBe('session_limit');
  });
});

describe('MFA reset signs the person out', () => {
  it('their current tokens and refresh tokens stop working at once', async () => {
    const { app, addUser, auth, store, clock } = createTestApp();
    const boss = addUser({ email: 'boss@hearthly.in' });
    const lost = addUser({ email: 'lost@hearthly.in', staffRole: 'ops' });
    const factor = auth.addFactor(lost.id, 'verified');
    const v = await request(app)
      .post(`${MFA}/verify`)
      .set('Authorization', `Bearer ${lost.aal1()}`)
      .send({ code: factor.code });
    const { access_token, refresh_token } = v.body.data.session;
    expect(
      (await request(app).get('/api/v1/admin/me').set('Authorization', `Bearer ${access_token}`))
        .status,
    ).toBe(200);

    await request(app)
      .post(`/api/v1/admin/staff/${lost.id}/mfa-reset`)
      .set('Authorization', `Bearer ${boss.aal2()}`)
      .expect(204);

    const me = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', `Bearer ${access_token}`);
    expect(me.status).toBe(401);
    expect(me.body.error.details.reason).toBe('session_revoked');
    expect(
      (await request(app).post('/api/v1/admin/auth/refresh').send({ refresh_token })).status,
    ).toBe(401);
    expect(store.audit.slice(-3).map((a) => a.action)).toEqual([
      'admin.staff.mfa_reset',
      'admin.staff.mfa_factors_removed',
      'admin.sign_out',
    ]);
    expect(store.audit.at(-1)).toMatchObject({
      actor_id: boss.id,
      target_id: lost.id,
      metadata: { reason: 'mfa_reset' },
    });
    expect(me.body.error.details).toMatchObject({
      reason: 'session_revoked',
      revoked_because: 'mfa_reset',
    });
    expect(me.body.error.message).toMatch(/super admin reset your two-step sign-in/);

    // They can sign in again (a new session, a moment later) and enrol a new authenticator.
    clock.advance(1000);
    const again = await request(app)
      .post(SIGN_IN)
      .send({ email: 'lost@hearthly.in', password: PASSWORD });
    expect(again.status).toBe(200);
    expect(again.body.data.mfa.enrolled).toBe(false);
    const fresh = await request(app)
      .get(`${MFA}`)
      .set('Authorization', `Bearer ${again.body.data.session.access_token}`);
    expect(fresh.status).toBe(200);
  });
});

describe('staff list', () => {
  it('is one store query with MFA state, no Auth call per staff member', async () => {
    const { app, addUser, auth, store } = createTestApp();
    const boss = addUser({ email: 'boss@hearthly.in' });
    for (let i = 0; i < 10; i++) {
      const s = addUser({ email: `s${i}@hearthly.in`, staffRole: 'ops' });
      if (i % 2) auth.addFactor(s.id, 'verified');
    }
    let authCalls = 0;
    const list = auth.listTotpFactors.bind(auth);
    auth.listTotpFactors = async (id) => {
      authCalls++;
      return list(id);
    };
    const res = await request(app)
      .get('/api/v1/admin/staff')
      .set('Authorization', `Bearer ${boss.aal2()}`);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(11);
    expect(
      res.body.data.items.filter((s: { mfa_enrolled: boolean }) => s.mfa_enrolled),
    ).toHaveLength(5);
    expect(authCalls).toBe(0);
    expect(store.calls.get('listStaff')).toBe(1);
  });
});

describe('MFA reset rules are enforced by the API, not only the console', () => {
  it('nobody can reset their own two-step sign-in', async () => {
    const { app, addUser, auth, store } = createTestApp();
    const boss = addUser({ email: 'boss@hearthly.in' });
    auth.addFactor(boss.id, 'verified');
    const r = await request(app)
      .post(`/api/v1/admin/staff/${boss.id}/mfa-reset`)
      .set('Authorization', `Bearer ${boss.aal2()}`);
    expect(r.status).toBe(403);
    expect(r.body.error.code).toBe('CANNOT_RESET_OWN_MFA');
    expect(await auth.listTotpFactors(boss.id)).toHaveLength(1);
    expect(store.audit).toEqual([]);
  });

  it('a person without an authenticator cannot be reset (nothing happens, nothing logged)', async () => {
    const { app, addUser, store } = createTestApp();
    const boss = addUser({ email: 'boss@hearthly.in' });
    const fresh = addUser({ email: 'new@hearthly.in', staffRole: 'ops' });
    const r = await request(app)
      .post(`/api/v1/admin/staff/${fresh.id}/mfa-reset`)
      .set('Authorization', `Bearer ${boss.aal2()}`);
    expect(r.status).toBe(409);
    expect(r.body.error.code).toBe('MFA_NOT_ENROLLED');
    expect(store.audit).toEqual([]);
    expect(store.sessionsValidAfter.has(fresh.id)).toBe(false);
  });

  it('audit order follows what happened: request, factors removed, then signed out (after revocation)', async () => {
    const { app, addUser, auth, store } = createTestApp();
    const boss = addUser({ email: 'boss@hearthly.in' });
    const lost = addUser({ email: 'lost@hearthly.in', staffRole: 'ops' });
    auth.addFactor(lost.id, 'verified');
    const events: string[] = [];
    const del = auth.deleteFactor.bind(auth);
    auth.deleteFactor = async (u, f) => {
      events.push('factor deleted');
      return del(u, f);
    };
    const rev = store.revokeUserSessions.bind(store);
    store.revokeUserSessions = async (u, r) => {
      events.push('sessions revoked');
      return rev(u, r);
    };
    const ins = store.insertAudit.bind(store);
    store.insertAudit = async (e) => {
      events.push(`audit ${e.action}`);
      return ins(e);
    };
    await request(app)
      .post(`/api/v1/admin/staff/${lost.id}/mfa-reset`)
      .set('Authorization', `Bearer ${boss.aal2()}`)
      .expect(204);
    expect(events).toEqual([
      'audit admin.staff.mfa_reset',
      'factor deleted',
      'audit admin.staff.mfa_factors_removed',
      'sessions revoked',
      'audit admin.sign_out',
    ]);
  });
});
