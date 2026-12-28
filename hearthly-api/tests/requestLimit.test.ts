import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { FORWARDING_SECRET, createTestApp } from './support/harness.js';

const from = (ip: string) => ({
  'X-Client-Forwarding-Secret': FORWARDING_SECRET,
  'X-Client-Ip': ip,
});

describe('API-wide limit per client IP for requests without a session (RATE_LIMIT_REQUESTS_PER_MINUTE)', () => {
  it('sends RateLimit headers and answers 429 with Retry-After above the limit', async () => {
    const { app } = createTestApp({ requestsPerMinute: 5 });
    for (let i = 0; i < 5; i++) {
      const r = await request(app).get('/api/v1/admin/me').set(from('203.0.113.1'));
      expect(r.status).toBe(401); // unauthenticated, but counted
      expect(r.headers['ratelimit-limit']).toBe('5');
      expect(r.headers['ratelimit-remaining']).toBe(String(4 - i));
      expect(Number(r.headers['ratelimit-reset'])).toBeGreaterThan(0);
    }
    const over = await request(app).get('/api/v1/admin/me').set(from('203.0.113.1'));
    expect(over.status).toBe(429);
    expect(over.body.error).toMatchObject({
      code: 'RATE_LIMITED',
      details: { limit: 5, window_s: 60, counts: 'requests', per: 'client_ip' },
    });
    expect(Number(over.headers['retry-after'])).toBeGreaterThan(0);
    // Other clients are not affected.
    expect((await request(app).get('/api/v1/admin/me').set(from('203.0.113.2'))).status).toBe(401);
  });

  it('counts sign-in requests too, before the body is even read', async () => {
    const { app } = createTestApp({ requestsPerMinute: 2 });
    for (let i = 0; i < 2; i++) {
      await request(app).post('/api/v1/admin/auth/sign-in').set(from('203.0.113.3')).send({});
    }
    const over = await request(app)
      .post('/api/v1/admin/auth/sign-in')
      .set(from('203.0.113.3'))
      .send({ email: 'a@b.in', password: 'x' });
    expect(over.status).toBe(429);
  });

  it('direct callers are limited by their connection IP; health checks are never limited', async () => {
    const { app } = createTestApp({ requestsPerMinute: 2 });
    for (let i = 0; i < 2; i++) await request(app).get('/api/v1/admin/me');
    expect((await request(app).get('/api/v1/admin/me')).status).toBe(429);
    for (let i = 0; i < 5; i++) expect((await request(app).get('/api/v1/health')).status).toBe(200);
  });

  it('IPv6 clients count per /64', async () => {
    const { app } = createTestApp({ requestsPerMinute: 2 });
    await request(app).get('/api/v1/admin/me').set(from('2001:db8:1:2::1'));
    await request(app).get('/api/v1/admin/me').set(from('2001:db8:1:2::2'));
    expect((await request(app).get('/api/v1/admin/me').set(from('2001:db8:1:2::3'))).status).toBe(
      429,
    );
  });
});

describe('signed-in people have their own allowance (RATE_LIMIT_USER_REQUESTS_PER_MINUTE)', () => {
  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  it("many customers behind one shared IP never use up each other's requests", async () => {
    const t = createTestApp({ requestsPerMinute: 3, userRequestsPerMinute: 5 });
    const shared = from('198.51.100.7'); // one carrier NAT address
    const tokens = ['+919800000001', '+919800000002', '+919800000003', '+919800000004'].map(
      (phone) => t.auth.issueToken(t.addPhoneUser(phone), 'aal1'),
    );
    // 4 people x 5 requests = 20 from one IP, far above its 3 anonymous requests.
    for (const token of tokens) {
      for (let i = 0; i < 5; i++) {
        const r = await request(t.app).get('/api/v1/auth/me').set(shared).set(bearer(token));
        expect(r.status).toBe(200);
        expect(r.headers['ratelimit-limit']).toBe('5');
        expect(r.headers['ratelimit-remaining']).toBe(String(4 - i));
      }
    }
    // The sixth request of one person is refused; the others are not affected.
    const over = await request(t.app).get('/api/v1/auth/me').set(shared).set(bearer(tokens[0]));
    expect(over.status).toBe(429);
    expect(over.body.error).toMatchObject({
      code: 'RATE_LIMITED',
      details: { limit: 5, counts: 'requests', per: 'user' },
    });
    expect(Number(over.headers['retry-after'])).toBeGreaterThan(0);
    // Anonymous requests from the same IP still have their own 3.
    for (let i = 0; i < 3; i++) {
      expect((await request(t.app).post('/api/v1/auth/refresh').set(shared).send({})).status).toBe(
        400,
      );
    }
    expect((await request(t.app).post('/api/v1/auth/refresh').set(shared).send({})).status).toBe(
      429,
    );
    // ...and signed-in people who still have requests left are served.
    const fifth = t.auth.issueToken(t.addPhoneUser('+919800000005'), 'aal1');
    expect(
      (await request(t.app).get('/api/v1/auth/me').set(shared).set(bearer(fifth))).status,
    ).toBe(200);
    expect(
      (await request(t.app).get('/api/v1/auth/me').set(from('198.51.100.8')).set(bearer(tokens[0])))
        .status,
    ).toBe(429); // the person's allowance follows them to another IP
  });

  it("a person's window resets after a minute", async () => {
    let now = 1_000_000;
    const { requestRateLimit } = await import('../src/http/rateLimit.js');
    const limiter = requestRateLimit({
      ipLimit: 100,
      userLimit: 2,
      identify: async () => 'user-1',
      now: () => now,
    });
    const run = async () => {
      const next = vi.fn();
      try {
        await limiter(
          { path: '/api/v1/x', ip: '203.0.113.9', get: () => undefined } as never,
          { setHeader: () => {} } as never,
          next,
        );
        return next.mock.calls.length === 1 ? 'ok' : 'none';
      } catch (e) {
        return (e as { status: number }).status;
      }
    };
    expect(await run()).toBe('ok');
    expect(await run()).toBe('ok');
    expect(await run()).toBe(429);
    now += 60_000;
    expect(await run()).toBe('ok');
  });

  it('an invalid or expired token counts against the IP', async () => {
    const t = createTestApp({ requestsPerMinute: 2, userRequestsPerMinute: 50 });
    const ip = from('203.0.113.50');
    for (let i = 0; i < 2; i++) {
      const r = await request(t.app).get('/api/v1/auth/me').set(ip).set(bearer('forged.token.x'));
      expect(r.status).toBe(401);
      expect(r.headers['ratelimit-limit']).toBe('2');
    }
    expect(
      (await request(t.app).get('/api/v1/auth/me').set(ip).set(bearer('other.forged.y'))).status,
    ).toBe(429);
  });

  it('checks the token once per request (the limit and authenticate share it)', async () => {
    const t = createTestApp();
    const token = t.auth.issueToken(t.addPhoneUser('+919800000009'), 'aal1');
    const verify = vi.spyOn(t.auth, 'verifyAccessToken');
    const r = await request(t.app).get('/api/v1/auth/me').set(bearer(token));
    expect(r.status).toBe(200);
    expect(verify).toHaveBeenCalledTimes(1);
  });

  it('Supabase Auth unreachable: counted by IP, and the route still answers 503', async () => {
    const t = createTestApp({ requestsPerMinute: 10 });
    const token = t.auth.issueToken(t.addPhoneUser('+919800000010'), 'aal1');
    const { AppError } = await import('../src/http/errors.js');
    t.auth.verifyThrowsNext = new AppError(503, 'AUTH_UNAVAILABLE', 'down');
    const r = await request(t.app)
      .get('/api/v1/auth/me')
      .set(from('203.0.113.60'))
      .set(bearer(token));
    expect(r.status).toBe(503);
    expect(r.headers['ratelimit-limit']).toBe('10');
  });
});
