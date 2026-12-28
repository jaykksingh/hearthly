import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { pepperPassword } from '../src/auth/passwords.js';
import { createTestApp, FORWARDING_SECRET, PEPPER } from './support/harness.js';

const forwarded = { 'X-Client-Forwarding-Secret': FORWARDING_SECRET, 'X-Client-Ip': '203.0.113.5' };

function setup(opts: Parameters<typeof createTestApp>[0] = {}) {
  const t = createTestApp(opts);
  const boss = t.addUser({ email: 'boss@hearthly.in', fullName: 'Priya Boss' });
  const as = (token: string) => ({ Authorization: `Bearer ${token}`, ...forwarded });
  const invite = (body: unknown, token = boss.aal2()) =>
    request(t.app)
      .post('/api/v1/admin/staff/invites')
      .set(as(token))
      .send(body as object);
  /** The token from the last invite email (the part after #token=). */
  const lastToken = () => /#token=([A-Za-z0-9_-]{43})/.exec(t.emails.at(-1)?.text ?? '')?.[1] ?? '';
  const accept = (body: Record<string, unknown>) =>
    request(t.app).post('/api/v1/admin/auth/invite/accept').set(forwarded).send(body);
  return { ...t, boss, as, invite, lastToken, accept };
}

describe('staff invites (ADM-STF-02)', () => {
  it('invites by email with a role, emails a one-time link, lists it and audits it', async () => {
    const t = setup();
    const res = await t.invite({ email: ' New.Ops@Hearthly.in ', staff_role: 'ops' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      email: 'new.ops@hearthly.in',
      staff_role: 'ops',
      invited_by: t.boss.id,
      invited_by_name: 'Priya Boss',
      expires_at: '2026-11-19T10:00:00.000Z',
    });
    expect(res.body.data).not.toHaveProperty('token_hash');

    expect(t.emails).toHaveLength(1);
    expect(t.emails[0]).toMatchObject({ to: 'new.ops@hearthly.in' });
    expect(t.emails[0].text).toContain('Priya Boss invited you to Hearthly Admin as Ops');
    expect(t.emails[0].text).toMatch(/http:\/\/localhost:3000\/invite#token=[A-Za-z0-9_-]{43}/);

    const list = await request(t.app).get('/api/v1/admin/staff/invites').set(t.as(t.boss.aal2()));
    expect(list.body.data.items).toEqual([
      expect.objectContaining({ email: 'new.ops@hearthly.in', expired: false }),
    ]);

    const entry = t.store.audit.find((a) => a.action === 'admin.staff.invited')!;
    expect(entry).toMatchObject({
      actor_id: t.boss.id,
      target_type: 'staff_invite',
      target_id: res.body.data.id,
      ip: '203.0.113.5',
      metadata: expect.objectContaining({ email: 'new.ops@hearthly.in', staff_role: 'ops' }),
    });
    // The token itself is never stored or logged in the audit trail.
    expect(JSON.stringify(t.store.audit)).not.toContain(t.lastToken());
  });

  it('refuses a second open invite, an existing staff member and another account', async () => {
    const t = setup();
    await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' }).expect(201);
    expect(
      (await t.invite({ email: 'a@hearthly.in', staff_role: 'finance' })).body.error.code,
    ).toBe('INVITE_PENDING');
    expect((await t.invite({ email: 'boss@hearthly.in', staff_role: 'ops' })).body.error.code).toBe(
      'ALREADY_STAFF',
    );
    t.addUser({ email: 'cust@hearthly.in', role: 'customer' });
    const other = await t.invite({ email: 'cust@hearthly.in', staff_role: 'ops' });
    expect(other.status).toBe(409);
    expect(other.body.error.code).toBe('EMAIL_IN_USE');
    expect(t.emails).toHaveLength(1);
  });

  it('an expired invite is flagged and can be replaced', async () => {
    const t = setup();
    await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' }).expect(201);
    t.clock.advance(7 * 24 * 3_600_000 + 1000);
    const list = await request(t.app).get('/api/v1/admin/staff/invites').set(t.as(t.boss.aal2()));
    expect(list.body.data.items[0].expired).toBe(true);
    const again = await t.invite({ email: 'a@hearthly.in', staff_role: 'finance' });
    expect(again.status).toBe(201);
    const audit = t.store.audit.filter((a) => a.action === 'admin.staff.invited');
    expect(audit[1].metadata.replaced_invite_id).toBe(audit[0].target_id);
  });

  it('validates the body', async () => {
    const t = setup();
    const res = await t.invite({ email: 'nope', staff_role: 'owner' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details).sort()).toEqual(['email', 'staff_role']);
  });

  it('revokes an invite (audited first); the link stops working', async () => {
    const t = setup();
    const created = await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' });
    const token = t.lastToken();
    await request(t.app)
      .delete(`/api/v1/admin/staff/invites/${created.body.data.id}`)
      .set(t.as(t.boss.aal2()))
      .expect(204);
    expect(t.store.auditActions()).toContain('admin.staff.invite_revoked');
    const lookup = await request(t.app).post('/api/v1/admin/auth/invite/lookup').send({ token });
    expect(lookup.status).toBe(404);
    expect(lookup.body.error).toMatchObject({
      code: 'INVITE_INVALID',
      details: { status: 'revoked' },
    });
    const twice = await request(t.app)
      .delete(`/api/v1/admin/staff/invites/${created.body.data.id}`)
      .set(t.as(t.boss.aal2()));
    expect(twice.status).toBe(404);
  });

  it('no invite without its audit entry, and none left behind when the email fails', async () => {
    const t = setup();
    t.store.failAudit = true;
    expect((await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' })).status).toBe(500);
    expect(t.emails).toHaveLength(0);
    t.store.failAudit = false;
    expect((await t.store.listStaffInvites()).length).toBe(0);

    t.mail.fail = true;
    const res = await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' });
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('INVITE_SEND_FAILED');
    expect((await t.store.listStaffInvites()).length).toBe(0);
    t.mail.fail = false;
    expect((await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' })).status).toBe(201);
  });

  it('answers 503 INVITES_UNAVAILABLE when the console URL is not configured', async () => {
    const t = setup({ adminAppUrl: null });
    const res = await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('INVITES_UNAVAILABLE');
  });

  it('is super_admin only (403 for other roles, MFA_REQUIRED for aal1)', async () => {
    const t = setup();
    const ops = t.addUser({ email: 'ops@hearthly.in', staffRole: 'ops' });
    expect((await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' }, ops.aal2())).status).toBe(
      403,
    );
    const aal1 = await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' }, t.boss.aal1());
    expect(aal1.body.error.code).toBe('MFA_REQUIRED');
    const list = await request(t.app).get('/api/v1/admin/staff/invites').set(t.as(ops.aal2()));
    expect(list.status).toBe(403);
  });
});

describe('accepting an invite', () => {
  it('lookup shows who is invited; accept creates a staff account that can sign in', async () => {
    const t = setup();
    await t.invite({ email: 'nisha@hearthly.in', staff_role: 'finance' }).expect(201);
    const token = t.lastToken();

    const lookup = await request(t.app).post('/api/v1/admin/auth/invite/lookup').send({ token });
    expect(lookup.status).toBe(200);
    expect(lookup.body.data).toEqual({
      email: 'nisha@hearthly.in',
      staff_role: 'finance',
      expires_at: '2026-11-19T10:00:00.000Z',
      invited_by_name: 'Priya Boss',
    });

    const res = await t.accept({ token, full_name: 'Nisha Rao', password: 'Long#Password1' });
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ email: 'nisha@hearthly.in', staff_role: 'finance' });

    // Stored peppered, like every admin password; no session is handed out here.
    const user = [...t.auth.users.values()].find((u) => u.email === 'nisha@hearthly.in')!;
    expect(user.password).toBe(pepperPassword(PEPPER, 'Long#Password1'));
    expect(res.body.data).not.toHaveProperty('session');
    expect(t.store.profiles.get(user.id)).toMatchObject({ role: 'admin', full_name: 'Nisha Rao' });
    expect(t.store.staff.get(user.id)?.staff_role).toBe('finance');
    expect(t.store.audit.at(-1)).toMatchObject({
      action: 'admin.staff.invite_accepted',
      actor_id: user.id,
      target_type: 'staff_invite',
      ip: '203.0.113.5',
    });

    // The normal sign-in works, with the two-step enrolment still to do.
    const signIn = await request(t.app)
      .post('/api/v1/admin/auth/sign-in')
      .set(forwarded)
      .send({ email: 'nisha@hearthly.in', password: 'Long#Password1' });
    expect(signIn.status).toBe(200);
    expect(signIn.body.data).toMatchObject({
      mfa: { enrolled: false },
      staff_role: 'finance',
      landing: '/payments',
    });

    // The link works once.
    const again = await t.accept({ token, full_name: 'X', password: 'Long#Password1' });
    expect(again.body.error).toMatchObject({
      code: 'INVITE_INVALID',
      details: { status: 'accepted' },
    });
    expect(
      (await request(t.app).get('/api/v1/admin/staff/invites').set(t.as(t.boss.aal2()))).body.data
        .items,
    ).toEqual([]);
  });

  it('expired and unknown tokens are INVITE_INVALID', async () => {
    const t = setup();
    await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' }).expect(201);
    const token = t.lastToken();
    t.clock.advance(7 * 24 * 3_600_000 + 1000);
    const expired = await t.accept({ token, full_name: 'A', password: 'Long#Password1' });
    expect(expired.status).toBe(404);
    expect(expired.body.error.details.status).toBe('expired');
    const unknown = await request(t.app)
      .post('/api/v1/admin/auth/invite/lookup')
      .send({ token: 'x'.repeat(43) });
    expect(unknown.body.error.details.status).toBe('not_found');
    expect([...t.auth.users.values()].some((u) => u.email === 'a@hearthly.in')).toBe(false);
  });

  it('checks the name and password before anything is created', async () => {
    const t = setup();
    await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' }).expect(201);
    const res = await t.accept({ token: t.lastToken(), full_name: ' ', password: 'short' });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details).sort()).toEqual(['full_name', 'password']);
    expect([...t.auth.users.values()].some((u) => u.email === 'a@hearthly.in')).toBe(false);
  });

  it('when the acceptance cannot be recorded, the new account is deleted and the link still works', async () => {
    const t = setup();
    await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' }).expect(201);
    const token = t.lastToken();
    t.store.failAudit = true;
    expect((await t.accept({ token, full_name: 'A', password: 'Long#Password1' })).status).toBe(
      500,
    );
    expect(t.auth.deletedUsers).toHaveLength(1);
    expect([...t.auth.users.values()].some((u) => u.email === 'a@hearthly.in')).toBe(false);
    t.store.failAudit = false;
    expect((await t.accept({ token, full_name: 'A', password: 'Long#Password1' })).status).toBe(
      201,
    );
  });

  it('revoked between lookup and accept: the account is removed again', async () => {
    const t = setup();
    const created = await t.invite({ email: 'a@hearthly.in', staff_role: 'ops' });
    const token = t.lastToken();
    // Revoke lands after the token was checked (simulated: the store refuses completion).
    const complete = t.store.completeStaffInvite.bind(t.store);
    t.store.completeStaffInvite = async (...args) => {
      await t.store.revokeStaffInvite(created.body.data.id, t.boss.id);
      return complete(...args);
    };
    const res = await t.accept({ token, full_name: 'A', password: 'Long#Password1' });
    expect(res.status).toBe(404);
    expect(t.auth.deletedUsers).toHaveLength(1);
  });
});

describe('PATCH /admin/staff/:userId (roles, ADM-STF-03)', () => {
  it('changes the role, signs the person out everywhere and audits both', async () => {
    const t = setup();
    const ops = t.addUser({ email: 'ops@hearthly.in', staffRole: 'ops' });
    const opsToken = ops.aal2();
    t.clock.advance(2000);
    const res = await request(t.app)
      .patch(`/api/v1/admin/staff/${ops.id}`)
      .set(t.as(t.boss.aal2()))
      .send({ staff_role: 'finance' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ user_id: ops.id, staff_role: 'finance' });
    expect(t.store.staff.get(ops.id)?.staff_role).toBe('finance');

    const entries = t.store.audit.filter((a) => a.target_id === ops.id);
    expect(entries.map((a) => a.action)).toEqual(['admin.staff.role_changed', 'admin.sign_out']);
    expect(entries[0].metadata).toMatchObject({
      from: 'ops',
      to: 'finance',
      by_staff_role: 'super_admin',
    });
    expect(entries[1].metadata).toMatchObject({ reason: 'role_changed', everywhere: true });

    const me = await request(t.app).get('/api/v1/admin/me').set(t.as(opsToken));
    expect(me.status).toBe(401);
    expect(me.body.error.details).toEqual({
      reason: 'session_revoked',
      revoked_because: 'role_changed',
    });
    expect(me.body.error.message).toMatch(/changed your role/);
  });

  it('nobody changes their own role; unknown people are 404; the same role changes nothing', async () => {
    const t = setup();
    const own = await request(t.app)
      .patch(`/api/v1/admin/staff/${t.boss.id}`)
      .set(t.as(t.boss.aal2()))
      .send({ staff_role: 'ops' });
    expect(own.status).toBe(403);
    expect(own.body.error.code).toBe('CANNOT_CHANGE_OWN_ROLE');

    const customer = t.addUser({ email: 'c@x.in', role: 'customer' });
    const missing = await request(t.app)
      .patch(`/api/v1/admin/staff/${customer.id}`)
      .set(t.as(t.boss.aal2()))
      .send({ staff_role: 'ops' });
    expect(missing.status).toBe(404);

    const ops = t.addUser({ email: 'ops@hearthly.in', staffRole: 'ops' });
    const same = await request(t.app)
      .patch(`/api/v1/admin/staff/${ops.id}`)
      .set(t.as(t.boss.aal2()))
      .send({ staff_role: 'ops' });
    expect(same.status).toBe(200);
    expect(t.store.audit).toEqual([]);
  });

  it('no change without its audit entry', async () => {
    const t = setup();
    const ops = t.addUser({ email: 'ops@hearthly.in', staffRole: 'ops' });
    t.store.failAudit = true;
    const res = await request(t.app)
      .patch(`/api/v1/admin/staff/${ops.id}`)
      .set(t.as(t.boss.aal2()))
      .send({ staff_role: 'super_admin' });
    expect(res.status).toBe(500);
    expect(t.store.staff.get(ops.id)?.staff_role).toBe('ops');
  });

  it('is super_admin only and validates the role', async () => {
    const t = setup();
    const ops = t.addUser({ email: 'ops@hearthly.in', staffRole: 'ops' });
    const other = t.addUser({ email: 'v@hearthly.in', staffRole: 'verification' });
    const forbidden = await request(t.app)
      .patch(`/api/v1/admin/staff/${other.id}`)
      .set(t.as(ops.aal2()))
      .send({ staff_role: 'super_admin' });
    expect(forbidden.status).toBe(403);
    const bad = await request(t.app)
      .patch(`/api/v1/admin/staff/${other.id}`)
      .set(t.as(t.boss.aal2()))
      .send({ staff_role: 'admin' });
    expect(bad.status).toBe(400);
  });
});

describe('two-step deadline (ADM-STF-04): stored, so it survives a reload', () => {
  const POLICY = '/api/v1/admin/staff/two-step-policy';

  it('is saved, read back, shown on staff without two-step, and audited', async () => {
    const t = setup();
    t.auth.addFactor(t.boss.id); // the boss has two-step
    const ops = t.addUser({ email: 'ops@hearthly.in', staffRole: 'ops' }); // has not
    const none = await request(t.app).get(POLICY).set(t.as(t.boss.aal2()));
    expect(none.body.data).toEqual({
      required_by: null,
      updated_at: null,
      updated_by: null,
      updated_by_name: null,
    });

    const saved = await request(t.app)
      .put(POLICY)
      .set(t.as(t.boss.aal2()))
      .send({ required_by: '2026-11-20' });
    expect(saved.status).toBe(200);
    expect(saved.body.data).toMatchObject({
      required_by: '2026-11-20',
      updated_by: t.boss.id,
      updated_by_name: 'Priya Boss',
    });

    // A fresh read (a page reload) gets the same value.
    const again = await request(t.app).get(POLICY).set(t.as(t.boss.aal2()));
    expect(again.body.data.required_by).toBe('2026-11-20');
    const staff = await request(t.app).get('/api/v1/admin/staff').set(t.as(t.boss.aal2()));
    const byId = Object.fromEntries(
      staff.body.data.items.map((i: { user_id: string; mfa_required_by: string | null }) => [
        i.user_id,
        i.mfa_required_by,
      ]),
    );
    expect(byId).toEqual({ [t.boss.id]: null, [ops.id]: '2026-11-20' });

    expect(t.store.audit.at(-1)).toMatchObject({
      action: 'admin.staff.two_step_deadline_changed',
      actor_id: t.boss.id,
      target_type: 'settings',
      target_id: 'staff_mfa_required_by',
      metadata: expect.objectContaining({ from: null, to: '2026-11-20' }),
    });
  });

  it('removing it (null) is stored too; the same value again records nothing', async () => {
    const t = setup();
    await request(t.app).put(POLICY).set(t.as(t.boss.aal2())).send({ required_by: '2026-12-01' });
    const count = t.store.audit.length;
    await request(t.app).put(POLICY).set(t.as(t.boss.aal2())).send({ required_by: '2026-12-01' });
    expect(t.store.audit.length).toBe(count);
    const removed = await request(t.app)
      .put(POLICY)
      .set(t.as(t.boss.aal2()))
      .send({ required_by: null });
    expect(removed.body.data.required_by).toBeNull();
    expect(
      (await request(t.app).get(POLICY).set(t.as(t.boss.aal2()))).body.data.required_by,
    ).toBeNull();
    expect(t.store.audit.at(-1)?.metadata).toMatchObject({ from: '2026-12-01', to: null });
  });

  it('refuses past dates (IST) and malformed values', async () => {
    const t = setup(); // the clock is 2026-11-12 15:30 IST
    for (const required_by of ['2026-11-11', '20-11-2026', '2026-13-01', 5]) {
      const res = await request(t.app).put(POLICY).set(t.as(t.boss.aal2())).send({ required_by });
      expect(res.status).toBe(400);
    }
    const today = await request(t.app)
      .put(POLICY)
      .set(t.as(t.boss.aal2()))
      .send({ required_by: '2026-11-12' });
    expect(today.status).toBe(200);
  });

  it('no change without its audit entry; super_admin only', async () => {
    const t = setup();
    t.store.failAudit = true;
    const res = await request(t.app)
      .put(POLICY)
      .set(t.as(t.boss.aal2()))
      .send({ required_by: '2026-12-01' });
    expect(res.status).toBe(500);
    t.store.failAudit = false;
    expect(
      (await request(t.app).get(POLICY).set(t.as(t.boss.aal2()))).body.data.required_by,
    ).toBeNull();
    const ops = t.addUser({ email: 'ops@hearthly.in', staffRole: 'ops' });
    expect((await request(t.app).get(POLICY).set(t.as(ops.aal2()))).status).toBe(403);
    expect(
      (await request(t.app).put(POLICY).set(t.as(ops.aal2())).send({ required_by: null })).status,
    ).toBe(403);
  });
});
