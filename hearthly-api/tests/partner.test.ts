import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { PartnerRow } from '../src/data/types.js';
import { createTestApp } from './support/harness.js';

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 1)]);
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(200, 1),
]);

type Method = 'get' | 'post' | 'put';

/** A worker signed in on the app. */
function worker(patch: Partial<PartnerRow> = {}) {
  const t = createTestApp();
  const id = t.addPhoneUser('+919876543210', { role: 'partner' });
  Object.assign(t.store.partners.get(id)!, patch);
  const token = t.auth.issueToken(id, 'aal1');
  const call = (method: Method, path: string, body?: object) =>
    request(t.app)
      [method](`/api/v1/partner${path}`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  const upload = (photo: Buffer, field = 'photo') =>
    request(t.app)
      .post('/api/v1/partner/kyc/selfie/photo')
      .set('Authorization', `Bearer ${token}`)
      .attach(field, photo, { filename: 'selfie.jpg', contentType: 'image/jpeg' });
  const aadhaar = async (code = 'ok') => {
    const start = await call('post', '/kyc/aadhaar/start').expect(200);
    return call('post', '/kyc/aadhaar/complete', { state: start.body.data.state, code });
  };
  const row = () => t.store.partners.get(id)!;
  return { ...t, id, token, call, upload, aadhaar, row };
}

const PASSED = {
  kyc_name: 'Ramesh Kumar',
  aadhaar_last4: '4821',
  aadhaar_status: 'passed',
} as const;
const COMPLETE: Partial<PartnerRow> = {
  ...PASSED,
  trade: 'electrician',
  experience_years: 5,
  work_area: 'Sector 62, Noida',
  selfie_status: 'passed',
  police_consent_at: '2026-11-12T09:00:00.000Z',
  police_status: 'pending',
  upi_id: 'ramesh@okbank',
  upi_name: 'Ramesh Kumar',
  upi_status: 'passed',
};

describe('partner onboarding (API-AUTH-05/06/07)', () => {
  it('goes from first sign-in to under review, one step at a time', async () => {
    const t = createTestApp();
    const phone = '+919812345678';
    const post = (path: string, body: object) =>
      request(t.app).post(`/api/v1${path}`).set('X-Client-Ip', '203.0.113.9').send(body);
    await post('/auth/otp', { phone, role: 'partner', preferred_language: 'hi' }).expect(200);
    const signedIn = await post('/auth/otp/verify', { phone, code: '123456' }).expect(200);
    expect(signedIn.body.data).toMatchObject({
      next_step: 'partner_onboarding',
      partner: { status: 'draft', aadhaar_masked: null, online: false },
      profile: { role: 'partner', preferred_language: 'hi' },
    });
    const token = signedIn.body.data.session.access_token as string;
    const api = (method: Method, path: string, body?: object) =>
      request(t.app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`).send(body);

    const early = await api('post', '/partner/onboarding/submit');
    expect(early.status).toBe(400);
    expect(early.body.error).toMatchObject({
      code: 'ONBOARDING_INCOMPLETE',
      details: { missing: ['trade', 'aadhaar', 'selfie', 'police_consent', 'upi'] },
    });

    await api('put', '/partner/onboarding/trade', {
      trade: 'cook',
      experience_years: 4,
      work_area: ' Noida ',
      referral_code: 'camp-7',
    }).expect(200);
    const { state } = (await api('post', '/partner/kyc/aadhaar/start').expect(200)).body.data;
    await api('post', '/partner/kyc/aadhaar/complete', { state, code: 'ok' }).expect(200);
    const photo = await request(t.app)
      .post('/api/v1/partner/kyc/selfie/photo')
      .set('Authorization', `Bearer ${token}`)
      .attach('photo', JPEG, 'me.jpg');
    expect(photo.status).toBe(201);
    await api('post', '/partner/kyc/selfie', photo.body.data).expect(200);
    await api('post', '/partner/kyc/police-consent', { consent: true }).expect(200);
    await api('put', '/partner/upi', { upi_id: 'cook@okbank' }).expect(200);
    const sent = await api('post', '/partner/onboarding/submit').expect(200);
    expect(sent.body.data).toMatchObject({
      status: 'under_review',
      trade: 'cook',
      work_area: 'Noida',
      referral_code: 'CAMP-7',
      kyc_name: 'Test Worker',
      aadhaar_masked: 'XXXX XXXX 4821',
      selfie_status: 'passed',
      police_status: 'pending',
      upi_status: 'passed',
      submitted_at: expect.any(String),
    });
    // Internal values never reach the app.
    for (const key of ['aadhaar_last4', 'aadhaar_reference', 'selfie_path', 'aadhaar_state']) {
      expect(sent.body.data).not.toHaveProperty(key);
    }
    const me = await api('get', '/auth/me').expect(200);
    expect(me.body.data.partner.status).toBe('under_review');
    // The name comes from the ID.
    expect(me.body.data.profile.full_name).toBe('Test Worker');
    // A second tap answers the same.
    await api('post', '/partner/onboarding/submit').expect(200);
  });

  it.each([
    ['draft', 'partner_onboarding'],
    ['under_review', 'partner_review'],
    ['not_approved', 'partner_review'],
    ['approved', 'home'],
  ] as const)('signing in with a %s application goes to %s', async (status, next) => {
    const t = worker({ status });
    await request(t.app)
      .post('/api/v1/auth/otp')
      .send({ phone: '+919876543210', role: 'partner' })
      .expect(200);
    const res = await request(t.app)
      .post('/api/v1/auth/otp/verify')
      .send({ phone: '+919876543210', code: '123456' });
    expect(res.body.data.next_step).toBe(next);
  });

  it('is for signed-in partners only', async () => {
    const t = worker();
    await request(t.app).get('/api/v1/partner/me').expect(401);
    const customer = t.addPhoneUser('+919800000009');
    const res = await request(t.app)
      .get('/api/v1/partner/me')
      .set('Authorization', `Bearer ${t.auth.issueToken(customer, 'aal1')}`);
    expect(res.status).toBe(403);
  });

  it.each([
    [{ trade: 'astronaut', experience_years: 1, work_area: 'Noida' }, 'trade'],
    [{ trade: 'cook', experience_years: 51, work_area: 'Noida' }, 'experience_years'],
    [{ trade: 'cook', experience_years: 1, work_area: '  ' }, 'work_area'],
    [
      { trade: 'cook', experience_years: 1, work_area: 'Noida', referral_code: 'a b' },
      'referral_code',
    ],
  ])('refuses trade details %j', async (body, field) => {
    const res = await worker().call('put', '/onboarding/trade', body);
    expect(res.status).toBe(400);
    expect(res.body.error.details).toHaveProperty(field);
  });

  it('keeps the sign-up referral code when left out; a new trade needs its own skill test', async () => {
    const t = worker({
      trade: 'cook',
      referral_code: 'CAMP-7',
      skill_test_status: 'passed',
      status: 'not_approved',
    });
    const body = { trade: 'cook', experience_years: 1, work_area: 'Noida' };
    await t.call('put', '/onboarding/trade', body).expect(200);
    expect(t.row()).toMatchObject({ referral_code: 'CAMP-7', skill_test_status: 'passed' });
    await t.call('put', '/onboarding/trade', { ...body, trade: 'plumber' }).expect(200);
    expect(t.row().skill_test_status).toBe('not_started');
  });
});

describe('Aadhaar through DigiLocker', () => {
  it('a failed check is KYC_FAILED and can be tried again', async () => {
    const t = worker();
    const failed = await t.aadhaar('fail');
    expect(failed.status).toBe(400);
    expect(failed.body.error.code).toBe('KYC_FAILED');
    expect(t.row().aadhaar_status).toBe('failed');
    expect((await t.aadhaar()).status).toBe(200);
  });

  it('a result works once, for the person who started it, for 30 minutes', async () => {
    const t = worker();
    const start = async () =>
      (await t.call('post', '/kyc/aadhaar/start').expect(200)).body.data.state as string;
    const complete = (state: string) =>
      t.call('post', '/kyc/aadhaar/complete', { state, code: 'ok' });
    expect((await complete('made-up')).body.error.code).toBe('KYC_FAILED');
    const other = t.addPhoneUser('+919800000008', { role: 'partner' });
    await t.store.startAadhaar(other, 'theirs', new Date(t.clock.now().getTime() + 60_000));
    expect((await complete('theirs')).status).toBe(400);
    const late = await start();
    t.clock.advance(30 * 60_000);
    expect((await complete(late)).status).toBe(400);
    t.clock.advance(1);
    const state = await start();
    expect((await complete(state)).status).toBe(200);
    expect((await complete(state)).status).toBe(400);
    expect(t.row().aadhaar_status).toBe('passed');
  });

  it('a failed repeat leaves a passed check alone', async () => {
    const t = worker(PASSED);
    expect((await t.aadhaar('fail')).status).toBe(400);
    expect(t.row().aadhaar_status).toBe('passed');
  });

  it("another person's Aadhaar clears the checks made for the first one", async () => {
    const t = worker({ ...COMPLETE, police_status: 'passed', status: 'not_approved' });
    expect((await t.aadhaar()).status).toBe(200); // the stub answers "Test Worker"
    expect(t.row()).toMatchObject({
      kyc_name: 'Test Worker',
      selfie_status: 'not_started',
      police_status: 'not_started',
      police_consent_at: null,
      upi_id: null,
    });
  });

  it('is limited to 20 starts an hour', async () => {
    const t = worker();
    for (let i = 0; i < 20; i++) await t.call('post', '/kyc/aadhaar/start').expect(200);
    const res = await t.call('post', '/kyc/aadhaar/start');
    expect(res.status).toBe(429);
    expect(res.headers['retry-after']).toBeDefined();
  });
});

describe('selfie', () => {
  it('stores a JPEG or PNG privately under the worker, then keeps only the checked photo', async () => {
    const t = worker(PASSED);
    const first = await t.upload(JPEG).expect(201);
    t.clock.advance(1000);
    const second = await t.upload(PNG).expect(201);
    expect(first.body.data.path).toMatch(new RegExp(`^${t.id}/selfie-\\d+\\.jpg$`));
    expect(second.body.data.path).toMatch(/\.png$/);
    expect(t.store.selfies.size).toBe(2);
    const res = await t.call('post', '/kyc/selfie', second.body.data);
    expect(res.body.data.selfie_status).toBe('passed');
    expect([...t.store.selfies.keys()]).toEqual([second.body.data.path]);
  });

  it('a photo that does not match asks for a retake', async () => {
    const t = worker(PASSED);
    const path = `${t.id}/nomatch.jpg`;
    await t.store.saveSelfie(path, JPEG, 'image/jpeg');
    const res = await t.call('post', '/kyc/selfie', { path });
    expect(res.status).toBe(200);
    expect(res.body.data.selfie_status).toBe('failed');
  });

  it('refuses other files, a wrong field, no file and more than 5 MB', async () => {
    const t = worker(PASSED);
    expect((await t.upload(Buffer.from('<svg/>'))).status).toBe(400);
    expect((await t.upload(JPEG, 'file')).status).toBe(400);
    expect((await t.call('post', '/kyc/selfie/photo', {})).status).toBe(400);
    const big = await t.upload(Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]));
    expect(big.status).toBe(413);
    expect(big.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(t.store.selfies.size).toBe(0);
  });

  it('refuses a photo that was never uploaded or belongs to someone else', async () => {
    const t = worker(PASSED);
    await t.store.saveSelfie('someone-else/selfie-1.jpg', JPEG, 'image/jpeg');
    for (const path of [
      'someone-else/selfie-1.jpg',
      `${t.id}/selfie-1.jpg`,
      `${t.id}/../someone-else/selfie-1.jpg`,
    ]) {
      expect((await t.call('post', '/kyc/selfie', { path })).status).toBe(400);
    }
  });

  it('needs the Aadhaar check first, and so does UPI', async () => {
    const t = worker();
    for (const res of [
      await t.upload(JPEG),
      await t.call('post', '/kyc/selfie', { path: 'x' }),
      await t.call('put', '/upi', { upi_id: 'ramesh@okbank' }),
    ]) {
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('AADHAAR_REQUIRED');
    }
  });
});

describe('UPI and police consent', () => {
  it('checks the format, then the name; a mismatch keeps the ID', async () => {
    const t = worker(PASSED);
    for (const upi_id of ['ramesh', 'ramesh@', '@bank', 'a b@bank', undefined, 5]) {
      const res = await t.call('put', '/upi', { upi_id });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('UPI_INVALID');
    }
    const mismatch = await t.call('put', '/upi', { upi_id: 'mismatch@okbank' });
    expect(mismatch.status).toBe(409);
    expect(mismatch.body.error).toMatchObject({
      code: 'UPI_NAME_MISMATCH',
      details: { upi_name: 'Someone Else' },
    });
    expect(t.row()).toMatchObject({ upi_id: 'mismatch@okbank', upi_status: 'failed' });
    expect((await t.call('put', '/upi', { upi_id: 'ramesh@okbank' })).status).toBe(200);
    expect(t.row().upi_status).toBe('passed');
  });

  it('ignores case, spacing and punctuation in names', async () => {
    const t = worker(PASSED);
    t.providers.upi.resolveName = async () => ({ name: 'RAMESH  KUMAR.' });
    expect((await t.call('put', '/upi', { upi_id: 'ramesh@okbank' })).status).toBe(200);
  });

  it('needs a real yes; after a failed police check, a new yes before sending again', async () => {
    const t = worker({ ...COMPLETE, police_status: 'failed', status: 'not_approved' });
    expect((await t.call('post', '/kyc/police-consent', { consent: false })).status).toBe(400);
    const blocked = await t.call('post', '/onboarding/submit');
    expect(blocked.body.error.details.missing).toEqual(['police_consent']);
    await t.call('post', '/kyc/police-consent', { consent: true }).expect(200);
    expect(t.row().police_status).toBe('pending');
    const sent = await t.call('post', '/onboarding/submit').expect(200);
    expect(sent.body.data).toMatchObject({ status: 'under_review', review_reason: null });
  });
});

describe('after sending', () => {
  it.each(['under_review', 'approved'] as const)('nothing can change while %s', async (status) => {
    const t = worker({ ...COMPLETE, status, submitted_at: '2026-11-12T09:30:00.000Z' });
    const before = { ...t.row() };
    const answers = [
      await t.call('put', '/onboarding/trade', {
        trade: 'cook',
        experience_years: 1,
        work_area: 'Noida',
      }),
      await t.call('post', '/kyc/aadhaar/start'),
      await t.upload(JPEG),
      await t.call('post', '/kyc/police-consent', { consent: true }),
      await t.call('put', '/upi', { upi_id: 'new@okbank' }),
    ];
    for (const res of answers) {
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('PARTNER_NOT_EDITABLE');
    }
    expect(t.row()).toEqual(before);
  });

  it('only an approved worker can go online', async () => {
    const t = worker({ ...COMPLETE, status: 'under_review' });
    const refused = await t.call('post', '/online', { online: true });
    expect(refused.status).toBe(403);
    expect(refused.body.error.code).toBe('PARTNER_NOT_APPROVED');
    t.row().status = 'approved';
    const on = await t.call('post', '/online', { online: true }).expect(200);
    expect(on.body.data.online).toBe(true);
    const off = await t.call('post', '/online', { online: false }).expect(200);
    expect(off.body.data.online).toBe(false);
    expect((await t.call('post', '/online', {})).status).toBe(400);
  });
});
