import { z } from 'zod';

/** Express `trust proxy`: a hop count ("1"), a boolean, or a named range ("loopback"). */
function parseTrustProxy(value: string): boolean | number | string {
  if (/^\d+$/.test(value)) return Number(value);
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

/**
 * Local development and tests fall back to this pepper when PASSWORD_PEPPER is not set (the
 * same value as .env.example, the integration tests and the seed's first sign-in). It is
 * public, so production refuses it.
 */
export const DEV_PASSWORD_PEPPER = 'dev-only-password-pepper-change-me-0123456789';

const PEPPER_HELP = 'Generate one with: openssl rand -base64 48';

/**
 * CLIENT_FORWARDING_SECRET values that are public (committed in .env.example files and
 * docs). Anyone could send them, so production refuses them.
 */
export const PUBLIC_FORWARDING_SECRETS = ['dev-only-forwarding-secret-change-me'];

/** Production forwarding secrets: random and long enough that they cannot be guessed. */
export const FORWARDING_SECRET_MIN_PROD = 32;

/** Why a forwarding secret must not be used in production, or null when it is fine. */
export function forwardingSecretProblem(secret: string | undefined): string | null {
  const help = `Generate one with: openssl rand -base64 48, and set the same value in the admin console.`;
  if (!secret) {
    return `CLIENT_FORWARDING_SECRET is required in production (same value as the admin console). ${help}`;
  }
  if (PUBLIC_FORWARDING_SECRETS.includes(secret) || /change-?me|dev-only|example/i.test(secret)) {
    return `CLIENT_FORWARDING_SECRET is a public example value; use a secret one in production. ${help}`;
  }
  if (secret.length < FORWARDING_SECRET_MIN_PROD) {
    return `CLIENT_FORWARDING_SECRET must be at least ${FORWARDING_SECRET_MIN_PROD} characters in production. ${help}`;
  }
  return null;
}

/** Environment for the API, validated on boot. See docs/ENVIRONMENTS.md. */
export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    SUPABASE_URL: z.string().url(),
    /**
     * Server-only secret key (service_role, or a `sb_secret_...` key). It is the only Supabase
     * key hearthly-api uses; the public anon/publishable key is not needed anywhere, because
     * no client talks to Supabase.
     */
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
    /**
     * Secret mixed into every admin password before it reaches Supabase Auth (HMAC-SHA256).
     * Supabase Auth stores only the peppered value, so a password tried against Supabase
     * directly (with the public anon key, skipping this API's lockout and limits) can never
     * match. Never change it casually: existing passwords stop working (see ENVIRONMENTS.md).
     * Required in production; development and tests fall back to DEV_PASSWORD_PEPPER.
     */
    PASSWORD_PEPPER: z
      .string()
      .trim()
      .min(32, { error: `PASSWORD_PEPPER must be at least 32 characters. ${PEPPER_HELP}` })
      .optional(),
    /**
     * While true, a password still stored without the pepper (set in the Supabase dashboard,
     * or before peppering existed) is accepted once through this API and immediately
     * re-stored peppered. Default: on in development and tests (the local seed stores its
     * password plain), **off in production**. Turn it on in production only for a planned
     * move of old accounts, then off again.
     */
    PASSWORD_LEGACY_FALLBACK: z.enum(['true', 'false']).optional(),
    /**
     * Requests per minute per client IP, across the whole API, for requests without a valid
     * session (sign-in, refresh, public pages). 429 above it.
     */
    RATE_LIMIT_REQUESTS_PER_MINUTE: z.coerce.number().int().positive().default(600),
    /**
     * Requests per minute per signed-in person (a verified access token), whatever their IP:
     * people sharing one IP address (mobile carriers, office Wi-Fi) do not share a limit.
     */
    RATE_LIMIT_USER_REQUESTS_PER_MINUTE: z.coerce.number().int().positive().default(300),
    /** External providers (SMS, DigiLocker, face match, UPI). Only `stub` exists until vendors are chosen. */
    PROVIDER_MODE: z.enum(['stub', 'live']).default('stub'),
    /** Comma-separated browser origins allowed to call the API (the admin console). */
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:3000,http://127.0.0.1:3000')
      .transform((s) =>
        s
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean),
      ),
    /** Most hosts sit behind one proxy hop; needed for the client IP in audit logs. */
    TRUST_PROXY: z.string().default('loopback').transform(parseTrustProxy),
    LOG_LEVEL: z.enum(['silent', 'error', 'info', 'debug']).optional(),
    JSON_BODY_LIMIT: z.string().default('100kb'),
    /** Admin sessions end this many hours after sign-in, however often they are refreshed. */
    ADMIN_SESSION_MAX_HOURS: z.coerce.number().positive().max(168).default(12),
    /**
     * Shared with the admin console's server. Requests carrying it may report the real client
     * IP and user agent (X-Client-Ip / X-Client-User-Agent) for audit logs and rate limits;
     * without it those headers are ignored.
     */
    CLIENT_FORWARDING_SECRET: z.string().trim().min(16).optional(),
    /**
     * Where email goes (staff invites): an SMTP URL for nodemailer, e.g.
     * `smtp://127.0.0.1:55425` for the local Supabase stack's Mailpit, or a vendor's
     * `smtps://user:pass@host:465`. Without it no email can be sent, and invites answer
     * 503 INVITES_UNAVAILABLE (the invite link is never written to a log instead).
     */
    SMTP_URL: z
      .string()
      .trim()
      .regex(/^smtps?:\/\/.+/, { error: 'SMTP_URL must start with smtp:// or smtps://' })
      .optional(),
    /** The From of every email, e.g. `Hearthly <no-reply@hearthly.in>`. */
    EMAIL_FROM: z.string().trim().min(3).default('Hearthly <no-reply@hearthly.local>'),
    /**
     * The admin console's public URL, for links in staff invite emails
     * (`<ADMIN_APP_URL>/invite#token=...`). Local default: http://localhost:3000. Not
     * required to boot: without it, production answers invites with 503 INVITES_UNAVAILABLE
     * rather than emailing a localhost link.
     */
    ADMIN_APP_URL: z
      .string()
      .url()
      .transform((u) => u.replace(/\/+$/, ''))
      .optional(),
  })
  .superRefine((e, ctx) => {
    // Without it every admin request looks like the console's own server (audit logs show
    // the wrong IP, per-IP limits shared by all staff). A public or short value is as bad:
    // anyone could send it and choose the IP the API records and limits.
    if (e.NODE_ENV !== 'production') return;
    const problem = forwardingSecretProblem(e.CLIENT_FORWARDING_SECRET);
    if (problem)
      ctx.addIssue({ code: 'custom', path: ['CLIENT_FORWARDING_SECRET'], message: problem });
  })
  .refine((e) => e.NODE_ENV !== 'production' || !!e.PASSWORD_PEPPER, {
    message: `PASSWORD_PEPPER is required in production (NODE_ENV=production). ${PEPPER_HELP}`,
    path: ['PASSWORD_PEPPER'],
  })
  .refine((e) => e.NODE_ENV !== 'production' || e.PASSWORD_PEPPER !== DEV_PASSWORD_PEPPER, {
    message: `PASSWORD_PEPPER is the public development value; use a secret one in production. ${PEPPER_HELP}`,
    path: ['PASSWORD_PEPPER'],
  })
  .transform((e) => ({
    ...e,
    /** True when the development fallback is in use (server.ts logs a warning). */
    PASSWORD_PEPPER_IS_DEV_DEFAULT: !e.PASSWORD_PEPPER,
    PASSWORD_PEPPER: e.PASSWORD_PEPPER ?? DEV_PASSWORD_PEPPER,
    PASSWORD_LEGACY_FALLBACK:
      e.PASSWORD_LEGACY_FALLBACK === undefined
        ? e.NODE_ENV !== 'production'
        : e.PASSWORD_LEGACY_FALLBACK === 'true',
  }));

export type Env = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const lines = Object.entries(z.flattenError(parsed.error).fieldErrors).map(
    ([key, messages]) => `  ${key}: ${(messages ?? []).join('; ')}`,
  );
  console.error(
    [
      'hearthly-api cannot start: invalid environment variables.',
      ...lines,
      'Locally: copy .env.example to .env and fill it in. Hosted: set them in the service settings.',
      'See docs/ENVIRONMENTS.md.',
    ].join('\n'),
  );
  process.exit(1);
}

export const env: Env = parsed.data;
