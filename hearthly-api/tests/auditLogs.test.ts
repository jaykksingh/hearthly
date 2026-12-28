import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from './support/harness.js';

function setup() {
  const t = createTestApp();
  const boss = t.addUser({ email: 'boss@hearthly.in', fullName: 'Priya Boss' });
  const ops = t.addUser({ email: 'ops@hearthly.in', staffRole: 'ops', fullName: 'Karan Ops' });
  const list = (query: Record<string, string | number> = {}, token = boss.aal2()) =>
    request(t.app)
      .get('/api/v1/admin/audit-logs')
      .query(query)
      .set('Authorization', `Bearer ${token}`);
  return { ...t, boss, ops, list };
}

async function seed(t: ReturnType<typeof setup>) {
  const entry = (actor: string, action: string, target: string, ip = '203.0.113.1') =>
    t.store.insertAudit({
      actor_id: actor,
      action,
      target_type: 'user',
      target_id: target,
      metadata: { n: t.store.audit.length },
      ip,
    });
  await entry(t.boss.id, 'admin.sign_in.success', t.boss.id); // 10:00
  t.clock.advance(3_600_000);
  await entry(t.boss.id, 'admin.staff.role_changed', t.ops.id); // 11:00
  t.clock.advance(3_600_000);
  await entry(t.ops.id, 'admin.sign_in.failed', t.ops.id, '198.51.100.7'); // 12:00
}

describe('GET /admin/audit-logs (ADM-AUD-01)', () => {
  it('newest first, with the actor and target names, paged', async () => {
    const t = setup();
    await seed(t);
    const res = await t.list();
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ total: 3, page: 1, page_size: 20 });
    expect(res.body.data.items.map((i: { action: string }) => i.action)).toEqual([
      'admin.sign_in.failed',
      'admin.staff.role_changed',
      'admin.sign_in.success',
    ]);
    expect(res.body.data.items[1]).toEqual({
      id: expect.any(String),
      created_at: '2026-11-12T11:00:00.000Z',
      actor_id: t.boss.id,
      actor_name: 'Priya Boss',
      actor_email: 'boss@hearthly.in',
      action: 'admin.staff.role_changed',
      target_type: 'user',
      target_id: t.ops.id,
      target_name: 'Karan Ops',
      metadata: { n: 1 },
      ip: '203.0.113.1',
    });
    const page2 = await t.list({ page: 2, page_size: 2 });
    expect(page2.body.data.items).toHaveLength(1);
    expect(page2.body.data.items[0].action).toBe('admin.sign_in.success');
  });

  it('filters by actor, action, entity and date (from inclusive, to exclusive)', async () => {
    const t = setup();
    await seed(t);
    const actions = async (q: Record<string, string>) =>
      (await t.list(q)).body.data.items.map((i: { action: string }) => i.action);
    expect(await actions({ actor_id: t.ops.id })).toEqual(['admin.sign_in.failed']);
    expect(await actions({ action: 'admin.staff.role_changed' })).toEqual([
      'admin.staff.role_changed',
    ]);
    expect(await actions({ target_type: 'staff_invite' })).toEqual([]);
    expect(await actions({ target_id: t.ops.id })).toHaveLength(2);
    expect(
      await actions({ from: '2026-11-12T11:00:00.000Z', to: '2026-11-12T12:00:00.000Z' }),
    ).toEqual(['admin.staff.role_changed']);
    // Cleared filters are empty strings in the query: ignored.
    expect(await actions({ actor_id: '', action: '' })).toHaveLength(3);
  });

  it('refuses bad filters', async () => {
    const t = setup();
    const bad: Record<string, string | number>[] = [
      { actor_id: 'nope' },
      { from: 'yesterday' },
      { page_size: 500 },
      { action: 'DROP TABLE' },
      { from: '2026-11-13T00:00:00Z', to: '2026-11-12T00:00:00Z' },
    ];
    for (const q of bad) {
      const res = await t.list(q);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    }
  });

  it('is super_admin only, with the two-step code', async () => {
    const t = setup();
    expect((await t.list({}, t.ops.aal2())).status).toBe(403);
    expect((await t.list({}, t.boss.aal1())).body.error.code).toBe('MFA_REQUIRED');
  });
});
