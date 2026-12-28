import type { AuthGateway } from './auth/gateway.js';
import type { Store } from './data/types.js';
import type { Logger } from './http/logger.js';
import type { Providers } from './providers/index.js';

/** Everything the routes depend on. Tests pass in-memory fakes; server.ts passes Supabase. */
export interface AppDeps {
  store: Store;
  auth: AuthGateway;
  providers: Providers;
  logger: Logger;
  /** Wait between reads while another request creates an MFA enrolment (tests use 0). */
  enrolmentPollMs?: number;
  /** Clock for the session age limit (the lockout uses the database clock). */
  now: () => Date;
  /** Admin sessions end this long after sign-in (12 h). */
  sessionMaxMs: number;
  /** See CLIENT_FORWARDING_SECRET. */
  forwardingSecret?: string;
  /** See PASSWORD_PEPPER. */
  passwordPepper: string;
  /** See PASSWORD_LEGACY_FALLBACK. */
  legacyPasswordFallback: boolean;
  /** See RATE_LIMIT_REQUESTS_PER_MINUTE (default 600): per client IP, without a session. */
  requestsPerMinute?: number;
  /** See RATE_LIMIT_USER_REQUESTS_PER_MINUTE (default 300): per signed-in person. */
  userRequestsPerMinute?: number;
  /** Session event streams: database re-check interval (default 5 s). */
  sessionEventsCheckMs?: number;
  /**
   * The admin console's public URL, for staff invite links (ADMIN_APP_URL). Null when it is
   * not configured in production: invites then answer 503 INVITES_UNAVAILABLE.
   */
  adminAppUrl: string | null;
  corsOrigins: string[];
  trustProxy: boolean | number | string;
  jsonBodyLimit: string;
}
