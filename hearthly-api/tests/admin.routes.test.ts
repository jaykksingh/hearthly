import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from './support/harness.js';

describe('GET /admin/me', () => {
  it('returns profile, staff role, landing and the access list', async () => {
    const { app, addUser } = createTestApp();
    const u = addUser({ email: 'f@hearthly.in', staffRole: 'finance', fullName: 'Farah' });
    const res = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', `Bearer ${u.aal2()}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      profile: expect.objectContaining({ id: u.id, role: 'admin', full_name: 'Farah' }),
      staff_role: 'finance',
      landing: '/payments',
      access: ['dashboard', 'disputes', 'rate-cards', 'payouts', 'payments', 'reports'],
      session: {
        started_at: '2026-11-12T10:00:00.000Z',
        ends_at: '2026-11-12T22:00:00.000Z',
        max_hours: 12,
      },
    });
  });
});

describe('GET /admin/staff', () => {
  it('lists staff with mfa_enrolled (super_admin only)', async () => {
    const { app, addUser, auth, clock } = createTestApp();
    const boss = addUser({ email: 'boss@hearthly.in', fullName: 'Boss' });
    auth.addFactor(boss.id);
    clock.advance(1000);
    const ops = addUser({ email: 'ops@hearthly.in', staffRole: 'ops', fullName: 'Karan' });
    auth.addFactor(ops.id, 'unverified');
    addUser({ email: 'c@x.in', role: 'customer' }); // not staff: not listed

    const res = await request(app)
      .get('/api/v1/admin/staff')
      .set('Authorization', `Bearer ${boss.aal2()}`);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toEqual([
      {
        user_id: boss.id,
        full_name: 'Boss',
        email: 'boss@hearthly.in',
        staff_role: 'super_admin',
        mfa_enrolled: true,
        created_at: '2026-11-12T10:00:00.000Z',
        mfa_required_by: null,
      },
      {
        user_id: ops.id,
        full_name: 'Karan',
        email: 'ops@hearthly.in',
        staff_role: 'ops',
        mfa_enrolled: false,
        created_at: '2026-11-12T10:00:01.000Z',
        mfa_required_by: null,
      },
    ]);
  });
});

describe('POST /admin/staff/:userId/mfa-reset', () => {
  it('deletes every TOTP factor, signs the person out and audits each step', async () => {
    const { app, addUser, auth, store } = createTestApp();
    const boss = addUser({ email: 'boss@hearthly.in' });
    const lost = addUser({ email: 'lost@hearthly.in', staffRole: 'verification' });
    auth.addFactor(lost.id);
    auth.addFactor(lost.id, 'unverified');

    const res = await request(app)
      .post(`/api/v1/admin/staff/${lost.id}/mfa-reset`)
      .set('Authorization', `Bearer ${boss.aal2()}`);
    expect(res.status).toBe(204);
    expect(await auth.listTotpFactors(lost.id)).toEqual([]);
    expect(store.enrolments.has(lost.id)).toBe(false);
    expect(store.audit.map((a) => a.action)).toEqual([
      'admin.staff.mfa_reset',
      'admin.staff.mfa_factors_removed',
      'admin.sign_out',
    ]);
    expect(store.audit[0]).toMatchObject({
      actor_id: boss.id,
      target_type: 'user',
      target_id: lost.id,
      metadata: { staff_role: 'verification', factors_to_remove: 2, by_staff_role: 'super_admin' },
    });
    expect(store.audit[1].metadata).toMatchObject({ factors_removed: 2 });
  });

  it('does not reset when the reset cannot be audited', async () => {
    const { app, addUser, auth, store } = createTestApp();
    const boss = addUser({ email: 'boss@hearthly.in' });
    const lost = addUser({ email: 'lost@hearthly.in', staffRole: 'ops' });
    auth.addFactor(lost.id);
    store.failAudit = true;
    const res = await request(app)
      .post(`/api/v1/admin/staff/${lost.id}/mfa-reset`)
      .set('Authorization', `Bearer ${boss.aal2()}`);
    expect(res.status).toBe(500);
    expect(await auth.listTotpFactors(lost.id)).toHaveLength(1);
  });

  it('404 for an unknown staff member, 400 for a malformed id, 403 for other roles', async () => {
    const { app, addUser } = createTestApp();
    const boss = addUser({ email: 'boss@hearthly.in' });
    const customer = addUser({ email: 'c@x.in', role: 'customer' });
    const auth = { Authorization: `Bearer ${boss.aal2()}` };

    const notStaff = await request(app)
      .post(`/api/v1/admin/staff/${customer.id}/mfa-reset`)
      .set(auth);
    expect(notStaff.status).toBe(404);
    expect(notStaff.body.error.code).toBe('NOT_FOUND');

    const malformed = await request(app).post('/api/v1/admin/staff/abc/mfa-reset').set(auth);
    expect(malformed.status).toBe(400);
    expect(malformed.body.error).toMatchObject({
      code: 'VALIDATION_FAILED',
      details: { userId: expect.any(Array) },
    });

    const ops = addUser({ email: 'ops@hearthly.in', staffRole: 'ops' });
    const forbidden = await request(app)
      .post(`/api/v1/admin/staff/${boss.id}/mfa-reset`)
      .set('Authorization', `Bearer ${ops.aal2()}`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
  });
});
