import { createApp } from './app.js';
import { SupabaseAuthGateway } from './auth/supabaseGateway.js';
import { env } from './config/env.js';
import { SupabaseStore } from './data/supabaseStore.js';
import { createLogger } from './http/logger.js';
import { createServiceClient } from './lib/supabase.js';
import { createProviders } from './providers/index.js';

const logger = createLogger(env.LOG_LEVEL ?? (env.NODE_ENV === 'test' ? 'silent' : 'info'));
const serviceClient = createServiceClient();

if (env.NODE_ENV === 'production' && !env.ADMIN_APP_URL) {
  logger.info('ADMIN_APP_URL is not set: staff invites are unavailable until it is');
}

if (!env.SMTP_URL) {
  logger.info('SMTP_URL is not set: no email is delivered, so staff invites are unavailable');
}

if (env.NODE_ENV === 'production' && env.PASSWORD_LEGACY_FALLBACK) {
  logger.info(
    'PASSWORD_LEGACY_FALLBACK is on in production: passwords stored without the pepper are accepted once. Turn it off when every account has signed in.',
  );
}

if (env.PASSWORD_PEPPER_IS_DEV_DEFAULT) {
  logger.info(
    'PASSWORD_PEPPER is not set: using the public development pepper (fine locally; required in production)',
  );
}

const app = createApp({
  store: new SupabaseStore(serviceClient, logger),
  auth: new SupabaseAuthGateway(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, serviceClient),
  providers: createProviders(env.PROVIDER_MODE, logger, {
    smtpUrl: env.SMTP_URL,
    from: env.EMAIL_FROM,
  }),
  logger,
  now: () => new Date(),
  sessionMaxMs: env.ADMIN_SESSION_MAX_HOURS * 3_600_000,
  forwardingSecret: env.CLIENT_FORWARDING_SECRET,
  passwordPepper: env.PASSWORD_PEPPER,
  legacyPasswordFallback: env.PASSWORD_LEGACY_FALLBACK,
  requestsPerMinute: env.RATE_LIMIT_REQUESTS_PER_MINUTE,
  userRequestsPerMinute: env.RATE_LIMIT_USER_REQUESTS_PER_MINUTE,
  // Local development falls back to the console's dev URL; production needs it set.
  adminAppUrl:
    env.ADMIN_APP_URL ?? (env.NODE_ENV === 'production' ? null : 'http://localhost:3000'),
  corsOrigins: env.CORS_ORIGINS,
  trustProxy: env.TRUST_PROXY,
  jsonBodyLimit: env.JSON_BODY_LIMIT,
});

const server = app.listen(env.PORT, () => {
  logger.info('listening', {
    url: `http://localhost:${env.PORT}`,
    env: env.NODE_ENV,
    provider_mode: env.PROVIDER_MODE,
  });
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    logger.info('shutting down', { signal });
    server.close(() => process.exit(0));
  });
}
