import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestApp } from './support/harness.js';

const EVENTS = '/api/v1/admin/auth/session/events';

interface SseEvent {
  event: string;
  data: unknown;
}

const servers: Server[] = [];
afterEach(async () => {
  await Promise.all(servers.splice(0).map((s) => new Promise((r) => s.close(r))));
});

async function listen(app: ReturnType<typeof createTestApp>['app']) {
  const server = app.listen(0);
  servers.push(server);
  await new Promise((r) => server.once('listening', r));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

/** Opens the stream and collects its events; `next(name)` waits for one. */
async function openStream(base: string, token: string) {
  const controller = new AbortController();
  const res = await fetch(`${base}${EVENTS}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: controller.signal,
  });
  const events: SseEvent[] = [];
  let closed = false;
  const waiters: (() => void)[] = [];
  const wake = () => waiters.splice(0).forEach((w) => w());
  if (res.ok && res.body) {
    void (async () => {
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, i);
            buf = buf.slice(i + 2);
            const event = /^event: (.*)$/m.exec(block)?.[1];
            const data = /^data: (.*)$/m.exec(block)?.[1];
            if (event) events.push({ event, data: data ? JSON.parse(data) : null });
            wake();
          }
        }
      } catch {
        // aborted
      }
      closed = true;
      wake();
    })();
  }
  async function next(name: string, timeoutMs = 2000): Promise<SseEvent> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const found = events.find((e) => e.event === name);
      if (found) return found;
      if (closed) throw new Error(`stream closed without "${name}"`);
      if (Date.now() > deadline) throw new Error(`no "${name}" event in ${timeoutMs} ms`);
      await new Promise<void>((r) => {
        waiters.push(r);
        setTimeout(r, 20);
      });
    }
  }
  return {
    res,
    next,
    get closed() {
      return closed;
    },
    close: () => controller.abort(),
  };
}

describe('GET /admin/auth/session/events (sign out an open console without polling)', () => {
  it('opens an event stream that says when the session ends', async () => {
    const { app, addUser } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    const stream = await openStream(await listen(app), u.aal2());
    expect(stream.res.status).toBe(200);
    expect(stream.res.headers.get('content-type')).toMatch(/^text\/event-stream/);
    expect(stream.res.headers.get('cache-control')).toContain('no-transform');
    const ready = await stream.next('ready');
    expect(ready.data).toEqual({ ends_at: '2026-11-12T22:00:00.000Z', max_hours: 12 });
    stream.close();
  });

  it('signing out on another device ends this console at once (sign-out is everywhere)', async () => {
    const { app, addUser } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    const dashboard = u.aal2(); // this browser, on the dashboard
    const otherDevice = u.aal2();
    const stream = await openStream(await listen(app), dashboard);
    await stream.next('ready');
    await request(app)
      .post('/api/v1/admin/auth/sign-out')
      .set('Authorization', `Bearer ${otherDevice}`)
      .expect(204);
    const ended = await stream.next('ended', 500); // pushed, not found by polling
    expect(ended.data).toMatchObject({
      error: {
        code: 'UNAUTHORIZED',
        details: { reason: 'session_revoked', revoked_because: 'signed_out' },
      },
    });
    await expect.poll(() => stream.closed).toBe(true);
    // And the dashboard's own token no longer works for anything else either.
    const me = await request(app)
      .get('/api/v1/admin/me')
      .set('Authorization', `Bearer ${dashboard}`);
    expect(me.status).toBe(401);
    expect(me.body.error.details).toMatchObject({ revoked_because: 'signed_out' });
  });

  it('an MFA reset by a super admin ends the person’s open console at once', async () => {
    const { app, addUser, auth } = createTestApp();
    const boss = addUser({ email: 'boss@hearthly.in' });
    const lost = addUser({ email: 'lost@hearthly.in', staffRole: 'ops' });
    auth.addFactor(lost.id, 'verified');
    const stream = await openStream(await listen(app), lost.aal2());
    await stream.next('ready');
    await request(app)
      .post(`/api/v1/admin/staff/${lost.id}/mfa-reset`)
      .set('Authorization', `Bearer ${boss.aal2()}`)
      .expect(204);
    const ended = await stream.next('ended', 500);
    expect(ended.data).toMatchObject({
      error: { details: { reason: 'session_revoked', revoked_because: 'mfa_reset' } },
    });
  });

  it('a change made elsewhere (staff role deleted in the database) is found by the periodic check', async () => {
    const { app, addUser, store } = createTestApp({ sessionEventsCheckMs: 50 });
    const u = addUser({ email: 'a@hearthly.in', staffRole: 'ops' });
    const stream = await openStream(await listen(app), u.aal2());
    await stream.next('ready');
    store.staff.delete(u.id);
    const ended = await stream.next('ended', 1000);
    expect(ended.data).toMatchObject({ error: { code: 'NOT_ADMIN' } });
  });

  it('a revocation on another API instance is found by the periodic check too', async () => {
    const { app, addUser, store } = createTestApp({ sessionEventsCheckMs: 50 });
    const u = addUser({ email: 'a@hearthly.in' });
    const stream = await openStream(await listen(app), u.aal2());
    await stream.next('ready');
    await new Promise((r) => setTimeout(r, 60));
    // Not through this app: straight into the store, as another instance would.
    store.sessionsValidAfter.set(u.id, { at: '2026-11-12T10:00:01.000Z', reason: 'signed_out' });
    const ended = await stream.next('ended', 1000);
    expect(ended.data).toMatchObject({ error: { details: { revoked_because: 'signed_out' } } });
  });

  it('ends with session_limit when the session reaches its time limit', async () => {
    const { app, addUser } = createTestApp({ sessionHours: 0.00002 }); // 72 ms
    const u = addUser({ email: 'a@hearthly.in' });
    const stream = await openStream(await listen(app), u.aal2());
    const ended = await stream.next('ended', 1000);
    expect(ended.data).toMatchObject({ error: { details: { reason: 'session_limit' } } });
  });

  it('refuses to open for a session that is already over, like any request (JSON 401/403)', async () => {
    const { app, addUser, store } = createTestApp();
    const u = addUser({ email: 'a@hearthly.in' });
    const token = u.aal2();
    await store.revokeUserSessions(u.id, 'mfa_reset');
    const base = await listen(app);
    const revoked = await fetch(`${base}${EVENTS}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(revoked.status).toBe(401);
    expect(await revoked.json()).toMatchObject({
      error: { details: { reason: 'session_revoked', revoked_because: 'mfa_reset' } },
    });
    const v = addUser({ email: 'b@hearthly.in' });
    const aal1 = await fetch(`${base}${EVENTS}`, {
      headers: { Authorization: `Bearer ${v.aal1()}` },
    });
    expect(aal1.status).toBe(403);
    expect((await fetch(`${base}${EVENTS}`)).status).toBe(401);
  });

  it('one batched database read re-checks every open stream', async () => {
    const { app, addUser, store } = createTestApp({ sessionEventsCheckMs: 40 });
    const base = await listen(app);
    const streams = await Promise.all(
      Array.from({ length: 5 }, (_, i) => addUser({ email: `s${i}@hearthly.in` })).map((u) =>
        openStream(base, u.aal2()),
      ),
    );
    await Promise.all(streams.map((s) => s.next('ready')));
    store.calls.delete('sessionStates');
    await new Promise((r) => setTimeout(r, 130));
    const reads = store.calls.get('sessionStates') ?? 0;
    expect(reads).toBeGreaterThanOrEqual(2);
    expect(reads).toBeLessThanOrEqual(4); // one per tick, not one per stream
    streams.forEach((s) => s.close());
  });

  it('a browser that goes away is forgotten: no more re-checks for it', async () => {
    const { app, addUser, store } = createTestApp({ sessionEventsCheckMs: 30 });
    const u = addUser({ email: 'a@hearthly.in' });
    const stream = await openStream(await listen(app), u.aal2());
    await stream.next('ready');
    await new Promise((r) => setTimeout(r, 80));
    expect(store.calls.get('sessionStates')).toBeGreaterThan(0);
    stream.close();
    await new Promise((r) => setTimeout(r, 80));
    const after = store.calls.get('sessionStates');
    await new Promise((r) => setTimeout(r, 150));
    expect(store.calls.get('sessionStates')).toBe(after);
  });
});
