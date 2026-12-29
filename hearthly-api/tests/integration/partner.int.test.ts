/**
 * Partner onboarding and the verification queue against the local Supabase stack: the SQL in
 * 20261229000100_partner_profiles.sql and the private selfie bucket. The routes run for real;
 * staff and workers are signed in by a small AuthGateway stand-in, because sign-in itself is
 * covered by admin.int.test.ts.
 */
import { randomInt, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import type { TokenClaims } from '../../src/auth/gateway.js';
import { SupabaseAuthGateway } from '../../src/auth/supabaseGateway.js';
import { SupabaseStore } from '../../src/data/supabaseStore.js';
import { silentLogger } from '../../src/http/logger.js';
import { createStubProviders } from '../../src/providers/stub.js';

const url = process.env.SUPABASE_URL!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const anonKey = process.env.SUPABASE_ANON_KEY!;
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(url, serviceKey, noSession);
const store = new SupabaseStore(service);

/** Bearer token = "<user id>:<aal>". */
class TestAuth extends SupabaseAuthGateway {
  override async verifyAccessToken(token: string): Promise<TokenClaims> {
    const [userId, aal] = token.split(':');
    return {
      userId,
      email: null,
      aal: aal === 'aal2' ? 'aal2' : 'aal1',
      sessionStartedAt: Date.now(),
      expiresAt: null,
    };
  }
}

const app = createApp({
  store,
  auth: new TestAuth(url, serviceKey, service),
  providers: createStubProviders(silentLogger),
  logger: silentLogger,
  now: () => new Date(),
  sessionMaxMs: 12 * 3_600_000,
  passwordPepper: 'integration-pepper-0123456789abcdef',
  legacyPasswordFallback: true,
  adminAppUrl: null,
  corsOrigins: [],
  trustProxy: false,
  jsonBodyLimit: '100kb',
});

const created: string[] = [];
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500, 1)]);

async function createPhoneAccount(metadata: Record<string, unknown>) {
  const phone = `+917${String(randomInt(1e9)).padStart(9, '0')}`;
  const { data, error } = await service.auth.admin.createUser({
    phone,
    phone_confirm: true,
    user_metadata: metadata,
  });
  if (error) throw error;
  created.push(data.user.id);
  return { id: data.user.id, phone };
}

async function createVerifier() {
  const { data, error } = await service.auth.admin.createUser({
    email: `it-${randomUUID().slice(0, 8)}@hearthly.test`,
    password: randomUUID(),
    email_confirm: true,
  });
  if (error) throw error;
  const id = data.user.id;
  created.push(id);
  await service.from('profiles').update({ role: 'admin' }).eq('id', id).throwOnError();
  await service
    .from('staff_members')
    .insert({ user_id: id, staff_role: 'verification' })
    .throwOnError();
  return id;
}

const as = (token: string) => ({
  call: (method: 'get' | 'post' | 'put' | 'patch', path: string, body?: object) =>
    request(app)[method](`/api/v1${path}`).set('Authorization', `Bearer ${token}`).send(body),
  upload: (photo: Buffer) =>
    request(app)
      .post('/api/v1/partner/kyc/selfie/photo')
      .set('Authorization', `Bearer ${token}`)
      .attach('photo', photo, 'me.jpg'),
});

/** A worker who completed every step through the API and sent the application. */
async function submittedWorker(fullName: string, upi = 'worker@okbank') {
  const account = await createPhoneAccount({ role: 'partner', full_name: fullName });
  const me = as(`${account.id}:aal1`);
  await me
    .call('put', '/partner/onboarding/trade', {
      trade: 'plumber',
      experience_years: 7,
      work_area: 'Noida',
    })
    .expect(200);
  const start = await me.call('post', '/partner/kyc/aadhaar/start').expect(200);
  const { state } = start.body.data;
  await me.call('post', '/partner/kyc/aadhaar/complete', { state, code: 'ok' }).expect(200);
  // Single use in the database too.
  await me.call('post', '/partner/kyc/aadhaar/complete', { state, code: 'ok' }).expect(400);
  const photo = await me.upload(JPEG).expect(201);
  await me.call('post', '/partner/kyc/selfie', photo.body.data).expect(200);
  await me.call('post', '/partner/kyc/police-consent', { consent: true }).expect(200);
  await me
    .call('put', '/partner/upi', { upi_id: upi })
    .expect(upi.startsWith('mismatch') ? 409 : 200);
  const sent = await me.call('post', '/partner/onboarding/submit').expect(200);
  expect(sent.body.data.status).toBe('under_review');
  return { ...account, me, selfie: photo.body.data.path as string };
}

afterAll(async () => {
  for (const id of created) {
    const { data } = await service.storage.from('kyc-selfies').list(id);
    if (data?.length) {
      await service.storage.from('kyc-selfies').remove(data.map((f) => `${id}/${f.name}`));
    }
    await service.auth.admin.deleteUser(id);
  }
});

describe('partner profiles in the database', () => {
  it('the signup trigger gives partners (only) a draft application', async () => {
    const partner = await createPhoneAccount({ role: 'partner', referral_code: 'camp-7' });
    const customer = await createPhoneAccount({ role: 'customer' });
    expect(await store.getPartner(partner.id)).toMatchObject({
      status: 'draft',
      referral_code: 'CAMP-7',
    });
    expect(await store.getPartner(customer.id)).toBeNull();
  });

  it('a role can switch only while the account was never used', async () => {
    const a = await createPhoneAccount({ role: 'customer' });
    expect(await store.switchUnusedRole(a.id, 'partner')).toBe(true);
    expect((await store.getProfile(a.id))?.role).toBe('partner');
    expect(await store.getPartner(a.id)).toMatchObject({ status: 'draft' });
    expect(await store.switchUnusedRole(a.id, 'customer')).toBe(true);
    expect(await store.getPartner(a.id)).toBeNull();
    const digits = a.phone.slice(1);
    await store.beginOtpSend(digits, `otp:it-${a.id}`);
    expect(await store.phoneVerified(digits)).toBe(false);
    await store.markPhoneVerified(digits);
    expect(await store.phoneVerified(digits)).toBe(true);
    expect(await store.switchUnusedRole(a.id, 'partner')).toBe(false);
    await service.from('otp_attempts').delete().eq('phone', digits).throwOnError();
  });

  it('refuses an incomplete submission even past the API', async () => {
    const a = await createPhoneAccount({ role: 'partner' });
    const { error } = await service
      .from('partner_profiles')
      .update({ status: 'under_review', submitted_at: new Date().toISOString() })
      .eq('user_id', a.id);
    expect(error?.message).toContain('partner_profiles_submitted_is_complete');
  });

  it('the public key can reach neither the table, the functions nor the selfies', async () => {
    const w = await submittedWorker('Private Person');
    const anon = createClient(url, anonKey, noSession);
    expect((await anon.from('partner_profiles').select('user_id')).error).not.toBeNull();
    for (const [fn, args] of [
      ['verification_subject', { p_user_id: w.id }],
      ['verification_queue', { p_status: null, p_q: null, p_limit: 1, p_offset: 0 }],
      ['switch_unused_role', { p_user_id: w.id, p_role: 'customer' }],
    ] as const) {
      expect((await anon.rpc(fn, args)).error, fn).not.toBeNull();
    }
    expect((await anon.storage.from('kyc-selfies').download(w.selfie)).error).not.toBeNull();
    const open = await fetch(`${url}/storage/v1/object/public/kyc-selfies/${w.selfie}`);
    expect(open.ok).toBe(false);
    const own = await service.storage.from('kyc-selfies').download(w.selfie);
    expect(own.data?.size).toBe(JPEG.length);
  });
});

describe('verification queue in the database', () => {
  it('lists, searches, decides and audits in one go', async () => {
    const tag = randomUUID().slice(0, 8);
    const staff = await createVerifier();
    const admin = as(`${staff}:aal2`);
    const first = await submittedWorker(`Asha ${tag}`);
    const second = await submittedWorker(`Ravi ${tag}`, 'mismatch@okbank');

    const list = await admin.call('get', `/admin/verification?q=${tag}`).expect(200);
    expect(list.body.data.total).toBe(2);
    expect(
      list.body.data.items.map((i: Record<string, unknown>) => [i.user_id, i.queue_status]),
    ).toEqual([
      [first.id, 'new'],
      [second.id, 'name_mismatch'],
    ]);
    const get = async (query: string) =>
      (await admin.call('get', `/admin/verification?${query}`).expect(200)).body.data;
    expect((await get(`q=${tag}&status=name_mismatch`)).total).toBe(1);
    expect((await get(`q=${tag}&page=2&page_size=1`)).items[0].user_id).toBe(second.id);
    expect((await get(`q=${encodeURIComponent(first.phone)}`)).items[0].user_id).toBe(first.id);
    expect((await get('q=%25')).total).toBe(0);

    const path = `/admin/verification/${first.id}`;
    const blocked = await admin.call('post', `${path}/approve`);
    expect(blocked.body.error.code).toBe('APPROVAL_BLOCKED');
    await admin.call('post', `${path}/chase-police`).expect(200);
    await admin.call('patch', `${path}/checks`, { police: 'passed' }).expect(200);
    const approved = await admin.call('post', `${path}/approve`).expect(200);
    expect(approved.body.data.partner).toMatchObject({ status: 'approved', helper_only: true });
    expect(JSON.stringify(approved.body)).not.toContain('aadhaar_state');
    await first.me.call('post', '/partner/online', { online: true }).expect(200);
    await second.me.call('post', '/partner/online', { online: true }).expect(403);
    await admin.call('patch', `${path}/checks`, { police: 'failed' }).expect(409);
    const skilled = await admin.call('patch', `${path}/checks`, { skill_test: 'passed' });
    expect(skilled.body.data.partner.helper_only).toBe(false);

    await admin
      .call('post', `/admin/verification/${second.id}/reject`, { reason: 'UPI name differs' })
      .expect(200);
    const mine = await second.me.call('get', '/partner/me').expect(200);
    expect(mine.body.data).toMatchObject({
      status: 'not_approved',
      review_reason: 'UPI name differs',
    });
    await second.me.call('put', '/partner/upi', { upi_id: 'ravi@okbank' }).expect(200);
    await second.me.call('post', '/partner/onboarding/submit').expect(200);

    const { data: audit } = await service
      .from('audit_logs')
      .select('action, actor_id, metadata')
      .eq('target_id', first.id)
      .order('created_at');
    expect(audit?.map((a) => a.action)).toEqual([
      'admin.verification.police_chased',
      'admin.verification.checks_updated',
      'admin.verification.approved',
      'admin.verification.checks_updated',
    ]);
    expect(audit?.every((a) => a.actor_id === staff)).toBe(true);
    expect(audit?.[2].metadata).toMatchObject({ helper_only: true, upi_status: 'passed' });
  });

  it('two people deciding at once: exactly one decision counts', async () => {
    const admin = as(`${await createVerifier()}:aal2`);
    const w = await submittedWorker('Race Case');
    const path = `/admin/verification/${w.id}`;
    await admin.call('patch', `${path}/checks`, { police: 'passed' }).expect(200);
    const answers = await Promise.all([
      admin.call('post', `${path}/approve`),
      admin.call('post', `${path}/reject`, { reason: 'No' }),
    ]);
    expect(answers.map((a) => a.status).sort()).toEqual([200, 409]);
  });
});
