import type { Request, RequestHandler } from 'express';
import { clientOf, ipBucket } from '../audit/audit.js';
import { errors } from './errors.js';

/**
 * API-wide request limit (fixed one-minute windows, kept in memory, so it is per API
 * instance). Every response carries the standard RateLimit-Limit, RateLimit-Remaining and
 * RateLimit-Reset headers; above the limit the answer is 429 RATE_LIMITED with Retry-After.
 *
 * Who a request counts against:
 * - A signed-in person (a bearer token that verifies): their own allowance, keyed by user
 *   id (`userLimit`). Many people behind one IP address (a mobile carrier's shared IPv4,
 *   an office or a housing society's Wi-Fi) never use up each other's requests.
 * - Everyone else (no token, or one that does not verify): the client IP (`ipLimit`).
 *   IPv6 counts per /64. The client IP is the browser's, forwarded by the admin console
 *   with the shared secret, or the connection's (TRUST_PROXY). A request whose IP is
 *   unknown is not limited here rather than sharing one bucket with every other such
 *   request.
 *
 * Sign-in and code checks have their own, much lower limits in the database
 * (RATE_LIMITS); this one stops floods of everything else.
 */
export function requestRateLimit(opts: {
  /** Requests per window per client IP, for requests without a valid session. */
  ipLimit: number;
  /** Requests per window per signed-in person. */
  userLimit: number;
  /** The verified user id behind the request, or null (see signedInUserId). */
  identify?: (req: Request) => Promise<string | null>;
  windowMs?: number;
  forwardingSecret?: string;
  now?: () => number;
}): RequestHandler {
  const windowMs = opts.windowMs ?? 60_000;
  const now = opts.now ?? Date.now;
  const windows = new Map<string, { start: number; count: number }>();
  let lastSweep = now();

  return async (req, res, next) => {
    if (req.path === '/health' || req.path === '/api/v1/health') return next();

    const userId = opts.identify ? await opts.identify(req) : null;
    let key: string;
    let limit: number;
    if (userId) {
      key = `user:${userId}`;
      limit = opts.userLimit;
    } else {
      const { ip } = clientOf(req, opts.forwardingSecret);
      if (!ip) return next();
      key = `ip:${ipBucket(ip)}`;
      limit = opts.ipLimit;
    }

    const t = now();
    if (t - lastSweep >= windowMs) {
      for (const [k, w] of windows) if (w.start + windowMs <= t) windows.delete(k);
      lastSweep = t;
    }
    let w = windows.get(key);
    if (!w || w.start + windowMs <= t) {
      w = { start: t, count: 0 };
      windows.set(key, w);
    }
    w.count += 1;

    const resetS = Math.max(1, Math.ceil((w.start + windowMs - t) / 1000));
    res.setHeader('RateLimit-Limit', String(limit));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, limit - w.count)));
    res.setHeader('RateLimit-Reset', String(resetS));
    if (w.count > limit) {
      throw errors.rateLimited(
        resetS,
        userId
          ? 'Too many requests from your account. Try again shortly.'
          : 'Too many requests from your network. Try again shortly.',
        {
          limit,
          window_s: Math.round(windowMs / 1000),
          counts: 'requests',
          per: userId ? 'user' : 'client_ip',
        },
      );
    }
    next();
  };
}
