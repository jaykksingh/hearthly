import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { passwordCandidates, pepperPassword } from '../src/auth/passwords.js';
import { PEPPER, createTestApp, peppered } from './support/harness.js';

const SIGN_IN = '/api/v1/admin/auth/sign-in';
const PASSWORD = 'Correct#Pass1';

describe('pepperPassword', () => {
  it('is deterministic, depends on the pepper, and meets any password policy', () => {
    const a = pepperPassword(PEPPER, 'Hearthly#Admin1');
    expect(a).toBe(pepperPassword(PEPPER, 'Hearthly#Admin1'));
    expect(a).not.toBe(pepperPassword(`${PEPPER}x`, 'Hearthly#Admin1'));
    expect(a).not.toContain('Hearthly');
    expect(a).toHaveLength(47);
    expect(a).toMatch(/[A-Z]/);
    expect(a).toMatch(/[a-z]/);
    expect(a).toMatch(/[0-9]/);
    expect(a).toMatch(/[^A-Za-z0-9]/);
  });

  it('treats the same text typed with different Unicode forms as the same password', () => {
    expect(pepperPassword(PEPPER, 'Caf\u00e9#1')).toBe(pepperPassword(PEPPER, 'Cafe\u0301#1'));
  });

  it('offers the plain password as a second candidate only while the legacy fallback is on', () => {
    const on = passwordCandidates({ passwordPepper: PEPPER, legacyPasswordFallback: true }, 'pw');
    expect(on.map((c) => c.peppered)).toEqual([true, false]);
    expect(on[1].value).toBe('pw');
    const off = passwordCandidates({ passwordPepper: PEPPER, legacyPasswordFallback: false }, 'pw');
    expect(off).toHaveLength(1);
  });
});

describe('passwords only work through this API (the anon key is public)', () => {
  it('Supabase Auth holds only the peppered value: the real password tried there directly fails', async () => {
    const { app, addUser, auth } = createTestApp();
    addUser({ email: 'a@hearthly.in' });
    // What someone with the public anon key could try against Supabase directly:
    expect(await auth.signInWithPassword('a@hearthly.in', PASSWORD)).toEqual({
      ok: false,
      reason: 'invalid_credentials',
    });
    // Through the API the same password works.
    const res = await request(app)
      .post(SIGN_IN)
      .send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(res.status).toBe(200);
  });

  it('a wrong password never reaches Supabase Auth (the database check answers it)', async () => {
    const { app, addUser, auth, store } = createTestApp();
    addUser({ email: 'a@hearthly.in' });
    const res = await request(app).post(SIGN_IN).send({ email: 'a@hearthly.in', password: 'x' });
    expect(res.status).toBe(401);
    expect(store.calls.get('checkPassword')).toBe(1);
    expect(auth.signInCalls).toBe(0);
    const ok = await request(app)
      .post(SIGN_IN)
      .send({ email: 'a@hearthly.in', password: PASSWORD });
    expect(ok.status).toBe(200);
    expect(auth.signInCalls).toBe(1); // one call, with the matching value
  });

  it('a password stored before peppering works once and is re-stored peppered at once', async () => {
    const { app, addUser, auth, store } = createTestApp();
    const u = addUser({ email: 'old@hearthly.in', legacyPassword: true });
    const first = await request(app)
      .post(SIGN_IN)
      .send({ email: 'old@hearthly.in', password: PASSWORD });
    expect(first.status).toBe(200);
    expect(auth.passwordsSet).toEqual([{ userId: u.id, password: peppered(PASSWORD) }]);
    expect(store.audit.at(-1)?.metadata).toMatchObject({ password_peppered: true });
    // The session handed out still works (re-storing the password ended the first one).
    const enrol = await request(app)
      .post('/api/v1/admin/auth/mfa/enrol')
      .set('Authorization', `Bearer ${first.body.data.session.access_token}`);
    expect(enrol.status).toBe(200);
    // From now on the plain password no longer works against Supabase directly...
    expect((await auth.signInWithPassword('old@hearthly.in', PASSWORD)).ok).toBe(false);
    // ...and the API signs in with the peppered value (no second upgrade).
    const again = await request(app)
      .post(SIGN_IN)
      .send({ email: 'old@hearthly.in', password: PASSWORD });
    expect(again.status).toBe(200);
    expect(auth.passwordsSet).toHaveLength(1);
  });

  it('with PASSWORD_LEGACY_FALLBACK=false a plain stored password is refused (and counted)', async () => {
    const { app, addUser } = createTestApp({ legacyPasswordFallback: false });
    addUser({ email: 'old@hearthly.in', legacyPassword: true });
    const res = await request(app)
      .post(SIGN_IN)
      .send({ email: 'old@hearthly.in', password: PASSWORD });
    expect(res.status).toBe(401);
    expect(res.body.error.details.attempts_left).toBe(4);
  });

  it('when the database cannot compare the hash, Supabase Auth decides (peppered value first)', async () => {
    const { app, addUser, auth, store } = createTestApp();
    addUser({ email: 'old@hearthly.in', legacyPassword: true });
    store.passwordCheckUnavailable = true;
    const res = await request(app)
      .post(SIGN_IN)
      .send({ email: 'old@hearthly.in', password: PASSWORD });
    expect(res.status).toBe(200);
    // Peppered (refused), plain (accepted), then peppered again after the re-store.
    expect(auth.signInCalls).toBe(3);
    const wrong = await request(app)
      .post(SIGN_IN)
      .send({ email: 'old@hearthly.in', password: 'nope' });
    expect(wrong.status).toBe(401);
  });

  it('a failed re-store does not block the sign-in (it is retried next time)', async () => {
    const { app, addUser, auth, store } = createTestApp();
    addUser({ email: 'old@hearthly.in', legacyPassword: true });
    auth.setPassword = async () => {
      throw new Error('auth down');
    };
    const res = await request(app)
      .post(SIGN_IN)
      .send({ email: 'old@hearthly.in', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(store.audit.at(-1)?.metadata).not.toHaveProperty('password_peppered');
  });
});
