import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { DEV_PASSWORD_PEPPER, envSchema } from '../src/config/env.js';
import { ADMIN_ORIGIN, createTestApp } from './support/harness.js';

const baseEnv = {
  SUPABASE_URL: 'http://127.0.0.1:54321',
  SUPABASE_SERVICE_ROLE_KEY: 'service',
  PASSWORD_PEPPER: 'p'.repeat(32),
};

describe('health', () => {
  it('GET /api/v1/health and the /health alias return { data: { status: "ok" } }', async () => {
    const { app } = createTestApp();
    for (const path of ['/api/v1/health', '/health']) {
      const res = await request(app).get(path);
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ status: 'ok', service: 'hearthly-api' });
      expect(Date.parse(res.body.data.timestamp)).not.toBeNaN();
    }
  });
});

describe('request pipeline', () => {
  it('creates a request id, or keeps a sane incoming one', async () => {
    const { app } = createTestApp();
    const fresh = await request(app).get('/api/v1/health');
    expect(fresh.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    const kept = await request(app).get('/api/v1/health').set('X-Request-Id', 'edge-1234abcd');
    expect(kept.headers['x-request-id']).toBe('edge-1234abcd');
    const replaced = await request(app)
      .get('/api/v1/health')
      .set('X-Request-Id', 'bad id <script>');
    expect(replaced.headers['x-request-id']).not.toBe('bad id <script>');
  });

  it('sets security headers and hides the framework', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('unknown routes return 404 NOT_FOUND in the error shape', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: expect.any(String) } });
  });

  it('malformed JSON returns VALIDATION_FAILED', async () => {
    const { app } = createTestApp();
    const res = await request(app)
      .post('/api/v1/admin/auth/sign-in')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.message).not.toMatch(/Unexpected|position/);
  });

  it('an oversized body returns 413 PAYLOAD_TOO_LARGE', async () => {
    const { app } = createTestApp();
    const res = await request(app)
      .post('/api/v1/admin/auth/sign-in')
      .send({ email: 'a@b.in', password: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('answers CORS preflight for the admin origin only', async () => {
    const { app } = createTestApp();
    const ok = await request(app)
      .options('/api/v1/admin/auth/sign-in')
      .set('Origin', ADMIN_ORIGIN)
      .set('Access-Control-Request-Method', 'POST');
    expect(ok.status).toBe(204);
    expect(ok.headers['access-control-allow-origin']).toBe(ADMIN_ORIGIN);
    expect(ok.headers['access-control-allow-headers']).toMatch(/Authorization/);

    const other = await request(app)
      .options('/api/v1/admin/auth/sign-in')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('env', () => {
  it('requires the Supabase connection settings and applies defaults', () => {
    expect(envSchema.safeParse({}).success).toBe(false);
    const ok = envSchema.parse(baseEnv);
    expect(ok.PORT).toBe(4000);
    expect(ok.PROVIDER_MODE).toBe('stub');
    expect(ok.CORS_ORIGINS).toEqual(['http://localhost:3000', 'http://127.0.0.1:3000']);
    expect(ok.TRUST_PROXY).toBe('loopback');
  });

  it('needs no anon key (no client talks to Supabase); a pepper, if set, has 32+ chars', () => {
    const ok = envSchema.parse(baseEnv);
    expect(ok).not.toHaveProperty('SUPABASE_ANON_KEY');
    expect(ok.PASSWORD_PEPPER).toBe('p'.repeat(32));
    expect(ok.PASSWORD_PEPPER_IS_DEV_DEFAULT).toBe(false);
    expect(ok.PASSWORD_LEGACY_FALLBACK).toBe(true);
    expect(ok.RATE_LIMIT_REQUESTS_PER_MINUTE).toBe(600);
    expect(envSchema.safeParse({ ...baseEnv, PASSWORD_PEPPER: 'short' }).success).toBe(false);
    // Surrounding spaces (a common copy-paste slip) are ignored.
    expect(
      envSchema.parse({ ...baseEnv, PASSWORD_PEPPER: ` ${'p'.repeat(32)} ` }).PASSWORD_PEPPER,
    ).toBe('p'.repeat(32));
    expect(
      envSchema.parse({ ...baseEnv, PASSWORD_LEGACY_FALLBACK: 'false' }).PASSWORD_LEGACY_FALLBACK,
    ).toBe(false);
  });

  it('runs locally without PASSWORD_PEPPER (development pepper), but production requires a real one', () => {
    const dev = envSchema.parse({ ...baseEnv, PASSWORD_PEPPER: undefined });
    expect(dev.PASSWORD_PEPPER).toBe(DEV_PASSWORD_PEPPER);
    expect(dev.PASSWORD_PEPPER_IS_DEV_DEFAULT).toBe(true);
    const prod = {
      ...baseEnv,
      NODE_ENV: 'production',
      CLIENT_FORWARDING_SECRET: 'k3J9vQ2mX7pL5sT8wR1zN4bH6cF0dG2yA9eU',
    };
    const missing = envSchema.safeParse({ ...prod, PASSWORD_PEPPER: undefined });
    expect(missing.success).toBe(false);
    expect(JSON.stringify(missing.error?.issues)).toContain('openssl rand');
    expect(envSchema.safeParse({ ...prod, PASSWORD_PEPPER: DEV_PASSWORD_PEPPER }).success).toBe(
      false,
    );
    expect(envSchema.safeParse(prod).success).toBe(true);
  });

  it('requires a real CLIENT_FORWARDING_SECRET in production: not missing, not public, not short', () => {
    const prod = { ...baseEnv, NODE_ENV: 'production' };
    const problem = (secret?: string) => {
      const r = envSchema.safeParse({ ...prod, CLIENT_FORWARDING_SECRET: secret });
      return r.success ? null : JSON.stringify(r.error.issues);
    };
    expect(problem(undefined)).toMatch(/required in production/);
    // The value committed in .env.example (anyone can read it).
    expect(problem('dev-only-forwarding-secret-change-me')).toMatch(/public example value/);
    expect(problem('my-secret-change-me-please-0123456789')).toMatch(/public example value/);
    expect(problem('x'.repeat(24))).toMatch(/at least 32 characters/);
    expect(problem('k3J9vQ2mX7pL5sT8wR1zN4bH6cF0dG2yA9eU')).toBeNull();
    // Surrounding spaces (a copy-paste slip) are dropped, so both sides compare equal.
    expect(
      envSchema.parse({
        ...prod,
        CLIENT_FORWARDING_SECRET: ' k3J9vQ2mX7pL5sT8wR1zN4bH6cF0dG2yA9eU\n',
      }).CLIENT_FORWARDING_SECRET,
    ).toBe('k3J9vQ2mX7pL5sT8wR1zN4bH6cF0dG2yA9eU');
    // Development keeps working with the example value.
    expect(
      envSchema.safeParse({
        ...baseEnv,
        CLIENT_FORWARDING_SECRET: 'dev-only-forwarding-secret-change-me',
      }).success,
    ).toBe(true);
  });

  it('PASSWORD_LEGACY_FALLBACK is off by default in production, on in development', () => {
    const prod = {
      ...baseEnv,
      NODE_ENV: 'production',
      CLIENT_FORWARDING_SECRET: 'k3J9vQ2mX7pL5sT8wR1zN4bH6cF0dG2yA9eU',
    };
    expect(envSchema.parse(prod).PASSWORD_LEGACY_FALLBACK).toBe(false);
    expect(
      envSchema.parse({ ...prod, PASSWORD_LEGACY_FALLBACK: 'true' }).PASSWORD_LEGACY_FALLBACK,
    ).toBe(true);
    expect(envSchema.parse(baseEnv).PASSWORD_LEGACY_FALLBACK).toBe(true);
    expect(envSchema.parse({ ...baseEnv, NODE_ENV: 'test' }).PASSWORD_LEGACY_FALLBACK).toBe(true);
  });

  it('SMTP_URL must be an smtp:// or smtps:// URL; EMAIL_FROM has a default', () => {
    expect(envSchema.parse({ ...baseEnv, SMTP_URL: 'smtp://127.0.0.1:55425' }).SMTP_URL).toBe(
      'smtp://127.0.0.1:55425',
    );
    expect(envSchema.safeParse({ ...baseEnv, SMTP_URL: 'http://mail' }).success).toBe(false);
    expect(envSchema.parse(baseEnv).EMAIL_FROM).toMatch(/Hearthly/);
  });

  it('parses CORS_ORIGINS and TRUST_PROXY', () => {
    const ok = envSchema.parse({
      ...baseEnv,
      CORS_ORIGINS: ' https://admin.hearthly.in , https://staging-admin.hearthly.in ',
      TRUST_PROXY: '1',
    });
    expect(ok.CORS_ORIGINS).toEqual([
      'https://admin.hearthly.in',
      'https://staging-admin.hearthly.in',
    ]);
    expect(ok.TRUST_PROXY).toBe(1);
    expect(envSchema.safeParse({ ...baseEnv, PROVIDER_MODE: 'real' }).success).toBe(false);
  });
});
