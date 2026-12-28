import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from './support/harness.js';

describe('auth middleware on /admin routes', () => {
  it('401 UNAUTHORIZED without a bearer token or with a bad one', async () => {
    const { app } = createTestApp();
    const none = await request(app).get('/api/v1/admin/me');
    expect(none.status).toBe(401);
    expect(none.body.error.code).toBe('UNAUTHORIZED');

    const malformed = await request(app).get('/api/v1/admin/me').set('Authorization', 'Basic abc');
    expect(malformed.status).toBe(401);

    const unknown = await request(app).get('/api/v1/admin/me').set('Authorization', 'Bearer nope');
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.code).toBe('UNAUTHORIZED');
  });

  it('403 FORBIDDEN for a customer or partner, even with aal2', async () => {
    const { app, addUser } = createTestApp();
    for (const role of ['customer', 'partner'] as const) {
      const u = addUser({ email: `${role}@x.in`, role });
      const res = await request(app)
        .get('/api/v1/admin/me')
        .set('Authorization', `Bearer ${u.aal2()}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });

  it('403 FORBIDDEN for profiles.role=admin without a staff role', async () => {
    const { app, addUser } = createTestApp();
    const u = addUser({ email: 'nostaff@x.in', role: 'admin', staffRole: null });
    const res = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', `Bearer ${u.aal2()}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('403 MFA_REQUIRED for an admin whose session has not passed TOTP (aal1)', async () => {
    const { app, addUser } = createTestApp();
    const u = addUser({ email: 'ops@x.in', staffRole: 'ops' });
    for (const path of ['/api/v1/admin/me', '/api/v1/admin/staff']) {
      const res = await request(app).get(path).set('Authorization', `Bearer ${u.aal1()}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('MFA_REQUIRED');
    }
  });

  it('applies the staff access matrix after aal2', async () => {
    const { app, addUser } = createTestApp();
    const ops = addUser({ email: 'ops@x.in', staffRole: 'ops' });
    const res = await request(app)
      .get('/api/v1/admin/staff')
      .set('Authorization', `Bearer ${ops.aal2()}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
