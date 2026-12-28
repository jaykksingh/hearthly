import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from './support/harness.js';

const flat = {
  kind: 'flat',
  society_name: 'Ace City',
  tower: 'B',
  flat_no: '1203',
  area: 'Greater Noida West',
  city: 'Greater Noida',
  pincode: '201306',
  gate_approval: 'gate_app',
  lat: 28.6,
  lng: 77.4,
};

/** A customer signed in on the app (as after POST /auth/otp/verify). */
function customer() {
  const t = createTestApp();
  const id = t.addPhoneUser('+919876543210');
  const token = t.auth.issueToken(id, 'aal1');
  const post = (body: unknown) =>
    request(t.app)
      .post('/api/v1/onboarding/customer')
      .set('Authorization', `Bearer ${token}`)
      .send(body as object);
  return { ...t, id, token, post };
}

describe('POST /onboarding/customer (API-AUTH-04)', () => {
  it('saves the name, optional email and the first (default) address in one call', async () => {
    const t = customer();
    const res = await t.post({
      full_name: '  Anita Sharma ',
      email: 'Anita@Example.com',
      referral_code: 'friend-10',
      address: flat,
    });
    expect(res.status).toBe(201);
    expect(res.body.data.profile).toMatchObject({
      id: t.id,
      full_name: 'Anita Sharma',
      email: 'anita@example.com',
      role: 'customer',
    });
    expect(res.body.data.address).toMatchObject({
      ...flat,
      label: 'Home',
      house_no: null,
      user_id: t.id,
      is_default: true,
    });
    expect(t.store.referralCodes.get(t.id)).toBe('FRIEND-10');
    // The next sign-in goes straight home.
    const me = await request(t.app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${t.token}`);
    expect(me.body.data.profile.full_name).toBe('Anita Sharma');
  });

  it('is idempotent: a second call updates the profile and the same default address', async () => {
    const t = customer();
    const first = await t.post({ full_name: 'Anita', address: flat });
    const second = await t.post({
      full_name: 'Anita S',
      email: '',
      address: {
        kind: 'house',
        house_no: '12',
        street: 'MG Road',
        area: 'Sector 4',
        city: 'Noida',
        pincode: '201301',
        gate_approval: 'no_gate',
        // Fields of the other kind are dropped.
        society_name: 'Ace City',
        flat_no: '1203',
      },
    });
    expect(second.status).toBe(201);
    expect(second.body.data.address.id).toBe(first.body.data.address.id);
    expect(second.body.data.address).toMatchObject({
      kind: 'house',
      house_no: '12',
      society_name: null,
      flat_no: null,
      tower: null,
    });
    expect(second.body.data.profile).toMatchObject({ full_name: 'Anita S', email: null });
    expect(t.store.addresses.get(t.id)).toHaveLength(1);
  });

  it('an empty name is a validation error (and nothing is saved)', async () => {
    const t = customer();
    const res = await t.post({ full_name: '   ', address: flat });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.details.full_name).toEqual(['Enter your name.']);
    expect(t.store.addresses.get(t.id)).toBeUndefined();
    expect(t.store.profiles.get(t.id)?.full_name).toBeNull();
  });

  it('points at the address field that is wrong', async () => {
    const t = customer();
    const res = await t.post({
      full_name: 'Anita',
      email: 'not-an-email',
      address: { ...flat, society_name: '', flat_no: undefined, pincode: '012345' },
    });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details).sort()).toEqual([
      'address.flat_no',
      'address.pincode',
      'address.society_name',
      'email',
    ]);
  });

  it('a house needs a house number; gate approval is required', async () => {
    const t = customer();
    const res = await t.post({
      full_name: 'Anita',
      address: { kind: 'house', area: 'a', city: 'c', pincode: '201301' },
    });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toHaveProperty(['address.house_no']);
    expect(res.body.error.details).toHaveProperty(['address.gate_approval']);
  });

  it('only signed-in customers', async () => {
    const t = customer();
    expect((await request(t.app).post('/api/v1/onboarding/customer').send({})).status).toBe(401);
    const admin = t.addUser({ email: 'boss@hearthly.in' });
    const res = await request(t.app)
      .post('/api/v1/onboarding/customer')
      .set('Authorization', `Bearer ${admin.aal2()}`)
      .send({ full_name: 'X', address: flat });
    expect(res.status).toBe(403);
  });
});
