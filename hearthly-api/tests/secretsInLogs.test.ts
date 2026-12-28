import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLogger, redact } from '../src/http/logger.js';
import { createStubProviders } from '../src/providers/stub.js';
import { createTestApp, FORWARDING_SECRET } from './support/harness.js';

/** Everything written to stdout/stderr while `fn` runs. */
async function captureLogs(fn: () => Promise<void>): Promise<string> {
  const lines: string[] = [];
  const out = vi
    .spyOn(console, 'log')
    .mockImplementation((l: unknown) => void lines.push(String(l)));
  const err = vi
    .spyOn(console, 'error')
    .mockImplementation((l: unknown) => void lines.push(String(l)));
  try {
    await fn();
  } finally {
    out.mockRestore();
    err.mockRestore();
  }
  return lines.join('\n');
}

afterEach(() => vi.restoreAllMocks());

describe('no secrets in logs (PROVIDER_MODE=stub)', () => {
  it('the stub SMS logs that a message would go out, never its text (codes)', async () => {
    const logs = await captureLogs(async () => {
      const p = createStubProviders(createLogger('debug'));
      await p.sms.send('+919876543210', 'Your Hearthly code is 482913. It expires in 10 minutes.');
    });
    expect(logs).toContain('sms (stub, not sent)');
    expect(logs).not.toContain('482913');
    expect(logs).not.toContain('9876543210');
  });

  it('the stub email is not deliverable and never logs the text (links)', async () => {
    const p = createStubProviders(createLogger('debug'));
    expect(p.email.deliverable).toBe(false);
    const logs = await captureLogs(() =>
      p.email.send({
        to: 'nisha@hearthly.in',
        subject: 'Your invite to Hearthly Admin',
        text: 'Open https://admin.hearthly.in/invite#token=AAAAbbbbCCCCddddEEEEffffGGGGhhhhIIIIjjjjKKK',
      }),
    );
    expect(logs).toContain('email (stub, not sent)');
    expect(logs).not.toContain('AAAAbbbb');
    expect(logs).not.toContain('nisha@');
  });

  it('the logger masks tokens, codes and secrets even if a caller passes them', () => {
    expect(
      redact({
        msg: 'x',
        url: 'https://admin.hearthly.in/invite#token=abcDEF123_-xyz&x=1',
        header: 'Bearer eyJhbGciOi.J9eyJzdWIi.OiIxMjM0',
        jwt: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl',
        refresh_token: 'r-123',
        password: 'hunter2',
        otp: '482913',
        nested: { access_token: 'a', list: ['?token=zzz'] },
        status: 200,
        request_id: 'req-1',
      }),
    ).toEqual({
      msg: 'x',
      url: 'https://admin.hearthly.in/invite#token=[redacted]&x=1',
      header: 'Bearer [redacted]',
      jwt: '[redacted-jwt]',
      refresh_token: '[redacted]',
      password: '[redacted]',
      otp: '[redacted]',
      nested: { access_token: '[redacted]', list: ['?token=[redacted]'] },
      status: 200,
      request_id: 'req-1',
    });
  });

  it('a full invite, acceptance and phone sign-in write no token, code or password to the log', async () => {
    const sent: string[] = [];
    const t = createTestApp({
      logger: createLogger('debug'),
      email: {
        deliverable: true,
        async send(m) {
          sent.push(m.text);
        },
      },
    });
    const boss = t.addUser({ email: 'boss@hearthly.in' });
    const fwd = { 'X-Client-Forwarding-Secret': FORWARDING_SECRET, 'X-Client-Ip': '203.0.113.7' };
    let inviteToken = '';
    let session = '';
    const logs = await captureLogs(async () => {
      await request(t.app)
        .post('/api/v1/admin/staff/invites')
        .set({ Authorization: `Bearer ${boss.aal2()}`, ...fwd })
        .send({ email: 'nisha@hearthly.in', staff_role: 'ops' })
        .expect(201);
      inviteToken = /#token=([A-Za-z0-9_-]{43})/.exec(sent[0])![1];
      await request(t.app)
        .post('/api/v1/admin/auth/invite/accept')
        .set(fwd)
        .send({ token: inviteToken, full_name: 'Nisha', password: 'Long#Password1' })
        .expect(201);
      await request(t.app).post('/api/v1/auth/otp').send({ phone: '+919876543210' }).expect(200);
      const v = await request(t.app)
        .post('/api/v1/auth/otp/verify')
        .send({ phone: '+919876543210', code: '123456' })
        .expect(200);
      session = v.body.data.session.access_token;
    });
    expect(logs).toContain('"msg":"request"'); // the logger did run
    expect(logs).not.toContain(inviteToken);
    expect(logs).not.toContain('123456');
    expect(logs).not.toContain('Long#Password1');
    expect(logs).not.toContain(session);
  });
});
