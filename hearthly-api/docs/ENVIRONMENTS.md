# Environments

| Environment | Branch        | API host                          | Database                                         |
| ----------- | ------------- | --------------------------------- | ------------------------------------------------ |
| Local       | any           | `npm run dev` on `localhost:4000` | Supabase CLI local stack (`npx supabase start`)  |
| Staging     | `development` | not deployed yet (host to choose) | Supabase project `hearthly-staging`              |
| Production  | `main`        | not deployed yet (host to choose) | Supabase project `hearthly-prod` (later, Mumbai) |

## Environment variables

| Variable                              | Required          | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                            | no                | `development` (default), `test`, `production`                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `PORT`                                | no                | Default `4000`. Most hosts inject their own.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `SUPABASE_URL`                        | yes               | Project URL (Project Settings, API)                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `SUPABASE_SERVICE_ROLE_KEY`           | yes               | Server only (service_role, or an `sb_secret_` key). Bypasses RLS. The only Supabase key hearthly-api uses; never give it to a client                                                                                                                                                                                                                                                                                                                                                   |
| `PASSWORD_PEPPER`                     | production: yes   | 32+ characters, random, different per environment (`openssl rand -base64 48`). Admin passwords are stored peppered with it, so they only work through this API. Locally it may be left out: the API then uses the public development value from `.env.example` (and logs that); production refuses to start without a real one. Changing it breaks every peppered password: only rotate together with resetting passwords (`npm run password:set`), with `PASSWORD_LEGACY_FALLBACK` on |
| `PASSWORD_LEGACY_FALLBACK`            | no                | Default `true` in development and tests (the local seed stores its password plain), **`false` in production**. When on, a password still stored plain (dashboard) is accepted once and re-stored peppered. In production turn it on only for a planned move of old accounts, then off again (a warning is logged while it is on)                                                                                                                                                       |
| `RATE_LIMIT_REQUESTS_PER_MINUTE`      | no                | Default `600`. Requests per minute per client IP across the API for requests **without** a valid session (sign-in, OTP, refresh, public pages); in memory, per instance; 429 above it                                                                                                                                                                                                                                                                                                  |
| `RATE_LIMIT_USER_REQUESTS_PER_MINUTE` | no                | Default `300`. Requests per minute per signed-in person (a valid access token), whatever their IP, so people sharing one IP address do not share a limit; in memory, per instance; 429 above it                                                                                                                                                                                                                                                                                        |
| `PROVIDER_MODE`                       | no                | `stub` (default). `live` fails at boot until vendor adapters exist                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `CORS_ORIGINS`                        | no                | Browser origins allowed to call the API directly, comma-separated. The admin console does not need it: it calls the API from its server                                                                                                                                                                                                                                                                                                                                                |
| `TRUST_PROXY`                         | no                | Express `trust proxy`. Default `loopback`; set `1` behind one proxy hop (most hosts) so audit logs get the client IP                                                                                                                                                                                                                                                                                                                                                                   |
| `LOG_LEVEL`                           | no                | `silent`, `error`, `info` (default), `debug`                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `JSON_BODY_LIMIT`                     | no                | Default `100kb`; larger bodies get `413 PAYLOAD_TOO_LARGE`                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `ADMIN_SESSION_MAX_HOURS`             | no                | Default `12`. Admin sessions end this long after sign-in; refreshing never extends them                                                                                                                                                                                                                                                                                                                                                                                                |
| `CLIENT_FORWARDING_SECRET`            | staging/prod: yes | Shared with the admin console (which refuses to run without it). In production boot fails when it is missing, a public example value or under 32 characters (`openssl rand -base64 48`); see below. Requests carrying it report the browser's IP and user agent (`X-Client-Ip`, `X-Client-User-Agent`) for audit logs and per-IP limits                                                                                                                                                |
| `ADMIN_APP_URL`                       | staging/prod: yes | The admin console's public URL, e.g. `https://admin.hearthly.in`. Staff invite emails link to `<ADMIN_APP_URL>/invite#token=...`. Locally it defaults to `http://localhost:3000`. With `NODE_ENV=production` and no value the API still boots, but `POST /admin/staff/invites` answers `503 INVITES_UNAVAILABLE` (it never emails a localhost link)                                                                                                                                    |
| `SMTP_URL`                            | for invites       | Email (staff invites) over SMTP. Locally `smtp://127.0.0.1:55425`, the Mailpit of `npx supabase start` (inbox http://127.0.0.1:55424; a standalone Mailpit: `smtp://127.0.0.1:1025`); staging/production: the vendor's `smtps://user:pass@host:465`. Without it invites answer `503 INVITES_UNAVAILABLE`                                                                                                                                                                               |
| `EMAIL_FROM`                          | no                | Default `Hearthly <no-reply@hearthly.local>`. Set the product domain's sender in production (SPF/DKIM: PLT-INF)                                                                                                                                                                                                                                                                                                                                                                        |

`CLIENT_FORWARDING_SECRET` in production: the value committed in `.env.example` (and any
placeholder such as `...change-me`) is refused, because anyone could send it and choose the IP
the API records and rate-limits; so is anything under 32 characters. Surrounding spaces are
ignored. A request that carries a **different** value (for example the console and the API
were given different secrets) is refused with `500 CONFIG_ERROR` and logged, instead of being
quietly counted as coming from the console's own server.

The API validates these on boot (`src/config/env.ts`) and exits with a clear message if one is
invalid. Secrets are never committed: locally they live in the gitignored `.env`, on a host in
its environment settings.

## Deploying

No hosting is set up yet (the Render and Docker files were removed on 17 Nov 2026; the host is
still to be chosen). Any Node 22 host works:

- Build `npm ci --include=dev && npm run build`, start `node dist/server.js`.
- Health check `GET /api/v1/health`.
- Set the variables above in the host's settings (`NODE_ENV=production`, `TRUST_PROXY=1`
  behind one proxy hop).

## Database schema

Migrations live in `supabase/migrations` and are the only source of the schema (PLT-FND-02).

**A committed migration is never edited.** Every change is a new migration with a later version
(`YYYYMMDDHHMMSS_name.sql`), then `npm run migrations:lock` records its checksum in
`supabase/migrations.sha256`. `tests/migrations.test.ts` fails if a locked migration changes, is
deleted, or a new one is not locked, and the lock script refuses to rewrite an existing entry.

| Migration                                  | Contents                                                                                                                                                                                                                                                              |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261112000100_profiles`                  | `profiles`, `set_updated_at()`, the signup trigger (role customer/partner only, phone to E.164), owner RLS; `role` is not client-writable                                                                                                                             |
| `20261112000200_staff_members`             | `staff_members`, `is_admin()`, admin read policies                                                                                                                                                                                                                    |
| `20261112000300_audit_logs`                | append-only `audit_logs` (trigger + revoked grants), admin read                                                                                                                                                                                                       |
| `20261112000400_settings`                  | `settings` key/value rules, admin read, writes via the API                                                                                                                                                                                                            |
| `20261112000500_admin_login_attempts`      | first lockout table (replaced by `20261113000100`)                                                                                                                                                                                                                    |
| `20261112000600_admin_mfa_enrolments`      | pending authenticator per user, so enrolment is idempotent                                                                                                                                                                                                            |
| `20261112000700_reconcile_auth_attempts`   | repairs databases that applied a withdrawn early version of `20261112000500` (its `auth_attempts` table made `20261113000100` fail with "relation auth_attempts already exists"); does nothing anywhere else                                                          |
| `20261113000100_auth_attempts`             | drops the old lockout; `auth_attempts` with reservations (`begin_auth_attempt`, `record_auth_failure`, `refund_auth_attempt`): parallel attempts cannot pass five; `user_id_by_email`                                                                                 |
| `20261113000200_staff_directory`           | `staff_directory()`: staff list with MFA state in one query                                                                                                                                                                                                           |
| `20261113000300_session_revocation`        | `profiles.sessions_valid_after`, `revoke_user_sessions()` (sign out everywhere)                                                                                                                                                                                       |
| `20261113000400_mfa_code_reuse`            | a two-step code is accepted once (90 s memory, hashed)                                                                                                                                                                                                                |
| `20261113000500_rate_limits`               | `hit_rate_limit()`: per-client-IP limits for sign-in and codes                                                                                                                                                                                                        |
| `20261113000600_session_reason_and_limits` | `profiles.sessions_revoked_reason` and `revoke_user_sessions(uuid, text)` (why someone was signed out), read-only `rate_limit_state()` (withdrawn by `20261114000200`), lock-free housekeeping                                                                        |
| `20261114000100_client_roles_no_access`    | `anon` and `authenticated` lose every privilege in `public` (tables, views, functions) and the default privileges that would give them new ones: clients only use the API                                                                                             |
| `20261114000200_rate_limit_reservations`   | fixes `000600`: per-IP limits take a slot before the check (`hit_rate_limit`, with `reset_s`/`window_start`) and give it back with `refund_rate_limit`, so bursts cannot pass the limit; drops `rate_limit_state()` and the old `revoke_user_sessions(uuid)` overload |
| `20261114000300_password_check`            | `check_password(email, candidates)`: bcrypt comparison in the database, so wrong passwords never reach Supabase Auth                                                                                                                                                  |
| `20261117000100_phone_otp`                 | mobile sign-in: `otp_attempts` (30 s resend, 5 codes an hour per number, first-verify marker), `begin_otp_send`/`refund_otp_send`, `otp_code_fresh` (10 min), `mark_otp_verified`, `user_id_by_phone`; wrong codes use `auth_attempts` (key `otp:<sha256>`)           |
| `20261117000200_customer_onboarding`       | `addresses` (one default per customer), `profiles.referral_code`, `save_customer_onboarding()` (name, email and default address in one transaction)                                                                                                                   |
| `20261117000300_staff_invites`             | `staff_invites` (token hash only, 7-day expiry, one open invite per email), `create_staff_invite`, `staff_invite_list`, `revoke_staff_invite`, `staff_invite_by_token`, `complete_staff_invite` (admin role + staff row + audit entry in one transaction)             |
| `20261117000400_mfa_code_claims`           | a two-step code is claimed before Supabase checks it (`claim_mfa_code`, `release_mfa_code`): the same code sent in parallel is accepted once                                                                                                                          |

- Local: `npx supabase start` applies them; `npx supabase db reset` rebuilds from scratch and
  runs `supabase/seed.sql` (local only; it creates the dev super admin).
- Staging/production: `npx supabase link --project-ref <ref>` then `npx supabase db push`.
  `20261112000700` is versioned before migrations that may already be applied, so on a
  database that is already past it use `npx supabase db push --include-all` once (it is a
  no-op there). On a database where `20261113000100` failed with "relation auth_attempts
  already exists", a plain `db push` now applies `20261112000700` first and then the rest.
  Never run the seed there.
- Order for the Task 1 release: set `PASSWORD_PEPPER` on the service (the new API will not boot
  without it), `db push`, then deploy the API straight away: `20261114000200` drops
  `rate_limit_state()`, which the previous API version calls on sign-in.
- Order for the Task 2 release (`20261117000100` to `000300`): they only add tables, columns
  and functions, so the running API keeps working after `db push`. Set `ADMIN_APP_URL` and
  `SMTP_URL`, then `db push`, then deploy the API (the new API needs the new functions).
  Before deploying, check `CLIENT_FORWARDING_SECRET`: a value under 32 characters or the
  public example now stops the API from booting. Generate a new one and set it on the API and
  the admin console together. `PASSWORD_LEGACY_FALLBACK` is now off unless set: if an account
  still has a password set in the dashboard, set it with `npm run password:set` first (or turn
  the fallback on until that person has signed in once).

## Supabase project settings (each hosted project)

The anon key has shipped in app builds, so treat it as public. Nothing in Hearthly uses it any
more: the API uses only the secret key, and the admin console and the mobile app talk only to
the API.

1. Authentication, Sign In / Providers: turn **off** "Allow new users to sign up" (the same as
   `enable_signup = false` locally). Accounts are created by the API or by an admin.
2. Authentication, Rate Limits: keep Supabase's defaults (as in `supabase/config.toml`): 30
   sign-ins and 30 verifications per 5 minutes, 150 token refreshes. They also limit anyone who
   calls Supabase directly. They are shared by all calls from the API (one IP), which is fine
   because only correct passwords reach Supabase (`check_password`). If staff ever see
   "Sign-in is busy", raise `sign_in_sign_ups`; when the mobile app's traffic grows, raise
   `token_refresh` (a refresh needs a valid refresh token, so it is not a guessing risk).
3. Phone sign-in (mobile app): Authentication, Sign In / Providers, Phone: enable it with an
   SMS provider (vendor and DLT templates: PLT-VND-01). Until one is set up, add test numbers
   with fixed codes there (like `[auth.sms.test_otp]` locally). Then, because every OTP call
   comes from this API's one IP, raise Authentication, Rate Limits before launch:
   `token_verifications` (default 30 per 5 minutes) and `sms_sent` (per hour) are shared by
   every customer signing in. Keep the SMS "minimum interval between messages" at 30 seconds
   or less, or a resend the API allows (after 30 s) is refused by Supabase (the app shows
   "too many tries, wait a minute"). The API applies its own limits first: 30 s between
   codes and 5 an hour per number, five wrong codes lock the number for 15 minutes, and
   per-IP limits on sends and checks.
4. Once the API-only mobile app has shipped, disable the old anon key (Settings, API Keys:
   disable the legacy JWT-based keys after switching `SUPABASE_SERVICE_ROLE_KEY` to an
   `sb_secret_` key, or rotate the JWT secret). Until then the database grants it nothing and
   sign-ups are off, so it cannot read or change data or create accounts, and it cannot be
   used to try admin passwords (they are peppered).

## Staff accounts

Super admins invite staff from the console (Staff and roles, Invite staff): the person gets an
email with a one-time link to `<ADMIN_APP_URL>/invite`, sets their name and password, and then
signs in and sets up an authenticator. The email goes out over `SMTP_URL`: locally it lands in
Mailpit, in staging and production it needs the email vendor's SMTP (PLT-VND). Invite links,
OTP codes and other secrets are never written to the API log (the logger also masks tokens as
a safety net). The first super admin of a new environment still has to be created by hand:

Create the user (Authentication, Users, "Add user", or the admin API), insert their
`staff_members` row with the service role, then set their password with
`printf '%s' '<password>' | npm run password:set -- <email>` (with that environment's
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `PASSWORD_PEPPER`). A password set in the
dashboard also works once while `PASSWORD_LEGACY_FALLBACK` is on and is then re-stored peppered.
