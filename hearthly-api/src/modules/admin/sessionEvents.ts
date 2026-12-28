import type { Response } from 'express';
import {
  sessionEnded,
  sessionHours,
  sessionProblem,
  type AuthContext,
  type SessionPolicy,
} from '../../auth/middleware.js';
import type { SessionState, Store } from '../../data/types.js';
import { ErrorCode } from '../../http/errors.js';
import type { Logger } from '../../http/logger.js';

export interface SessionEventsOptions extends SessionPolicy {
  store: Store;
  logger: Logger;
  /** How often open streams are re-checked against the database (other API instances). */
  checkMs?: number;
  /** Comment lines that keep proxies from closing an idle stream. */
  heartbeatMs?: number;
  /** Streams end after this long; the console reconnects (fits serverless time limits). */
  maxStreamMs?: number;
}

interface Stream {
  userId: string;
  sessionStartedAt: number;
  res: Response;
  timers: NodeJS.Timeout[];
  closed: boolean;
}

/** Streams one person may have open at once (tabs); the oldest is closed beyond this. */
const MAX_STREAMS_PER_USER = 10;

/**
 * GET /admin/auth/session/events: a Server-Sent Events stream that tells an open admin
 * console, straight away, when its session can no longer be used, so it signs out without
 * polling:
 * - signed out on another device (sign-out ends every session of the person), or signed out
 *   everywhere by a super admin (MFA reset): `session_revoked` with `revoked_because`;
 * - staff role or admin role removed: `NOT_ADMIN`;
 * - the session time limit reached: `session_limit` with `max_hours`.
 *
 * Events (the data is the same `{ error }` body a refused request gets):
 *   event: ready   data: { ends_at, max_hours }
 *   event: ended   data: { error: { code, message, details } }    (then the stream closes)
 * A comment line (`: ping`) every heartbeatMs keeps it open; it also ends at the access
 * token's expiry or after maxStreamMs, and the console reconnects (opening a stream
 * re-checks the session, like any request).
 *
 * Changes made through this API instance (sign-out, MFA reset) are pushed at once via
 * nudge(); anything else (another instance, the staff role deleted in the database) is found
 * by one batched database read for all open streams every checkMs.
 */
export class SessionEvents {
  private readonly streams = new Set<Stream>();
  private loop: NodeJS.Timeout | null = null;
  private readonly checkMs: number;
  private readonly heartbeatMs: number;
  private readonly maxStreamMs: number;

  constructor(private readonly opts: SessionEventsOptions) {
    this.checkMs = opts.checkMs ?? 5_000;
    this.heartbeatMs = opts.heartbeatMs ?? 25_000;
    this.maxStreamMs = opts.maxStreamMs ?? 270_000;
  }

  /** Number of open streams (tests, diagnostics). */
  get size() {
    return this.streams.size;
  }

  open(res: Response, me: AuthContext) {
    const now = this.opts.now().getTime();
    const endsAt = me.sessionStartedAt + this.opts.sessionMaxMs;

    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    // no-transform: compression middleware (and proxies) must not buffer the stream.
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    res.write(`retry: 3000\n`);
    const ready = { ends_at: new Date(endsAt).toISOString(), max_hours: sessionHours(this.opts) };
    res.write(`event: ready\ndata: ${JSON.stringify(ready)}\n\n`);

    const stream: Stream = {
      userId: me.userId,
      sessionStartedAt: me.sessionStartedAt,
      res,
      timers: [],
      closed: false,
    };
    const mine = [...this.streams].filter((s) => s.userId === me.userId);
    if (mine.length >= MAX_STREAMS_PER_USER) this.close(mine[0]);
    this.streams.add(stream);

    const heartbeat = setInterval(() => this.write(stream, ': ping\n\n'), this.heartbeatMs);
    // The time limit: tell the console why, then close.
    const limit = setTimeout(
      () => this.end(stream, sessionEnded('session_limit', this.opts)),
      Math.max(0, endsAt - now),
    );
    // Token expiry or the stream's own maximum: just close; the console reconnects.
    const tokenLeft = me.expiresAt === null ? Infinity : me.expiresAt - now;
    const recycle = setTimeout(
      () => this.close(stream),
      Math.max(0, Math.min(this.maxStreamMs, tokenLeft)),
    );
    for (const t of [heartbeat, limit, recycle]) t.unref?.();
    stream.timers.push(heartbeat, limit, recycle);

    // The response's close (not the request's): fires when the browser or proxy goes away.
    res.on('close', () => this.close(stream));
    this.ensureLoop();
  }

  /** Re-checks one person's open streams now (after a sign-out or reset on this instance). */
  nudge(userId: string) {
    const theirs = [...this.streams].filter((s) => s.userId === userId);
    if (theirs.length > 0) void this.check(theirs);
  }

  /** Closes every stream (shutdown, tests). */
  closeAll() {
    for (const s of [...this.streams]) this.close(s);
  }

  private ensureLoop() {
    if (this.loop || this.streams.size === 0) return;
    this.loop = setInterval(() => void this.check([...this.streams]), this.checkMs);
    this.loop.unref?.();
  }

  private async check(streams: Stream[]) {
    const open = streams.filter((s) => !s.closed);
    if (open.length === 0) return;
    let states: Map<string, SessionState>;
    try {
      states = await this.opts.store.sessionStates([...new Set(open.map((s) => s.userId))]);
    } catch (e) {
      this.opts.logger.error('session events: could not re-check sessions', { error: String(e) });
      return;
    }
    for (const s of open) {
      const state = states.get(s.userId);
      if (!state || state.role !== 'admin' || !state.staff_role) {
        this.end(s, {
          code: ErrorCode.NOT_ADMIN,
          message: 'This account does not have admin access any more.',
        });
        continue;
      }
      const problem = sessionProblem(this.opts, s, state.sessions_valid_after);
      if (problem) this.end(s, sessionEnded(problem, this.opts, state.sessions_revoked_reason));
    }
  }

  private end(
    s: Stream,
    error: { code: string; message: string; details?: Record<string, unknown> },
  ) {
    const body = { code: error.code, message: error.message, details: error.details };
    this.write(s, `event: ended\ndata: ${JSON.stringify({ error: body })}\n\n`);
    this.close(s);
  }

  private write(s: Stream, chunk: string) {
    if (s.closed) return;
    try {
      s.res.write(chunk);
    } catch {
      this.close(s);
    }
  }

  private close(s: Stream) {
    if (s.closed) return;
    s.closed = true;
    for (const t of s.timers) clearTimeout(t);
    this.streams.delete(s);
    try {
      s.res.end();
    } catch {
      // already gone
    }
    if (this.streams.size === 0 && this.loop) {
      clearInterval(this.loop);
      this.loop = null;
    }
  }
}
