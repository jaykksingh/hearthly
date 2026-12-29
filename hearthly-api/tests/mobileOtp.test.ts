import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp, FORWARDING_SECRET } from './support/harness.js';

const PHONE = '+919876543210';

/** Each test client gets its own forwarded IP, so per-IP limits never leak between tests. */
let ipCounter = 0;
function client() {
  const ip = `198.51.100.${(ipCounter++ % 250) + 1}`;
  return { 'X-Client-Forwarding-Secret': FORWARDING_SECRET, 'X-Client-Ip': ip };
}

function setup() {
  const t = createTestApp();
  const headers = client();
  const sendOtp = (body: Record<string, unknown> = { phone: PHONE }) =>
    request(t.app).post('/api/v1/auth/otp').set(headers).send(body);
  const verify = (code: string, phone = PHONE) =>
    request(t.app).post('/api/v1/auth/otp/verify').set(headers).send({ phone, code });
  return { ...t, sendOtp, verify, headers };
}

describe('POST /auth/otp (API-AUTH-01/02)', () => {
  it('creates the customer account for a new number and sends a code', async () => {
    const t = setup();
    const res = await t.sendOtp({ phone: PHONE, whatsapp_opt_in: true, preferred_language: 'hi' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { resend_after_s: 30 } });
    expect(t.auth.smsSent).toEqual([PHONE]);
    const id = t.store.accountByPhone('919876543210')!;
    expect(t.store.profiles.get(id)).toMatchObject({
      role: 'customer',
      phone: PHONE,
      preferred_language: 'hi',
    });
    expect(t.auth.users.get(id)?.metadata).toMatchObject({
      role: 'customer',
      whatsapp_opt_in: true,
    });
  });

  it('reuses the account of a returning number (no second account)', async () => {
    const t = setup();
    const id = t.addPhoneUser(PHONE, { fullName: 'Anita' });
    expect((await t.sendOtp()).status).toBe(200);
    expect([...t.auth.users.values()].filter((u) => u.phone === PHONE)).toHaveLength(1);
    expect(t.store.accountByPhone('919876543210')).toBe(id);
  });

  it.each([
    ['9876543210'],
    ['+91 98765 43210'],
    ['+915876543210'],
    ['+9198765432'],
    ['+449876543210'],
    [12345],
    [undefined],
  ])('refuses %s with INVALID_PHONE', async (phone) => {
    const t = setup();
    const res = await t.sendOtp({ phone });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PHONE');
    expect(t.auth.smsSent).toEqual([]);
  });

  it('partner sign-up creates a partner account with a draft application', async () => {
    const t = setup();
    await t.sendOtp({ phone: PHONE, role: 'partner', referral_code: 'camp-7' }).expect(200);
    const id = t.store.accountByPhone('919876543210')!;
    expect(t.store.profiles.get(id)?.role).toBe('partner');
    expect(t.store.partners.get(id)).toMatchObject({ status: 'draft', referral_code: 'CAMP-7' });
  });

  it('admin is never accepted as a role', async () => {
    const t = setup();
    const res = await t.sendOtp({ phone: PHONE, role: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(t.auth.users.size).toBe(0);
  });

  it('a number nobody signed in with yet can still switch between customer and partner', async () => {
    const t = setup();
    await t.sendOtp({ phone: PHONE }).expect(200);
    const id = t.store.accountByPhone('919876543210')!;
    // Too soon for another code: the role must not change either.
    await t.sendOtp({ phone: PHONE, role: 'partner' }).expect(429);
    expect(t.store.profiles.get(id)?.role).toBe('customer');
    t.clock.advance(31_000);
    await t.sendOtp({ phone: PHONE, role: 'partner' }).expect(200);
    expect(t.store.profiles.get(id)?.role).toBe('partner');
    expect(t.store.partners.has(id)).toBe(true);
    t.clock.advance(31_000);
    await t.sendOtp({ phone: PHONE }).expect(200);
    expect(t.store.profiles.get(id)?.role).toBe('customer');
    expect(t.store.partners.has(id)).toBe(false);
  });

  it('blocks a resend for 30 seconds with retry_after_s', async () => {
    const t = setup();
    await t.sendOtp().expect(200);
    const again = await t.sendOtp();
    expect(again.status).toBe(429);
    expect(again.body.error).toMatchObject({
      code: 'OTP_RESEND_TOO_SOON',
      details: { retry_after_s: 30 },
    });
    expect(again.headers['retry-after']).toBe('30');
    t.clock.advance(30_000);
    expect((await t.sendOtp()).status).toBe(200);
    expect(t.auth.smsSent).toHaveLength(2);
  });

  it('sends at most five codes an hour to one number', async () => {
    const t = setup();
    for (let i = 0; i < 5; i++) {
      await t.sendOtp().expect(200);
      t.clock.advance(31_000);
    }
    const sixth = await t.sendOtp();
    expect(sixth.status).toBe(429);
    expect(sixth.body.error.code).toBe('OTP_RESEND_TOO_SOON');
    expect(sixth.body.error.details.retry_after_s).toBeGreaterThan(30 * 60);
    t.clock.advance(3_600_000);
    expect((await t.sendOtp()).status).toBe(200);
  });

  it('refuses staff numbers, and used numbers of the other role, before sending', async () => {
    const t = setup();
    t.addPhoneUser('+919800000001', { role: 'admin' });
    t.addPhoneUser('+919800000002', { role: 'partner' });
    t.addPhoneUser('+919800000003', { role: 'customer' });
    await t.store.markPhoneVerified('919800000002');
    await t.store.markPhoneVerified('919800000003');
    const reasonFor = async (phone: string, role: string) => {
      const res = await t.sendOtp({ phone, role });
      expect(res.status).toBe(403);
      return res.body.error.details;
    };
    for (const role of ['customer', 'partner']) {
      expect(await reasonFor('+919800000001', role)).toEqual({ reason: 'not_allowed' });
    }
    expect(await reasonFor('+919800000002', 'customer')).toEqual({ reason: 'partner_account' });
    expect(await reasonFor('+919800000003', 'partner')).toEqual({ reason: 'customer_account' });
    expect(t.auth.smsSent).toEqual([]);
    await t.sendOtp({ phone: '+919800000002', role: 'partner' }).expect(200);
  });

  it('a failed send is given back, so the person can retry at once', async () => {
    const t = setup();
    t.auth.nextSendFailure = { ok: false, reason: 'send_failed' };
    const failed = await t.sendOtp();
    expect(failed.status).toBe(502);
    expect(failed.body.error.code).toBe('OTP_SEND_FAILED');
    expect((await t.sendOtp()).status).toBe(200);
  });

  it('Supabase outages and rate limits are 503 / 429, and also given back', async () => {
    const t = setup();
    t.auth.nextSendFailure = { ok: false, reason: 'unavailable' };
    const down = await t.sendOtp();
    expect(down.status).toBe(503);
    expect(down.body.error.code).toBe('AUTH_UNAVAILABLE');
    t.auth.nextSendFailure = { ok: false, reason: 'rate_limited', retryAfterS: 42 };
    const busy = await t.sendOtp();
    expect(busy.status).toBe(429);
    expect(busy.body.error).toMatchObject({ code: 'RATE_LIMITED', details: { retry_after_s: 42 } });
    expect((await t.sendOtp()).status).toBe(200);
  });

  it('limits code sends per client IP (SMS pumping across many numbers)', async () => {
    const t = setup();
    let last = 0;
    for (let i = 0; i < 61; i++) {
      const phone = `+9198${String(10_000_000 + i).padStart(8, '0')}`;
      last = (await t.sendOtp({ phone })).status;
      if (i < 60) expect(last).toBe(200);
    }
    expect(last).toBe(429);
  });
});

describe('POST /auth/otp/verify (API-AUTH-01/02)', () => {
  it('a new number: session, customer profile, is_new_user and customer_onboarding', async () => {
    const t = setup();
    await t.sendOtp().expect(200);
    const res = await t.verify('123456');
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.session).toMatchObject({
      access_token: expect.any(String),
      refresh_token: expect.any(String),
      expires_at: expect.any(String),
    });
    expect(d.user).toEqual({ id: expect.any(String), phone: PHONE });
    expect(d.profile).toMatchObject({ role: 'customer', phone: PHONE, full_name: null });
    expect(d.is_new_user).toBe(true);
    expect(d.next_step).toBe('customer_onboarding');
    // The session works on the API.
    const me = await request(t.app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${d.session.access_token}`);
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({
      id: d.user.id,
      phone: PHONE,
      profile: { role: 'customer' },
    });
  });

  it('a returning customer with a name goes home, and is not new', async () => {
    const t = setup();
    t.addPhoneUser(PHONE, { fullName: 'Anita Sharma' });
    await t.sendOtp().expect(200);
    await t.verify('123456').expect(200);
    t.clock.advance(60_000);
    await t.sendOtp().expect(200);
    const res = await t.verify('123456');
    expect(res.body.data).toMatchObject({ is_new_user: false, next_step: 'home' });
  });

  it('a wrong code says how many tries are left; the fifth locks for 15 minutes', async () => {
    const t = setup();
    await t.sendOtp().expect(200);
    for (const left of [4, 3, 2, 1]) {
      const res = await t.verify('000000');
      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({
        code: 'OTP_INVALID',
        details: { attempts_left: left },
      });
    }
    const fifth = await t.verify('000000');
    expect(fifth.status).toBe(423);
    expect(fifth.body.error.code).toBe('OTP_LOCKED');
    expect(Date.parse(fifth.body.error.details.locked_until)).toBe(
      t.clock.now().getTime() + 15 * 60_000,
    );
    // Even the right code is refused while locked, and no new code can be sent.
    expect((await t.verify('123456')).body.error.code).toBe('OTP_LOCKED');
    const send = await t.sendOtp();
    expect(send.status).toBe(423);
    expect(send.body.error.code).toBe('OTP_LOCKED');
    t.clock.advance(15 * 60_000 + 1000);
    await t.sendOtp().expect(200);
    expect((await t.verify('123456')).status).toBe(200);
  });

  it('parallel guesses cannot get past five (attempts are reserved before the check)', async () => {
    const t = setup();
    await t.sendOtp().expect(200);
    const results = await Promise.all(Array.from({ length: 10 }, () => t.verify('000000')));
    expect(results.filter((r) => r.body.error?.code === 'OTP_INVALID').length).toBeLessThanOrEqual(
      4,
    );
    expect(t.auth.verifyOtpCalls).toBeLessThanOrEqual(5);
    expect(results.some((r) => r.body.error?.code === 'OTP_LOCKED')).toBe(true);
  });

  it('no code sent in the last 10 minutes is OTP_EXPIRED (not counted)', async () => {
    const t = setup();
    t.addPhoneUser(PHONE);
    const never = await t.verify('123456');
    expect(never.status).toBe(400);
    expect(never.body.error.code).toBe('OTP_EXPIRED');
    await t.sendOtp().expect(200);
    t.clock.advance(10 * 60_000 + 1000);
    expect((await t.verify('123456')).body.error.code).toBe('OTP_EXPIRED');
    expect(t.auth.verifyOtpCalls).toBe(0);
  });

  it('Supabase outages and rate limits are not wrong codes', async () => {
    const t = setup();
    await t.sendOtp().expect(200);
    t.auth.nextVerifyFailure = { ok: false, reason: 'unavailable' };
    expect((await t.verify('123456')).status).toBe(503);
    t.auth.nextVerifyFailure = { ok: false, reason: 'rate_limited', retryAfterS: 10 };
    expect((await t.verify('123456')).status).toBe(429);
    // Five real wrong codes are still needed to lock.
    for (let i = 0; i < 4; i++) expect((await t.verify('000000')).status).toBe(400);
    expect((await t.verify('123456')).status).toBe(200);
  });

  it('a code works once', async () => {
    const t = setup();
    await t.sendOtp().expect(200);
    await t.verify('123456').expect(200);
    expect((await t.verify('123456')).body.error.code).toBe('OTP_INVALID');
  });

  it('revokes the session when the account turned out not to be a customer', async () => {
    const t = setup();
    const id = t.addPhoneUser(PHONE);
    await t.sendOtp().expect(200);
    t.store.profiles.get(id)!.role = 'admin'; // changed between send and verify
    const res = await t.verify('123456');
    expect(res.status).toBe(403);
    expect(t.auth.revoked).toHaveLength(1);
  });

  it('validates the code format before anything else', async () => {
    const t = setup();
    const res = await t.verify('12ab56');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect((await t.verify('123456', 'nope')).body.error.code).toBe('INVALID_PHONE');
  });
});

describe('GET /auth/me', () => {
  it('needs a session', async () => {
    const t = setup();
    expect((await request(t.app).get('/api/v1/auth/me')).status).toBe(401);
  });

  it('adds the staff role for admin accounts', async () => {
    const t = setup();
    const admin = t.addUser({ email: 'boss@hearthly.in', staffRole: 'ops' });
    const res = await request(t.app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${admin.aal1()}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ email: 'boss@hearthly.in', staff_role: 'ops' });
  });
});
