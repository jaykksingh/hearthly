import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp, peppered } from './support/harness.js';

/** Session upkeep for the mobile app, which has no Supabase key and never calls Supabase. */
describe('/api/v1/auth (mobile sessions go through the API)', () => {
  async function signedInCustomer() {
    const t = createTestApp();
    const u = t.addUser({ email: 'cust@hearthly.in', role: 'customer', staffRole: null });
    // As if POST /auth/otp/verify had signed them in.
    const signIn = await t.auth.signInWithPassword('cust@hearthly.in', peppered('Correct#Pass1'));
    if (!signIn.ok) throw new Error('fake sign-in failed');
    return { ...t, u, session: signIn.session };
  }

  it('POST /auth/refresh returns a new session and rotates the refresh token', async () => {
    const { app, session } = await signedInCustomer();
    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refresh_token: session.refresh_token });
    expect(res.status).toBe(200);
    expect(res.body.data.session).toMatchObject({
      access_token: expect.any(String),
      refresh_token: expect.any(String),
      expires_at: expect.any(String),
    });
    const reused = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refresh_token: session.refresh_token });
    expect(reused.status).toBe(401);
  });

  it('customer sessions have no 12-hour limit (only admin sessions do)', async () => {
    const { app, session, clock } = await signedInCustomer();
    clock.advance(30 * 3_600_000);
    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refresh_token: session.refresh_token });
    expect(res.status).toBe(200);
  });

  it('refuses (and revokes) a refresh for someone signed out everywhere', async () => {
    const { app, session, store, u, clock } = await signedInCustomer();
    clock.advance(2000);
    // Even if Supabase still accepted the refresh token, the API refuses it.
    store.onRevokeSessions = () => {};
    await store.revokeUserSessions(u.id, 'signed_out');
    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refresh_token: session.refresh_token });
    expect(res.status).toBe(401);
    expect(res.body.error.details).toMatchObject({
      reason: 'session_revoked',
      revoked_because: 'signed_out',
    });
  });

  it('POST /auth/sign-out revokes this device’s session', async () => {
    const { app, session, auth } = await signedInCustomer();
    await request(app)
      .post('/api/v1/auth/sign-out')
      .set('Authorization', `Bearer ${session.access_token}`)
      .expect(204);
    expect(auth.isActive(session.access_token)).toBe(false);
    await request(app)
      .post('/api/v1/auth/sign-out')
      .set('Authorization', `Bearer ${session.access_token}`)
      .expect(401);
  });

  it('validates the body and refuses an unknown refresh token', async () => {
    const { app } = createTestApp();
    expect((await request(app).post('/api/v1/auth/refresh').send({})).status).toBe(400);
    const unknown = await request(app).post('/api/v1/auth/refresh').send({ refresh_token: 'nope' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.code).toBe('UNAUTHORIZED');
  });
});
