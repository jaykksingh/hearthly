import type { AddressInfo } from 'node:net';
import { SMTPServer } from 'smtp-server';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { silentLogger } from '../src/http/logger.js';
import { createProviders } from '../src/providers/index.js';
import { createSmtpEmail } from '../src/providers/smtp.js';
import { createTestApp, FORWARDING_SECRET } from './support/harness.js';

/** A local SMTP inbox standing in for Mailpit: keeps every message it receives. */
const inbox: { from: string; to: string[]; raw: string }[] = [];
let server: SMTPServer;
let url = '';

beforeAll(async () => {
  server = new SMTPServer({
    authOptional: true,
    disabledCommands: ['STARTTLS'],
    logger: false,
    onData(stream, session, done) {
      let raw = '';
      stream.on('data', (c: Buffer) => (raw += c.toString()));
      stream.on('end', () => {
        inbox.push({
          from: session.envelope.mailFrom ? session.envelope.mailFrom.address : '',
          to: session.envelope.rcptTo.map((r) => r.address),
          raw,
        });
        done();
      });
    },
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `smtp://127.0.0.1:${(server.server.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

/** The body of a received message, with quoted-printable soft line breaks undone. */
const bodyOf = (raw: string) => raw.replace(/=\r?\n/g, '').replace(/=3D/g, '=');

describe('email over SMTP (Mailpit locally)', () => {
  it('delivers a message with the configured From', async () => {
    const email = createSmtpEmail({
      url,
      from: 'Hearthly <no-reply@hearthly.local>',
      logger: silentLogger,
    });
    expect(email.deliverable).toBe(true);
    await email.send({ to: 'nisha@hearthly.in', subject: 'Hello', text: 'Body text' });
    const got = inbox.at(-1)!;
    expect(got.from).toBe('no-reply@hearthly.local');
    expect(got.to).toEqual(['nisha@hearthly.in']);
    expect(got.raw).toContain('Subject: Hello');
    expect(bodyOf(got.raw)).toContain('Body text');
  });

  it('createProviders uses SMTP for email whenever SMTP_URL is set, even in stub mode', () => {
    expect(
      createProviders('stub', silentLogger, { smtpUrl: url, from: 'x <a@b.in>' }).email.deliverable,
    ).toBe(true);
    expect(createProviders('stub', silentLogger).email.deliverable).toBe(false);
  });

  it('a staff invite lands in the inbox with its one-time link', async () => {
    const t = createTestApp({
      email: createSmtpEmail({
        url,
        from: 'Hearthly <no-reply@hearthly.local>',
        logger: silentLogger,
      }),
    });
    const boss = t.addUser({ email: 'boss@hearthly.in', fullName: 'Priya Boss' });
    const before = inbox.length;
    await request(t.app)
      .post('/api/v1/admin/staff/invites')
      .set({
        Authorization: `Bearer ${boss.aal2()}`,
        'X-Client-Forwarding-Secret': FORWARDING_SECRET,
      })
      .send({ email: 'nisha@hearthly.in', staff_role: 'finance' })
      .expect(201);
    expect(inbox.length).toBe(before + 1);
    const body = bodyOf(inbox.at(-1)!.raw);
    expect(body).toContain('Priya Boss invited you to Hearthly Admin as Finance');
    const token = /invite#token=([A-Za-z0-9_-]{43})/.exec(body)?.[1];
    expect(token).toBeDefined();
    // The emailed link works.
    const lookup = await request(t.app).post('/api/v1/admin/auth/invite/lookup').send({ token });
    expect(lookup.status).toBe(200);
  });

  it('an unreachable SMTP server fails the invite (502) and leaves no invite behind', async () => {
    const t = createTestApp({
      email: createSmtpEmail({
        url: 'smtp://127.0.0.1:1',
        from: 'x <a@b.in>',
        logger: silentLogger,
      }),
    });
    const boss = t.addUser({ email: 'boss@hearthly.in' });
    const res = await request(t.app)
      .post('/api/v1/admin/staff/invites')
      .set({
        Authorization: `Bearer ${boss.aal2()}`,
        'X-Client-Forwarding-Secret': FORWARDING_SECRET,
      })
      .send({ email: 'nisha@hearthly.in', staff_role: 'finance' });
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('INVITE_SEND_FAILED');
    expect(await t.store.listStaffInvites()).toEqual([]);
  });

  it('without SMTP (stub email) invites answer 503 instead of pretending to send', async () => {
    const t = createTestApp({ email: createProviders('stub', silentLogger).email });
    const boss = t.addUser({ email: 'boss@hearthly.in' });
    const res = await request(t.app)
      .post('/api/v1/admin/staff/invites')
      .set({
        Authorization: `Bearer ${boss.aal2()}`,
        'X-Client-Forwarding-Secret': FORWARDING_SECRET,
      })
      .send({ email: 'nisha@hearthly.in', staff_role: 'finance' });
    expect(res.status).toBe(503);
    expect(res.body.error).toMatchObject({ code: 'INVITES_UNAVAILABLE' });
    expect(res.body.error.message).toMatch(/SMTP_URL/);
    expect(await t.store.listStaffInvites()).toEqual([]);
  });
});
