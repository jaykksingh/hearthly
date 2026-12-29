# hearthly-api

Backend for **Hearthly**, a home-services marketplace connecting households with verified workers.

| Repo                                  | What it is                                  |
| ------------------------------------- | ------------------------------------------- |
| **hearthly-api** (this folder)        | Node.js 22 + Express 5 + TypeScript         |
| [hearthly-admin](../hearthly-admin)   | Next.js admin console                       |
| [hearthly-mobile](../hearthly-mobile) | React Native app                            |
| [hearthly-docs](../hearthly-docs)     | PRD, data model, design spec, API contracts |

The API implements `hearthly-docs/docs/API_CONTRACT_M1.md`. Built so far: the M0 foundation
(PLT-FND), admin sign-in (API-AUTH-08), customer phone sign-in and onboarding (API-AUTH-01 to
04), partner sign-in, onboarding and KYC (API-AUTH-05 to 07), the worker verification queue
(ADM-VER), staff invites and roles (ADM-STF-02/03) and the audit log reader (ADM-AUD). Signing
workers up at field camps (PAR-ONB-05) is not built, and DigiLocker, face match, UPI and SMS
are stubs until vendors are chosen.

## What's here

```
src/
  server.ts               wires Supabase-backed dependencies and starts the server
  app.ts                  request pipeline + /api/v1 routes (createApp(deps))
  config/env.ts           Zod-validated env (exits with a clear message when invalid)
  http/                   errors ({ error } shape), respond ({ data } shape), validation,
                          request id, CORS, security headers, access log, error handler
  auth/                   auth middleware (bearer token, role, staff role, aal2, route group)
                          and the Supabase Auth gateway
  data/                   Store port + the Supabase (service-role) implementation
  audit/                  audit_logs writer
  providers/              SMS, DigiLocker, face match, UPI adapters (PROVIDER_MODE=stub); email
                          over SMTP (SMTP_URL: Mailpit locally). Stubs never log message text
  modules/health          GET /api/v1/health (+ /health alias)
  modules/admin           admin sign-in, two-step code (enrol, verify), refresh, sign-out,
                          /admin/me, staff list, MFA reset, staff access matrix, invites and
                          role changes (staff.ts), audit log reader
  modules/auth            mobile phone sign-in (otp.ts), refresh, sign-out, /auth/me
  modules/onboarding      customer onboarding (name, email, default address)
supabase/
  migrations/             profiles, staff_members, audit_logs, settings, auth_attempts,
                          admin_mfa_enrolments, session revocation, rate limits
                          (list in docs/ENVIRONMENTS.md)
  seed.sql                local super admin (admin@hearthly.local / Hearthly#Admin1)
tests/                    unit suite on in-memory fakes (tests/support)
tests/integration/        integration suite against the local Supabase stack
```

## Endpoints (so far)

| Method and path                                  | Auth                               | Notes                                                                                                                                                                              |
| ------------------------------------------------ | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/health`                             | public                             | `{ data: { status, service, timestamp } }`; `/health` alias                                                                                                                        |
| `POST /api/v1/admin/auth/sign-in`                | public                             | aal1 session. 5 wrong passwords lock for 15 minutes                                                                                                                                |
| `POST /api/v1/admin/auth/refresh`                | public (refresh token)             | Refuses people who are no longer admin staff                                                                                                                                       |
| `GET /api/v1/admin/auth/mfa`                     | admin + staff role, aal1 is enough | `{ enrolled }`                                                                                                                                                                     |
| `POST /api/v1/admin/auth/mfa/enrol`              | admin + staff role, aal1 is enough | Idempotent: the same pending authenticator until it expires (15 min)                                                                                                               |
| `POST /api/v1/admin/auth/mfa/verify`             | admin + staff role, aal1 is enough | aal2 session, issued only after the audit entry is written. 5 wrong codes lock for 15 minutes                                                                                      |
| `POST /api/v1/admin/auth/sign-out`               | any signed-in user                 | Audits and signs the person out everywhere (every device); 204                                                                                                                     |
| `GET /api/v1/admin/auth/session/events`          | admin + staff role, aal2           | Server-Sent Events: `ended` as soon as the session is over (signed out elsewhere, MFA reset, staff role removed, time limit)                                                       |
| `POST /api/v1/auth/otp`                          | public                             | Mobile: sends a sign-in code (creates the customer or partner account for a new number). 30 s between codes, 5 an hour per number; staff numbers and numbers of the other role 403 |
| `POST /api/v1/auth/otp/verify`                   | public                             | Mobile: session, profile, `partner`, `is_new_user`, `next_step`. 5 wrong codes lock the number for 15 minutes; `OTP_EXPIRED` with no code in the last 10 minutes                   |
| `GET /api/v1/auth/me`                            | any signed-in user                 | id, phone, email, profile (`partner` for partners, `staff_role` for staff)                                                                                                         |
| `POST /api/v1/onboarding/customer`               | customer                           | name, optional email and referral code, default address in one transaction; idempotent; 201                                                                                        |
| `GET /api/v1/partner/me`                         | partner                            | the worker's application                                                                                                                                                           |
| `/api/v1/partner/onboarding/*`, `/kyc/*`, `/upi` | partner                            | trade, Aadhaar (DigiLocker), selfie upload and match, police consent, UPI name check, submit; only while `draft` or `not_approved`                                                 |
| `POST /api/v1/partner/online`                    | partner, approved                  | `{ online }`                                                                                                                                                                       |
| `GET /api/v1/admin/verification`                 | super_admin, verification, aal2    | applications under review, oldest first; filters `status`, `q`; paged. `/:userId` gives the checks                                                                                 |
| `/api/v1/admin/verification/:userId/*`           | super_admin, verification, aal2    | `approve`, `reject`, `request-document`, `chase-police` (POST) and `checks` (PATCH); each is audited in the same transaction                                                       |
| `POST /api/v1/auth/refresh`                      | public (refresh token)             | Mobile: renews a session (the app never calls Supabase). 401 only when the refresh token is gone; a Supabase 429 or outage is 429 / 503                                            |
| `POST /api/v1/auth/sign-out`                     | any signed-in user                 | Mobile: ends this device's session; 204                                                                                                                                            |
| `GET /api/v1/admin/me`                           | admin, aal2                        | profile, staff role, landing, access list, `session` (`started_at`, `ends_at`, `max_hours`)                                                                                        |
| `GET /api/v1/admin/staff`                        | super_admin, aal2                  | staff with `mfa_enrolled`                                                                                                                                                          |
| `POST /api/v1/admin/staff/:userId/mfa-reset`     | super_admin, aal2                  | deletes the person's TOTP factors and signs them out everywhere; 204. Own account: `403 CANNOT_RESET_OWN_MFA`; no authenticator: `409 MFA_NOT_ENROLLED`                            |
| `PATCH /api/v1/admin/staff/:userId`              | super_admin, aal2                  | `{ staff_role }`: changes the role and signs the person out everywhere (`role_changed`). Own account: `403 CANNOT_CHANGE_OWN_ROLE`                                                 |
| `GET /api/v1/admin/staff/invites`                | super_admin, aal2                  | open invites, newest first, with `expired`                                                                                                                                         |
| `POST /api/v1/admin/staff/invites`               | super_admin, aal2                  | `{ email, staff_role }`: emails a one-time link (7 days); 201. `ALREADY_STAFF`, `EMAIL_IN_USE`, `INVITE_PENDING` 409                                                               |
| `DELETE /api/v1/admin/staff/invites/:id`         | super_admin, aal2                  | revokes an open invite; 204                                                                                                                                                        |
| `GET /api/v1/admin/staff/two-step-policy`        | super_admin, aal2                  | the two-step deadline (`required_by`, who set it, when); `GET /admin/staff` also gives `mfa_required_by` per person                                                                |
| `PUT /api/v1/admin/staff/two-step-policy`        | super_admin, aal2                  | `{ required_by: "YYYY-MM-DD" \| null }`: today or later (IST), or null to remove; stored in `settings`, audited                                                                    |
| `POST /api/v1/admin/auth/invite/lookup`          | public (invite token)              | who is invited, as what, until when. `404 INVITE_INVALID` with `details.status`                                                                                                    |
| `POST /api/v1/admin/auth/invite/accept`          | public (invite token)              | `{ token, full_name, password }`: creates the staff account (no session: the person signs in next); 201                                                                            |
| `GET /api/v1/admin/audit-logs`                   | super_admin, aal2                  | newest first, with names; filters `actor_id`, `action`, `target_type`, `target_id`, `from`, `to`; paged                                                                            |

Every sign-in attempt on an existing account, every two-step outcome, sign-out, MFA reset,
invite (sent, revoked, accepted) and role change is written to `audit_logs` (append-only: a trigger rejects UPDATE, DELETE and TRUNCATE even for the
service role), with the browser's IP and user agent forwarded by the admin console. Audit writes
happen before access is granted, so if the entry cannot be written the request fails and no
session is handed out. Attempts with an email that has no account are not stored; the lockout
counter keys on a hash of the email.

### Clients never reach Supabase

The admin console and the mobile app call only this API; this API uses only the server-side
secret key (`SUPABASE_SERVICE_ROLE_KEY`). The anon key is not needed anywhere, and because it
has shipped in app builds it is treated as public:

- The database grants `anon` and `authenticated` nothing in `public` (tables, views, functions,
  and anything added later): migration `20261114000100`. A signed-in user's own token with the
  anon key reads nothing either.
- Supabase sign-ups are off (`enable_signup = false`); accounts are created by this API or an
  admin.
- Admin passwords are **peppered** (`PASSWORD_PEPPER`): Supabase Auth only ever stores a value
  derived from the password with a secret only this API knows, so a password tried against
  Supabase directly can never match. The only way to sign in is `POST /admin/auth/sign-in`,
  with its lockout and limits. Passwords still stored plain (set in the Supabase dashboard, the
  local seed) are accepted once and re-stored peppered (`PASSWORD_LEGACY_FALLBACK`, on by
  default in development only);
  `npm run password:set -- <email>` (password on stdin) sets one directly.
- A wrong password is answered by the database (`check_password`) and never reaches Supabase
  Auth, so nobody can use up Supabase's per-IP allowance, which all calls from this API share.
  That is why `supabase/config.toml` keeps Supabase's default limits.

### Lockout and limits

| Limit                     | Key                   | Counts                                          | Answer                                  |
| ------------------------- | --------------------- | ----------------------------------------------- | --------------------------------------- |
| Account lockout           | email (hashed) / user | wrong passwords / codes: 5, then 15-minute lock | `423 ACCOUNT_LOCKED` / `423 MFA_LOCKED` |
| Sign-in attempts          | client IP             | every attempt: 30 per 5 minutes                 | `429 RATE_LIMITED`, `counts: attempts`  |
| Failed sign-ins           | client IP             | wrong passwords: 20 per 15 minutes              | `429 RATE_LIMITED`, `counts: failures`  |
| Code checks / wrong codes | client IP             | 30 per 5 minutes / 20 per 15 minutes            | `429 RATE_LIMITED`                      |
| Signed-in requests        | user (in memory)      | `RATE_LIMIT_USER_REQUESTS_PER_MINUTE` (300)/min | `429 RATE_LIMITED`, `per: user`         |
| Other requests            | client IP (in memory) | `RATE_LIMIT_REQUESTS_PER_MINUTE` (600) a minute | `429 RATE_LIMITED`, `per: client_ip`    |
| Supabase Auth's own       | this API's IP         | its defaults (30 sign-ins per 5 minutes, ...)   | passed on as `429`, not counted         |

- Every slot is taken in the database **before** the password or code is checked (atomic, under a
  row lock), so a burst of parallel requests can never get more through than the limit. The
  failure slot is given back when the attempt did not fail. The database clock decides.
- The client IP is the one the admin console forwards with `CLIENT_FORWARDING_SECRET` (or the
  connection's, per `TRUST_PROXY`); IPv6 counts per /64. When it is missing or not a valid IP the
  request is not IP-limited (the account lockout still applies) rather than sharing one bucket.
- The API-wide limit counts a request with a valid access token against that person (their
  user id), whatever their IP: customers behind one mobile carrier address, or staff on one
  office network, never use up each other's requests. Requests without a valid token (sign-in,
  OTP, refresh, invite pages, forged or expired tokens) count against the client IP. The token
  is checked once per request (the limit and `authenticate()` share the result).
- Supabase Auth limits token refreshes and code checks per IP address too, and every call this
  API makes to it comes from the API's own address, so at scale those limits apply to all users
  together. Check them in the Supabase dashboard (Authentication, Rate Limits) before launch; a
  Supabase 429 is answered as `429 RATE_LIMITED` and the apps keep the session and retry later.
- Every response carries `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` for the
  API-wide limit; every 429 has `Retry-After` and `details: { retry_after_s, limit, window_s,
counts }`.
- If Supabase Auth is down or fails, sign-in answers `503 AUTH_UNAVAILABLE` and code checks
  `503 MFA_UNAVAILABLE`; neither counts as a wrong attempt.

To see the limits yourself against a local API (a new IP per run via the forwarding headers):

```bash
for i in $(seq 1 22); do
  curl -s -o /dev/null -w '%{http_code} ' -X POST localhost:4000/api/v1/admin/auth/sign-in \
    -H 'Content-Type: application/json' \
    -H 'X-Client-Forwarding-Secret: dev-only-forwarding-secret-change-me' -H 'X-Client-Ip: 203.0.113.77' \
    -d "{\"email\":\"nobody$i@hearthly.local\",\"password\":\"x\"}"
done   # 401 x20, then 429 429
```

### Other rules

- A two-step code is accepted once (`MFA_CODE_USED` for a second use within 90 seconds).
- Admin sessions end 12 hours after sign-in (`ADMIN_SESSION_MAX_HOURS`); refreshing never
  extends them. Resetting someone's two-step sign-in signs them out everywhere at once, and so
  does signing out: an admin who signs out on one device is signed out on all of them.
- Open consoles learn about it without polling: `GET /admin/auth/session/events` is a
  Server-Sent Events stream that sends `ended` (with the same `{ error }` body a refused request
  gets) as soon as the session is over. Sign-outs and resets on this instance are pushed at once;
  anything else (another instance, a staff row deleted in the database) is found within 5 s by
  one batched read for all open streams.
- When a session is refused, the `401 UNAUTHORIZED` says why in `details`:
  `{ reason: 'session_limit', max_hours }` or `{ reason: 'session_revoked', revoked_because }`
  (`mfa_reset`, `signed_out`), and the message uses the configured hours.
- MFA reset is audited in the order it happens: `admin.staff.mfa_reset` (written first; if it
  cannot be written nothing is reset), `admin.staff.mfa_factors_removed`, then
  `admin.sign_out` (`reason: mfa_reset`, after the sessions are revoked).

Responses are `{ "data": ... }` or `{ "error": { "code", "message", "details"? } }`. Every
response carries an `X-Request-Id` header; it is also in the access log and in audit metadata.

## Run locally

```bash
cp .env.example .env      # fill in the Supabase URL and service_role key
npm install
npx supabase start        # Docker required; applies migrations + seed, prints the keys for .env
npm run dev               # http://localhost:4000/api/v1/health
```

`npx supabase db reset` rebuilds the local database from the migrations and seed alone.
Sign in to the admin console with `admin@hearthly.local` / `Hearthly#Admin1`; it asks you to
enrol an authenticator app the first time.

## Tests

| Command                                                  | What runs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                                               | Unit suite. The app runs against in-memory fakes of the database and Supabase Auth (no network)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `INTEGRATION=1 npm test` (or `npm run test:integration`) | Integration suite against the local Supabase stack: real migrations, RLS, sign-in, two-step enrolment and verify through the API (real TOTP codes), refresh, sign-out, lockout, MFA reset and audit rows. Needs `npx supabase start`; reads `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_ANON_KEY` (the `ANON_KEY` from `npx supabase status -o env`, used only to prove what the public key cannot do) from `.env`, then `.env.integration`, then the shell. It refuses any Supabase that is not local, so when `.env` points at a shared project put the local values in `.env.integration` |

The integration tests create their own throwaway users and delete them afterwards, so the seeded
admin's lockout and TOTP state are not touched. The suite signs in about 30 times and Supabase
allows 30 per 5 minutes per IP (`supabase/config.toml` keeps the defaults), so wait a few
minutes between two local runs; CI raises the limit for its own run only.

## Scripts

| Script                                                  | Description                |
| ------------------------------------------------------- | -------------------------- |
| `npm run dev`                                           | Start with hot reload      |
| `npm run build` / `npm start`                           | Compile to `dist/` and run |
| `npm test` / `npm run test:integration`                 | Unit / integration tests   |
| `npm run lint` / `npm run typecheck` / `npm run format` | Quality checks             |

## CI

`.github/workflows/api.yml` (at the repository root) runs on every pull request and on pushes to `main` and `development`:

- **build**: lint, format check, typecheck, unit tests, build.
- **integration**: starts the local Supabase stack with the Supabase CLI (migrations + seed), then
  runs `INTEGRATION=1 npm test`.

## Deploy

Not deployed yet; the host is still to be chosen. What any Node 22 host needs is in
[docs/ENVIRONMENTS.md](docs/ENVIRONMENTS.md#deploying).
