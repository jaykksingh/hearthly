# API contract: M4 (Booking & Dispatch)

> **Status: designed, not built.** The current API has no bookings, offers, matching or timers. An early version was written in November 2026 and removed when the API was restarted on a stricter base. Where this document says "built now" or describes implementation notes (section 17), it refers to that early version.

This contract builds on [API_CONTRACT_M1.md](API_CONTRACT_M1.md) and [API_CONTRACT_M2_M3.md](API_CONTRACT_M2_M3.md). All of their conventions apply: base `/api/v1`, the `{ data }` / `{ error }` envelopes and list shape, auth, roles, staff roles, the access matrix, paise money, `{ en, hi }` text, `PROVIDER_MODE=stub`, the `settings` table and the `sendToUser` push lib. The API implements this contract, and the admin and mobile clients code against it in parallel. If something has to change, update this file in the same PR.

Requirement IDs refer to [PRD.md](PRD.md). Status words: **M4** means built now; **reserved** means named and wired in the schema but not built (M5 and later).

Sample numbers (`[FEE]`, timers, radius) are placeholders held in `settings`, and none of them is a commitment.

## 1. Scope and requirement map

| Section | Requirements |
|---|---|
| 3 Data model | API-BKG-01/02/03/04/09, CUS-BOOK-01, CUS-QUOTE-01/02, CUS-CREW-01/02/03, PAR-HOME-07 |
| 4 State machine | API-BKG-02/05/07/08 |
| 5 Matching and offers | API-BKG-03/04/05/06, ADM-DSP-03/04 |
| 6 Realtime and push | PAR-HOME-02/03/08 |
| 7 Cancellation | API-BKG-07, CUS-BKGS-03, PAR-HOME-06 |
| 8 Gate codes | API-BKG-09, CUS-BOOK-07 |
| 9 Quote, crew and pack lifecycles | API-BKG-08, CUS-QUOTE-01..03, CUS-CREW-01..04, CUS-FEST-01..03 |
| 10.1 Customer endpoints | API-BKG-01, CUS-BOOK-01..07, CUS-BKGS-01..04, CUS-QUOTE, CUS-CREW, CUS-FEST |
| 10.2 Partner endpoints | PAR-HOME-01..08 |
| 10.3 Admin endpoints | ADM-DSP-01..04, API-BKG-05/06; ADM-BKG-01..03 API only (UI stays M9) |
| 11 Notifications | API-BKG-02, PAR-HOME-08 (inbox UI is M7) |
| 12 Mock and stub hooks | all client work |

Out of scope for M4: job execution (on the way, arrived, start code, in progress, material bill, done: M5), payments, tips, refunds and payouts (M6), ratings (M7), recurring help and the "Regular help" tab content (M8). The `rating` input to ranking is a placeholder until M7.

## 2. Conventions added in M4

- **Time.** Timestamps are ISO-8601 UTC. A `date` is `YYYY-MM-DD` in India time (IST, UTC+05:30, no DST). Slot hours and weekdays are always evaluated in IST. Weekdays are ISO: 1 = Monday ... 7 = Sunday. Times of day are `"HH:MM"` IST.
- **Money** is integer paise (`*_paise`). **Text** shown to users is `{ en, hi }`.
- **Idempotency.** `POST /bookings` requires an `Idempotency-Key` header (a UUID). A replay with the same key and the same body returns `200` with the original booking. The same key with a different body returns `409 IDEMPOTENCY_CONFLICT`. Keys are kept for 24 hours.
- **Paging.** List endpoints use the M1 shape `{ items, total, page, page_size }` with `page` (default 1) and `page_size` (default 20, max 100). Sort order is fixed per endpoint and stated there. Small "live" feeds (partner offers, queue counts) are not paged and return `{ items }`.
- **Filters.** Enum filters are exact matches. `q` is a case-insensitive search. `from` and `to` are dates (IST, inclusive).
- **Server time.** Every offer and matching payload carries `server_now` (ISO). Clients compute countdowns from `expires_at - server_now`, never from the device clock.
- **Privacy rules (enforced in the API and, where possible, by RLS):**
  - A customer never sees worker payout, commission or rate-card ids.
  - A partner never sees the customer's phone or surname. Before accepting, a partner sees only society, tower and area (PRD 10.2). The full address, customer first name, photos and voice note are revealed only after accepting.
  - A gate code is shown only to the customer, the assigned partner and admins.
- **Roles on endpoints.** "customer" and "partner" mean `profiles.role`. Admin routes need role admin, a staff role and an aal2 session (M1). Staff-role access is by route group (see 10.3).
- **Booking reference.** `ref` is `BK-` plus a number from a sequence (sample `BK-48213`). It is unique and shown to customers, partners and ops.

## 3. Data model

New migration files in `hearthly-api/supabase/migrations/` (timestamps follow the existing series). Money is integer paise, bilingual text is `jsonb {en,hi}`, every table has `created_at timestamptz default now()` and an `updated_at` trigger where rows change, using the existing `public.set_updated_at()`. All writes happen through the API service role or through the SQL functions listed in 3.12; clients get read access only where stated.

### 3.1 Changes to existing tables

| Table | Change |
|---|---|
| `partner_profiles` | Add `base_lat double precision`, `base_lng double precision` (home or work base), `last_lat`, `last_lng`, `last_location_at timestamptz` (last known position), `service_radius_km smallint not null default 5 check (service_radius_km in (3,5,8))`, `job_types text[] not null default '{}'` (trades the partner will take, subset of own trade plus `helper`; empty means "own trade only"), `rating_avg numeric(2,1) null` and `rating_count int not null default 0` (placeholders until M7). `police_verified_at` already exists from M3 |
| `packs` | No column change. The pack's **primary category** is the category of its first item ordered by `service_categories.sort_order` (used for the icon and list display only). Matching uses every item's category (see 9.3) |
| `addresses` | No change. `lat` and `lng` are optional; see 5.1 for what matching does without them |
| `settings` | New rows `dispatch`, `booking`, `cancellation`, `quote`, `gate_code` (section 4.1). `pricing` is unchanged |
| storage | New private bucket `booking-media` (3.9) |
| `supabase_realtime` publication | Add `offers`, `assignments`, `bookings` (section 6) |

### 3.2 `bookings`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid pk | |
| `ref` | text unique not null | default `'BK-' || nextval('booking_ref_seq')`, sequence starts at 48000 |
| `customer_id` | uuid not null fk `profiles` | |
| `address_id` | uuid not null fk `addresses` on delete restrict | |
| `address_snapshot` | jsonb not null | Frozen copy of the address at creation (all `Address` fields except ids and timestamps, plus `society_lat`, `society_lng` when known). Partners read from this, so later address edits do not move a job |
| `lat`, `lng` | double precision null | Matching coordinates: the address's, else the society's, else null |
| `category_id` | uuid not null fk `service_categories` | For a pack, the pack's primary category |
| `mode` | text not null | `fixed`, `by_time`, `crew_day`, `quote`, `pack` |
| `pack_id` | uuid null fk `packs` | |
| `status` | text not null | One of the 16 states in section 4, with a check constraint |
| `asap` | boolean not null default false | |
| `scheduled_date` | date null | IST date of `scheduled_start`; for crew, the first day |
| `scheduled_start` | timestamptz null | Null for a quote until it is accepted. ASAP: `created_at + asap_window_minutes` |
| `scheduled_end` | timestamptz null | `start + duration_hours`; for crew `start + days` day-lengths (see 9.2) |
| `duration_hours` | numeric(4,1) null | by_time only |
| `days` | smallint not null default 1 | crew_day only |
| `material_choice` | text null | `customer_provides` or `worker_buys_at_cost`. Required for fixed, crew_day and quote; null for by_time and pack |
| `notes` | text null | Max 1000 chars |
| `preferences` | jsonb null | Cook by-time preferences (9.4) |
| `subtotal_paise` | integer null | Pricing snapshot (3.3). Null for a quote until it is accepted |
| `surge_pct` | integer not null default 0 | |
| `surge_label` | jsonb null | `{en,hi}` |
| `convenience_fee_paise` | integer not null default 0 | |
| `site_visit_fee_paise` | integer not null default 0 | Quote only |
| `site_visit_credit_paise` | integer not null default 0 | Quote only, set when accepted |
| `total_paise` | integer null | `subtotal + convenience_fee - site_visit_credit`, never below 0 |
| `rate_card_versions` | jsonb not null default '[]' | `[{ service_id, rate_card_id, version }]` for every priced service |
| `priced_at` | timestamptz null | |
| `positions_total`, `positions_filled` | smallint not null default 0 | Denormalised counts, kept by the SQL functions |
| `radius_km` | numeric(4,1) not null | Starts at `dispatch.radius_km`; ops can widen it |
| `current_round` | smallint not null default 0 | |
| `matching_started_at` | timestamptz null | Set when status becomes `finding_worker`; reset on retry |
| `substitute_started_at` | timestamptz null | Set when status becomes `substitute_pending` |
| `substitute_late` | boolean not null default false | The call-off came inside `substitute_late_calloff_minutes` of the slot |
| `next_check_at` | timestamptz null | When the timer runner must look at this booking next (5.8). Partial index where not null |
| `unfilled_at` | timestamptz null | |
| `customer_retries` | smallint not null default 0 | |
| `pack_slot_released` | boolean not null default false | Guards the idempotent release of a pack slot |
| `canceled_at` | timestamptz null | Also in `cancellations` |
| `idempotency_key` | text not null | unique `(customer_id, idempotency_key)` |
| `request_hash` | text not null | sha256 of the normalised create body |
| `start_code` | text null | **Reserved (M5).** 4-digit start code, generated when the worker taps On the way |
| `rework_guarantee_until` | timestamptz null | **Reserved (M5).** Set on completion |

Indexes: `(customer_id, status)`, `(customer_id, created_at desc)`, `(status, scheduled_start)`, partial `(next_check_at) where next_check_at is not null`, partial `(status) where status = 'unfilled'`, `(scheduled_date, category_id)` for slot capacity.

RLS: a customer can `select` their own rows (needed for Realtime, section 6.3). No client inserts or updates. Admin read. Partners have no direct access (they read through the API after an offer or assignment).

### 3.3 Pricing snapshot and `booking_items`

A booking **freezes** the price at creation. The snapshot is the set of pricing columns on `bookings`, the `booking_items` rows and `rate_card_versions`. Nothing is recalculated after creation, except: reschedule to a slot with a different surge (needs customer confirmation, 10.1), and quote acceptance (9.1). Rate-card edits and surge changes after creation never alter an existing booking.

`booking_items`:

| Column | Type | Notes |
|---|---|---|
| `id` | uuid pk | |
| `booking_id` | uuid not null fk on delete cascade | |
| `service_id` | uuid null fk `services` on delete set null | |
| `name` | jsonb not null | `{en,hi}` snapshot |
| `unit` | text not null | `item`, `hour`, `day`, `visit` or `pack` |
| `qty` | numeric(6,2) not null | For crew: person-days, as in `/pricing/quote` |
| `base_unit_price_paise` | integer not null | Before surge |
| `unit_price_paise` | integer not null | After surge (what the customer sees) |
| `amount_paise` | integer not null | `round(unit_price * qty)`; 0 when `included_in_pack` |
| `included_in_pack` | boolean not null default false | Pack contents are listed with their unit price for information and amount 0. The pack itself has one row with `unit = 'pack'` carrying the pack price |
| `rate_card_id` | uuid null | |
| `rate_card_version` | integer null | |
| `worker_unit_payout_paise` | integer null | **Internal.** After surge. Never returned to customers |
| `sort_order` | smallint not null default 0 | |

Rules:

- `bookings.subtotal_paise` = sum of `amount_paise`. `surge_pct` = the highest pct that applied (same rule as `/pricing/quote`). Prices come from the same calculator as `POST /pricing/quote` (`calculateQuote`), called with `at = scheduled_start`; the booking code must reuse it.
- `convenience_fee_paise` is read from `settings.pricing` at creation and frozen.
- RLS: admin read only. Customers get items through the API, which strips `worker_unit_payout_paise`.

### 3.4 `booking_positions`

One row per worker needed. A by-time or fixed booking has 1 position. A crew booking has `skilled + helpers` positions. A pack has 1 position for each distinct item category. This is what makes partial fill and multi-worker matching uniform.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid pk | |
| `booking_id` | uuid not null fk on delete cascade | |
| `trade` | text not null | The partner trade needed (`Trade` from M1). Crew: skilled = `mason`, helpers = `helper`. Otherwise the category slug |
| `seq` | smallint not null | 1-based within `(booking_id, trade)` |
| `allow_helper_only` | boolean not null | True when `trade` is `helper` or `party_helper`. Partners with `helper_only = true` may only fill positions where this is true |
| `payout_paise` | integer not null | Internal worker payout for this position, surge included. Crew: day payout x days. Pack: sum of that category's items, capped at the pack price |
| `status` | text not null default 'open' | `open`, `filled`, `canceled` |
| `assignment_id` | uuid null | The live assignment |

Unique `(booking_id, trade, seq)`. RLS: admin read only. Partners see payout through their own `offers.payout_paise` and `assignments.payout_paise`.

### 3.5 `offers`

One row per partner offered a job. This is the Realtime table for partners (section 6), so it holds **only partner-safe columns**.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid pk | |
| `booking_id` | uuid not null fk on delete cascade | |
| `trade` | text not null | Offers are per `(booking, trade)`. The winner fills the first open position of that trade (5.5) |
| `partner_id` | uuid not null fk `partner_profiles(user_id)` | |
| `round` | smallint not null | `0` for manual offers |
| `kind` | text not null | `auto`, `manual` (ops), `substitute` (auto rounds while the booking is `substitute_pending`) |
| `status` | text not null default 'offered' | `offered`, `accepted`, `declined`, `expired`, `taken`, `withdrawn` |
| `offered_at` | timestamptz not null default now() | |
| `expires_at` | timestamptz not null | `offered_at + offer_timeout_seconds` (auto, substitute) or `+ manual_offer_timeout_seconds` (manual) |
| `responded_at` | timestamptz null | |
| `decline_reason` | text null | Optional, max 100 chars |
| `distance_km` | numeric(5,2) null | From booking coordinates to the partner's position at offer time |
| `payout_paise` | integer not null | Copied from the position |
| `card` | jsonb not null | The partner-safe card shown on screen (the `Offer` payload in 10.2 minus status fields): title, items, slot, society and tower, flags. No address line, no coordinates, no customer name |

Statuses mean: `taken` = someone else accepted first (the "taken by someone else" screen); `expired` = timeout passed or the partner's response came too late; `withdrawn` = the booking was canceled, rescheduled, escalated with a forced stop, assigned by ops, or the partner went offline.

Constraints and indexes:

- Partial unique `(booking_id, trade, partner_id) where status = 'offered'`: at most one live offer per partner per trade of a booking.
- `(partner_id, status, expires_at)`, `(booking_id, status)`, `(status, expires_at) where status = 'offered'` (expiry sweep).
- RLS: partner `select` where `partner_id = auth.uid()`. Admin read. No client writes.

### 3.6 `assignments`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid pk | |
| `booking_id` | uuid not null fk | |
| `position_id` | uuid not null fk `booking_positions` | |
| `trade` | text not null | |
| `partner_id` | uuid not null fk `partner_profiles(user_id)` | |
| `status` | text not null default 'assigned' | `assigned`, `on_the_way`, `arrived`, `in_progress`, `done`, `called_off`, `replaced`, `canceled`. **M4 uses `assigned`, `called_off`, `replaced`, `canceled`.** The rest are reserved for M5 |
| `is_substitute` | boolean not null default false | |
| `replaces_assignment_id` | uuid null fk | |
| `assigned_via` | text not null | `offer` or `manual` |
| `offer_id` | uuid null fk | |
| `assigned_by` | uuid null fk `profiles` | Staff member for manual |
| `payout_paise` | integer not null | Copied from the position |
| `assigned_at` | timestamptz not null default now() | |
| `called_off_at` | timestamptz null | |
| `call_off_reason` | text null | `sick`, `family_emergency`, `travel_problem`, `other` |
| `call_off_note` | text null | Max 300 chars |
| `call_off_late` | boolean not null default false | Inside `substitute_late_calloff_minutes` of the slot |
| `canceled_at` | timestamptz null | |

Reserved M5 columns (added by the M5 migration, not now): `on_the_way_at`, `arrived_at`, `started_at`, `finished_at`, `arrival_lat`, `arrival_lng`, `start_code_attempts`.

Constraints: partial unique `(position_id) where status in ('assigned','on_the_way','arrived','in_progress','done')` (one live assignment per position). Indexes `(partner_id, status)`, `(booking_id)`. RLS: partner `select` own rows, admin read. The customer reads assignments only through the API (it joins the worker's name).

### 3.7 `booking_status_events` (append-only)

`id uuid pk, booking_id fk, from_status text null, to_status text not null, actor_id uuid null, actor_role text not null (customer | partner | admin | system), reason text null, meta jsonb not null default '{}', created_at`. Index `(booking_id, created_at)`. An update or delete trigger raises, as `audit_logs` does. RLS: the customer reads events of their own bookings; admin reads all; a partner reads events for bookings they hold a live or past assignment on, with `meta` stripped by the API (partners are served through the API, so RLS gives them nothing directly). Written only by `change_booking_status` (3.12).

### 3.8 `quotes` and `crew_requests`

`quotes` (one per quote booking):

| Column | Type | Notes |
|---|---|---|
| `id` | uuid pk | |
| `booking_id` | uuid unique not null fk | |
| `scope` | text not null | `one_wall`, `one_room`, `full_flat_2bhk`, `other` |
| `description` | text null | Required when `scope = 'other'`; max 500 |
| `approx_sq_ft` | integer null | 1 to 20000 |
| `needs_putty` | boolean not null default false | |
| `paint_buyer` | text null | `customer` or `painter_at_cost`; painter category only |
| `preferred_visit_days` | date[] not null | 1 to `quote.max_preferred_days` dates, each within the booking window |
| `site_visit_fee_paise` | integer not null | Frozen from `settings.quote` at request time |
| `site_visit_fee_status` | text not null default 'due' | `due`, `credited`, `waived`, and `collected` (**reserved**, M6) |
| `visit_partner_id` | uuid null | The painter ops arranged for the site visit (informational in M4) |
| `site_visit_at` | timestamptz null | Set by ops |
| `status` | text not null default 'requested' | `requested`, `visit_scheduled`, `quoted`, `accepted`, `declined`, `expired`, `canceled` |
| `quoted_price_paise` | integer null | Customer-facing quote, labor only |
| `worker_payout_paise` | integer null | **Internal**, entered with the quote |
| `quote_note` | jsonb null | `{en,hi}` optional message from the painter or ops |
| `earliest_start_date` | date null | The painter's earliest start |
| `quoted_by` | uuid null | Staff user (M4); partner user (reserved for M5) |
| `quoted_at`, `valid_until`, `accepted_at`, `declined_at` | timestamptz null | |
| `decline_reason` | text null | |

`crew_requests` (one per crew_day booking): `booking_id pk fk, skilled_count smallint, helper_count smallint, days smallint, start_date date, skilled_day_rate_paise integer, helper_day_rate_paise integer` (surged customer rates, frozen), `fill_policy text not null default 'wait_for_all'` (reserved for the partial-fill decision, open question 5). Constraints: `skilled_count + helper_count >= 1`, each at most 20 (same ceiling as the quote calculator), `days` between 1 and `booking.crew_max_days`.

RLS for both: admin read; customer reads through the API only.

### 3.9 `booking_media` and the `booking-media` bucket

`booking_media`: `id uuid pk, owner_id uuid fk profiles, booking_id uuid null fk on delete cascade, kind text (photo | voice), path text unique, mime text, size_bytes integer, duration_s smallint null (voice), status text default 'pending' (pending | attached), created_at`. Index `(booking_id)`, partial `(created_at) where status = 'pending'`. RLS: owner read; admin read.

Bucket `booking-media`: private; file limit 10 MB; allowed mimes `image/jpeg, image/png, image/webp, audio/mp4, audio/aac, audio/mpeg, audio/ogg`. Path `<owner_id>/<media_id>.<ext>`. Storage policies: owner can insert into their own folder; owner or admin can select. Partners never read the bucket directly: the API signs short-lived GET URLs (`media_url_ttl_seconds`, 900) in `JobDetail` after the offer is accepted. Pending media older than 24 hours with no booking is deleted by the timer runner.

### 3.10 `partner_availability`, `pack_slot_usage`, `cancellations`, `gate_codes`, `dispatch_actions`

`partner_availability` (PAR-HOME-07): `id uuid pk, partner_id uuid fk partner_profiles(user_id) on delete cascade, weekday smallint check 1..7, start_time time not null, end_time time not null check (end_time > start_time), unique (partner_id, weekday)`. One row per working day. **A partner with no rows counts as available every day** (so a newly approved partner receives offers); once the partner saves, only the listed weekdays count. RLS: owner read; writes through the API.

`pack_slot_usage`: `pack_id uuid fk, slot_date date, booked integer not null default 0 check (booked >= 0), primary key (pack_id, slot_date)`. Pack `remaining` for a date is `max(0, packs.daily_capacity - booked)`. RLS: public read is not needed (the API computes `remaining`); admin read.

`cancellations` (one per canceled booking): `id, booking_id unique fk, canceled_by uuid null, canceled_by_role (customer | admin | system), reason_code text, reason_note text null, status_at_cancel text, fee_paise integer not null default 0, worker_share_paise integer not null default 0, fee_status text not null default 'none' (none | due | waived | collected | refunded), waived_by uuid null, waive_note text null, refund_status text not null default 'not_applicable', created_at`. `collected` and `refunded` and any `refund_status` other than `not_applicable` are **reserved for M6**: M4 never charges or refunds. RLS: customer reads own via the API; admin read.

`gate_codes`: `id uuid pk, booking_id fk, assignment_id uuid unique fk, code char(4) not null check (code ~ '^[0-9]{4}$'), issued_at, expires_at timestamptz not null, revoked_at null, revoked_reason text null, shared_at null, shared_channels text[] not null default '{}'`. RLS: admin read only; customer and partner receive it through the API.

`dispatch_actions` (the panel's action log): `id, booking_id fk, actor_id uuid null, action text (assign | offer | offer_top | widen_radius | call_customer | note | retry | cancel | quote_visit | quote_submit), meta jsonb, created_at`. Every row is mirrored to `audit_logs` (action `dispatch.<action>`). RLS: admin read.

### 3.11 `booking_transitions` (static)

`from_status text, to_status text, enabled boolean, phase text (M4 | M5+), primary key (from_status, to_status)`. Seeded with every edge in section 4. `enabled = true` only for the M4 edges. The M5 migration flips its edges on. `change_booking_status` rejects any pair that is missing or not enabled with `INVALID_TRANSITION`.

### 3.12 SQL functions (Postgres, called through `supabaseAdmin.rpc`)

PostgREST cannot run multi-statement transactions, so every operation that needs atomicity is a `security definer` SQL function with `set search_path = ''`, executable only by `service_role`. The API validates input, calls the function, then sends push and writes audit.

| Function | Does, in one transaction |
|---|---|
| `create_booking(payload jsonb)` | Idempotency check, slot capacity and pack slot take, insert `bookings`, `booking_items`, `booking_positions`, `crew_requests` or `quotes`, attach media, first status events |
| `change_booking_status(booking_id, to, actor_id, actor_role, reason, meta)` | Locks the booking row, checks `booking_transitions`, updates `status`, inserts the event. Returns the event |
| `start_matching(booking_id)` | `requested -> finding_worker`, sets `matching_started_at`, `next_check_at`; idempotent |
| `run_round(booking_id)` | Computes candidates and inserts one round of offers (5.3). Returns the new offers for the API to push |
| `accept_offer(offer_id, partner_id)` | The race-safe accept (5.5) |
| `decline_offer(offer_id, partner_id, reason)` | Conditional update `where status = 'offered'` |
| `expire_offers(limit)` | Bulk-expires due offers and returns the affected booking ids |
| `assign_manual(booking_id, trade, partner_id, actor_id, force)` | Ops assignment (5.6) |
| `escalate_booking(booking_id, reason)` | `finding_worker` or `substitute_pending` to `unfilled` |
| `cancel_booking(booking_id, actor_id, actor_role, reason_code, note, waive_fee)` | Cancellation (7) |
| `call_off(assignment_id, partner_id, reason, note)` | Partner call-off and reopen (7.4) |
| `reschedule_booking(booking_id, new_start, asap, expected_total)` | Reschedule before assignment (10.1) |
| `take_pack_slot(pack_id, date)` / `release_pack_slot(booking_id)` | Pack capacity (9.3) |

**Lock order, everywhere: booking row, then positions, then offers, then assignments.** Accept, cancel, call-off, assign and the timer runner all follow it, which prevents deadlocks. A function that starts from an offer id reads `booking_id` without a lock first, then locks the booking.

## 4. Booking state machine (API-BKG-02)

### 4.1 Settings (every number is a key with a default)

Settings are rows in `settings` (M2), one jsonb object per group, read by the API through a cached `getSettings(group)` (30 s TTL, defaults merged under the stored value, so a missing row or key falls back to the default). They are written through `PUT /admin/settings/:group` (10.3, `settings` area), validated with the same schema as the defaults. Seed rows are inserted by the migration with `on conflict do nothing`. The PRD's flat key names map as: `radius_km`, `offer_timeout_seconds`, `workers_per_round`, `escalate_after_minutes` are in `dispatch`; `substitute_minutes_before_slot` is `dispatch.substitute_late_calloff_minutes`; `cancellation_fee_after_assignment_paise` is `cancellation.fee_after_assignment_paise`; `rework_guarantee_days` is reserved for M5.

```jsonc
// settings.dispatch
{ "radius_km": 5,                         // initial search radius, km
  "widen_radius_km": 8,                   // used by "Widen radius" and substitute phase 2
  "workers_per_round": 6,                 // offers sent in parallel per round and trade
  "offer_timeout_seconds": 30,            // automated rounds (customer bookings and substitutes)
  "offer_accept_grace_seconds": 2,        // latency allowance on accept and on expiry
  "manual_offer_timeout_seconds": 300,    // offers sent by ops ("Offer", "Offer to top 3")
  "max_rounds": 5,                        // automated rounds before escalation
  "escalate_after_minutes": 10,           // matching time before the dispatch desk takes over
  "tick_seconds": 5,                      // in-process timer interval
  "asap_window_minutes": 60,              // "As soon as possible" means start within this
  "substitute_phase1_minutes": 15,        // substitute search at the normal radius
  "substitute_escalate_after_minutes": 30,// total substitute search before unfilled
  "substitute_late_calloff_minutes": 60,  // a call-off closer than this to the slot is "late"
  "travel_buffer_minutes": 30,            // gap needed between two jobs of one worker
  "location_fresh_minutes": 120,          // how long a partner's last position is trusted
  "default_rating": 4.0,                  // placeholder rating when rating_avg is null
  "skilled_min_experience_years": 3,      // tier label rule (5.2)
  "rank_weights": { "distance": 0.5, "rating": 0.2, "load": 0.2, "tier": 0.1 },
  "top_n_offer": 3,                       // "Offer to top 3"
  "urgent_minutes": 120,                  // dispatch queue: starts within this is Urgent
  "max_customer_retries": 3,
  "unfilled_auto_cancel_minutes_after_slot": 30 }

// settings.booking
{ "slot_first_hour": 8, "slot_last_hour": 18,   // slot start hours, inclusive (8:00 AM to 6:00 PM)
  "slot_minutes": 60,
  "schedule_days_ahead": 14,                    // today plus this many days are bookable
  "min_lead_minutes": 60,                       // a chosen slot must start at least this far ahead
  "slot_capacity_per_hour": 50,                 // bookings per category per hour before "full"
  "busy_hours": { "from": 9, "to": 11 },        // the "busiest 9 to 11" hint; null to hide
  "crew_start_hour": 9, "crew_max_days": 5,
  "max_open_bookings_per_customer": 10,
  "media": { "max_photos": 5, "max_photo_bytes": 5242880, "max_voice_seconds": 60, "max_voice_bytes": 2097152 },
  "media_url_ttl_seconds": 900 }

// settings.cancellation        ([FEE] values are SAMPLES until the owner decides)
{ "fee_after_assignment_paise": 5000,           // [FEE]
  "fee_on_the_way_paise": 5000,                 // [FEE], reserved for M5
  "worker_share_pct": 100,                      // share of the fee paid to the worker
  "free_cancel_hours_before_slot": 0 }          // 0 = off: free only until assigned

// settings.quote
{ "site_visit_fee_paise": 9900,                 // sample from the mockup
  "valid_days": 7, "max_preferred_days": 4 }

// settings.gate_code
{ "length": 4, "expiry_grace_minutes": 120 }
```

### 4.2 States

All 16 PRD states exist in the `status` check constraint. M4 implements the first eight.

| State | Meaning | Terminal | M4 |
|---|---|---|---|
| `requested` | Confirmed; matching about to start (transient, normally left in the same request) | no | yes |
| `quote_pending` | Quote job: site visit requested or scheduled | no | yes |
| `quote_received` | Quote price card shown to the customer | no | yes |
| `finding_worker` | Offers out; the customer sees the searching state | no | yes |
| `unfilled` | Escalated to the dispatch desk; the customer sees No worker found | no | yes |
| `assigned` | Every position filled; gate code issued | no | yes |
| `substitute_pending` | A worker called off or ops replaced one; substitute search | no | yes |
| `canceled` | Canceled by customer, ops or system | **yes** | yes |
| `on_the_way`, `arrived`, `in_progress` | Execution | no | reserved (M5) |
| `awaiting_payment`, `paid` | Payment | no | reserved (M5/M6) |
| `completed` | Done | yes in the diagram (can still go to `disputed` in the rework window) | reserved |
| `disputed` | Customer reported a problem | no | reserved |
| `refunded` | Refund issued | **yes** | reserved (M6) |

For a multi-worker booking: `finding_worker` until every position is filled once (`positions_filled = positions_total` moves it to `assigned`). If a filled position is reopened later (call-off), the booking goes to `substitute_pending`; it returns to `assigned` when all positions are filled again.

### 4.3 Transitions

Actor: **C** customer, **P** partner, **O** ops (staff `super_admin` or `ops`), **S** system (timer runner or an API side effect). Each transition writes a `booking_status_events` row (from, to, actor, reason, meta) through `change_booking_status`, sends the push in section 11, and writes `audit_logs` when the actor is O, or S for an escalation, auto-cancel or expiry (`booking.<to_status>`, target `booking`).

| # | From | To | Trigger and actor | Side effects | M4 |
|---|---|---|---|---|---|
| 1 | (new) | `requested` | `POST /bookings` for fixed, by_time, crew_day, pack. C | Items, positions, snapshot, pack slot taken | yes |
| 2 | `requested` | `quote_pending` | Same request, for a quote booking (two events in one transaction). S | `quotes` row, site visit fee frozen | yes |
| 3 | `requested` | `finding_worker` | `start_matching`, right after commit, or the timer runner if the request died in between. S | `matching_started_at`, round 1 offers sent | yes |
| 4 | `requested` | `canceled` | Cancel. C or O | Free. Section 7 | yes |
| 5 | `quote_pending` | `quote_received` | `POST /admin/quotes/:bookingId/submit`. O (partner submit is reserved for M5) | Quote stored, `valid_until` set, push to customer | yes |
| 6 | `quote_pending` | `canceled` | Cancel. C or O | Quote `canceled`; fee waived or due per 9.1 | yes |
| 7 | `quote_received` | `finding_worker` | `POST /bookings/:id/quote/accept`. C | Pricing snapshot finalised, positions created, site visit fee credited, matching starts | yes |
| 8 | `quote_received` | `canceled` | `POST /bookings/:id/quote/decline`, or cancel, or quote expiry. C or S | Quote `declined` or `expired`; site visit fee `due` | yes |
| 9 | `finding_worker` | `assigned` | A winning accept for the last open position, or ops assignment. P or O | Assignment, position `filled`, gate code, other offers `taken`, pushes | yes |
| 10 | `finding_worker` | `unfilled` | Escalation rules (5.7). S | `unfilled_at`, forced offers withdrawn, push to customer, enters the dispatch queue | yes |
| 11 | `finding_worker` | `canceled` | Cancel. C, O or S | Free. All offers `withdrawn` | yes (**added**, see 4.4) |
| 12 | `unfilled` | `assigned` | Ops assignment, or a late accept of a manual offer. O or P | As row 9 | yes |
| 13 | `unfilled` | `finding_worker` | Customer retry, reschedule, or ops "Widen radius". C or O | `matching_started_at` reset, `current_round = 0`, `customer_retries` +1 (customer retry only) | yes (**added**, see 4.4) |
| 14 | `unfilled` | `canceled` | Cancel, or auto-cancel at slot + `unfilled_auto_cancel_minutes_after_slot`. C, O or S | Free. Reason `no_worker` for S | yes |
| 15 | `assigned` | `substitute_pending` | Partner call-off, or ops "Replace worker". P or O | Assignment `called_off` or `replaced`, position reopened, gate code revoked, substitute search | yes |
| 16 | `assigned` | `canceled` | Cancel. C or O | Fee per section 7; assignments `canceled`; gate codes revoked; partners notified | yes |
| 17 | `substitute_pending` | `assigned` | Substitute accepts, or ops assigns. P or O | New assignment with `is_substitute = true`, new gate code | yes |
| 18 | `substitute_pending` | `unfilled` | Substitute escalation (5.7). S | As row 10 | yes |
| 19 | `substitute_pending` | `canceled` | Cancel. C, O or S | Free (the miss is ours). Fee waived with reason `worker_called_off` | yes (**added**, see 4.4) |
| 20 | `assigned` | `on_the_way` | Worker taps On the way | Start code generated | reserved (M5) |
| 21 | `on_the_way` | `arrived` | Worker inside geofence | | reserved (M5) |
| 22 | `on_the_way` | `substitute_pending` | Worker late or drops. O or S | | reserved (M5) |
| 23 | `on_the_way` | `canceled` | Cancel. C or O | `fee_on_the_way_paise` applies | reserved (M5) |
| 24 | `arrived` | `in_progress` | Correct start code | | reserved (M5) |
| 25 | `in_progress` | `awaiting_payment` | Worker taps Job done | | reserved (M5) |
| 26 | `awaiting_payment` | `paid`, `disputed` | Payment webhook, problem report | | reserved (M5/M6) |
| 27 | `paid` | `completed`, `disputed` | Payout and rating, problem report | | reserved |
| 28 | `completed` | `disputed` | Inside the rework window | | reserved |
| 29 | `disputed` | `completed`, `refunded` | Rework done, refund approved | | reserved (M6) |

Anything else returns `409 INVALID_TRANSITION`. The `unfilled -> finding_worker` retry does not apply to `unfilled` bookings whose slot has already passed more than `unfilled_auto_cancel_minutes_after_slot` (they are auto-canceled).

### 4.4 Deltas to PRD section 8 and FLOWS.md

The M4 design adds three edges that the "free until a worker is assigned" and "Retry" requirements need, and the diagram did not show them: `finding_worker -> canceled`, `unfilled -> finding_worker`, `substitute_pending -> canceled`. FLOWS.md section 5 and PRD section 8 are updated in the same commit as this contract.

### 4.5 Parallel sub-states

Material bill and payout stay as in PRD section 8 and are **reserved**. They do not exist in M4. The site visit fee has its own small status on `quotes` (3.8).

## 5. Matching and offer rounds (API-BKG-03/04/05/06)

### 5.1 Candidate selection

Run per `(booking, trade)` for the trades that still have open positions. A partner is a **candidate** only if all of these hold, checked in SQL by `run_round` (and by `GET /admin/dispatch/bookings/:id/candidates`, which reuses the same query):

1. **Approved and verified:** `partner_profiles.status = 'approved'` and police verification valid (`police_status = 'passed'` and `police_verified_at` within 365 days, the M3 expiry rule). This is "only police-verified workers appear".
2. **Online:** `online = true`.
3. **Trade fit:** the position's `trade` is the partner's `trade` or is in `job_types`. A partner with `helper_only = true` fits only positions with `allow_helper_only = true`, whatever their `job_types` say ("not helper_only for trade jobs").
4. **Free at the slot:** (a) availability: the partner has no `partner_availability` rows, or has a row for the slot's weekday whose window contains the whole job on each day (job start and end both inside `[start_time, end_time]`; multi-day crew checks each day); (b) no overlapping assignment in status `assigned` or later within the job window, widened by `travel_buffer_minutes` on both sides. Accepting re-checks (b) inside `accept_offer`.
5. **Not already involved:** no assignment on this booking (any status), and no earlier `declined`, `expired` or `taken` offer for this `(booking, trade)`. Ops can override this with a manual offer.
6. **Distance:** `distance_km <= min(booking.radius_km, partner.service_radius_km)`.
   - Distance is the haversine distance from `bookings.lat/lng` to the partner's position: `last_lat/lng` if `last_location_at` is within `location_fresh_minutes`, otherwise `base_lat/lng`. A partner with neither is not a candidate.
   - If the booking has no coordinates (address and society both lack lat/lng), the radius filter is skipped, `distance_km` is null, and candidates are ranked without the distance term (its weight is redistributed to the other terms). The client should send coordinates on addresses; this is the fallback only.
7. **Rating placeholder:** `rating = coalesce(rating_avg, dispatch.default_rating)`. Nobody is excluded by rating in M4.

### 5.2 Ranking

`score = w.distance * (1 - distance_km / radius_used) + w.rating * ((rating - 3) / 2, clamped 0..1) + w.load * (1 - min(load_today, 4) / 4) + w.tier * tier_bonus`, with the weights from `dispatch.rank_weights` (they should sum to 1). `load_today` is the number of the partner's assignments on the job's IST date. `tier_bonus` is 1 for `skilled`, 0.5 for `standard`, 0 for `helper`. Ties break by lower `distance_km`, then `user_id`, so the order is deterministic.

**Tier label** (the dispatch screen's Skilled, Standard, Helper; open question 7): `helper` if `helper_only` or the position is a helper trade (`helper`, `party_helper`); otherwise `skilled` if `experience_years >= skilled_min_experience_years`; otherwise `standard`.

### 5.3 Rounds: parallel inside a round, sequential across rounds

- A **round** offers the job to the top `workers_per_round` candidates **at the same time** (parallel offers), per open trade. Each gets an `offers` row with `expires_at = now + offer_timeout_seconds`, a push, and a Realtime event (section 6).
- Rounds are **sequential**. The next round starts as soon as no `offered` row remains for the booking and trade (everyone declined or expired), without waiting. A decline that resolves the last live offer triggers the next round immediately in the same request; an expiry triggers it on the next timer pass (5.8).
- Each new round recomputes candidates and excludes everyone already contacted for that `(booking, trade)`. `current_round` increments. A round with zero new candidates sends nothing and counts as "exhausted" for escalation.
- For a crew or pack, trades run their rounds independently on the same clock. The first N accepts win for N open positions of a trade (5.5).
- Offers carry `payout_paise`, so a worker is never asked to decide without knowing the pay.

### 5.4 Offer payload and status rules

The `Offer` payload (10.2) is built from `offers.card`. It never contains the full address, coordinates, customer name or phone. After accept, `GET /partner/jobs/:assignmentId` returns the full job (address, customer first name, photos, voice note).

### 5.5 Race-safe accept (API-BKG-04)

`POST /partner/offers/:id/accept` calls `accept_offer(offer_id, partner_id)`. It runs in one transaction. The **booking row lock is the serialisation point**, so concurrent accepts for one job queue up and exactly the first valid one wins.

```
accept_offer(offer_id, partner_id):
  1. booking_id := (select booking_id from offers where id = offer_id and partner_id = partner_id)
       -- no row: OFFER_NOT_FOUND 404 (also when the offer belongs to someone else)
  2. lock: pg_advisory_xact_lock(hashtext(partner_id))         -- one accept per partner at a time
  3. select ... from bookings where id = booking_id for update   -- serialisation point
  4. select * from offers where id = offer_id for update
  5. if offer.status = 'accepted'  -> return the existing assignment (idempotent retry, 200)
     if offer.status = 'taken'     -> OFFER_TAKEN 409
     if offer.status = 'withdrawn' -> OFFER_WITHDRAWN 409
     if offer.status in ('declined','expired') -> OFFER_EXPIRED 409
  6. if offer.expires_at + grace < now()                         -- grace = offer_accept_grace_seconds
       -> update offer set status='expired', responded_at=now(); OFFER_EXPIRED 409
  7. partner checks: still approved and online (PARTNER_OFFLINE 409), no overlapping assignment
       within the slot +- travel_buffer (SLOT_CONFLICT 409)
  8. if booking.status not in ('finding_worker','substitute_pending','unfilled')
       -> update offer set status='withdrawn'; OFFER_WITHDRAWN 409     -- canceled or already assigned
  9. position := first row in booking_positions where booking_id and trade = offer.trade and status='open'
       order by seq limit 1 for update
     none -> update offer set status='taken', responded_at=now(); OFFER_TAKEN 409
 10. insert assignments (...assigned_via='offer', is_substitute = booking.status='substitute_pending',
       payout = position.payout); update position set status='filled', assignment_id;
     update offer set status='accepted', responded_at=now();
     bookings.positions_filled += 1
 11. if no open position of this trade remains:
       update offers set status='taken' where booking_id and trade and status='offered' and id <> offer_id
 12. issue gate code for the assignment (section 8)
 13. if positions_filled = positions_total: change_booking_status(... 'assigned') ; next_check_at := null
     else: stay in the current status; next_check_at := now()  (run another round for the open positions)
 14. return { assignment, booking_status }
```

Semantics clients can rely on:

- **First valid accept wins.** All other offers for the same position become `taken`; their holders get a Realtime update and see "taken by someone else". Ops-sent manual offers follow the same function, so an ops offer and an automated round cannot both win.
- **An expired offer cannot be accepted.** Expiry is judged in step 6 from `expires_at`, so correctness never depends on the timer runner. The 2-second grace absorbs network latency, and the timer runner only marks an offer `expired` when `expires_at + grace` has passed, so the two never disagree.
- **Retry-safe.** A repeated accept by the winner returns `200` with the same payload. A repeated accept by a loser returns the same error as the first attempt.
- **Two jobs at once:** the advisory lock in step 2 plus the overlap check in step 7 prevent one partner winning two overlapping jobs through simultaneous accepts.
- Decline is `update offers set status='declined', responded_at=now(), decline_reason=? where id=? and partner_id=? and status='offered'`. Zero rows updated returns the same errors as accept (`OFFER_EXPIRED`, `OFFER_TAKEN`, `OFFER_WITHDRAWN`), or `200` if it was already declined.

**Required test:** 10 concurrent accepts on 10 different offers of one position produce exactly one `200 accepted`, nine `OFFER_TAKEN`, one assignment row and one gate code.

### 5.6 Manual assign and offer by ops (API-BKG-06)

Allowed while the booking is `finding_worker`, `unfilled` or `substitute_pending`. Staff roles `super_admin` and `ops`.

- **Assign** (`assign_manual`): confirms without waiting. Checks: partner approved and police valid, trade fit including the `helper_only` rule, an open position of that trade exists. Unless `force = true`, it also checks online, availability and overlap, and returns `CANDIDATE_INELIGIBLE 409` with `details.reasons[]`. `force` skips only online, availability, overlap and radius (never approval, police or the helper_only rule) and is audited. Effects: the same as accept steps 10 to 13 with `assigned_via = 'manual'` and `assigned_by`; the partner's live offers on this booking become `withdrawn`; the partner is pushed `job.assigned`.
- **Offer**: inserts `kind = 'manual'` offers with `expires_at = now + manual_offer_timeout_seconds` (or the supplied `timeout_seconds`, clamped to 60..1800). It does not change the booking status and does not stop automated rounds. Manual offers are not counted in `workers_per_round` or `max_rounds`. Acceptance goes through `accept_offer`, so a manual accept in `unfilled` moves the booking to `assigned`.
- **Offer to top 3**: the server ranks candidates (5.2) and sends manual offers to the top `top_n_offer`, skipping partners that already have a live offer.
- **Widen radius**: sets `bookings.radius_km` to `widen_radius_km` (or the supplied value, which must be larger than the current one, else `RADIUS_INVALID 400`). In `unfilled` it also moves the booking to `finding_worker` and starts fresh rounds (transition 13, actor O).
- **Call customer**: the panel returns the customer's phone to staff; `POST .../call-log` records the outcome in `dispatch_actions`.

### 5.7 Escalation to the dispatch desk (API-BKG-05)

A `finding_worker` booking moves to `unfilled` (transition 10) when any of these is true and no accepted assignment completes it:

1. `current_round >= max_rounds` and no `offered` rows remain.
2. A round was exhausted (no new candidates) and no `offered` rows remain, with the booking at its maximum radius.
3. `now >= matching_started_at + escalate_after_minutes` (default 10 minutes). Live automated offers are `withdrawn` first.
4. `now >= scheduled_start` (the slot time arrived with the job still open).

A `substitute_pending` booking moves to `unfilled` (transition 18) when `now >= substitute_started_at + substitute_escalate_after_minutes` (default 30), or rule 4, or rule 2 after phase 2.

**Substitute rule** (PRD 10.3, reconciled): on entering `substitute_pending`, phase 1 runs automated rounds at the normal radius for `substitute_phase1_minutes` (15). At that point, if nobody accepted, phase 2 sets `radius_km = widen_radius_km` and keeps running rounds until the substitute escalation limit. If the call-off is **late** (`substitute_late`, within `substitute_late_calloff_minutes` of the slot, default 60), phase 1 is skipped: the radius is widened at once and the booking appears in the dispatch queue as Urgent immediately, while rounds still run. A known-substitute preference for recurring households is **reserved for M8**. The customer pays the regular rate only (no extra charge exists in M4).

On entering `unfilled`: `unfilled_at = now`, push `booking.unfilled` to the customer, and the booking appears in the dispatch queue (10.3). `next_check_at` becomes `scheduled_start + unfilled_auto_cancel_minutes_after_slot`, when the system cancels it as `no_worker` (transition 14).

### 5.8 How the timers run (decision)

**Choice: lazy evaluation for correctness, plus an in-process interval runner for liveness, plus an authenticated tick endpoint for sleeping hosts.** No new infrastructure.

1. **Correctness never needs a timer.** Every decision is made from timestamps inside a transaction: accept and decline check `expires_at` (5.5), cancel and assign check the status, queue and detail reads evaluate overdue state lazily. If the runner is down, the data is still right; only progress (the next round, escalation) is late.
2. **Lazy sweep on read.** `GET /bookings/:id`, `GET /bookings/:id/matching`, `GET /partner/offers`, `GET /partner/home` and `GET /admin/dispatch/queue` first call `processBooking(id)` for the bookings they touch when `next_check_at <= now()`. So whoever looks at the screen advances it.
3. **In-process runner.** `src/jobs/runner.ts` starts from `server.ts` when `JOBS_ENABLED=true` (default true; set false in tests and for secondary instances). Every `dispatch.tick_seconds` (5 s) it:
   - takes a Postgres advisory lock `pg_try_advisory_lock(40404)` so only one instance runs it at a time, and skips the tick if it does not get the lock;
   - calls `expire_offers(200)` (offers with `status = 'offered'` and `expires_at + grace < now()`);
   - selects up to 50 bookings with `next_check_at <= now()` and a status in `requested`, `finding_worker`, `substitute_pending`, `unfilled`, `quote_pending`, `quote_received`, using `for update skip locked`, and runs `processBooking(id)` for each in its own transaction;
   - deletes pending `booking_media` older than 24 hours.
4. **`processBooking(id)`** (idempotent, safe to run twice): by status,
   - `requested`: `start_matching`;
   - `finding_worker` or `substitute_pending`: evaluate the escalation rules (5.7), the substitute phase change, or, when no live offers remain, `run_round`; then set `next_check_at = min(earliest live offer expiry + grace, matching_started_at + escalate_after, phase boundary, scheduled_start)`;
   - `unfilled`: auto-cancel at slot + `unfilled_auto_cancel_minutes_after_slot`;
   - `quote_received`: expire at `quotes.valid_until` (cancel with reason `quote_expired`, fee due per 9.1);
   - `quote_pending`: no timer (ops-driven).
5. **Event-driven shortcuts.** `POST /bookings` calls `start_matching` and `run_round` right after commit (`setImmediate`), and a decline or an accept that leaves positions open calls `run_round` immediately. The runner is the safety net, not the main path.
6. **Sleeping hosts.** Staging runs on Render's free plan and sleeps after about 15 minutes idle, which kills the in-process runner. Production is `starter` (always on). So `POST /api/v1/internal/jobs/tick` (header `X-Job-Token` equal to env `JOBS_TOKEN`, otherwise `401`) runs one runner pass on demand and also wakes the service. For staging and as a backstop in prod, call it every minute from Supabase `pg_cron` with `pg_net` (`select cron.schedule('hearthly-tick', '* * * * *', $$ select net.http_post(url := '<api>/api/v1/internal/jobs/tick', headers := jsonb_build_object('x-job-token', '<token>')) $$)`, with the token kept in Supabase Vault), or from a Render Cron Job or a scheduled GitHub Action. Expiry latency is then at most 5 s plus the grace in normal operation and at most about 1 minute plus a cold start on a sleeping host.
7. **Why not the alternatives.** A queue such as BullMQ needs Redis, which is a new paid service for a 5-second timer. Pure `pg_cron` SQL cannot send FCM push and the finest `pg_cron` interval is 1 minute, too coarse for a 30-second offer. Postgres-only lazy evaluation alone leaves rounds stalled when nobody is looking. The combination above needs only what already exists (Render, Supabase, the API process).

Timer-related envs: `JOBS_ENABLED` (default true), `JOBS_TOKEN` (required in staging and prod, empty disables the endpoint). Both go in `.env.example` and `render.yaml`.

## 6. Realtime for partners and push fallback (PAR-HOME-02/03/08)

### 6.1 Channel and RLS

Partners subscribe with the Supabase client already holding their session (M1 `setSession`):

```ts
supabase
  .channel(`offers:${userId}`)
  .on('postgres_changes',
      { event: '*', schema: 'public', table: 'offers', filter: `partner_id=eq.${userId}` },
      (payload) => handleOffer(payload))
  .on('postgres_changes',
      { event: '*', schema: 'public', table: 'assignments', filter: `partner_id=eq.${userId}` },
      (payload) => handleAssignment(payload))
  .subscribe();
```

- Migration: `alter publication supabase_realtime add table public.offers, public.assignments, public.bookings;`.
- **RLS is what keeps one partner from seeing another's offers.** `offers` and `assignments` have `select` policies `partner_id = auth.uid()`, and Realtime evaluates RLS for each subscriber, so a partner receives only their own rows even if they remove the filter. The `filter` is for efficiency only.
- Because Realtime delivers the whole row, `offers` holds only partner-safe columns (3.5). `assignments` holds no address, phone or code. The full job is fetched from `GET /partner/jobs/:id`.

### 6.2 Payloads

`payload.new` is the row. Clients handle:

| Event | Meaning | Client action |
|---|---|---|
| `INSERT` on `offers` with `status = 'offered'` and `expires_at` in the future | New offer | Show the full-screen offer (P08). Render from `new.card`, `new.payout_paise`, `new.distance_km`, `new.expires_at`. Start the countdown from `new.expires_at` minus a server-time offset (see below) |
| `UPDATE` on `offers` to `taken` | Someone else accepted first | Show "taken by someone else" |
| `UPDATE` to `expired` | Timed out | Show "expired" |
| `UPDATE` to `withdrawn` | Booking canceled, rescheduled or assigned by ops | Close the offer; show "no longer available" |
| `INSERT` on `assignments` with `status = 'assigned'` | Assigned by ops or by an accepted offer | Refresh My jobs; open job detail |
| `UPDATE` on `assignments` to `canceled` or `replaced` | The customer canceled or ops replaced the worker | Refresh My jobs; show a toast |

Row shape for `offers` events: `{ id, booking_id, trade, partner_id, round, kind, status, offered_at, expires_at, responded_at, decline_reason, distance_km, payout_paise, card, created_at }`. The client estimates its clock offset once per connection from the `Date` response header (or `server_now` on any partner endpoint) and applies it to `expires_at`.

**Source of truth.** Realtime is a hint. On app start, on foreground, after every reconnect and after any error, the client calls `GET /partner/offers` and `GET /partner/jobs?tab=upcoming` and replaces local state. An offer that the API no longer returns as live is gone.

### 6.3 Customer realtime (optional)

A customer may subscribe to their own booking row to avoid polling the searching screen:

```ts
supabase.channel(`booking:${id}`).on('postgres_changes',
  { event: 'UPDATE', schema: 'public', table: 'bookings', filter: `id=eq.${id}` }, () => refetch());
```

Use the event only as a signal to call `GET /bookings/:id`. The fallback is polling `GET /bookings/:id/matching` every 3 seconds while the status is `requested`, `finding_worker`, `substitute_pending` or `unfilled`.

### 6.4 Push fallback

Every new offer also sends a push through the existing `sendToUser(partnerId, { title, body, data })` so a backgrounded or disconnected partner still sees it within the timeout. `data` (all values strings): `{ type: "offer.new", offer_id, booking_id, expires_at, deep_link: "hearthly://offers/<id>" }`. Tapping it opens the offer screen, which immediately calls `GET /partner/offers/:id` to get the true state (live, taken, expired, withdrawn). Push is best effort and never blocks the transaction (the lib already never throws). Delivery is dispatched after the transaction commits, once per offer. The push is not repeated for the same offer.

## 7. Cancellation (API-BKG-07, CUS-BKGS-03, PAR-HOME-06)

### 7.1 Who can cancel when, and what it costs

| Booking status | Customer | Ops (`super_admin`, `ops`) | System | Fee |
|---|---|---|---|---|
| `requested`, `quote_pending`, `quote_received`, `finding_worker`, `unfilled` | yes | yes | `unfilled` auto-cancel; quote expiry | Free |
| `assigned` | yes | yes (can waive) | no | `cancellation.fee_after_assignment_paise` ([FEE]), unless `free_cancel_hours_before_slot > 0` and the slot is farther than that |
| `substitute_pending` | yes | yes | yes | Free. `fee_status = 'waived'`, reason `worker_called_off` |
| `on_the_way` | yes | yes | no | `fee_on_the_way_paise` ([FEE]), **reserved (M5)** |
| `arrived` and later | no (`BOOKING_NOT_CANCELLABLE`); a problem goes to the dispute desk | yes, reserved | no | reserved |
| `canceled`, `refunded` | `BOOKING_NOT_CANCELLABLE` 409 | same | same | none |

`support` staff cannot cancel (PRD 10.4: reassigning and canceling is ops and admin). The partner cannot cancel a booking; the partner calls off (7.4).

### 7.2 Fee handling

- **Nothing is charged in M4.** The fee is recorded: `cancellations.fee_paise`, `fee_status = 'due'`, `worker_share_paise = fee * worker_share_pct / 100` (paid to the worker, PRD 9). Collection, refunds and the worker's credit are **M6** (`fee_status` goes to `collected`, `refunded`; `refund_status` leaves `not_applicable`).
- A fee is due only for the status at cancel time as in 7.1. Ops may pass `waive_fee: true` with a `waive_note`; this sets `fee_status = 'waived'` and is audited.
- A pending fee of an earlier cancellation is not blocking in M4 (open question 1).
- One fee per booking, however many workers (crew), open question 2.

### 7.3 Reasons

Customer reason codes (the cancel sheet): `plans_changed`, `booked_by_mistake`, `found_someone_else`, `worker_late`, `other` (with optional `note`, max 300). Ops codes: `customer_request`, `duplicate`, `unserviceable`, `fraud`, `other`. System codes: `no_worker`, `quote_expired`, `quote_declined`.

### 7.4 Effects of a cancel (one transaction, `cancel_booking`)

Status event and `cancellations` row; open positions `canceled`; live assignments `canceled` (`canceled_at`); gate codes revoked; live offers `withdrawn`; pack slot released if `pack_slot_released = false`; quote `canceled` or settled (9.1). After commit: push to the customer (when ops or system canceled), push `job.canceled` to each assigned partner (with the fee share when it applies), and an audit row when the actor is ops or system. A cancel racing an accept is safe: both lock the booking row first (3.12), so either the accept wins and the booking is then canceled with the fee, or the cancel wins and the accept returns `OFFER_WITHDRAWN`.

### 7.5 Partner call-off and re-matching (PAR-HOME-06)

`POST /partner/jobs/:assignmentId/call-off { reason, note? }` is allowed while the assignment is `assigned` (M4). Late call-offs from `on_the_way` are reserved for M5. It runs `call_off`:

1. Assignment `called_off` (`called_off_at`, `call_off_reason`, `call_off_note`, `call_off_late` when `scheduled_start - now < substitute_late_calloff_minutes`).
2. Position back to `open`; `positions_filled` decremented; the gate code for that assignment is revoked.
3. Booking to `substitute_pending` (transition 15), `substitute_started_at = now`, `substitute_late` set. Other workers on a crew stay assigned.
4. The called-off partner is excluded from this booking's matching (5.1 rule 5).
5. Matching restarts as substitute rounds (`offers.kind = 'substitute'`) following the substitute rule in 5.7. The customer gets `booking.substitute_pending`; ops see the booking in the queue (reason `substitute_pending`, or `late_calloff`).
6. The partner sees the "sent" state in the response and "substitute found" later through `GET /partner/jobs/:id` (`call_off.state`).

The reasons mirror the Hindi screen: `sick` (बीमार), `family_emergency` (घर पर ज़रूरी काम), `travel_problem` (रास्ते में दिक्कत), `other` (दूसरा). The app shows the static warning that repeated last-minute call-offs can reduce jobs. M4 stores the data; any automatic penalty is an open question (21 in the PRD list).

## 8. Gate code issuance (API-BKG-09, CUS-BOOK-07)

- **Format:** 4 numeric digits (`gate_code.length`, default 4), generated with a cryptographic random source in the API-called SQL function and zero-padded. `0000`, repeated digits (`1111`) and the runs `1234` and `4321` are re-rolled. Uniqueness is not required; the code is bound to one assignment.
- **When:** at assignment, inside the same transaction as the accept, the manual assign or the substitute fill (5.5 step 12). One code per assignment: a crew gets a code per worker; a substitute gets a new code and the old one is revoked.
- **Who sees it:**
  - The customer, in `Booking.gate.code`, only while the booking is `assigned` or later and the code is not revoked or expired. The customer approves the worker at the gate (their `gate_approval` mode is on the address).
  - The assigned partner, in `JobDetail.gate`, after accept.
  - Admin, in the dispatch panel.
  - Not in offers, not in push bodies (lock screens), not in Realtime payloads.
- **Expiry:** `expires_at = scheduled_end + expiry_grace_minutes` (default 120). It is revoked on cancel, call-off or replacement. The customer and partner endpoints return `code: null` once it is revoked or expired.
- **Sharing:** after assignment the API calls the `whatsapp` provider adapter (a new stub in `src/providers`, `sendGatePass({ to, code, society, slot })`). It sends to the customer when `profiles.whatsapp_opt_in` is true, and to the gate desk number when the society has an RWA contact and the address's `gate_approval` is not `no_gate`. In stub mode it only logs and records `shared_at` and `shared_channels`. Real WhatsApp templates are outside M4 (VENDORS.md). The partner always gets the code in-app.
- The 4-digit **start code** (customer shows it, worker types it) is a different code, generated in M5 (`bookings.start_code`, reserved).

## 9. Lifecycles: quote, crew, pack, cook by time

### 9.1 Painter quote (API-BKG-08, CUS-QUOTE-01..03)

```
Customer submits the request           (booking: requested -> quote_pending, quote: requested)
  -> ops books the site visit          (quote: visit_scheduled, site_visit_at, visit_partner_id)
  -> painter or ops enters the quote   (booking: quote_pending -> quote_received, quote: quoted)
  -> customer accepts                  (quote: accepted; booking: quote_received -> finding_worker)
     or declines / lets it expire      (quote: declined or expired; booking: canceled)
```

- **Request:** `POST /bookings` with `mode: "quote"` (category must list `quote` in `booking_modes`). No schedule; instead `quote.preferred_visit_days`. The site visit fee comes from `settings.quote.site_visit_fee_paise` (sample 9900) and is frozen on the quote. The response shows `price.site_visit_fee_paise`, `price.total_paise = null` and a copy line "credited to the job if you book".
- **Nothing is charged** now. The site visit fee is `due`. It becomes `credited` if the customer accepts the quote (it reduces the job total) and stays `due` if the customer declines after the quote arrived. If the booking is canceled before a visit was scheduled it becomes `waived`; canceled after `visit_scheduled` it stays `due`. Collection is M6.
- **Quote entered (M4):** by ops in the admin console, `POST /admin/quotes/:bookingId/submit { quoted_price_paise, worker_payout_paise, earliest_start_date?, valid_days?, note? }`. `worker_payout_paise` must be at most the quoted price (`PAYOUT_EXCEEDS_PRICE`, same code as M2). The painter submitting from the partner app is reserved for M5 and will call the same service function. The site visit itself is arranged outside the offer flow in M4; `visit_partner_id` records who was sent.
- **Quote received card (CUS-QUOTE-03):** the booking shows `quote.status = 'quoted'`, `quote.quoted_price_paise`, `valid_until`, the painter's `note` and the final-total preview below.
- **Accept:** `POST /bookings/:id/quote/accept { start_date, start_hour? }`. Validates the quote is `quoted` and not expired (`QUOTE_EXPIRED`), the date is within the booking window and on or after `earliest_start_date`, and `start_hour` (default `booking.slot_first_hour`) is within slot hours. The transaction then freezes the final pricing: `subtotal_paise = quoted_price_paise`, a single booking item "Painting (quoted)", `convenience_fee_paise` from `settings.pricing`, `site_visit_credit_paise = site_visit_fee_paise`, `total_paise = max(0, subtotal + fee - credit)`, `surge_pct = 0` (quotes are not surged). One position (`trade = 'painter'`, payout = `worker_payout_paise`). Status moves to `finding_worker` and matching runs like any other booking (the customer pays the quote only after the job, M6).
- **Decline:** `POST /bookings/:id/quote/decline { reason? }` cancels with reason `quote_declined`.
- **Expiry:** at `valid_until` (default `quote.valid_days` = 7) the runner cancels the booking with reason `quote_expired`.
- Reschedule of an accepted quote job follows the normal reschedule rule (10.1).

### 9.2 Mason and helpers for a day (CUS-CREW-01..04)

- **Request:** `POST /bookings` with `mode: "crew_day"`, `category_slug: "mason"` (any category whose `booking_modes` has `crew_day`), `crew: { skilled, helpers, days }`, `schedule: { type: "slot", start }` where `start` is a date at the crew start hour, `material`, optional `notes` and `media_ids`. Validation: at least one worker in total, at most 20 per role, `skilled >= 1` when the category requires a skilled role (the mason screen requires at least 1 mason: `skilled >= 1` is enforced for category `mason`), `days` between 1 and `crew_max_days`. The mockup UI offers one full day; the API accepts more.
- **Price:** `calculateQuote` with `mode: "crew_day"` at `scheduled_start`: skilled day rate plus helper day rate times headcount times days, surged, plus the convenience fee. Material is not priced: `material_choice = worker_buys_at_cost` means the mistri buys it, the bill photo is approved in the app (M5) and it is paid at cost with no markup; `customer_provides` means the customer has it ready. The sample total shown is "Rs 900 + 2 x Rs 600 per day" computed from the live rate cards, not constants.
- **Positions:** `skilled` positions with `trade = 'mason'`, `helpers` positions with `trade = 'helper'`, each with that day payout x days. Offers go out per trade (5.3).
- **Schedule:** `scheduled_start` is the first day at `crew_start_hour` IST; `scheduled_end` is the last day at start + 8 hours (a "full day"). Availability of each day is checked for multi-day jobs.
- **Fill policy (open question 5, default `wait_for_all`):** the booking becomes `assigned` only when every position is filled. While some are filled and some open, status stays `finding_worker`. The customer sees `crew_progress` (for example "1 mason and 1 of 2 helpers found"). On escalation the booking goes to `unfilled` with `missing: [{ trade, count }]` shown in the dispatch queue ("1 helper still missing"). Workers already assigned to a partially filled crew keep their assignment (and gate code) while ops fills the rest. If a customer cancels after some workers are assigned, the single [FEE] applies.

### 9.3 Festival packs (CUS-FEST-01..03) and the slot `remaining` decrement

- **List and detail:** `GET /packs` (M2) gains the fields below, and a new `GET /packs/:slug` returns one pack.

```ts
Pack = { ...M2 Pack,
  surge: { pct: number, label: I18n } | null,   // highest active surge across the pack's items today
  price_with_surge_paise: number,                // price_paise with that surge applied (rounded half up)
  slots: [{ date: "YYYY-MM-DD", remaining: number, sold_out: boolean }] }   // next 7 days
```

  `remaining = max(0, daily_capacity - pack_slot_usage.booked)` for the date (a missing usage row means `booked = 0`). Sold-out dates are disabled in the UI. `GET /packs/:slug` returns `PACK_NOT_FOUND` 404 when absent or out of season.
- **Surge display (CUS-FEST-03):** the displayed price is `price_with_surge_paise`. The surge for a pack is the highest `pct` among `selectSurge(rule, item)` for each pack item at the slot start (service rule over category rule, as in M2). The surge applies to the pack price as a whole. The booking snapshot freezes that pct (`surge_pct`, `surge_label`). For the date list, `price_with_surge_paise` uses the surge active now; the exact price for the chosen slot comes from `POST /bookings/preview`.
- **Booking:** `POST /bookings` with `mode: "pack"`, `pack_slug`, `schedule: { type: "slot", start }` (any slot hour on a date with `remaining > 0`; ASAP is not offered for packs). Items: one `booking_items` row of `unit = 'pack'` (amount = surged pack price) plus one row per pack item with `included_in_pack = true` and amount 0. Positions: one per distinct item category (the Diwali sample has a house_help worker and an electrician), `payout_paise` = sum of that category's items' surged worker payouts, capped so the sum of position payouts never exceeds the pack price. The convenience fee applies as in other bookings (open question 3). The standard schedule, review and confirm steps are the normal ones.
- **Race-safe decrement (`take_pack_slot`), inside `create_booking`'s transaction:**

```sql
insert into pack_slot_usage (pack_id, slot_date, booked) values ($1, $2, 0) on conflict do nothing;
update pack_slot_usage u set booked = booked + 1
 where u.pack_id = $1 and u.slot_date = $2
   and u.booked < (select daily_capacity from packs where id = $1 and active)
 returning booked;                       -- zero rows: PACK_SOLD_OUT 409, nothing else is written
```

  The conditional `update` takes the row lock, so two customers racing for the last unit serialise and exactly one gets `returning`. The slot date must lie within `[packs.starts_at, packs.ends_at)` (IST). The slot is released by `release_pack_slot` on cancel (any actor), on system auto-cancel, and moved on reschedule (release the old date and take the new one in one transaction, locking the two usage rows in date order). It is guarded by `bookings.pack_slot_released` so a double cancel never over-releases.
- **Required test:** with `daily_capacity = 1`, two simultaneous `POST /bookings` for the same date return one `201` and one `409 PACK_SOLD_OUT`, and `remaining` is 0 afterwards.

### 9.4 Cook by time (CUS-BOOK-06)

`mode: "by_time"` for a service with `unit = 'hour'` (cook, house help, party helper, electrician per-hour). `hours` is 1 to 4 for the cook screen (the service's own `min_qty`/`max_qty` apply on top, in 0.5 steps). `preferences` (cook only, all optional): `{ vegetarian_kitchen: boolean, female_cook: boolean, no_onion_garlic: boolean, cuisine?: "north_indian" | "south_indian" | "mixed" }`. They are stored on the booking and shown to the partner after accept; `female_cook` is a hard filter on candidates only when a `gender` is available on the partner (not collected in M1), so in M4 it is stored and shown to ops but **not enforced** (open question 8).

Frequency: M4 books **one visit** (`frequency: "once"`, the default). The Daily, Weekdays and Pick days choices are shown in the app, with the price estimate from `POST /bookings/preview` (`recurring_estimate`), but creating a recurring plan needs M8 and AutoPay needs M6, so `POST /bookings` with any other frequency returns `409 FREQUENCY_NOT_AVAILABLE`. The mobile app should disable "Confirm" for those choices with a "coming soon" note, or create a single visit when the customer picks "Once".

## 10. Endpoints

Shared types used below (TypeScript-like). `I18n = { en: string; hi: string }`. Dates are ISO strings unless named `date`.

```ts
type BookingMode = "fixed" | "by_time" | "crew_day" | "quote" | "pack";
type BookingStatus = "requested" | "quote_pending" | "quote_received" | "finding_worker" | "unfilled"
  | "assigned" | "substitute_pending" | "canceled"
  | "on_the_way" | "arrived" | "in_progress" | "awaiting_payment" | "paid" | "completed" | "disputed" | "refunded"; // last 8: reserved
type GateApproval = "gate_app" | "call_me" | "guard_desk" | "no_gate";   // from the address (M1)

interface BookingPrice {                     // the frozen snapshot, same line shape as /pricing/quote
  line_items: { service_id: string | null; name: I18n; qty: number; unit: "item"|"hour"|"day"|"visit"|"pack";
                unit_price_paise: number; amount_paise: number; included_in_pack?: boolean }[];
  subtotal_paise: number | null;             // null for a quote until it is accepted
  surge: { pct: number; label: I18n } | null;
  convenience_fee_paise: number;
  site_visit_fee_paise: number;              // quote only, else 0
  site_visit_credit_paise: number;           // quote only, set on accept
  total_paise: number | null;
  currency: "INR"; priced_at: string | null;
}

interface BookingSummary {                   // list row
  id: string; ref: string; mode: BookingMode; status: BookingStatus; status_label: I18n;
  category: { slug: string; name: I18n; icon: string };
  title: I18n;                               // "Ceiling fan install, 2 items" built from the items
  schedule: { asap: boolean; start: string; end: string } | null;   // null for a quote not yet accepted
  total_paise: number | null;
  worker: { name: string; trade: string } | null;                   // first assigned worker, null if none
  positions: { needed: number; filled: number };
  created_at: string;
}

interface Booking extends BookingSummary {   // detail
  address: { label: string; society_name: string | null; tower: string | null; flat_no: string | null;
             house_no: string | null; area: string; city: string; gate_approval: GateApproval };
  price: BookingPrice;
  material_choice: "customer_provides" | "worker_buys_at_cost" | null;
  notes: string | null;
  preferences: CookPreferences | null;
  crew: { skilled: number; helpers: number; days: number; skilled_day_rate_paise: number; helper_day_rate_paise: number } | null;
  crew_progress: { trade: string; label: I18n; needed: number; filled: number }[] | null;   // crew and pack
  pack: { slug: string; name: I18n } | null;
  media: { id: string; kind: "photo" | "voice"; url: string; duration_s: number | null }[];  // signed URLs, ttl 15 min
  assignments: { id: string; status: string; is_substitute: boolean;
                 worker: { name: string; trade: string; rating: number | null } }[];          // live ones only
  gate: { approval: GateApproval; code: string | null; code_expires_at: string | null; note: I18n };
  matching: MatchingState | null;            // while requested, finding_worker, substitute_pending or unfilled
  quote: CustomerQuote | null;
  cancellation: { by: "customer" | "admin" | "system"; reason_code: string; fee_paise: number;
                  fee_status: "none" | "due" | "waived"; canceled_at: string } | null;
  cancel_policy: CancelPolicy | null;        // null when it cannot be canceled
  can: { cancel: boolean; reschedule: boolean; retry: boolean; accept_quote: boolean };
  rework_guarantee: { until: string | null; state: "n/a" | "active" | "expired" };   // "n/a" in M4
  timeline: { status: BookingStatus; at: string; label: I18n }[];                  // from booking_status_events
  updated_at: string;
}

interface MatchingState {
  status: BookingStatus; phase: "searching" | "substitute" | "escalated";
  round: number; offers_out: number;         // live offers (counts only, no partner identities)
  started_at: string | null; escalate_at: string | null;
  ops_still_trying: boolean;                 // unfilled: ops can still assign
  auto_cancel_at: string | null;             // unfilled: the system cancel time
  server_now: string;
}

interface CancelPolicy { free: boolean; fee_paise: number; fee_label: "free" | "[FEE]";
                         reasons: { code: string; label: I18n }[]; message: I18n }

interface CustomerQuote {
  status: "requested" | "visit_scheduled" | "quoted" | "accepted" | "declined" | "expired" | "canceled";
  scope: string; approx_sq_ft: number | null; needs_putty: boolean; paint_buyer: "customer" | "painter_at_cost" | null;
  preferred_visit_days: string[]; site_visit_at: string | null;
  site_visit_fee_paise: number; site_visit_fee_status: "due" | "credited" | "waived";
  quoted_price_paise: number | null; valid_until: string | null; earliest_start_date: string | null; note: I18n | null;
  final_total_preview_paise: number | null;  // quoted + convenience fee - site visit credit, shown on the card
}

interface CookPreferences { vegetarian_kitchen?: boolean; female_cook?: boolean; no_onion_garlic?: boolean;
                            cuisine?: "north_indian" | "south_indian" | "mixed" }
```

Customer-facing `status_label` values (the pills in the mockup): `requested` "Booking received", `quote_pending` "Quote requested", `quote_received` "Quote ready", `finding_worker` "Finding worker", `unfilled` "Finding worker" (the screen shows No worker found), `assigned` "Assigned", `substitute_pending` "Finding substitute", `canceled` "Canceled". Hindi values come from the API.

### 10.1 Customer endpoints (auth, role customer)

#### Slots and price preview (CUS-BOOK-02/03, CUS-FEST-02/03)

`GET /bookings/slots?category_slug=&mode=&from=YYYY-MM-DD&days=7&duration_hours=&pack_slug=`

- `days` 1 to 14 (default 7); `from` defaults to today and may not precede it. `pack_slug` is required for `mode=pack`. Errors: `CATEGORY_NOT_FOUND`, `PACK_NOT_FOUND`, `MODE_NOT_SUPPORTED`.
- `200`:
```ts
{ timezone: "Asia/Kolkata", server_now: string,
  asap: { available: boolean; eta_minutes: number; reason?: "outside_hours" | "full" },   // not offered for pack/crew/quote
  busy_hint: I18n | null,                       // "Workers here are busiest 9 to 11 AM..." from booking.busy_hours
  days: { date: string; available: boolean;     // false when every slot is unavailable (fully booked day)
          remaining?: number;                   // packs only
          slots: { start: string; label: string;                  // label "10:00" IST
                   period: "morning" | "afternoon" | "evening";   // 8-11, 12-15, 16-18
                   available: boolean; reason?: "past" | "too_soon" | "full"; busy: boolean }[] }[] }
```
- Rules: a slot is `too_soon` when it starts less than `min_lead_minutes` ahead, `past` when over, `full` when bookings of that category in that hour reach `slot_capacity_per_hour` (or, for packs, the day's `remaining` is 0). Crew returns one slot per day at `crew_start_hour`. Quote returns days with an empty `slots` array (the customer picks preferred visit days). ASAP is `available` only when `now + asap_window_minutes` falls within slot hours.

`POST /bookings/preview` takes the same body as `POST /bookings` (without `media_ids`). It validates everything and writes nothing.
- `200`:
```ts
{ schedule: { asap: boolean; start: string | null; end: string | null };
  price: BookingPrice;                          // exactly what would be frozen, surge for that slot included
  gate: { approval: GateApproval; note: I18n }, // CUS-BOOK-07: the gate approval info for the review screen
  payment: { timing: "after_job"; charged_now_paise: 0 },
  cancellation: { free_until: "assignment"; fee_after_assignment_paise: number },   // the [FEE] line
  recurring_estimate: { frequency: string; visits_per_month: number; monthly_estimate_paise: number; autopay_required: boolean } | null,
  pack: { remaining: number } | null,
  warnings: { code: "NO_COORDINATES" | "SURGE_APPLIES" | "BUSY_HOUR"; message: I18n }[] }
```
- `recurring_estimate` is returned for by_time bookings when `frequency` is `daily` (30 visits), `weekdays` (22) or `pick_days` (`pick_days.length * 4`) so the cook screen can show "daily = Rs 10,800 per month" (rate x hours x visits). Preview accepts those frequencies; create does not (9.4).
- Errors: those of create, minus idempotency and media.

#### Media (CUS-BOOK-01, CUS-QUOTE-01, CUS-CREW-02)

| Endpoint | Body | Result |
|---|---|---|
| `POST /bookings/media/upload-url` | `{ kind: "photo" \| "voice", mime, size_bytes, duration_s? }` | `201 { id, path, signed_url, token }`. Upload with `supabase.storage.from('booking-media').uploadToSignedUrl(path, token, file)`. Creates a `pending` `booking_media` row. Errors: `MEDIA_TYPE_INVALID` 400, `MEDIA_LIMIT_EXCEEDED` 400 (size, voice length over `max_voice_seconds`, or more than `max_photos` pending photos) |
| `DELETE /bookings/media/:id` | – | `204`. Only while `pending` and owned. `MEDIA_NOT_FOUND` 404 |

#### Create a booking (API-BKG-01)

`POST /bookings` with header `Idempotency-Key: <uuid>`.

```ts
type CreateBooking = {
  mode: BookingMode;
  address_id: string;
  category_slug?: string;                       // required except for mode "pack"
  schedule?: { type: "asap" } | { type: "slot"; start: string };   // required except for "quote"; "start" must be a slot start from /bookings/slots
  material?: "customer_provides" | "worker_buys_at_cost";           // required for fixed, crew_day and quote; ignored for by_time and pack
  notes?: string;                               // max 1000
  media_ids?: string[];                         // pending uploads owned by the caller; max 5 photos and 1 voice note
  expected_total_paise?: number;                // optional price guard; a mismatch gives PRICE_CHANGED
  // fixed
  items?: { service_id: string; qty: number }[];
  // by_time
  service_id?: string; hours?: number; frequency?: "once" | "daily" | "weekdays" | "pick_days"; pick_days?: number[];
  preferences?: CookPreferences;
  // crew_day
  crew?: { skilled: number; helpers: number; days: number };
  // pack
  pack_slug?: string;
  // quote
  quote?: { scope: "one_wall" | "one_room" | "full_flat_2bhk" | "other"; description?: string; approx_sq_ft?: number;
            needs_putty?: boolean; paint_buyer?: "customer" | "painter_at_cost"; preferred_visit_days: string[] };
};
```

- `201 { data: Booking }` with `status: "requested"` (`"quote_pending"` for a quote), the full `price` breakdown (items, surge, convenience fee, total), and `matching` set. Matching starts immediately after the commit; the first `GET /bookings/:id` normally shows `finding_worker`. A replay returns `200` with the same booking.
- Steps, all inside `create_booking`: validate the address belongs to the caller; price with `calculateQuote` at the slot time; check `max_open_bookings_per_customer`; check the slot (capacity under an advisory lock keyed by category and hour; packs via `take_pack_slot`); insert the booking, items, positions, crew request or quote; attach media; write the status event(s).
- Validation notes: an ASAP slot is `now + asap_window_minutes`; `hours` is a multiple of 0.5 within the service range; fixed items follow `/pricing/quote`; a `quote` needs `preferred_visit_days` within the booking window and at most `quote.max_preferred_days`.
- Errors: `VALIDATION_FAILED`, `ADDRESS_NOT_FOUND` 404, `CATEGORY_NOT_FOUND` 404, `SERVICE_NOT_FOUND` 404, `PACK_NOT_FOUND` 404, `MODE_NOT_SUPPORTED` 400, `QTY_OUT_OF_RANGE` 400, `SLOT_UNAVAILABLE` 409 (`details.reason`: `past`, `too_soon`, `full`, `out_of_window`), `PACK_SOLD_OUT` 409, `PRICE_CHANGED` 409 (`details.price: BookingPrice`), `FREQUENCY_NOT_AVAILABLE` 409, `TOO_MANY_OPEN_BOOKINGS` 409, `MEDIA_NOT_FOUND` 404, `MEDIA_LIMIT_EXCEEDED` 400, `IDEMPOTENCY_CONFLICT` 409.

#### Bookings tab and detail (CUS-BKGS-01/02)

| Endpoint | Result |
|---|---|
| `GET /bookings?tab=upcoming\|regular\|past&page=&page_size=` | Paged `BookingSummary`. `upcoming`: every non-terminal status, ordered by `scheduled_start` ascending (quotes without a schedule by `created_at` descending, last). `regular`: **always empty** in M4 (`{ items: [], total: 0 }`), filled by M8. `past`: terminal statuses (`canceled` in M4; `completed`, `refunded`, `disputed` once they exist), ordered by `updated_at` descending |
| `GET /bookings/:id` | `Booking`. Evaluates overdue matching lazily first (5.8). `BOOKING_NOT_FOUND` 404 for an unknown id or someone else's booking |
| `GET /bookings/:id/matching` | `MatchingState`. Light endpoint for the searching screen (poll every 3 s). Also lazily advances the booking |

Empty states are the client's job (`total = 0`). The past detail's "rework guarantee" block comes from `rework_guarantee` (`n/a` until M5 fills `rework_guarantee_until`).

#### Finding a worker and no worker found (CUS-BOOK-04/05)

The searching screen reads `GET /bookings/:id/matching` (or the Realtime hint) until `status` is `assigned` (go to the tracking screen; in M4 this is the booking detail with the worker, the gate code and the "gate" note), or `unfilled` (No worker found). In `unfilled` the three actions are:

| Action | Endpoint |
|---|---|
| Retry | `POST /bookings/:id/retry` (transition 13, actor customer). `200 Booking` with `status = finding_worker`. Errors: `RETRY_LIMIT_REACHED` 409 (over `max_customer_retries`), `BOOKING_NOT_EDITABLE` 409 (not unfilled, or the slot already passed) |
| Change time | `PATCH /bookings/:id/schedule` below (an `unfilled` booking returns to `finding_worker`) |
| Contact support | Client-side (the M7 support module). Include `ref` in the contact |

#### Reschedule (CUS-BKGS-04)

`PATCH /bookings/:id/schedule`, body `{ schedule: { type: "asap" } | { type: "slot"; start: string }, expected_total_paise?: number, preferred_visit_days?: string[] }`.

- Allowed only **before assignment**: statuses `requested`, `finding_worker`, `unfilled`, `quote_received` (accepted quotes use `start_date` in the accept call instead). Otherwise `BOOKING_NOT_EDITABLE` 409. Quote bookings in `quote_pending` can change `preferred_visit_days` only.
- It re-validates the slot like create. The booking is **re-priced at the new slot time** because surge is time-based. If the total changes and `expected_total_paise` does not equal the new total, `409 PRICE_CHANGED` returns `details.price` and nothing changes; the customer confirms and the client resends with the new `expected_total_paise`. A reschedule with no price change succeeds without it.
- Effects (`reschedule_booking`): live offers `withdrawn`; slot, price snapshot and `rate_card_versions` replaced (the previous values go into the status event `meta`); pack slot moved atomically (9.3); matching restarts from round 0 (`finding_worker`, transition 13 when it was `unfilled`). The event reason is `rescheduled`.
- `200 Booking`.

#### Cancel (CUS-BKGS-03)

| Endpoint | Result |
|---|---|
| `GET /bookings/:id/cancel-policy` | `CancelPolicy`: `free` and the fee for the booking's current status (7.1). The cancel sheet uses `free` to show "Free cancel" or the [FEE] line with Keep booking as the primary action. `BOOKING_NOT_CANCELLABLE` 409 if it cannot be canceled |
| `POST /bookings/:id/cancel` body `{ reason_code, note? }` | `200 Booking` with `status = canceled` and `cancellation`. `reason_code` is one of the customer reasons (7.3). Errors: `BOOKING_NOT_CANCELLABLE` 409, `VALIDATION_FAILED` |

The cancel call is idempotent: canceling an already canceled booking returns `200` with the same booking.

#### Quote actions (CUS-QUOTE-02/03)

| Endpoint | Body | Result |
|---|---|---|
| `POST /bookings/:id/quote/accept` | `{ start_date: "YYYY-MM-DD", start_hour?: number }` | `200 Booking` with `status = finding_worker` and the final `price`. Errors: `QUOTE_NOT_READY` 409 (not `quoted`), `QUOTE_EXPIRED` 409, `SLOT_UNAVAILABLE` 409, `VALIDATION_FAILED` |
| `POST /bookings/:id/quote/decline` | `{ reason?: string }` | `200 Booking` with `status = canceled` (reason `quote_declined`) |

#### Packs (CUS-FEST-01)

`GET /packs` and `GET /packs/:slug` are described in 9.3. Both stay public (auth optional).

### 10.2 Partner endpoints (auth, role partner)

All of these except `GET /partner/home` and the availability, location and online endpoints require `partner_profiles.status = 'approved'`; otherwise `PARTNER_NOT_APPROVED` 403 (the M1 code).

```ts
interface Offer {
  id: string; status: "offered" | "accepted" | "declined" | "expired" | "taken" | "withdrawn";
  kind: "auto" | "manual" | "substitute"; round: number;
  server_now: string; offered_at: string; expires_at: string; seconds_left: number;
  trade: string; trade_label: I18n;
  title: I18n;                                 // "Ceiling fan fitting, 2 fans"
  payout_paise: number;                        // "you will get"
  distance_km: number | null;
  slot: { start: string; end: string; asap: boolean; days: number };
  location: { society_name: string | null; tower: string | null; area: string };   // no flat, street or coordinates
  items: { name: I18n; qty: number; unit: string }[];
  material_choice: "customer_provides" | "worker_buys_at_cost" | null;
  has_photos: boolean; has_voice: boolean;
  is_substitute: boolean;
  listen: { locale: "hi"; key: "partner_offer_intro" };   // ListenButton clip in the audio bucket (M1)
}

interface JobSummary {                         // My jobs row
  assignment_id: string; booking_id: string; ref: string; status: string;  // assignment status
  outcome: "upcoming" | "done" | "canceled" | "called_off" | "replaced";
  title: I18n; trade_label: I18n; payout_paise: number;
  slot: { start: string; end: string; asap: boolean };
  location: { society_name: string | null; tower: string | null; area: string };
}

interface JobDetail extends JobSummary {       // after accept only
  customer: { first_name: string };
  address: { society_name: string | null; tower: string | null; flat_no: string | null; house_no: string | null;
             street: string | null; area: string; city: string; pincode: string; landmark: string | null;
             lat: number | null; lng: number | null; gate_approval: GateApproval };
  items: { name: I18n; qty: number; unit: string }[];
  material_choice: string | null; notes: string | null; preferences: CookPreferences | null;
  media: { id: string; kind: "photo" | "voice"; url: string; duration_s: number | null }[];   // signed, 15 min
  gate: { code: string | null; code_expires_at: string | null; approval: GateApproval };
  is_substitute: boolean;
  call_off: { state: "none" | "searching" | "substitute_found"; reason?: string; at?: string };
  can: { call_off: boolean };
}
```

| Endpoint | Result and rules | Req |
|---|---|---|
| `GET /partner/home` | `{ partner: { online, radius_km, trade, tier: "helper" \| "trade", job_types: string[], approved: boolean }, today: { date, earnings_paise: number, jobs_count: number }, offers: Offer[], next_job: JobSummary \| null, availability_configured: boolean, location_needed: boolean, server_now }`. `offers` are the live ones (`offered`, not expired), soonest expiry first. `today.earnings_paise` is `0` until M5/M6 produce completed jobs. Lazily processes the partner's due offers | PAR-HOME-01 |
| `GET /partner/offers` | `{ items: Offer[], server_now }`, live offers only | PAR-HOME-02/08 |
| `GET /partner/offers/:id` | `Offer` in any status of the caller's own offers (so a tapped push can show live, taken, expired or withdrawn). `OFFER_NOT_FOUND` 404 | PAR-HOME-02/03 |
| `POST /partner/offers/:id/accept` | `200 { job: JobDetail, booking_status: BookingStatus, server_now: string }`. Race-safe (5.5). Errors: `OFFER_NOT_FOUND` 404, `OFFER_EXPIRED` 409, `OFFER_TAKEN` 409, `OFFER_WITHDRAWN` 409, `PARTNER_OFFLINE` 409, `SLOT_CONFLICT` 409, `PARTNER_NOT_APPROVED` 403 | PAR-HOME-02/03/04 |
| `POST /partner/offers/:id/decline` | Body `{ reason?: string }` (max 100). `200 { server_now }` (was 204; the app's countdown clock needs `server_now` on every offer response). Same errors except `SLOT_CONFLICT` and `PARTNER_OFFLINE`. An already declined offer returns `200` again | PAR-HOME-01/02 |
| `GET /partner/jobs?tab=upcoming\|done&page=&page_size=` | Paged `JobSummary`. `upcoming`: assignment status `assigned` and the reserved on-the-way states, by slot start ascending. `done`: `done`, `canceled`, `called_off`, `replaced`, by most recent first (`outcome` tells them apart; in M4 nothing is `done` yet, so the tab holds canceled and called-off jobs) | PAR-HOME-05 |
| `GET /partner/jobs/:assignmentId` | `JobDetail`. Only the assigned partner (`JOB_NOT_FOUND` 404 otherwise). Returns the gate code only while active. Keeps working for a `canceled` or `replaced` assignment, with `gate.code = null` and no address after cancel (the address fields are `null` once the assignment is not live) | PAR-HOME-04 |
| `POST /partner/jobs/:assignmentId/call-off` | Body `{ reason: "sick" \| "family_emergency" \| "travel_problem" \| "other", note?: string }`. `200 { state: "sent", late: boolean }`. Effects in 7.5. Errors: `JOB_NOT_FOUND` 404, `CALL_OFF_NOT_ALLOWED` 409 (not `assigned`, or the slot already started), `VALIDATION_FAILED` | PAR-HOME-06 |
| `GET /partner/availability` | `{ configured: boolean, days: { weekday: 1..7, start: "HH:MM", end: "HH:MM" }[], radius_km: 3 \| 5 \| 8, job_types: string[], allowed_job_types: string[] }`. Unconfigured returns the default window `07:00` to `19:00` for Monday to Saturday as a suggestion with `configured: false`. `allowed_job_types` is the partner's own trade plus `helper` (only `helper` for a `helper_only` partner) | PAR-HOME-07 |
| `PUT /partner/availability` | Body `{ days: {weekday, start, end}[] (1 to 7, unique weekdays, start before end, 15-minute steps), radius_km: 3 \| 5 \| 8, job_types: string[] }`. `200` the same shape with `configured: true`. The app shows the "Saved" toast. Errors: `AVAILABILITY_INVALID` 400 (`details.fields`), `VALIDATION_FAILED`. A new availability affects future offers only; accepted jobs are unaffected | PAR-HOME-07 |
| `PUT /partner/location` | Body `{ lat, lng, as_base?: boolean }`. `204`. Updates `last_lat/lng/last_location_at`; `as_base: true` also sets the base. The app calls it when going online and on foreground (not continuously: live tracking is M5) | PAR-HOME-01 |
| `POST /partner/online` (M1, extended) | Body `{ online: boolean, lat?: number, lng?: number }`. Going online with no base and no `lat/lng` returns `LOCATION_REQUIRED` 400. Going **offline** `withdraws` the partner's live offers. Response unchanged (`PartnerProfile`) | PAR-HOME-01 |

Notes:

- A partner who goes offline keeps their accepted jobs. Only offers stop.
- `offers` also drive the "nearby jobs list with Accept and Decline" on the home screen (the list is `GET /partner/home.offers`).
- The Offer screen's countdown ring runs from `seconds_left` and then from `expires_at - clock offset`; at zero the app shows "expired" without calling the API, and still treats the API as final.

### 10.3 Admin endpoints

Staff access follows the M1 matrix by route group. Reads are for `super_admin`, `ops`, `support` (groups `dispatch` and `bookings`). **Writes** that change a booking (assign, offer, widen, replace, cancel, quote entry, retry) are limited to `super_admin` and `ops`: a `support` caller gets `403 FORBIDDEN` (PRD 10.4). `call-log` is open to all three. Settings use the `settings` group (`super_admin`). Every write is audited and mirrored into `dispatch_actions`.

```ts
interface QueueItem {                          // ADM-DSP-01
  booking_id: string; ref: string;
  severity: "urgent" | "late" | "unfilled";     // "late" is reserved for M5 (assigned worker running late)
  reason: "unfilled" | "substitute_pending" | "late_calloff" | "crew_partial" | "late_worker";  // late_worker reserved
  title: I18n;                                   // "Cook, Tower C 803"
  detail: string;                                // "7:00 AM slot missed, offered to 5 cooks, no one accepted"
  category: { slug: string; name: I18n };
  location: { society_name: string | null; tower: string | null; flat_no: string | null };
  slot_start: string | null; starts_in_minutes: number | null;   // negative when the slot has passed
  age_minutes: number;                           // since it entered the queue (unfilled_at or substitute_started_at)
  missing: { trade: string; count: number }[];   // "1 helper still missing"
  offers_sent: number; rounds: number;
  status: BookingStatus;
}

interface Candidate {                            // ADM-DSP-03
  rank: number; partner_id: string; name: string; phone: string; trade: string;
  tier: "skilled" | "standard" | "helper";
  distance_km: number | null; rating: number | null; rating_is_placeholder: boolean;
  load_today: number; score: number;             // 0..1
  offer_state: "none" | "offered" | "declined" | "expired";
  flags: ("known_substitute" | "outside_partner_radius" | "busy_nearby")[];   // known_substitute reserved for M8
}
```

| Endpoint | Staff | Result | Req |
|---|---|---|---|
| `GET /admin/dispatch/queue?severity=&reason=&page=&page_size=` | dispatch group | Paged `QueueItem` with extra `counts: { urgent, late, unfilled }` and `updated_at` on the `data` object. `severity` is `urgent` when the slot starts within `dispatch.urgent_minutes` (or the call-off was late), otherwise `unfilled`. Order: `urgent` first, then by `slot_start` ascending, then `age_minutes` descending. Includes bookings in `unfilled` and `substitute_pending`, and `finding_worker` crews with `positions_filled > 0` that are past `escalate_after_minutes / 2`. Empty `items` is the "queue empty" state. Lazily advances due bookings first | ADM-DSP-01 |
| `GET /admin/dispatch/bookings/:id` | dispatch group | `DispatchPanel` (below) | ADM-DSP-02 |
| `GET /admin/dispatch/bookings/:id/candidates?trade=&radius_km=&include_ineligible=&limit=` | dispatch group | `{ items: Candidate[], trade, radius_km, radius_widened: boolean, ineligible?: { partner_id, name, reasons: ("offline" \| "unavailable" \| "overlap" \| "outside_radius" \| "not_approved" \| "police_expired" \| "helper_only" \| "already_contacted" \| "no_location")[] }[] }`. Ranked by 5.2. `trade` defaults to the first open trade. `limit` default 20, max 50. "No candidates" is an empty `items` | ADM-DSP-03 |
| `POST /admin/dispatch/bookings/:id/assign` | write | Body `{ partner_id, trade?, force?: boolean, note?: string }`. `200 DispatchPanel`. Confirms without waiting (5.6). Errors: `BOOKING_NOT_ASSIGNABLE` 409, `CANDIDATE_INELIGIBLE` 409 (`details.reasons`), `VALIDATION_FAILED` | ADM-DSP-03, API-BKG-06 |
| `POST /admin/dispatch/bookings/:id/offer` | write | Body `{ partner_ids: string[] (1 to 10), trade?, timeout_seconds?: number }`. `200 { offers: { offer_id, partner_id, expires_at }[], skipped: { partner_id, reason }[] }`. Sends a manual offer with the push in section 11. Errors: `BOOKING_NOT_ASSIGNABLE` 409, `CANDIDATE_INELIGIBLE` 409 when none qualify | ADM-DSP-03/04 |
| `POST /admin/dispatch/bookings/:id/offer-top` | write | Body `{ n?: number, trade? }` (default `top_n_offer` = 3). Same result as `/offer` | ADM-DSP-04 |
| `POST /admin/dispatch/bookings/:id/widen-radius` | write | Body `{ radius_km?: number }` (default `widen_radius_km`). `200 DispatchPanel`. `RADIUS_INVALID` 400 | ADM-DSP-04 |
| `POST /admin/dispatch/bookings/:id/call-log` | dispatch group (including `support`) | Body `{ outcome: "reached" \| "no_answer" \| "rescheduled" \| "cancel_requested", note?: string }`. `204`. The panel's "Call customer" returns the phone and the client opens the dialer, then logs the outcome | ADM-DSP-04 |
| `GET /admin/bookings?status=&category=&q=&from=&to=&page=&page_size=` | bookings group | Paged `AdminBookingRow` = `{ id, ref, status, category, customer: { id, name, phone }, location, slot_start, total_paise, worker: string \| null, created_at }`, newest first. `q` matches ref, customer name or phone, society | ADM-BKG-01 (API in M4, UI M9) |
| `GET /admin/bookings/:id` | bookings group | `DispatchPanel` plus `events`, `cancellation`, `internal: { payout_paise_total, commission_paise }` (staff may see payout and commission) | ADM-BKG-02 (API in M4, UI M9) |
| `POST /admin/bookings/:id/cancel` | write | Body `{ reason_code: "customer_request" \| "duplicate" \| "unserviceable" \| "fraud" \| "other", note?: string, waive_fee?: boolean, waive_note?: string }`. `200 DispatchPanel`. Fee per 7.1; `waive_fee` needs `waive_note`. `BOOKING_NOT_CANCELLABLE` 409 | ADM-BKG-03 |
| `POST /admin/bookings/:id/replace` | write | Body `{ assignment_id, reason: string }`. Moves an `assigned` booking to `substitute_pending` (transition 15, assignment `replaced`), pushes `job.replaced` to the old worker and starts the substitute rule. `200 DispatchPanel` | ADM-BKG-03 |
| `POST /admin/bookings/:id/retry` | write | `200 DispatchPanel`. Restarts matching for an `unfilled` booking at the current radius | ADM-DSP-04 |
| `GET /admin/quotes?status=&page=` | bookings group | Paged `{ booking_id, ref, status, scope, customer: { name, phone }, location, preferred_visit_days, site_visit_at, quoted_price_paise, created_at }`, oldest first | API-BKG-08 |
| `POST /admin/quotes/:bookingId/schedule-visit` | write | Body `{ site_visit_at: string, visit_partner_id?: string }`. `200 DispatchPanel`. `requested` to `visit_scheduled`. Pushes `quote.visit_scheduled`. `QUOTE_NOT_FOUND` 404 | API-BKG-08 |
| `POST /admin/quotes/:bookingId/submit` | write | Body `{ quoted_price_paise: number (> 0), worker_payout_paise: number, earliest_start_date?: string, valid_days?: number, note?: I18n }`. `200 DispatchPanel`. `quote_pending` to `quote_received`. Errors: `PAYOUT_EXCEEDS_PRICE` 400, `QUOTE_NOT_FOUND` 404, `INVALID_TRANSITION` 409 | API-BKG-08 |
| `GET /admin/settings/:group` and `PUT /admin/settings/:group` | `settings` group | `group` is `dispatch`, `booking`, `cancellation`, `quote` or `gate_code` (`pricing` already exists from M2). `GET` returns the effective values (defaults merged) and `updated_at`. `PUT` replaces the whole object after validation; `VALIDATION_FAILED` otherwise. Audited. The admin UI for these is M9 (ADM-SET); M4 exposes the API only | PRD 15 note |

`DispatchPanel` (the booking panel, ADM-DSP-02):

```ts
interface DispatchPanel {
  booking: { id: string; ref: string; status: BookingStatus; mode: BookingMode; category: { slug: string; name: I18n };
             title: I18n; slot: { asap: boolean; start: string | null; end: string | null }; radius_km: number;
             address: Address;                     // full address for staff
             customer: { id: string; name: string | null; phone: string };
             price: BookingPrice; material_choice: string | null; notes: string | null;
             preferences: CookPreferences | null; media: { id: string; kind: string; url: string }[];
             created_at: string };
  positions: { trade: string; label: I18n; needed: number; filled: number; payout_paise: number }[];
  assignments: { id: string; partner_id: string; name: string; phone: string; trade: string; status: string;
                 is_substitute: boolean; assigned_via: string; gate_code: string | null }[];
  offers: { id: string; partner_id: string; name: string; trade: string; kind: string; round: number; status: string;
            offered_at: string; expires_at: string; responded_at: string | null; distance_km: number | null }[];
  matching: { current_round: number; started_at: string | null; escalate_at: string | null; unfilled_at: string | null;
              live_offers: number; max_rounds: number };
  substitute_rule: { applies: boolean; late: boolean; phase: 1 | 2 | null; phase1_minutes: number; phase_ends_at: string | null;
                     widen_radius_km: number; escalate_at: string | null; text: I18n };   // ADM-DSP-02 copy
  actions: { assign: boolean; offer: boolean; offer_top: boolean; widen_radius: boolean; cancel: boolean; retry: boolean };  // by status and the caller's staff role
  log: { at: string; actor: string; action: string; note: string | null }[];       // dispatch_actions plus status events, newest first
  server_now: string;
}
```

`substitute_rule.text` is the PRD copy: "For recurring help, offer a verified substitute first. If none accepts within 15 minutes, widen the radius. Customer sees Substitute guarantee applied and pays the regular rate only." The minutes and radius in it come from the settings, not the literal "15 minutes" and "4 km" of the mockup (open question 4).

### 10.4 Internal and development endpoints

| Endpoint | Auth | Purpose |
|---|---|---|
| `POST /internal/jobs/tick` | `X-Job-Token` equals `JOBS_TOKEN` | Runs one pass of the timer runner (5.8). `200 { expired_offers, processed_bookings }` |
| `POST /dev/*` | `PROVIDER_MODE=stub` only (404 otherwise), any signed-in user | Demo and test hooks (section 12) |

## 11. Push and notification events (through `sendToUser`)

`src/modules/notifications/notify.ts` exposes `notify(userId, eventKey, params)`. It loads the recipient's `profiles.preferred_language`, picks the matching text from the table, interpolates the `{params}` and calls the existing `sendToUser(userId, { title, body, data })`. Push is always sent after the database transaction commits and never fails the request. Every `data` value is a string: `{ type: <eventKey>, booking_id, offer_id?, deep_link }`. Deep links: customer `hearthly://bookings/<id>`, partner offers `hearthly://offers/<id>`, partner jobs `hearthly://jobs/<assignmentId>`.

Rules: no gate code, address or phone in any body (lock screens). `{when}` is formatted in the recipient's language ("Sat, 31 Oct, 10:00 AM" or "शनि, 31 अक्टूबर, सुबह 10:00"). `{amount}` is rupees from paise. The Hindi texts are drafts for QA (open question 10). The in-app inbox (C31, P25) is M7: M7 extends `notify` to also persist a row, so call sites do not change.

| Event key | To | Fired on | en title / body | hi title / body |
|---|---|---|---|---|
| `booking.confirmed` | customer | Transition 1 or 2 (after commit) | Booking received / We're finding a worker for {title}. | बुकिंग मिल गई / हम {title} के लिए वर्कर ढूँढ रहे हैं। |
| `booking.assigned` | customer | 9, 12, 17 (not a substitute) | Worker assigned / {worker} will come {when}. Open the app for the gate code. | वर्कर तय हो गया / {worker} {when} आएँगे। गेट कोड के लिए ऐप खोलें। |
| `booking.unfilled` | customer | 10, 18 | Still looking / No worker has accepted yet. Our team is on it. You can also change the time. | अभी ढूँढ रहे हैं / अभी तक किसी वर्कर ने हाँ नहीं कहा। हमारी टीम लगी है। आप समय भी बदल सकते हैं। |
| `booking.substitute_pending` | customer | 15 | Finding a substitute / {worker} can't make it. We're arranging another worker. | दूसरा वर्कर ढूँढ रहे हैं / {worker} नहीं आ पाएँगे। हम दूसरा वर्कर भेज रहे हैं। |
| `booking.substitute_assigned` | customer | 17 | Substitute arranged / {worker} will come instead. You pay the regular rate only. | दूसरा वर्कर तय / अब {worker} आएँगे। आप सिर्फ़ सामान्य दर देंगे। |
| `booking.canceled_by_ops` | customer | 4, 6, 11, 14, 16, 19 when the actor is admin | Booking canceled / Our team canceled your booking for {title}. Please contact support. | बुकिंग रद्द हुई / हमारी टीम ने {title} की बुकिंग रद्द की। कृपया सपोर्ट से बात करें। |
| `booking.canceled_no_worker` | customer | 14 by the system | Booking canceled / We couldn't find a worker for {title}. You were not charged. | बुकिंग रद्द हुई / {title} के लिए वर्कर नहीं मिला। आपसे कोई शुल्क नहीं लिया गया। |
| `quote.visit_scheduled` | customer | `schedule-visit` | Site visit booked / The painter will visit on {when}. | साइट विज़िट तय / पेंटर {when} आएगा। |
| `quote.received` | customer | 5 | Your quote is ready / Painting quote: {amount}. Accept or decline in the app. | आपका कोटेशन तैयार है / पेंटिंग का कोटेशन: {amount}। ऐप में स्वीकार या मना करें। |
| `quote.expired` | customer | 8 by the system | Quote expired / Your painting quote expired. You can request a new site visit. | कोटेशन की समय सीमा ख़त्म / आपका पेंटिंग कोटेशन ख़त्म हो गया। आप नई साइट विज़िट माँग सकते हैं। |
| `offer.new` | partner | Each auto or substitute offer inserted | New job offer / {title} · {payout} · {distance} km. Reply in {seconds}s. | नया काम ऑफ़र / {title} · {payout} · {distance} किमी। {seconds} सेकंड में जवाब दें। |
| `offer.manual` | partner | Each manual offer | Job offer from our team / {title} · {payout}. Reply within {minutes} min. | टीम की तरफ़ से काम ऑफ़र / {title} · {payout}। {minutes} मिनट में जवाब दें। |
| `job.assigned` | partner | Manual assignment | Job assigned to you / {title}, {when}. Open the app for the address. | आपको काम मिला / {title}, {when}। पते के लिए ऐप खोलें। |
| `job.canceled` | partner | 16 and 19, for each live assignment | Job canceled / The customer canceled {title} on {when}. | काम रद्द हुआ / ग्राहक ने {when} का {title} रद्द किया। |
| `job.replaced` | partner | `replace` | Job reassigned / {title} on {when} was given to another worker. | काम दूसरे को दिया गया / {when} का {title} दूसरे वर्कर को दे दिया गया। |

`{distance}` is omitted with its separator when null. A job canceled with a fee adds the sentence "You will get a share of the cancellation fee." (hi: "आपको रद्द करने की फ़ीस का हिस्सा मिलेगा।"). Withdrawn, taken and expired offers send no push (Realtime and the next API read cover them).

## 12. Mock-mode guidance and stub hooks

### 12.1 Stub hooks on the API (`PROVIDER_MODE=stub` only)

Deterministic rules that the tests and the staging demos rely on:

| Hook | Effect |
|---|---|
| Magic note `#nofill` in `notes` | Matching finds no candidates and the booking escalates to `unfilled` within one tick (the first round is empty and the escalate-after limit is bypassed). Forces CUS-BOOK-05 |
| Magic note `#autoaccept` in `notes` | After 5 seconds (`STUB_AUTOACCEPT_SECONDS`) the highest-ranked **demo partner** with a live offer accepts through the real `accept_offer`. A demo partner is a `partner_profiles` row with `referral_code = 'DEMO'`. The seed script adds 6 demo partners (electrician, cook, house_help, mason, helper, party_helper, approved, online, near the first sample society's coordinates) so a fresh local database matches without any human partner |
| Magic note `#autoquote` | For a quote booking, after 5 seconds the API submits a quote of Rs 4,500 (payout Rs 3,600) as the system |
| Slot availability | The 6:00 PM slot is always `full`, and the second day from today is entirely `full`. The third day's pack `remaining` is 0. This produces the "fully booked" and "sold out" states in demos |
| WhatsApp provider | `sendGatePass` logs and marks the gate code as shared |
| Offer timeout | `dispatch.offer_timeout_seconds` is used as configured. Tests may shorten it through `PUT /admin/settings/dispatch` |

Stub-only `POST /dev/*` endpoints (signed-in user; each returns `{ data: { ok: true } }` unless stated):

| Endpoint | Does |
|---|---|
| `POST /dev/partners/self-approve` | Makes the caller (role partner) an approved, online electrician and helper with a base location near the first sample society. Lets a developer use `+918888888888` as a real partner on a device |
| `POST /dev/bookings/:id/accept-next` | Accepts the best live offer on behalf of its partner (through `accept_offer`) |
| `POST /dev/bookings/:id/expire-offers` | Expires every live offer now (moves the timer on) |
| `POST /dev/bookings/:id/force-unfilled` | Escalates the booking now |
| `POST /dev/bookings/:id/submit-quote` | Body `{ price_paise?: number }`, default 450000. Submits a quote |
| `POST /dev/bookings/:id/call-off` | Calls off the current assignment as the assigned partner (reason `other`) |
| `POST /dev/tick` | Runs a timer pass synchronously (same as the internal endpoint) |

Test checklist the api agent must cover: the state machine table (every allowed and one forbidden edge per state), 10-way concurrent accept, accept after expiry, cancel racing accept, pack capacity race, idempotent create (replay and conflict), reschedule `PRICE_CHANGED`, candidate filters (each rule in 5.1 excluded in turn), ranking order, round progression and escalation by each rule in 5.7, substitute phases, settings defaults when a row is missing, and RLS (a second partner cannot read the first partner's offers).

### 12.2 Mobile mock mode (customer and partner apps)

Mock mode lets the apps run without the API (offline demos and Storybook-style screenshots). It must follow the same shapes as this contract. Fixed rules so every demo looks the same:

| Flow | Mock behaviour |
|---|---|
| Slots | Today and the next 6 days. The 8:00 and 9:00 AM slots are `too_soon` on day 0, 1:00 PM and 6:00 PM are `full`, day 2 is fully booked, and the pack's third date has `remaining: 0` |
| Create booking | Returns `requested`. After 1.5 s the booking becomes `finding_worker`; after 6 more seconds it becomes `assigned` with worker "Ramesh Kumar" (electrician, rating 4.8), gate code `7305`, and `gate.code_expires_at` = slot end + 2 h. A note containing `#nofill` instead goes `unfilled` after 8 s. A quote request goes `quote_pending`, and after 6 s `quote_received` with Rs 4,500 valid for 7 days |
| Price | Computed by a local copy of the pricing rules from the sample catalogue. Convenience fee Rs 49 (sample), surge +15% for any slot on a Saturday so the surge line can be shown |
| Cancel | Before `assigned`: free. At `assigned`: fee Rs 50 (sample [FEE]) |
| Retry | `unfilled` to `finding_worker`, then `assigned` after 6 s |
| Partner offer | One offer appears 5 s after the partner goes online: "Ceiling fan fitting, 2 fans", Rs 498, 2.1 km, "today 4:30 PM", society and tower only. Countdown 30 s. Accept opens the job detail with the full address, first name "Anita", gate code `7305`. Letting it run out shows "expired". A second launch variant shows "taken by someone else" when the user waits 10 s then taps Accept |
| Call off | Reason picked, then `sent`; 4 s later the job detail shows `substitute_found` |
| Availability | Saves to local state and shows the "Saved" toast |

The apps flip between mock and live with a build-time flag (`MOCK_API=true`), and a single data layer chooses the implementation. The same fixtures should be used by the partner Realtime handler (an emitter that fires the same `postgres_changes` shapes).

**Admin mock mode:** the dispatch desk shows the three queue items from the mockup (an urgent cook no-show starting in 1 h 40 m, a late plumber, an unfilled mason crew with "1 helper still missing"), the booking panel with the substitute rule block, and five ranked candidates (Rekha Devi 0.6 km, Geeta Rani 1.1 km, Pooja Kumari 1.8 km, Savitri Devi 2.4 km, Lalita 3.2 km). Assign removes the item from the queue and shows a success toast. Offer sets the candidate's `offer_state` to `offered` with a 5-minute timer. "Offer to top 3" offers to the first three. "Widen radius" adds two more candidates beyond the old radius. Mock mode also has an empty-queue variant and a no-candidates variant.

## 13. Error codes added

| Code | HTTP | When |
|---|---|---|
| `BOOKING_NOT_FOUND`, `OFFER_NOT_FOUND`, `JOB_NOT_FOUND`, `QUOTE_NOT_FOUND`, `MEDIA_NOT_FOUND`, `PACK_NOT_FOUND` | 404 | Unknown id, or one that belongs to someone else |
| `MEDIA_TYPE_INVALID`, `MEDIA_LIMIT_EXCEEDED`, `AVAILABILITY_INVALID`, `RADIUS_INVALID`, `LOCATION_REQUIRED` | 400 | Input rules in the endpoint |
| `SLOT_UNAVAILABLE` | 409 | `details.reason`: `past`, `too_soon`, `full`, `out_of_window` |
| `PACK_SOLD_OUT` | 409 | No remaining capacity on the date |
| `PRICE_CHANGED` | 409 | `details.price` has the new `BookingPrice` |
| `FREQUENCY_NOT_AVAILABLE` | 409 | Recurring frequency before M8 |
| `TOO_MANY_OPEN_BOOKINGS` | 409 | Over `max_open_bookings_per_customer` |
| `IDEMPOTENCY_CONFLICT` | 409 | Same key, different body |
| `INVALID_TRANSITION` | 409 | The state machine rejects the move |
| `BOOKING_NOT_CANCELLABLE`, `BOOKING_NOT_EDITABLE`, `BOOKING_NOT_ASSIGNABLE`, `RETRY_LIMIT_REACHED` | 409 | Status or limit rules in sections 7 and 10 |
| `QUOTE_NOT_READY`, `QUOTE_EXPIRED` | 409 | Quote actions out of order or late |
| `OFFER_EXPIRED`, `OFFER_TAKEN`, `OFFER_WITHDRAWN` | 409 | The three non-winning offer outcomes (5.5) |
| `PARTNER_OFFLINE`, `SLOT_CONFLICT`, `CALL_OFF_NOT_ALLOWED` | 409 | Partner action rules |
| `CANDIDATE_INELIGIBLE` | 409 | Ops assign or offer to someone who fails 5.1; `details.reasons[]` |

Reused: `VALIDATION_FAILED`, `UNAUTHORIZED`, `FORBIDDEN`, `MFA_REQUIRED`, `NOT_FOUND`, `INTERNAL_SERVER_ERROR` (M1), `ADDRESS_NOT_FOUND`, `CATEGORY_NOT_FOUND`, `SERVICE_NOT_FOUND`, `MODE_NOT_SUPPORTED`, `QTY_OUT_OF_RANGE`, `PAYOUT_EXCEEDS_PRICE` (M2/M3), `PARTNER_NOT_APPROVED` (M1). `ACCOUNT_HAS_OPEN_BOOKINGS` (reserved in M3) becomes active: `POST /account/deletion-request` returns it when the caller has a booking in a non-terminal status.

## 14. Implementation split

To avoid overlap each agent builds only its own list. Anything not listed is not built in M4.

**hearthly-api (api agent)**
- Migrations (3.1 to 3.11), SQL functions (3.12), settings seed rows, demo-partner seed, RLS and the Realtime publication.
- Modules: `bookings` (create, preview, slots, list, detail, matching state, reschedule, retry, cancel, quote actions, media upload), `matching` (candidates, ranking, rounds, escalation, substitute rule), `offers` and `partner-jobs` (extend the `partner` module: home, offers, accept, decline, jobs, call-off, availability, location, online), `dispatch` and `admin-bookings` (queue, panel, candidates, assign, offer, offer-top, widen, call-log, cancel, replace, retry, quotes, settings), `notifications` (`notify` and the event table), `jobs` (runner, tick endpoint, lazy sweeps), the `whatsapp` stub provider, `/dev/*` hooks, and the M2 pack changes (`remaining`, surge fields, `GET /packs/:slug`).
- Activate `ACCOUNT_HAS_OPEN_BOOKINGS`, add `JOBS_ENABLED`, `JOBS_TOKEN`, `STUB_AUTOACCEPT_SECONDS` to the env schema, `.env.example` and `render.yaml`.
- Tests listed in 12.1.

**hearthly-admin (admin agent)**
- `/dispatch` (A03): at-risk queue with counts and age, booking panel (details, customer phone and call-log, substitute rule block from `substitute_rule`, offers and action log), ranked candidates table with Assign and Offer, the actions Offer to top 3, Call customer and Widen radius, empty states (queue empty, no candidates), polling every 10 s (the dispatch group is not on Realtime in M4), role-aware buttons from `actions`.
- A small "Quote requests" tab inside `/dispatch` (list, schedule visit, submit quote form): an Assumption, because the PRD has no admin screen for quotes in M4.
- Admin mock mode (12.2) and a typed API client for the endpoints it uses.
- Not built: Bookings list and detail pages (A04, A05, ADM-BKG UI is M9) and the settings screens (ADM-SET, M9). Their APIs exist from M4.

**hearthly-mobile, customer experience (mobile-customer)**
- Screens C08 job summary, C09 pick a time, C10 review and confirm, C11 finding a worker, C12 no worker found, C13 book a cook by time, C14 mason and helpers, C15 painter quote request and quote received card, C16 festival packs (list, detail, sold-out slots, surge price), C24 bookings tab (Upcoming, Regular help empty state, Past), C25 booking detail (including the gate code, worker, price, rework-guarantee state), C27 cancel sheet, reschedule via the schedule screen, media capture and upload (photos, voice note), the push permission prompt after the first booking, polling or the optional Realtime hint for the searching screen, and customer mock mode (12.2).

**hearthly-mobile, partner experience (mobile-partner)**
- Screens P07 home with online toggle, radius and offers list, P08 incoming offer with countdown ring and the expired and taken states, P09 job detail, P15 my jobs (Upcoming, Done), P16 call off, P21 availability. Realtime subscription for `offers` and `assignments` (6.1) with the API reconcile (6.2), push handling and deep links for `offer.new`, `offer.manual`, `job.*`, location update on going online, and partner mock mode.

**Shared mobile files** (created once, before the screens; owner is whichever mobile agent starts first, the other only imports): `src/api/bookings.ts` and `src/api/partnerJobs.ts` (typed clients and the types in section 10), the money and date formatters (IST slots, `en-IN`), the server-clock offset helper, and the mock data layer switch. If one agent builds both experiences, do these first.

## 15. Open questions

Defaults below are chosen so M4 can ship. Each is a setting or a small code change if the owner decides otherwise.

1. **Offer timeout (PRD Q6 resolved by default).** Settings sample 30 s, the partner screen sample 0:24, the dispatch screen "5 minutes". **Default:** automated rounds use 30 s (`offer_timeout_seconds`; the 0:24 is a countdown already running); offers sent by ops use 300 s (`manual_offer_timeout_seconds`). Alternatives: one value for both; or longer automated timeouts for jobs more than a day away.
2. **Substitute window (PRD Q7 resolved by default).** The two numbers describe different things here: 15 minutes is the phase-1 window at the normal radius (`substitute_phase1_minutes`), 60 minutes is the "late call-off" threshold before the slot (`substitute_late_calloff_minutes`), and 30 minutes is the total before escalation (new). Alternative: treat 60 minutes as the latest start of a substitute search and refuse call-offs inside it.
3. **Radius (PRD Q7).** The dispatch mockup widens "to 4 km" while the default radius is 5 km. **Default:** radius 5, widened radius 8. Confirm the real pair.
4. **[FEE] values.** Convenience fee (existing sample Rs 49), cancellation fee after assignment (sample Rs 50 here), and the worker share (100% sample). Flat or percent, per category, and does a customer with an unpaid fee get blocked from booking?
5. **Crew partial fill (PRD Q22).** Default `wait_for_all`, with the dispatch queue showing what is missing. Options: let the customer accept a smaller crew, start with the people found, or cancel free after N hours.
6. **Pack pricing details.** Does the convenience fee apply to packs? Is the festival surge applied to the whole pack price (assumed) or per item? Capacity is per day, not per hour.
7. **Tier labels (PRD Q8).** Skilled, Standard and Helper are derived by experience years (3 or more) and `helper_only`. The real rule is open.
8. **Cook preferences (female cook, cuisine).** Stored and shown, not enforced, because partners do not have a gender field. Needs a profile field and consent text.
9. **Recurring cook plans.** Daily, Weekdays and Pick days only produce an estimate in M4. Creating the plan needs M8 (plans) and M6 (AutoPay).
10. **Hindi copy.** The push texts and Hindi labels in this contract are drafts. Who writes and QAs them (PRD Q25)?
11. **Quote site visit.** Who performs the visit before the painter app exists (M5)? M4 assumes ops arranges it and enters the quote. Is the Rs 99 collected up front or with the final payment, and is it refundable if the visit is skipped?
12. **Gate code sharing.** Should the code go to the society gate desk by WhatsApp (needs the RWA number and consent) or only to the worker and customer? M4 records both channels in stub mode.
13. **Partner location.** M4 uses a base location plus a position sent when the app opens. Is that enough before live tracking (M5), and what is the retention for stored coordinates (PRD Q17, DPDP)?
14. **Penalty for call-offs.** M4 stores the reason and lateness only. Whether repeated late call-offs reduce offers (the screen warns) is open (PRD Q21).
15. **Voice notes (PRD Q24).** Retention and transcription. M4 keeps files until the booking is deleted by the DPDP flow.
16. **Auto-widen.** Should the system widen the radius by itself after the second round instead of only by ops? M4 does it only for substitutes.
17. **Free cancellation window.** `free_cancel_hours_before_slot` is 0 (free only until assigned, per the PRD). Is a time-based grace wanted?
18. **Customer retry versus support.** `max_customer_retries` is 3; should a fourth go straight to support?

## 16. Traceability and deltas

### 16.1 Requirement coverage

| Requirement | Where |
|---|---|
| API-BKG-01 | 3.2, 3.3, 10.1 Create, Preview |
| API-BKG-02 | 3.7, 3.11, 4, 11 |
| API-BKG-03 | 5.1 to 5.4, 5.8 |
| API-BKG-04 | 5.5, 10.2 accept and decline, 12.1 tests |
| API-BKG-05 | 5.7, 10.3 queue |
| API-BKG-06 | 5.6, 10.3 assign, offer, offer-top, widen-radius |
| API-BKG-07 | 7, 10.1 Cancel, 10.3 cancel |
| API-BKG-08 | 9.1, 10.1 Quote actions, 10.3 quotes |
| API-BKG-09 | 8, 3.10 |
| CUS-BOOK-01 | 10.1 Media, Create (`items`, `notes`, `media_ids`, `material`) |
| CUS-BOOK-02 | 10.1 Slots |
| CUS-BOOK-03 | 10.1 Preview, Create |
| CUS-BOOK-04 / 05 | 10.1 Finding a worker, `GET /bookings/:id/matching`, retry, reschedule |
| CUS-BOOK-06 | 9.4, 10.1 Preview (`recurring_estimate`) |
| CUS-BOOK-07 | 8, 10.1 Preview (`gate`) and `Booking.gate` |
| CUS-BKGS-01 / 02 | 10.1 Bookings tab and detail |
| CUS-BKGS-03 | 7, 10.1 Cancel |
| CUS-BKGS-04 | 10.1 Reschedule |
| CUS-QUOTE-01 / 02 / 03 | 9.1, 10.1 Create (`quote`), Quote actions |
| CUS-CREW-01 / 02 / 03 / 04 | 9.2, 10.1 Create (`crew`, `material`, `media_ids`) |
| CUS-FEST-01 / 02 / 03 | 9.3, 10.1 Packs |
| PAR-HOME-01 | 10.2 home, location, online |
| PAR-HOME-02 / 03 | 5.5, 6, 10.2 offers |
| PAR-HOME-04 | 10.2 `JobDetail` |
| PAR-HOME-05 | 10.2 jobs |
| PAR-HOME-06 | 7.5, 10.2 call-off |
| PAR-HOME-07 | 3.10, 10.2 availability |
| PAR-HOME-08 | 6 |
| ADM-DSP-01 / 02 / 03 / 04 | 10.3 queue, panel, candidates, actions; 5.6, 5.7 |
| ADM-BKG-01 / 02 / 03 | API endpoints in 10.3; admin UI stays M9 |

### 16.2 Deltas to earlier documents (made in the same commit)

- **FLOWS.md section 5 and PRD section 8:** add `finding_worker -> canceled`, `unfilled -> finding_worker` and `substitute_pending -> canceled` (4.4).
- **API_CONTRACT_M2_M3.md:** `Pack` gains `surge`, `price_with_surge_paise` and a decrementing `remaining` (9.3), and there is a new `GET /packs/:slug`. The M3 reserved `ACCOUNT_HAS_OPEN_BOOKINGS` becomes active (section 13). The pack seed `daily_capacity` stays the capacity source.
- **API_CONTRACT_M1.md:** `POST /partner/online` accepts optional `lat` and `lng` and withdraws live offers when going offline (10.2); `partner_profiles` gains the location, radius, job types and rating placeholder columns (3.1).
- **DATA_MODEL.md** remains the high-level sketch. Where it differs (flat settings keys, `quotes.booking_id`, offers keyed by trade rather than partner and booking), this contract wins.

## 17. Implementation notes (api PR, M4)

- Realtime `offers.card` holds the full partner-safe `Offer` payload minus status fields: `title`, `items`, `slot`, `location`, `trade_label`, `material_choice`, `has_photos`, `has_voice`, `is_substitute`, `listen` (same shapes as `GET /partner/offers` items). It is written on insert and never changes afterwards.
- The call-off response always carries the authoritative `late`. `POST /partner/online` takes `lat`/`lng`; `PUT /partner/location` is for foreground updates while online.
- `server_now` is on every offer response: list, detail, accept, decline, and the dispatch panel.
- Availability accepts any 15-minute step (a 30-minute UI is a subset).

### 17.1 Deviations made while implementing (api PR)

1. **Rounds:** `run_round(booking_id)` is split. SQL `candidate_facts(booking, trade, radius, partner_ids)` returns the eligibility facts and reasons (the same query serves the dispatch desk), the API ranks them (5.2), and SQL `insert_round_offers(booking, kind, expected_round, rounds)` writes one round. `expected_round` stops two callers starting the same round. Ops "offer" and "assign" re-use `candidate_facts` for their checks.
2. **Timer lock:** the runner does not use `pg_try_advisory_lock(40404)` (a session lock does not survive a pooled connection). It uses a lease row (`job_leases`, `acquire_job_lease`), and `claim_due_bookings` / `claim_booking` lease each booking to one caller for 15 s by pushing `next_check_at` forward, replacing `for update skip locked` held across calls.
3. **Reschedule and quote accept:** `reschedule_booking` and `quote_accept` receive the priced snapshot from the API (the calculator lives in TypeScript); the signature differs from 3.12. Reschedule is refused once any position is filled (`BOOKING_NOT_EDITABLE`). A `quote` booking can only change `preferred_visit_days`, and only in `quote_pending`.
4. **New codes and reasons:** `OFFER_ALREADY_ACCEPTED` 409 (declining an accepted offer) and the candidate reason `trade_mismatch` (only for an explicit ops assign or offer).
5. **Gate codes for crews:** `Booking.gate` gains an additive `codes: { assignment_id, worker, code, code_expires_at }[]` (one per worker); `gate.code` is the first active one. The weak-code rule is generalised to any straight run, not just 1234 and 4321.
6. **Durations:** `scheduled_end` uses placeholders where a service has no length: fixed 2 h, pack 4 h, accepted quote 8 h (all assumptions).
7. **Dispatch panel:** `positions[].payout_paise` is the payout per worker of that trade, not the sum. Admin `GET /admin/bookings` `from`/`to` filter on `created_at` (IST).
8. **Stub rule:** "the second day from today is full" is implemented as today + 2, and the pack's "third date" is also today + 2 (matching the mobile mock).
9. **Partner online:** `LOCATION_REQUIRED` applies when the partner has no saved base and sends no `lat`/`lng`; this changes the M1 behaviour of `POST /partner/online`.
10. **Settings route:** `/admin/settings/:group` serves the five M4 groups for `super_admin`; `pricing` stays with the M2 catalogue router and its roles.
