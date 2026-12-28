import type { Request } from 'express';
import { clientOf, ipBucket } from '../../audit/audit.js';

export { ipBucket };
import { RATE_LIMITS, type Store } from '../../data/types.js';
import { errors } from '../../http/errors.js';
import type { Logger } from '../../http/logger.js';

/** signin: admin passwords; mfa: admin two-step codes; otp: mobile sign-in codes. */
type Scope = 'signin' | 'mfa' | 'otp';

const rules = (scope: Scope) =>
  scope === 'signin'
    ? { attempts: RATE_LIMITS.signInAttempts, failures: RATE_LIMITS.signInFailures }
    : scope === 'mfa'
      ? { attempts: RATE_LIMITS.mfaAttempts, failures: RATE_LIMITS.mfaFailures }
      : { attempts: RATE_LIMITS.otpAttempts, failures: RATE_LIMITS.otpFailures };

/** A slot in the client IP's failure limit, taken before the check. */
export interface IpAttempt {
  /** The attempt did not fail (right password, not checked): give the failure slot back. */
  release(): Promise<void>;
}

const NO_LIMIT: IpAttempt = { release: async () => {} };

/**
 * Per-client-IP limits, taken BEFORE the password or code is checked. Both slots are taken
 * atomically in the database, so a burst of parallel requests from one IP can never get more
 * attempts through than the limits allow:
 * - attempts: every attempt counts, whatever its outcome;
 * - failures: the caller gives the slot back with release() unless the attempt failed.
 *
 * An unknown client IP is not IP-limited (the per-account lockout still applies) rather than
 * putting every such request in one shared "unknown" bucket.
 */
export async function reserveIpAttempt(
  deps: { store: Store; logger: Logger; forwardingSecret?: string },
  req: Request,
  scope: Scope,
): Promise<IpAttempt> {
  const client = clientOf(req, deps.forwardingSecret);
  if (!client.ip) {
    deps.logger.info('no client IP for this request; IP limit not applied', {
      request_id: req.id,
      scope,
      forwarded: client.forwarded,
    });
    return NO_LIMIT;
  }
  const bucket = ipBucket(client.ip);
  const { attempts, failures } = rules(scope);
  const what =
    scope === 'signin'
      ? 'sign-in attempts'
      : scope === 'mfa'
        ? 'two-step code attempts'
        : 'code attempts';

  const a = await deps.store.hitRateLimit(
    `${scope}-ip:${bucket}`,
    attempts.limit,
    attempts.windowSeconds,
  );
  if (!a.allowed) {
    throw errors.rateLimited(
      a.retry_after_s,
      `Too many ${what} from your network. Try again later.`,
      { limit: attempts.limit, window_s: attempts.windowSeconds, counts: 'attempts' },
    );
  }
  const failureKey = `${scope}-fail-ip:${bucket}`;
  const f = await deps.store.hitRateLimit(failureKey, failures.limit, failures.windowSeconds);
  if (!f.allowed) {
    throw errors.rateLimited(
      f.retry_after_s,
      scope === 'signin'
        ? 'Too many failed sign-in attempts from your network. Try again later.'
        : 'Too many wrong codes from your network. Try again later.',
      { limit: failures.limit, window_s: failures.windowSeconds, counts: 'failures' },
    );
  }
  let released = false;
  return {
    async release() {
      if (released) return;
      released = true;
      await deps.store.refundRateLimit(failureKey, f.window_start).catch((e: unknown) =>
        deps.logger.error('could not give back an IP failure slot', {
          request_id: req.id,
          error: String(e),
        }),
      );
    },
  };
}
