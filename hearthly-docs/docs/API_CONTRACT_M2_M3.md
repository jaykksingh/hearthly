# API contract: M2 (Home & Catalog), M3 (Profile & Account) and push devices

> **Status: designed, not built.** The current API has no catalog, pricing, account or device endpoints.

This contract builds on [API_CONTRACT_M1.md](API_CONTRACT_M1.md); all of its conventions apply: base `/api/v1`, the `{ data }` / `{ error }` envelopes, auth, roles, staff roles, the access matrix and stub providers. The API implements this contract and the clients code against it. If something has to change, update this file in the same PR.

New conventions:

- **Money** is integer **paise** in every field named `*_paise`. Clients format with `en-IN` and show no decimals unless paise exist. There are no floats.
- **Bilingual text** is `{ en: string, hi: string }`. The client picks the field for the current language and falls back to `en`.
- The **sample catalogue and prices** in `seed.sql` are placeholders until the real rate card exists. `[FEE]` and `[COMMISSION %]` are policy values held in settings.

## Push devices (PLT-INF-10, api part of API-NTF-01)

| Endpoint | Auth | Body | Result |
|---|---|---|---|
| `POST /devices` | any signed-in role | `{ token, platform: "android" \| "ios", app_variant: "staging" \| "prod", locale?: "en" \| "hi" }` | `201 { data: { id } }`. Upserts by `token`: a token seen before is reassigned to the caller and `last_seen_at` is updated |
| `DELETE /devices/:token` | owner | – | `204`, called on log out. An unknown token also returns 204 |

- **Table `devices`:** `id, user_id fk, token unique, platform, app_variant, locale, last_seen_at, created_at`. RLS: owner only.
- **Push sender:** `src/lib/push.ts` uses `firebase-admin` with the env `FIREBASE_SERVICE_ACCOUNT_B64` (a base64 service-account JSON, one per environment) and `PUSH_MODE=stub|live` (stub logs).
  - `sendToUser(userId, { title, body, data })` fans out to the user's devices and deletes tokens that FCM reports as unregistered.
  - `npm run push:test -- --user <id> | --token <t> --title ... --body ...` is a dev script.

## M2: Catalog, pricing and packs

### Data model

| Table | Columns |
|---|---|
| `service_categories` | `id, slug, name {en,hi}, icon (lucide name), sort_order, active, booking_modes text[]` where each mode is `fixed \| by_time \| crew_day \| quote` |
| `services` | `id, category_id, slug, name {en,hi}, description {en,hi} null, unit (item \| hour \| day \| visit), mode (fixed \| by_time \| crew_day), min_qty, max_qty, sort_order, active` |
| `rate_cards` | `id, service_id, version (null while draft), customer_price_paise, worker_payout_paise, commission_paise (generated: customer − payout), status (draft \| published), effective_from, note, created_by, published_by, published_at, created_at` |
| `surge_rules` | `id, label {en,hi}, scope (category \| service), category_id null, service_id null, pct (1–200), starts_at, ends_at, active, created_by, created_at` |
| `packs` | `id, slug, name {en,hi}, description {en,hi}, season_label {en,hi}, starts_at, ends_at, price_paise, mrp_paise null, daily_capacity, active`, plus `pack_items (pack_id, service_id, qty)` |
| `settings` | `key pk, value jsonb, updated_by, updated_at`. Key `pricing` = `{ convenience_fee_paise, commission_target_pct }` |

Rules:

- **Seed data:** the 8 categories, with slugs `house_help, cook, electrician, plumber, carpenter, painter, mason, party_helper`. Seed sample services: electrician fixed items plus one `by_time` service ("Electrician visit, per hour", min 1), so electrician `booking_modes` = `["fixed","by_time","quote"]`; cook and house-help by hour, mason/helper by day, painter as quote. Also seed sample published rate cards and one Diwali pack.
- **Rate card in effect:** for each service, the effective rate card is the `published` row with the latest `effective_from <= now()`. A published row with a future `effective_from` is shown to admins as **scheduled**.
- **Surge:** a surge applies the same `pct` to the customer price **and** the worker payout while `starts_at <= t < ends_at`. A service rule overrides a category rule. If several rules match, the highest pct wins (Assumption).
- **Categories:** `crew_day` is used by mason (skilled day plus helper day). `quote` (painter) has no price and only a request flow, which is booked in M4.
- **RLS:** `service_categories`, `services`, `surge_rules`, `packs` and `pack_items` can be read by everyone and are written only through the API's service role. `rate_cards` (worker payout, commission) and `settings` (commission target) are admin-read only, so the payout can never leak through the database API.
- **Crew-day services:** in a `crew_day` category the helper service is the one whose slug starts with `helper`; the other `crew_day` service is the skilled role. A quote prices `headcount * days` person-days per role.
- **Surge in quotes:** quote lines carry the **surged** unit price, so `subtotal_paise` is the sum of the lines and `total_paise = subtotal_paise + convenience_fee_paise`. `surge` reports the highest pct that applied. `hours` must be a multiple of 0.5. Crew headcount is at most 20 per role, with at least one person in total.
- **Surge label** is `{ en, hi }` in requests and responses. A surge body sends only `category_id` (scope `category`) or only `service_id` (scope `service`); a mismatch returns `VALIDATION_FAILED`.
- **Packs:** `slots` only lists dates (India time) that fall inside the pack's season window.

### Public catalog (auth optional)

| Endpoint | Result |
|---|---|
| `GET /catalog` | `{ categories: Category[] }`, active only, sorted. Each category includes its `services` (same shape as `/catalog/categories/:slug`) so clients can search service names |
| `GET /catalog/categories/:slug` | `Category` with its `services` (`CATEGORY_NOT_FOUND` 404) |
| `GET /packs` | Active, in-season packs: `Pack[]` |

```
Category = { id, slug, name, icon, booking_modes, services?: Service[] }
Service  = { id, slug, name, description, unit, mode, min_qty, max_qty,
             price: { customer_paise, base_customer_paise, surge: { pct, label } | null } | null }   // null for quote-only
Pack     = { id, slug, name, description, season_label, starts_at, ends_at, price_paise, mrp_paise,
             items: [{ service_id, name, qty }], slots: [{ date: "YYYY-MM-DD", remaining }] }        // next 7 days
```

Pack `remaining` is `daily_capacity` minus the pack bookings for that date. M4 decrements it race-safely and adds the `surge` and `price_with_surge_paise` fields and `GET /packs/:slug` ([API_CONTRACT_M4.md](API_CONTRACT_M4.md) 9.3).

### `POST /pricing/quote` (auth optional)

Body:
```
{ category_slug, mode: "fixed" | "by_time" | "crew_day",
  items?: [{ service_id, qty }],           // fixed
  service_id?: string, hours?: number,     // by_time (hours >= service.min_qty)
  crew?: { skilled: int, helpers: int, days: int },   // crew_day
  at?: ISO datetime }                      // slot time used for surge; default now
```

Result:
```
{ line_items: [{ service_id, name, qty, unit, unit_price_paise, amount_paise }],
  subtotal_paise, surge: { pct, label } | null, convenience_fee_paise, total_paise,
  material: "at_cost_customer_approved", currency: "INR", priced_at }
```

- Worker payout is never returned to customers.
- Errors: `VALIDATION_FAILED`, `SERVICE_NOT_FOUND` 404, `MODE_NOT_SUPPORTED` 400 (for example a quote-only category), `QTY_OUT_OF_RANGE` 400.

### `GET /home` (auth, customer)

```
{ default_address: Address | null,
  categories: [{ slug, name, icon }],
  festival: { label, ends_at, pack_count } | null,   // null off-season (CUS-HOME-05)
  regular_help: null }                               // always null until M8 (CUS-HOME-04 hides the card)
```

### Admin: catalog and rate cards (ADM-RTC). Access area: `rate-cards`

| Endpoint | Body | Result |
|---|---|---|
| `GET /admin/catalog/categories` | – | `Category[]` (admin shape below) with their services, including inactive ones |
| `POST /admin/catalog/services` | `{ category_id, slug, name {en,hi}, description?, unit, mode, min_qty, max_qty, active }` | `201 Service`; `SLUG_TAKEN` 409 (ADM-RTC-05) |
| `PATCH /admin/catalog/services/:id` | any of the above except category_id | `Service` (Active toggle, ADM-RTC-01) |
| `GET /admin/rate-cards?category_id=` | – | `[{ service, current: RateCard \| null, scheduled: RateCard \| null, draft: RateCard \| null }]` |
| `PUT /admin/rate-cards/drafts/:serviceId` | `{ customer_price_paise, worker_payout_paise, note? }` | `RateCard` (draft). `PAYOUT_EXCEEDS_PRICE` 400 |
| `DELETE /admin/rate-cards/drafts?category_id=` | – | `204` (Discard) |
| `POST /admin/rate-cards/publish` | `{ category_id, effective_from (>= now, ISO), note }` | `{ published: n }`. All drafts in the category become published versions. `NO_DRAFTS` 409. Audited |
| `GET /admin/rate-cards/history?category_id=&service_id=` | – | `[{ service, version, effective_from, from: {customer_price_paise, worker_payout_paise} \| null, to: {...}, author: { id, full_name }, note, published_at }]` (ADM-RTC-04) |
| `GET /admin/surge-rules?active=` | – | `SurgeRule[]` |
| `POST /admin/surge-rules` | `{ label, scope, category_id?, service_id?, pct, starts_at, ends_at }` | `201 SurgeRule`; `SURGE_WINDOW_INVALID` 400. Audited |
| `PATCH /admin/surge-rules/:id` | partial, incl. `active` | `SurgeRule`. Audited |
| `GET /admin/settings/pricing` / `PUT` | `{ convenience_fee_paise, commission_target_pct }` | settings. Audited |

Admin shapes:
```
Category     = { id, slug, name {en,hi}, icon, sort_order, active, booking_modes, services: AdminService[] }
AdminService = { id, category_id, slug, name {en,hi}, description {en,hi} | null, unit, mode, min_qty, max_qty, sort_order, active }
```
The `service` in `GET /admin/rate-cards` is an `AdminService`. In `GET /admin/rate-cards/history` it is `{ id, slug, name {en,hi} }`. Public `Category.name` and `Service.name` are also `{ en, hi }`.

Rate card rules:

- A draft's `version` is `null` until publish. Publishing assigns `max(published version) + 1` for that service.
- `effective_from` on publish is a single ISO instant. Up to 60 seconds in the past is accepted (clock skew); further back returns `VALIDATION_FAILED`.
- A service has at most one scheduled (future) published version. Publishing with a future date replaces the existing scheduled version: it is deleted and the removal is audited as `rate_card.scheduled_superseded`.
- History `author` is the publisher.
- `commission_pct = commission_paise / customer_price_paise * 100`, rounded to 1 decimal (0 when the price is 0).
- Pricing settings: `convenience_fee_paise` is an integer 0 to 100000; `commission_target_pct` is a number 0 to 100.
- All admin catalog, rate-card, surge and pricing-settings routes use the `rate-cards` access area (super_admin and finance).

`RateCard = { id, version, customer_price_paise, worker_payout_paise, commission_paise, commission_pct, status, effective_from, note, created_by, published_at }`

## M3: Account, addresses, societies and partner profile

### Addresses (API-ACC-01). Extends the M1 `Address`

| Endpoint | Body | Result |
|---|---|---|
| `GET /addresses` | – | the caller's addresses, default first |
| `POST /addresses` | `AddressInput` (+ `society_id?`) | `201 Address`. The first address becomes the default |
| `PATCH /addresses/:id` | partial `AddressInput`; the full `AddressInput` including `society_id` is also accepted (`null` clears an optional field). The merged address is re-validated | `Address`. `ADDRESS_NOT_FOUND` 404 |
| `DELETE /addresses/:id` | – | `204`. `LAST_ADDRESS` 409 when it is the only one. Deleting the default promotes the most recent remaining address |
| `POST /addresses/:id/default` | – | `Address` |

Add `society_id uuid null` to `addresses`.

### Societies (API-ACC-02)

- **Table `societies`:** `id, name, area, city, pincode, lat, lng, gate_rules text, rwa_contact_name, rwa_contact_phone, active`. Seed a few sample Gurugram/Noida societies, marked as samples.
- `GET /societies?q=&pincode=&city=&limit=20` (auth) returns `[{ id, name, area, city, pincode, gate_rules }]`. The RWA contact is admin-only (M9).

### Profile (API-ACC-03)

`PATCH /profile` now also accepts `whatsapp_opt_in: boolean`, which needs a new `profiles.whatsapp_opt_in` column (default false; `POST /auth/otp` sets it on signup). `Profile` gains `whatsapp_opt_in`.

### Account requests (API-ACC-04, CUS-ACC-05)

- **Table `account_requests`:** `id, user_id, type (deletion | export), status (pending | processing | done | cancelled), reason, created_at, processed_at`.

| Endpoint | Result |
|---|---|
| `POST /account/deletion-request` `{ reason? }` | `201 { id, status: "pending", created_at }`. `ACCOUNT_HAS_OPEN_BOOKINGS` 409 is active from M4: it is returned when the caller has a booking in a non-terminal status. `REQUEST_ALREADY_OPEN` 409 |
| `GET /account/deletion-request` | the latest request, or `null` |
| `DELETE /account/deletion-request` | `204` (cancel while pending) |
| `POST /account/data-export` | `201 { id, status: "pending" }`. Processing is manual or offline for now |

`retained_notice: { en, hi }` is returned on `POST /account/deletion-request`, on `GET /account/deletion-request` whenever a request exists (GET returns `null` when none exists; clients keep a local fallback text), and on `POST /account/data-export`. It, which explains what is kept for legal reasons (payments, invoices and audit logs, per the DPDP section of the PRD).

### Partner profile (PAR-PRO)

`GET /partner/profile` (partner) returns:
```
{ partner: PartnerProfile, full_name, phone,
  tier: "helper" | "trade",                       // helper when helper_only=true
  badges: [{ key: "phone" | "aadhaar" | "photo" | "police" | "skill" | "upi", status: CheckStatus }],
  documents: [{ type: "aadhaar" | "police_verification" | "selfie" | "skill_certificate",
                status: "valid" | "expiring" | "expired" | "pending" | "missing", expires_at: string | null }] }
```

- **Police verification expiry:** it expires 365 days after `police_verified_at`, which is a new column set when the police check passes. "Expiring" means within 30 days. Both values are Assumptions.
- Only police verification expires. `skill_certificate` (and the other documents) always have `expires_at: null`.
- `PATCH /partner/profile` accepts `{ work_area?, experience_years?, trade? }`.
  - `trade` is editable only before approval; after approval it returns `PARTNER_FIELD_LOCKED` 409.
  - KYC fields (Aadhaar, selfie, police, UPI) can never be edited here.

## Error codes added

| Code | HTTP |
|---|---|
| `CATEGORY_NOT_FOUND`, `SERVICE_NOT_FOUND` | 404 |
| `MODE_NOT_SUPPORTED`, `QTY_OUT_OF_RANGE`, `PAYOUT_EXCEEDS_PRICE`, `SURGE_WINDOW_INVALID` | 400 |
| `ADDRESS_NOT_FOUND`, `REQUEST_NOT_FOUND` | 404 |
| `REQUEST_NOT_CANCELLABLE` (deletion request already processing) | 409 |
| `SLUG_TAKEN`, `NO_DRAFTS`, `LAST_ADDRESS`, `REQUEST_ALREADY_OPEN`, `ACCOUNT_HAS_OPEN_BOOKINGS`, `PARTNER_FIELD_LOCKED` | 409 |
