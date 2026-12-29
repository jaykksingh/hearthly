import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { PartnerRow } from '../src/data/types.js';
import { createTestApp } from './support/harness.js';

let n = 0;
function setup() {
  const t = createTestApp();
  const kavita = t.addUser({ email: 'kavita@hearthly.in', staffRole: 'verification' });
  const add = (name: string, patch: Partial<PartnerRow> = {}) => {
    const id = t.addPhoneUser(`+9198${String(++n).padStart(8, '0')}`, {
      role: 'partner',
      fullName: name,
    });
    Object.assign(t.store.partners.get(id)!, {
      trade: 'electrician',
      experience_years: 3,
      work_area: 'Noida',
      kyc_name: name,
      aadhaar_last4: '4821',
      aadhaar_status: 'passed',
      selfie_status: 'passed',
      police_consent_at: '2026-11-12T09:00:00.000Z',
      police_status: 'pending',
      upi_id: 'a@okbank',
      upi_name: name,
      upi_status: 'passed',
      status: 'under_review',
      submitted_at: '2026-11-12T09:00:00.000Z',
      ...patch,
    });
    return id;
  };
  const call = (
    method: 'get' | 'post' | 'patch',
    path: string,
    body?: object,
    token = kavita.aal2(),
  ) =>
    request(t.app)
      [method](`/api/v1/admin/verification${path}`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  const row = (id: string) => t.store.partners.get(id)!;
  return { ...t, kavita, add, call, row };
}
const OLD = '2026-11-10T09:00:00.000Z';

describe('GET /admin/verification (ADM-VER)', () => {
  it('lists applications under review, oldest first, with the derived status', async () => {
    const t = setup();
    t.add('Draft', { status: 'draft', submitted_at: null });
    t.add('Done', { status: 'approved' });
    t.add('Fresh');
    t.add('Police', { submitted_at: '2026-11-09T01:00:00.000Z' });
    t.add('Mismatch', { submitted_at: '2026-11-09T02:00:00.000Z', upi_status: 'failed' });
    t.add('Skill', { submitted_at: '2026-11-09T03:00:00.000Z', police_status: 'passed' });
    t.add('Ready', {
      submitted_at: '2026-11-09T04:00:00.000Z',
      police_status: 'passed',
      skill_test_status: 'passed',
    });
    const res = await t.call('get', '').expect(200);
    expect(res.body.data).toMatchObject({ total: 5, page: 1, page_size: 20 });
    expect(
      res.body.data.items.map((i: { full_name: string; queue_status: string }) => [
        i.full_name,
        i.queue_status,
      ]),
    ).toEqual([
      ['Police', 'police_pending'],
      ['Mismatch', 'name_mismatch'],
      ['Skill', 'skill_test_due'],
      ['Ready', 'ready_to_approve'],
      ['Fresh', 'new'],
    ]);
    expect(Object.keys(res.body.data.items[0]).sort()).toEqual(
      ['checks', 'full_name', 'phone', 'queue_status', 'trade', 'user_id', 'waiting_since'].sort(),
    );
  });

  it('filters by status, name and phone, and pages', async () => {
    const t = setup();
    const asha = t.add('Asha Devi', { submitted_at: OLD });
    t.add('Ravi', { submitted_at: OLD, upi_status: 'failed' });
    const names = async (query: string) =>
      (await t.call('get', query).expect(200)).body.data.items.map(
        (i: { full_name: string }) => i.full_name,
      );
    expect(await names('?status=name_mismatch')).toEqual(['Ravi']);
    expect(await names('?q=asha')).toEqual(['Asha Devi']);
    expect(await names('?q=%25')).toEqual([]);
    const phone = t.store.profiles.get(asha)!.phone!;
    expect(await names(`?q=${encodeURIComponent(phone.slice(3))}`)).toEqual(['Asha Devi']);
    expect(await names('?status=&q=&page=2&page_size=1')).toEqual(['Ravi']);
    expect((await t.call('get', '?status=nope')).status).toBe(400);
  });

  it.each(['ops', 'finance', 'support'] as const)('%s staff have no access', async (staffRole) => {
    const t = setup();
    const id = t.add('Asha');
    const other = t.addUser({ email: 'x@hearthly.in', staffRole });
    expect((await t.call('get', '', undefined, other.aal2())).status).toBe(403);
    expect((await t.call('post', `/${id}/approve`, {}, other.aal2())).status).toBe(403);
  });

  it('needs the two-step code', async () => {
    const t = setup();
    const res = await t.call('get', '', undefined, t.kavita.aal1());
    expect(res.body.error.code).toBe('MFA_REQUIRED');
  });

  it('detail: 404 for unknown people, customers and unsent applications', async () => {
    const t = setup();
    const draft = t.add('Draft', { status: 'draft', submitted_at: null });
    const customer = t.addPhoneUser('+919700000001');
    for (const id of [draft, customer, '00000000-0000-4000-8000-000000000000']) {
      expect((await t.call('get', `/${id}`)).status).toBe(404);
      expect((await t.call('post', `/${id}/chase-police`)).status).toBe(404);
    }
    expect((await t.call('get', '/not-an-id')).status).toBe(400);
  });
});

describe('decisions', () => {
  it('approval waits for the police check, then lets the worker go online as a helper', async () => {
    const t = setup();
    const id = t.add('Asha');
    const blocked = await t.call('post', `/${id}/approve`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe('APPROVAL_BLOCKED');
    expect(t.store.audit).toHaveLength(0);

    const checked = await t.call('patch', `/${id}/checks`, { police: 'passed' }).expect(200);
    expect(checked.body.data).toMatchObject({
      can_approve: true,
      helper_only_until_skill_test: true,
      checks: { police: 'passed', aadhaar_ekyc: 'passed' },
    });
    const approved = await t.call('post', `/${id}/approve`).expect(200);
    expect(approved.body.data).toMatchObject({
      can_approve: false,
      partner: { status: 'approved', helper_only: true, aadhaar_masked: 'XXXX XXXX 4821' },
    });
    expect(JSON.stringify(approved.body)).not.toMatch(/aadhaar_reference|selfie_path/);
    expect(t.texts).toHaveLength(1);

    const online = await request(t.app)
      .post('/api/v1/partner/online')
      .set('Authorization', `Bearer ${t.auth.issueToken(id, 'aal1')}`)
      .send({ online: true });
    expect(online.status).toBe(200);

    // After approval only the skill test can change; passing it ends helper-only.
    expect((await t.call('patch', `/${id}/checks`, { police: 'failed' })).status).toBe(409);
    await t.call('patch', `/${id}/checks`, { skill_test: 'passed' }).expect(200);
    expect(t.row(id).helper_only).toBe(false);

    expect(t.store.auditActions()).toEqual([
      'admin.verification.checks_updated',
      'admin.verification.approved',
      'admin.verification.checks_updated',
    ]);
    expect(t.store.audit[1]).toMatchObject({
      actor_id: t.kavita.id,
      target_type: 'user',
      target_id: id,
      metadata: { by_staff_role: 'verification', helper_only: true },
    });
  });

  it('rejection stores the reason, texts it, and the worker can fix and send again', async () => {
    const t = setup();
    const id = t.add('Asha');
    expect((await t.call('post', `/${id}/reject`, { reason: ' ' })).status).toBe(400);
    const res = await t.call('post', `/${id}/reject`, { reason: 'Photo is blurred.' }).expect(200);
    expect(res.body.data.partner).toMatchObject({
      status: 'not_approved',
      review_reason: 'Photo is blurred.',
    });
    expect(t.texts[0].message).toContain('Photo is blurred.');
    // Decided already: a second person's click changes nothing.
    const late = await t.call('post', `/${id}/reject`, { reason: 'Again' });
    expect(late.body.error.code).toBe('NOT_UNDER_REVIEW');

    const again = await request(t.app)
      .post('/api/v1/partner/onboarding/submit')
      .set('Authorization', `Bearer ${t.auth.issueToken(id, 'aal1')}`);
    expect(again.body.data).toMatchObject({ status: 'under_review', review_reason: null });
  });

  it('a decision that cannot be recorded does not happen', async () => {
    const t = setup();
    const id = t.add('Asha', { police_status: 'passed' });
    t.store.failAudit = true;
    expect((await t.call('post', `/${id}/approve`)).status).toBe(500);
    expect(t.row(id).status).toBe('under_review');
    expect(t.texts).toEqual([]);
  });

  it('a failed SMS never undoes a decision, but a document request says it failed', async () => {
    const t = setup();
    const id = t.add('Asha', { police_status: 'passed' });
    t.smsProvider.fail = true;
    const doc = await t.call('post', `/${id}/request-document`, { document: 'selfie' });
    expect(doc.status).toBe(502);
    expect(doc.body.error.code).toBe('SMS_SEND_FAILED');
    expect((await t.call('post', `/${id}/approve`)).status).toBe(200);
  });

  it('asks for a document in the language of the worker; chasing is recorded', async () => {
    const t = setup();
    const id = t.add('Asha');
    t.store.profiles.get(id)!.preferred_language = 'hi';
    const ask = await t.call('post', `/${id}/request-document`, {
      document: 'police_form',
      note: 'Page 2',
    });
    expect(ask.body).toEqual({ data: { ok: true } });
    expect(t.texts[0].message).toMatch(/पुलिस.*Page 2/);
    expect((await t.call('post', `/${id}/request-document`, { document: 'x' })).status).toBe(400);
    const chase = await t.call('post', `/${id}/chase-police`).expect(200);
    expect(chase.body).toEqual({ data: { ok: true } });
    expect(t.store.auditActions()).toEqual([
      'admin.verification.document_requested',
      'admin.verification.police_chased',
    ]);
    expect(t.row(id).status).toBe('under_review');
    expect((await t.call('patch', `/${id}/checks`, {})).status).toBe(400);
  });
});
