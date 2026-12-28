import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errors } from '../src/http/errors.js';
import { createTestApp, peppered } from './support/harness.js';

/**
 * Supabase Auth being busy (429) or down (5xx, unreachable) decides nothing about a
 * session. Before, both looked like "your session has expired" (401) on refresh, and an
 * outage made every request 401 too, so the apps signed everyone out.
 */
describe('Auth outages and rate limits never sign people out', () => {
  async function customerSession() {
    const t = createTestApp();
    t.addUser({ email: 'cust@hearthly.in', role: 'customer', staffRole: null });
    const s = await t.auth.signInWithPassword('cust@hearthly.in', peppered('Correct#Pass1'));
    if (!s.ok) throw new Error('fake sign-in failed');
    return { ...t, session: s.session };
  }

  it.each([['/api/v1/auth/refresh'], ['/api/v1/admin/auth/refresh']])(
    '%s: a Supabase 429 is 429 RATE_LIMITED, not 401',
    async (path) => {
      const t = await customerSession();
      t.auth.nextRefreshFailure = { ok: false, reason: 'rate_limited', retryAfterS: 12 };
      const res = await request(t.app).post(path).send({ refresh_token: t.session.refresh_token });
      expect(res.status).toBe(429);
      expect(res.body.error).toMatchObject({
        code: 'RATE_LIMITED',
        details: { retry_after_s: 12 },
      });
      expect(res.headers['retry-after']).toBe('12');
    },
  );

  it.each([['/api/v1/auth/refresh'], ['/api/v1/admin/auth/refresh']])(
    '%s: Supabase down is 503 AUTH_UNAVAILABLE, not 401 or 500',
    async (path) => {
      const t = await customerSession();
      t.auth.nextRefreshFailure = { ok: false, reason: 'unavailable' };
      const res = await request(t.app).post(path).send({ refresh_token: t.session.refresh_token });
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('AUTH_UNAVAILABLE');
    },
  );

  it('the refresh token still works once Supabase is back (nothing was used up)', async () => {
    const t = await customerSession();
    t.auth.nextRefreshFailure = { ok: false, reason: 'unavailable' };
    await request(t.app)
      .post('/api/v1/auth/refresh')
      .send({ refresh_token: t.session.refresh_token })
      .expect(503);
    await request(t.app)
      .post('/api/v1/auth/refresh')
      .send({ refresh_token: t.session.refresh_token })
      .expect(200);
  });

  it('a refresh token that is really gone is still 401', async () => {
    const t = await customerSession();
    const res = await request(t.app).post('/api/v1/auth/refresh').send({ refresh_token: 'gone' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('an access token that cannot be checked (Auth down) is 503 on any route, not 401', async () => {
    const t = createTestApp();
    const boss = t.addUser({ email: 'boss@hearthly.in' });
    const token = boss.aal2();
    t.auth.verifyThrowsNext = errors.authUnavailable(
      'We could not check your session just now. Try again.',
    );
    const res = await request(t.app)
      .get('/api/v1/admin/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AUTH_UNAVAILABLE');
    // Nothing else changed: the same token works afterwards.
    await request(t.app)
      .get('/api/v1/admin/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  });
});
