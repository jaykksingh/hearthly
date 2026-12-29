# API contract: M0 + M1 (Foundation, Auth & Onboarding)

Shared contract for hearthly-api, hearthly-admin and hearthly-mobile. The API implements it, and the clients code against it. If a change is needed, update this file in the same PR.

Requirement IDs refer to [PRD.md](PRD.md).

## Conventions

- Base URL: `/api/v1`. JSON only. Times are ISO-8601 UTC. Phone numbers are E.164 (`+91XXXXXXXXXX`).
- Success: `{ "data": ... }`. Lists: `{ "data": { "items": [...], "total": n, "page": 1, "page_size": 20 } }`.
- Error: `{ "error": { "code": "STABLE_CODE", "message": "human text", "details": {...}? } }` (PLT-FND-05).
- Clients (admin console, mobile app) talk only to this API. They have no Supabase key and never call Supabase Auth, the Data API or Storage; the API uses the server-side secret key only. The anon key is treated as public: the database grants it (and a signed-in user's own token) nothing, and Supabase sign-ups are off.
- Auth: `Authorization: Bearer <supabase access_token>`. Roles: `profiles.role` = `customer | partner | admin`. Admin staff sub-role: `staff_members.staff_role` = `super_admin | ops | verification | finance | support`.
- External providers sit behind adapters in `src/providers/*`. `PROVIDER_MODE=stub` (the default in dev and test) makes them deterministic:
  - DigiLocker: any code completes. The name comes from the profile, or "Test Worker", and Aadhaar last-4 is `4821`.
  - Face match: `matched`.
  - UPI: any valid-format ID resolves to the KYC name. An ID that starts with `mismatch` returns a different name.
  - SMS: logged to the console.

### Common error codes

| Code | HTTP | When |
|---|---|---|
| `VALIDATION_FAILED` | 400 | Body or query fails schema; `details` = field errors |
| `UNAUTHORIZED` | 401 | Missing or invalid token |
| `FORBIDDEN` | 403 | Wrong role or staff role |
| `MFA_REQUIRED` | 403 | Admin route called with a session that has not passed the TOTP step (JWT `aal` is not `aal2`) |
| `NOT_FOUND` | 404 | Unknown resource or route |
| `RATE_LIMITED` | 429 | Too many requests; `details.retry_after_s` (plus `limit`, `window_s` and `counts`: `requests`, `attempts` or `failures`) and a `Retry-After` header |
| `INTERNAL_SERVER_ERROR` | 500 | Unexpected error |
| `AUTH_UNAVAILABLE` / `MFA_UNAVAILABLE` | 503 | Supabase Auth could not be reached or failed; nothing was checked or counted. Try again |

## Health

`GET /api/v1/health` → `200 { data: { status: "ok", service, timestamp } }`. Keep `/health` as an alias.

## Mobile auth: phone OTP (API-AUTH-01/02/03, CUS-AUTH, PAR-ONB-02)

OTP goes through the API, not straight to Supabase from the app, so that abuse limits are enforced on the server. The app keeps the session itself and renews and ends it through the API (below); it has no Supabase client or key.

### `POST /auth/otp`
Body: `{ phone: "+91XXXXXXXXXX", role?: "customer" | "partner" (default customer), whatsapp_opt_in?: boolean, referral_code?: string, preferred_language?: "en" | "hi" }`
- Sign-ups are off in Supabase (the anon key is public), so for a new number the API first creates the user with the admin API (`auth.admin.createUser({ phone, phone_confirm: true, user_metadata: { role, whatsapp_opt_in, referral_code, preferred_language } })`), then sends the code. `role` and `preferred_language` are only applied when a new user is created, and `admin` is never accepted.
- One number is one account, customer or partner. Asking with the other role answers `FORBIDDEN` (below), except when nobody ever signed in with the number: then the account takes the role asked for now, so choosing the wrong side of the app first does no harm.
- The account is created only when a send is allowed (after the checks below), so numbers cannot be registered faster than codes can be sent.
- `200 { data: { resend_after_s: 30 } }`
- Errors:
  - `INVALID_PHONE` 400: the number is not 10 digits starting 6–9 after +91 (also when it is missing).
  - `OTP_RESEND_TOO_SOON` 429: `details.retry_after_s`. 30 seconds between codes, and at most 5 codes an hour per number (then `retry_after_s` runs to the end of that hour).
  - `OTP_LOCKED` 423: `details.locked_until` (five wrong codes, below).
  - `FORBIDDEN` 403: `details.reason` is `partner_account` (asked as a customer), `customer_account` (asked as a partner) or `not_allowed` (a staff account: staff never sign in with a phone code, which with their authenticator would skip the password). Nothing is sent.
  - `RATE_LIMITED` 429: 60 codes per 15 minutes per client IP (generous: mobile carriers share IPv4 addresses), or Supabase's own SMS limit. Not counted against the number.
  - `OTP_SEND_FAILED` 502: Supabase or its SMS provider did not send it. `AUTH_UNAVAILABLE` 503: Supabase Auth could not be reached. Neither counts: the person can try again at once.

### `POST /auth/otp/verify`
Body: `{ phone, code: "123456" }`
- `200 { data: { session: { access_token, refresh_token, expires_at }, user: { id, phone }, profile: Profile, partner?: PartnerProfile, is_new_user: boolean, next_step: "customer_onboarding" | "partner_onboarding" | "partner_review" | "home" } }`
- `next_step` rules:
  - customer with no `full_name` → `customer_onboarding`; otherwise `home`.
  - partner with status `draft` → `partner_onboarding`; `under_review` or `not_approved` → `partner_review`; `approved` → `home`.
- After verify, the app keeps the session on the device and renews it with `POST /auth/refresh` (below).
- Errors:
  - `OTP_INVALID` 400: `details.attempts_left`.
  - `OTP_EXPIRED` 400.
  - `OTP_LOCKED` 423: `details.locked_until`. Five wrong codes lock the number for 15 minutes. Attempts are reserved before the code is checked, so parallel guesses cannot get past five; while locked, `POST /auth/otp` is refused too.
  - `RATE_LIMITED` 429 (120 checks or 60 wrong codes per 15 minutes per client IP, or Supabase's limit) and `AUTH_UNAVAILABLE` 503: not counted as wrong codes.
  - `FORBIDDEN` 403: a staff account (`not_allowed`); the new session is revoked.

### Session upkeep (mobile and admin)

- `POST /auth/refresh` (public) `{ refresh_token }` → `{ session }` (same shape as verify; the refresh token rotates). `UNAUTHORIZED` 401 when the refresh token is no longer valid, or `details: { reason: "session_revoked", revoked_because }` when the person was signed out everywhere. The app renews when the access token has under a minute left, and once after a 401. Only one renewal runs at a time: requests that get a 401, or start, while it runs wait for it and are then sent (again) with the new access token; a 401 for a token that was already replaced is retried with the newest one without renewing again. The rotated refresh token is saved before the waiting requests go on. A refused renewal signs the app out and Welcome says why.
- Only a 401 means the session is over. When Supabase Auth is busy or down the refresh answers `RATE_LIMITED` 429 (with `details.retry_after_s`) or `AUTH_UNAVAILABLE` 503: nothing was decided and the refresh token still works, so clients keep the session and try again later. Any route answers `AUTH_UNAVAILABLE` 503 (not 401) when an access token cannot be checked because Supabase Auth is unreachable. The same applies to `POST /admin/auth/refresh`.
- `POST /auth/sign-out` (bearer) → `204`. Ends this device's session only. Customer and partner sessions have no time limit (admin sessions do).

### `GET /auth/me` (auth)
`{ data: { id, phone, email, profile: Profile, partner?: PartnerProfile, staff_role?: StaffRole } }`

## Profile (existing) and language (PLT-I18N-02)

`GET /profile` and `PATCH /profile`. Patchable fields: `full_name, email, avatar_url, preferred_language ("en" | "hi")`. Not built yet (the app reads the profile from verify and `GET /auth/me`).

`Profile = { id, phone, email, full_name, avatar_url, role, preferred_language, created_at, updated_at }`

## Customer onboarding (API-AUTH-04, CUS-AUTH-04/05)

### `POST /onboarding/customer` (auth, role customer)
Body: `{ full_name (1-120, required), email?: string | null, referral_code?: string | null, address: AddressInput }` → `201 { data: { profile, address } }`. This is idempotent: calling it again updates the profile and the default address. The name, email and address are saved in one transaction, so a failed call saves nothing.
- `email`: an empty string counts as none; stored lower-case. A second call without it clears it.
- `referral_code`: the "Have a referral code?" field of C04. Letters, digits and dashes, up to 32; stored upper-case in `profiles.referral_code`, not validated against anything yet. A call without it keeps the stored one.
- Validation: `VALIDATION_FAILED` 400 with field errors keyed by path: `full_name`, `email`, `referral_code`, and `address.<field>` (for example `address.flat_no`), all of them in one answer. The fields of the other `kind` are dropped (a house stores no society, tower or flat; a flat no house number), so switching kind clears them.
- Not a customer: `FORBIDDEN` 403.

`AddressInput = { kind: "flat" | "house", label?: string (default "Home"), society_name?: string (required when kind=flat), tower?: string, flat_no?: string (required when kind=flat), house_no?: string (required when kind=house), street?: string, area: string, city: string, pincode: /^[1-9][0-9]{5}$/, landmark?: string, lat?: number, lng?: number, gate_approval: "gate_app" | "call_me" | "guard_desk" | "no_gate" }`

`Address = AddressInput & { id, user_id, is_default, created_at, updated_at }`

`GET /addresses` → list of the caller's addresses. `POST /addresses` → create; set `is_default` only for the first one. Not built yet (they arrive with saved addresses, CUS-ACC).

## Partner onboarding and KYC (API-AUTH-05/06/07, PAR-ONB, PAR-KYC)

`Trade = "house_help" | "cook" | "electrician" | "plumber" | "carpenter" | "painter" | "mason" | "helper" | "party_helper"`

`PartnerStatus = "draft" | "under_review" | "approved" | "not_approved"`
`CheckStatus = "not_started" | "pending" | "passed" | "failed"`

`PartnerProfile = { user_id, trade, experience_years, work_area, referral_code, kyc_name, aadhaar_masked ("XXXX XXXX 4821"), aadhaar_status: CheckStatus, selfie_status: CheckStatus, police_consent_at, police_status: CheckStatus, skill_test_status: CheckStatus, upi_id, upi_name, upi_status: CheckStatus, status: PartnerStatus, review_reason, helper_only: boolean, online: boolean, submitted_at, approved_at, created_at, updated_at }`

The full Aadhaar number is never stored or returned (API-AUTH-06).

| Endpoint | Body | Result / errors |
|---|---|---|
| `GET /partner/me` | – | `PartnerProfile` (the row is created as `draft` by the signup trigger when role=partner) |
| `PUT /partner/onboarding/trade` | `{ trade, experience_years: 0-50, work_area: string, referral_code?: string }` | `PartnerProfile` |
| `POST /partner/kyc/aadhaar/start` | – | `{ redirect_url, state }` |
| `POST /partner/kyc/aadhaar/complete` | `{ state, code }` | `PartnerProfile`; `KYC_FAILED` 400 (also when `state` is unknown, used, older than 30 minutes or another person's) |
| `POST /partner/kyc/selfie/photo` | `multipart/form-data`, field `photo` (JPEG or PNG, max 5 MB) | `201 { path }`. The API stores it in the private Storage bucket `kyc-selfies` at `<user_id>/selfie-<ts>.jpg` or `.png` (the app never talks to Storage). `PAYLOAD_TOO_LARGE` 413, `VALIDATION_FAILED` 400 for another file type |
| `POST /partner/kyc/selfie` | `{ path }` | `PartnerProfile` (`selfie_status` is passed or failed; failed means "retake") |
| `POST /partner/kyc/police-consent` | `{ consent: true }` | `PartnerProfile` (sets `police_consent_at` and `police_status=pending`) |
| `PUT /partner/upi` | `{ upi_id }` | `PartnerProfile`; `UPI_INVALID` 400; `UPI_NAME_MISMATCH` 409 with `details.upi_name` (the value is kept, `upi_status=failed`) |
| `POST /partner/onboarding/submit` | – | `PartnerProfile` with `status=under_review`; `ONBOARDING_INCOMPLETE` 400 with `details.missing: string[]` |
| `POST /partner/online` | `{ online: boolean, lat?, lng? }` | Only when `approved`; otherwise `PARTNER_NOT_APPROVED` 403. From M4: `lat`/`lng` are optional, going online with no known location gives `LOCATION_REQUIRED` 400, and going offline withdraws live offers ([API_CONTRACT_M4.md](API_CONTRACT_M4.md) 10.2) |

All partner endpoints require auth with role partner.

- The application can be changed while `draft` or `not_approved`; a worker who was not approved fixes it and submits again (`review_reason` is cleared).
- Submit needs `trade`, `aadhaar`, `selfie`, `police_consent` and `upi` (the values of `details.missing`). A UPI name mismatch does not stop it here: staff see `name_mismatch` in the queue. The app asks for a matching ID first. Submitting twice returns the application.
- A new trade resets the skill test. An Aadhaar of another person resets the selfie, police consent and UPI. After a failed police check a new consent is needed.
- Names are compared without case, spacing and punctuation. `profiles.full_name` is set from the Aadhaar name when it is empty.
- `aadhaar/start`, the photo upload, the selfie check and the UPI check are limited to 20 each per person per hour (`RATE_LIMITED` 429).
- Only the photo that was checked last is kept.

## Admin auth (API-AUTH-08, ADM-AUTH)

The admin console talks only to this API: it never calls Supabase. It keeps the session returned by sign-in and verify in httpOnly cookies on its own server (a same-origin `/bff` route) and calls these endpoints from there.

### `POST /admin/auth/sign-in` (public)
Body: `{ email, password }`
- Takes the per-IP slots and reserves an attempt on the account (below), checks the password in the database (`check_password`), and only for a matching password calls Supabase `signInWithPassword` server-side for the session. A wrong password never reaches Supabase Auth.
- Passwords are **peppered**: Supabase Auth stores (a bcrypt hash of) a value derived from the password with HMAC-SHA256 and the API's secret `PASSWORD_PEPPER`, never the password itself, so a password tried against Supabase directly with the public anon key can never match; the only way in is this endpoint, with its lockout and limits. A password still stored plain (set in the Supabase dashboard, or before peppering) is accepted once while `PASSWORD_LEGACY_FALLBACK` is on and re-stored peppered straight away (`metadata.password_peppered: true` on that sign-in's audit entry). New passwords are set with `npm run password:set` in hearthly-api.
- `200 { data: { session: { access_token, refresh_token, expires_at }, mfa: { enrolled: boolean }, staff_role, landing } }`. `session` has exactly the same shape as in `otp/verify` (`expires_at` is an ISO-8601 string). It is an **aal1** session: the two-step code step below comes next.
- Errors:
  - `INVALID_CREDENTIALS` 401: `details.attempts_left`.
  - `ACCOUNT_LOCKED` 423: `details.locked_until`. Five wrong passwords lock the account for 15 minutes. The fifth wrong password returns `ACCOUNT_LOCKED`.
  - `NOT_ADMIN` 403: the user is not admin or has no staff role. The session is revoked.
- Lock state (`locked`, `locked_until`, `attempts_left`) is computed by the database with its own clock; the API does not compare timestamps. Each attempt is reserved (counted) in the database **before** the password is checked, so parallel requests cannot get more than five guesses through: the sixth concurrent attempt locks the account. Attempts are counted for every email (so an unknown email gets the same responses), but the counter key is a hash of the email.
- `RATE_LIMITED` 429 with `details` (`retry_after_s`, `limit`, `window_s`, `counts`) and a `Retry-After` header, per client IP:
  - 30 sign-in attempts per 5 minutes, whatever the outcome (`counts: "attempts"`);
  - 20 **failed** sign-ins per 15 minutes (`counts: "failures"`; a right password gives its slot back);
  - both slots are taken atomically in the database **before** the password is checked, so a burst of parallel requests can never get more through than the limit;
  - IPv6 counts per /64; when the client IP is unknown or not a valid address there is no per-IP limit (never a shared bucket);
  - Supabase Auth's own 429 is passed on as well (the attempt is not counted).
- Every API response also carries `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` for the API-wide limit (`counts: "requests"` when exceeded): `RATE_LIMIT_USER_REQUESTS_PER_MINUTE` (300) per signed-in person for requests with a valid access token, whatever their IP (`details.per: "user"`), otherwise `RATE_LIMIT_REQUESTS_PER_MINUTE` (600) per client IP (`details.per: "client_ip"`). Many people behind one IP address (mobile carriers, office Wi-Fi) therefore do not share a limit once signed in.
- `AUTH_UNAVAILABLE` 503: Supabase Auth could not be reached or failed, so the password was not checked. The attempt is not counted.
- Audit: only attempts on an existing account are written to `audit_logs`, with that account as `actor_id` and `target_id`. Attempts with an email nobody has are not stored (one log line without the address). If the audit entry for a successful sign-in cannot be written, the request fails (500) and the session is revoked.

### Two-step code (aal1 is enough; admin with a staff role)

| Endpoint | Body | Result / errors |
|---|---|---|
| `GET /admin/auth/mfa` | – | `{ enrolled: boolean }` (a verified TOTP factor exists) |
| `POST /admin/auth/mfa/enrol` | – | `{ factor_id, qr_code (SVG data URI), secret, expires_at }`. **Idempotent**: until `expires_at` (15 min) every call returns the same pending authenticator, so page reloads and double requests never create a second one. `MFA_ALREADY_ENROLLED` 409; `MFA_ENROLMENT_IN_PROGRESS` 409 (retry shortly) |
| `POST /admin/auth/mfa/verify` | `{ code: "123456" }` | `{ session (aal2), staff_role, landing }`. Verifies against the enrolled authenticator, or completes the pending enrolment. `MFA_INVALID_CODE` 400 with `details.attempts_left` (any code Supabase refuses, never a 500); `MFA_CODE_USED` 400 (the same code was accepted in the last 90 seconds, or by a parallel request with the same code; not counted); `MFA_LOCKED` 423 with `details.locked_until` (five wrong codes lock for 15 minutes; attempts are reserved before the check, so parallel guesses cannot pass five); `MFA_NOT_ENROLLED` 409 (no authenticator and no unexpired enrolment: call enrol again); `MFA_RATE_LIMITED` 429 (Supabase rate limit, not counted) or `RATE_LIMITED` 429 (per client IP: 30 code checks per 5 minutes, or 20 wrong codes per 15 minutes; taken before the check like sign-in), both with `details.retry_after_s`; `MFA_UNAVAILABLE` 503 (the code could not be checked, for example Supabase Auth is down; not counted) |

The aal2 session is returned only after the audit entry (`admin.mfa_verified` or `admin.mfa_enrolled`) is written. If that write fails, the new session is revoked and the request fails with 500: there is no access without an audit entry. Wrong codes are audited as `admin.mfa_failed`.

### Sessions

- An admin session ends **12 hours after sign-in**, however often it is refreshed (the sign-in time comes from the token's `amr` claim, which refreshes keep). After that every call, including refresh, answers `401 UNAUTHORIZED` with `details: { reason: "session_limit", max_hours }` and a message that uses the configured hours (`ADMIN_SESSION_MAX_HOURS`).
- A person can be signed out everywhere (MFA reset does this): their Supabase sessions are deleted and every token from a session that started before that moment is refused with `401 UNAUTHORIZED`, `details: { reason: "session_revoked", revoked_because }` (`revoked_because` is `mfa_reset` after an MFA reset, `role_changed` after a super admin changed their role, `signed_out` after the person signed out on another device), even if it has not expired yet.
- The admin console calls the API from its server. It forwards the browser's IP and user agent in `X-Client-Ip` and `X-Client-User-Agent` together with `X-Client-Forwarding-Secret` (shared secret); the API uses them for audit logs and per-IP limits only when the secret matches. A forwarded IP that is missing or not a valid IPv4/IPv6 address is treated as unknown (never as the console server's IP). The console takes the browser's IP from `X-Forwarded-For` as appended by its own proxies (`TRUSTED_PROXY_COUNT`); `X-Real-IP` and client-supplied entries are ignored. The secret is required: the API refuses to boot in production without it and the console answers `500 CONFIG_ERROR` without it. In production the shared secret must be random and at least 32 characters; the public example value is refused by both sides. A request carrying a secret that does not match is refused with `500 CONFIG_ERROR` (never treated as the console's own IP).

### Session endpoints

- `POST /admin/auth/refresh` (public) `{ refresh_token }` → `{ session }` (keeps the aal and the original sign-in time). `UNAUTHORIZED` 401 when the refresh token is no longer valid, the 12-hour limit is reached or the person was signed out everywhere; `NOT_ADMIN` 403 (session revoked) when the person is no longer admin staff. A Supabase rate limit or outage answers `RATE_LIMITED` 429 / `AUTH_UNAVAILABLE` 503 instead (see Session upkeep): the console keeps its cookies.
- `POST /admin/auth/sign-out` (any signed-in user, including someone whose staff role was removed) → `204`. Signs the person out **everywhere**: all their sessions are revoked (`revoked_because: "signed_out"`), so a console open on another device is signed out at once (see the event stream below). Writes `admin.sign_out` (`metadata.everywhere: true`). A failed audit write is logged but never keeps someone signed in.
- `GET /admin/auth/session/events` (aal2, staff) → `text/event-stream` (Server-Sent Events) that tells an open console when its session ends, without polling:
  - `event: ready`, `data: { ends_at, max_hours }` on opening;
  - `event: ended`, `data: { error: { code, message, details } }` (the same body a refused request gets: `UNAUTHORIZED` with `session_revoked` or `session_limit`, or `NOT_ADMIN` when the staff or admin role was removed), then the stream closes;
  - a `: ping` comment every 25 s. The stream also closes at the access token's expiry or after about 4.5 minutes; the console reopens it (opening checks the session like any request: 401/403 JSON when it is over).
  - Changes made through the same API instance (sign-out, MFA reset) are pushed at once; others (another instance, a staff row deleted in the database) within 5 seconds (one batched read for all open streams).

### Other admin endpoints

- `GET /admin/me` (aal2) → `{ profile, staff_role, landing, access: AdminArea[], session: { started_at, ends_at, max_hours } }`. `access` lists the route groups the caller may use (see the matrix below). `session.ends_at` is when the session limit ends this session; the console signs out at that moment without calling the API again (it does not poll `/admin/me`; other session ends arrive on the event stream). `403 FORBIDDEN` when the staff role has been removed: the admin console then signs out. `landing` is:

  | staff_role | landing |
  |---|---|
  | `verification` | `/verification` |
  | `finance` | `/payments` |
  | everyone else | `/dashboard` |

- `GET /admin/staff` (super_admin) → `{ data: { items: [{ user_id, full_name, email, staff_role, mfa_enrolled: boolean, created_at, mfa_required_by }] } }`. `mfa_enrolled` is true when the person has a verified TOTP factor (one database query for the whole list).
- `POST /admin/staff/:userId/mfa-reset` (super_admin) → `204`. Deletes the user's TOTP factors and any pending enrolment, clears their code lockout, **signs them out everywhere** (ADM-AUTH-04). Audit entries follow what happens: `admin.staff.mfa_reset` (the request, with `factors_to_remove`; written first, and if it cannot be written nothing is reset), `admin.staff.mfa_factors_removed` (`factors_removed`), then `admin.sign_out` (`reason: "mfa_reset"`, `everywhere: true`) after the sessions are revoked. Errors: `403 CANNOT_RESET_OWN_MFA` (a super admin cannot reset their own; another super admin must), `409 MFA_NOT_ENROLLED` (no authenticator to reset; nothing is changed or logged), `404 NOT_FOUND` when the user has no staff role.

Audit `action` values written by admin auth and staff management: `admin.sign_in.success`, `admin.sign_in.failed` (`metadata.reason` is `invalid_credentials` or `not_admin`), `admin.sign_in.locked` (the attempt that locks the account, and every attempt while it is locked), `admin.mfa_enrolled`, `admin.mfa_verified`, `admin.mfa_failed`, `admin.mfa_locked`, `admin.sign_out` (`metadata.everywhere: true`; `metadata.reason` is `mfa_reset` when a reset signed the person out), `admin.staff.mfa_reset`, `admin.staff.mfa_factors_removed`, `admin.staff.role_changed` (`metadata.from`, `metadata.to`), `admin.staff.invited`, `admin.staff.invite_revoked`, `admin.staff.invite_accepted` and `admin.staff.two_step_deadline_changed`. `target_type` is `user` and `target_id` the account, except for invites: `target_type` `staff_invite`, `target_id` the invite id, `metadata.email` the invited address. `metadata.reason` on `admin.sign_out` is also `role_changed`. Clients cannot write audit entries (the former `POST /admin/auth/events` is removed).

All `/admin/*` routes except sign-in, refresh, sign-out and the two-step endpoints require role admin, a staff role, and an **aal2** session (JWT `aal` claim), so the two-step code is enforced on the server. An aal1 session gets `403 MFA_REQUIRED`.

### Staff and roles (ADM-STF-02/03), super_admin only (`staff` area)

- `PATCH /admin/staff/:userId` `{ staff_role }` → `{ data: { user_id, staff_role, created_at } }`. The new role applies to the next request. The person is then **signed out everywhere** (`revoke_user_sessions(user, 'role_changed')`; their 401s and session event stream say `revoked_because: "role_changed"`), so their console reloads with the new access list. Audit, in order: `admin.staff.role_changed` (`from`, `to`; written first: a change that cannot be recorded does not happen), then `admin.sign_out` (`reason: "role_changed"`). The same role again changes and records nothing. Errors: `403 CANNOT_CHANGE_OWN_ROLE` (so there is always at least one super admin: the one making the change), `404 NOT_FOUND` (no staff role), `VALIDATION_FAILED`.
- `GET /admin/staff/invites` → `{ data: { items: StaffInvite[] } }`: open invites (not accepted or revoked), newest first, each with `expired: boolean`.
- `POST /admin/staff/invites` `{ email, staff_role }` → `201 { data: StaffInvite }`. Emails a one-time link `<ADMIN_APP_URL>/invite#token=<43 characters>` that works for 7 days (the token is in the URL fragment, so it never reaches a server log; only its SHA-256 is stored). At most one open invite per email; inviting an email whose invite expired replaces it (`metadata.replaced_invite_id`). Written to `admin.staff.invited` together with the invite: if the entry or the email fails, the invite is withdrawn. Errors: `409 ALREADY_STAFF`, `409 EMAIL_IN_USE` (another Hearthly account has the email, for example a customer), `409 INVITE_PENDING` (`details.invite_id`, `details.expires_at`: revoke it first), `502 INVITE_SEND_FAILED`, `503 INVITES_UNAVAILABLE` (`ADMIN_APP_URL` is not set in production).
- `DELETE /admin/staff/invites/:id` → `204`. The link stops working at once. `admin.staff.invite_revoked` is written first. `404 NOT_FOUND` when the invite is not open.
- Invites need email delivery: the API sends over SMTP (`SMTP_URL`; Mailpit in local development). Without it, `POST /admin/staff/invites` answers `503 INVITES_UNAVAILABLE`. Invite links and OTP codes are never written to logs.
- `GET /admin/staff/two-step-policy` → `{ data: { required_by: "YYYY-MM-DD" | null, updated_at, updated_by, updated_by_name } }` (ADM-STF-04). `PUT /admin/staff/two-step-policy` `{ required_by: "YYYY-MM-DD" | null }` → the same: a date must be today or later (IST; `VALIDATION_FAILED` otherwise), null removes the deadline. Stored in `settings` (key `staff_mfa_required_by`); `admin.staff.two_step_deadline_changed` (`from`, `to`, target `settings`) is written first; the same value again records nothing. `GET /admin/staff` items also carry `mfa_required_by`: the deadline for someone without two-step, else null. Every staff member must set up two-step before using the console regardless (aal2 on every admin route), so the date is a target that flags people, not a switch.

`StaffInvite = { id, email, staff_role, invited_by, invited_by_name, created_at, expires_at }`

### The invite page (public: the invited person has no account yet)

- `POST /admin/auth/invite/lookup` `{ token }` → `{ data: { email, staff_role, expires_at, invited_by_name } }`.
- `POST /admin/auth/invite/accept` `{ token, full_name (1-120), password (12-256 characters) }` → `201 { data: { email, staff_role } }`. Creates the account (email confirmed, password peppered like every admin password), then in one transaction makes it staff with the invited role and writes `admin.staff.invite_accepted` (the new account is the actor). If that does not happen the account is deleted again and the link still works. **No session is issued**: the person signs in next, which asks them to set up an authenticator (aal2 is required as for all staff).
- Errors (both): `404 INVITE_INVALID` with `details.status` (`not_found`, `expired`, `accepted`, `revoked`), `409 EMAIL_IN_USE` (accept: an account with the email appeared meanwhile), `VALIDATION_FAILED`, `RATE_LIMITED` (60 per 15 minutes per client IP).
- The admin console passes both through its `/bff` without a session.

### Audit log (ADM-AUD-01), super_admin only (`audit-log` area)

`GET /admin/audit-logs?actor_id=&action=&target_type=&target_id=&from=&to=&page=&page_size=` → `{ data: { items: AuditLogItem[], total, page, page_size } }`, newest first. `from` (inclusive) and `to` (exclusive) are ISO-8601 instants; the console turns IST calendar days into them. `page_size` is 1-100 (default 20). Empty parameters are ignored. `VALIDATION_FAILED` for a malformed filter or `to` not after `from`.

`AuditLogItem = { id, created_at, actor_id, actor_name, actor_email, action, target_type, target_id, target_name, metadata, ip }`. `actor_name`/`actor_email` come from the actor's profile (null when the account no longer exists); `target_name` is the person's name or email for `target_type = user`.

### Staff role access matrix

Source: PRD 10.4 "Staff roles". `super_admin` is the PRD's "Admin". The API enforces it on every `/admin/*` route group, and the admin app should use the same table for navigation (`GET /admin/me` returns the caller's `access` list). A route group the role cannot use returns `403 FORBIDDEN`.

| Route group | super_admin | ops | verification | finance | support |
|---|---|---|---|---|---|
| dashboard | yes | yes | yes | yes | yes |
| dispatch | yes | yes | no | no | yes |
| bookings | yes | yes | no | no | yes |
| customers | yes | yes | no | no | yes |
| workers | yes | yes | yes | no | yes |
| verification | yes | no | yes | no | no |
| field-camps | yes | yes | no | no | no |
| disputes | yes | yes | no | yes | yes |
| rate-cards | yes | no | no | yes | no |
| societies | yes | yes | no | no | no |
| payouts | yes | no | no | yes | no |
| payments | yes | no | no | yes | no |
| reports | yes | yes | no | yes | no |
| broadcast | yes | yes | no | no | no |
| staff | yes | no | no | no | no |
| settings | yes | no | no | no | no |
| audit-log | yes | no | no | no | no |

Assumptions: `support` is not in the PRD matrix, so it gets customer-facing areas (dispatch, bookings, customers, workers, disputes). `disputes` includes finance because refunds from disputes are issued by Finance (PRD 11). `reports` is open to ops and finance. `field-camps` (ops-assisted sign-up) is ops and super_admin. Only the groups that exist in M1 are implemented (`verification`, `field-camps`, `staff`); the rest are reserved for later milestones and use this same table.

## Verification queue (ADM-VER)

`QueueStatus = "new" | "police_pending" | "name_mismatch" | "skill_test_due" | "ready_to_approve"`. The value is derived:

1. `upi_status=failed` → `name_mismatch`
2. otherwise `police_status != passed` → `police_pending`
3. otherwise `skill_test_status != passed` → `skill_test_due`
4. otherwise → `ready_to_approve`
5. `new` applies when the profile was submitted in the last 24 h and nothing has been checked yet.

| Endpoint | Staff roles | Result |
|---|---|---|
| `GET /admin/verification?status=&q=&page=&page_size=` | verification group | list of `{ user_id, full_name, phone, trade, queue_status, waiting_since, checks }`, where `checks` has the same shape as in the detail endpoint: `{ phone_otp, aadhaar_ekyc, photo_match, upi_name, police, skill_test }`, each a `CheckStatus`. Only applications with `status=under_review` are listed, oldest first. |
| `GET /admin/verification/:userId` | verification group | `{ partner: PartnerProfile & { full_name, phone }, checks: { phone_otp, aadhaar_ekyc, photo_match, upi_name, police, skill_test }: CheckStatus each, can_approve: boolean, approve_blocked_reason?: string (a short phrase for the button, such as "waiting for police verification"), helper_only_until_skill_test: boolean }` |
| `POST /admin/verification/:userId/approve` | verification group | Allowed only when police=passed (otherwise `APPROVAL_BLOCKED` 409). If skill_test is not passed, the partner is approved with `helper_only=true` |
| `POST /admin/verification/:userId/reject` | verification group | `{ reason }`: status `not_approved` and `review_reason` are set, and the reason is sent by SMS |
| `POST /admin/verification/:userId/request-document` | verification group | `{ document: "aadhaar" | "selfie" | "upi" | "police_form" | "other", note?: string (max 500) }`: SMS to the worker. Returns `{ data: { ok: true } }` |
| `POST /admin/verification/:userId/chase-police` | verification group | Records the chase. Returns `{ data: { ok: true } }` |
| `PATCH /admin/verification/:userId/checks` | verification group | `{ police?: CheckStatus, skill_test?: CheckStatus }`: manual update until providers are integrated |

Approve, reject and the checks update return the same payload as the detail endpoint. Every action writes `audit_logs` in the same transaction (ADM-VER-04): `admin.verification.approved`, `.rejected`, `.document_requested`, `.police_chased`, `.checks_updated`.

- Actions on an application that is no longer `under_review` answer `NOT_UNDER_REVIEW` 409. One exception: the skill test can still be set after approval, and passing it clears `helper_only`.
- `NOT_FOUND` 404 for people who are not partners or never submitted an application.
- SMS goes out in the worker's language after the decision is saved. If it fails, approve and reject still count (the app shows the result); request-document answers `SMS_SEND_FAILED` 502.
- `q` matches part of the name or phone number.

 The "verification group" is `super_admin` and `verification` (PRD 10.4: ops cannot approve workers).

`new` is derived first: the application was submitted less than 24 h ago and no check has a result yet (police and skill test are `not_started` or `pending`, and the UPI check has not failed). Otherwise rules 1-4 apply in order.

### Ops-assisted sign-up (PAR-ONB-05, Assumption)

**Not built yet.**

Staff (`field-camps` group: super_admin, ops) create a partner by phone and then fill the same fields the partner app does.

- `POST /admin/partners` `{ phone, full_name? }` → `201 { data: { profile, partner } }`. `INVALID_PHONE` 400, `PHONE_ALREADY_REGISTERED` 409. The phone is marked confirmed, and the worker signs in later through the normal OTP flow.
- `/admin/partners/:userId/<path>` accepts every `/partner/<path>` endpoint above except `/online`, with the same bodies and results (`me`, `onboarding/trade`, `kyc/aadhaar/*`, `kyc/selfie*`, `kyc/police-consent`, `upi`, `onboarding/submit`). Successful changes write `audit_logs` (`assisted.*`).

## Additional behaviour and codes

- Language (PLT-I18N-02): `preferred_language` is returned on every profile payload and accepts `en` or `hi`.
- `profiles.phone` is always returned as E.164 (`+91...`), though Supabase stores it without the `+`.
- Extra error codes: `CONFIG_ERROR` 500 (the admin console and the API have different `CLIENT_FORWARDING_SECRET` values); `OTP_SEND_FAILED` 502; `CANNOT_CHANGE_OWN_ROLE` 403; `ALREADY_STAFF`, `EMAIL_IN_USE`, `INVITE_PENDING` 409; `INVITE_INVALID` 404; `INVITE_SEND_FAILED` 502; `INVITES_UNAVAILABLE` 503; `PARTNER_NOT_EDITABLE` 409 (trade, KYC, UPI or consent changes once the application is `under_review` or `approved`); `AADHAAR_REQUIRED` 409 (selfie or UPI before the Aadhaar check has passed); `PHONE_ALREADY_REGISTERED` 409; `NOT_UNDER_REVIEW` 409; `SMS_SEND_FAILED` 502; `PAYLOAD_TOO_LARGE` 413. Malformed JSON returns `VALIDATION_FAILED`.
- `POST /auth/otp/verify`: Supabase answers a wrong and an expired code the same way. The API reports `OTP_EXPIRED` when no code was sent in the last 10 minutes, otherwise `OTP_INVALID`. The fifth wrong code returns `OTP_LOCKED` (not `OTP_INVALID`). The fifth wrong admin password likewise returns `ACCOUNT_LOCKED`, and the fifth wrong admin two-step code `MFA_LOCKED`.
- `is_new_user` is true until the first successful verify for that phone.
- Stub test hooks (`PROVIDER_MODE=stub` only): DigiLocker `code: "fail"` gives `KYC_FAILED`; a selfie path containing `nomatch` gives `selfie_status=failed`.
- Selfie upload: `POST /partner/kyc/selfie/photo` (multipart) stores the photo and returns its `path`; then `POST /partner/kyc/selfie { path }` runs the check. (Replaces the earlier signed-upload-URL design, which needed the app to call Storage with a Supabase key.)

### Hindi audio (PLT-I18N-04)

Clips live in the public Storage bucket `audio` at `<locale>/<key>.mp3` (`locale` = `hi` or `en`; `key` = lowercase letters, digits, `-`, `_`, for example `hi/partner_aadhaar_intro.mp3`). `GET /api/v1/audio/:locale/:key` (public) returns `{ data: { url, path } }` with the public URL. It does not check the clip exists, so the app should hide the ListenButton when the URL returns 404. No recordings are uploaded yet.

## Database (migrations in hearthly-api)

Clients have no database access: `anon` and `authenticated` have no privileges on any table, view or function in `public`, including objects added later (default privileges are revoked too). Everything goes through the API (service role). The RLS policies listed below stay as a second layer.

| Table | Contents |
|---|---|
| existing `profiles` | Already has `preferred_language`, so no `language` column is needed |
| `otp_attempts` | `phone pk (digits, no +), last_sent_at, send_count, window_started_at, verified_at, updated_at`: resend spacing, codes per hour, first verify (`is_new_user`). Wrong codes and the 15-minute lock are counted in `auth_attempts` (key `otp:<sha256 of the digits>`), reserved before the check like admin passwords. Service role only |
| `addresses` | per AddressInput, plus `user_id fk`, `is_default` (at most one per customer), timestamps. RLS: owner CRUD, admin read |
| `profiles.referral_code` | The code a customer typed at onboarding (letters, digits, dashes; upper-case) |
| `staff_invites` | `id, email, staff_role, token_hash (SHA-256 of the link's token), invited_by, created_at, expires_at, accepted_at, accepted_user_id, revoked_at, revoked_by`. One open invite per email. Service role only; RLS admin read |
| `partner_profiles` | per PartnerProfile, plus columns the API never returns: `aadhaar_last4`, `aadhaar_reference`, `selfie_path` and the open DigiLocker request (`aadhaar_state`, `aadhaar_state_expires_at`). `user_id pk/fk`. RLS: owner read, admin read; written by the API only. Staff actions go through `review_partner`, which also writes the audit entry |
| `staff_members` | `user_id pk/fk, staff_role, created_at`. RLS: admin read |
| `auth_attempts` | `key pk (password:<sha256 of email> or totp:<user id>), attempt_count, locked_until, updated_at`. Service role only. Attempts are reserved before the check (`begin_auth_attempt`), then recorded or refunded; lock state is computed in the database. Replaces `admin_login_attempts` |
| `mfa_used_codes` | Last accepted two-step code per user (hash, 90 s). Service role only |
| `rate_limits` | Fixed-window counters per client IP (`hit_rate_limit` takes a slot before the check, `refund_rate_limit` gives it back when the attempt did not fail). Service role only |
| `check_password(email, candidates)` | Compares password candidates with the account's bcrypt hash in `auth.users`, so wrong passwords never reach Supabase Auth; an unknown email costs the same. Service role only |
| `profiles.sessions_valid_after`, `sessions_revoked_reason` | Set by `revoke_user_sessions(user, reason)`; older sessions are refused and the 401 says why |
| `admin_mfa_enrolments` | Pending authenticator per user (`factor_id, qr_code, secret, expires_at`), so enrolment is idempotent. Deleted on verify or reset. Service role only |
| `audit_logs` | `id, actor_id null, action, target_type, target_id, metadata jsonb, ip, created_at`. Insert by service role; admin read; never updated |
| storage bucket `kyc-selfies` | private, JPEG or PNG, max 5 MB. Only the API reads or writes it |
| storage bucket `audio` | public read. Writes use the service role |

The signup trigger creates a `partner_profiles` row (status `draft`) when role=partner.

## Local development

Use the Supabase CLI local stack (`npx supabase start`, Docker required). `supabase/config.toml` enables phone auth with test OTPs, so dev needs no SMS provider:

| Phone | OTP |
|---|---|
| `+919999999999` | `123456` |
| `+918888888888` | `123456` |

The seed (`supabase/seed.sql`) creates one admin, `admin@hearthly.local` (password `Hearthly#Admin1`), with the super_admin staff role. An authenticator must be enrolled on first sign-in (`POST /admin/auth/mfa/enrol`). The seeded password is stored plain and re-stored peppered on the first sign-in through the API. Supabase sign-ups are off (`enable_signup = false`): accounts are created by the API or an admin.
