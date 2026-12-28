# Hearthly Data Model (proposed)

Proposed Supabase Postgres entities derived from the mockup. Table and column names are a proposal for `hearthly-api` migrations; where the mockup is silent, columns are marked (Assumption). Amounts are stored in paise (integer) and formatted in the client. All timestamps are `timestamptz`; the product displays IST.

## 1. ER diagram

```mermaid
erDiagram
  auth_users ||--|| profiles : "id"
  profiles ||--o{ addresses : has
  profiles ||--o| partner_profiles : "partner only"
  profiles ||--o| staff_roles : "staff only"
  profiles ||--o{ devices : registers
  profiles ||--o{ notifications : receives
  partner_profiles ||--o{ kyc_documents : submits
  partner_profiles ||--o{ partner_availability : sets
  partner_profiles ||--o{ partner_skills : tested
  societies ||--o{ addresses : contains
  service_categories ||--o{ services : groups
  services ||--o{ rate_cards : "priced by"
  service_categories ||--o{ packs : offers
  packs ||--o{ pack_items : includes
  services ||--o{ pack_items : "in"
  profiles ||--o{ bookings : "customer"
  addresses ||--o{ bookings : "at"
  service_categories ||--o{ bookings : "for"
  bookings ||--o{ booking_items : contains
  services ||--o{ booking_items : "of"
  bookings ||--o{ booking_status_events : logs
  bookings ||--o{ offers : "offered via"
  partner_profiles ||--o{ offers : receives
  bookings ||--o{ assignments : "assigned as"
  partner_profiles ||--o{ assignments : works
  bookings ||--o| quotes : "may have"
  bookings ||--o{ material_bills : has
  material_bills ||--o{ material_bill_items : lists
  bookings ||--o{ payments : "paid by"
  payments ||--o{ refunds : "refunded by"
  assignments ||--o{ payouts : "paid via"
  bookings ||--o{ ratings : "rated in"
  bookings ||--o{ disputes : "disputed in"
  regular_help_plans ||--o{ bookings : generates
  profiles ||--o{ regular_help_plans : "customer"
  partner_profiles ||--o{ regular_help_plans : "regular worker"
  profiles ||--o{ audit_logs : "actor"
  settings }o--|| profiles : "updated by"
```

## 2. Entities

Conventions: `id uuid pk default gen_random_uuid()`, `created_at`, `updated_at` on every table unless stated. `auth.users` is Supabase Auth.

### 2.1 Identity and accounts

**profiles** - one row per `auth.users` row.
- `id uuid pk references auth.users`
- `role text check in ('customer','partner','admin')`
- `full_name text`, `email text null`, `phone text unique` (E.164, +91)
- `language text check in ('en','hi')`
- `whatsapp_opt_in boolean`
- `status text` (active, suspended, deleted) (Assumption)
- `deleted_at timestamptz null` (account deletion request, DPDP)
- RLS: a user reads and updates only their own row (role and status not updatable by the user). Admin staff read through the API.

**addresses**
- `profile_id`, `society_id null`, `label`, `tower`, `flat`, `is_independent_house boolean`, `gate_approval_note text` (how the gate approves visitors), `lat`, `lng`, `is_default boolean`
- RLS: owner only. Partners receive the full address through the booking only after assignment (via API view).

**societies** - supports admin Societies and RWAs (A14).
- `name`, `area`, `rwa_contact_name`, `rwa_contact_phone`, `gate_rules text`, `active boolean`
- RLS: readable by authenticated users for lookup (name and area only); writes by admin.

**partner_profiles** - one row per partner.
- `profile_id pk/fk`, `trade text` (references `service_categories`), `experience_years int`, `work_area text`, `tier text check in ('helper','trade')`, `status text check in ('draft','under_review','approved','not_approved','suspended')`, `status_reason text`
- `aadhaar_last4 char(4)`, `aadhaar_verification_ref text`, `aadhaar_verified_at`, `selfie_path text`, `selfie_match boolean`, `selfie_approved boolean`
- `police_consent_at`, `police_status text check in ('not_submitted','pending','passed','failed')`, `police_submitted_at`
- `upi_id text`, `upi_name_match boolean`
- `referred_by uuid null` (partner), `signed_up_via text check in ('self','field_camp')`, `field_camp_id null`
- `online boolean`, `radius_km int`, `accident_cover_active boolean`, `rating_avg numeric`, `rating_count int` (denormalised)
- RLS: partner reads and updates own non-verification fields; verification fields written by API/staff only. Full Aadhaar number is never stored.

**kyc_documents**
- `partner_id`, `type` (aadhaar_ekyc, selfie, police_certificate, other), `storage_path`, `status` (pending, passed, failed, expired), `reviewed_by`, `reviewed_at`, `expires_at null`, `note`
- RLS: partner can insert and read own; staff (verification role) via API. Private storage bucket.

**partner_availability** (Assumption)
- `partner_id`, `weekday int`, `start_time`, `end_time`, `available boolean`

**partner_skills** (training and skill tests, P23, A11)
- `partner_id`, `trade`, `test_camp_id null`, `test_scheduled_at`, `result` (scheduled, passed, failed), `scored_by`

**field_camps** (A11) - `place`, `starts_at`, `capacity`, `status`.

**staff_roles** - admin sub-roles.
- `profile_id pk`, `staff_role text check in ('ops','verification','finance','admin')`, `mfa_required_by date null`
- RLS: no direct client access; read through the API with the user's own role.

**devices** - push tokens.
- `profile_id`, `platform` (android, ios), `token`, `app_role`, `last_seen_at`
- RLS: owner only.

### 2.2 Catalog and pricing

**service_categories**
- `slug`, `name_en`, `name_hi`, `icon`, `pricing_model` (fixed_task, by_time, day_rate, quote), `sort`, `active`
- Seeds from the mockup: house help, cook, electrician, plumber, carpenter, painter, mason and helper, party helper (admin also lists Deep cleaning).
- RLS: read for all authenticated; write by admin API.

**services**
- `category_id`, `slug`, `name_en`, `name_hi`, `unit` (task, point, hour, day, sq_ft, bhk), `active`, `sort`

**rate_cards** - versioned prices (A13).
- `service_id`, `customer_price_paise`, `worker_payout_paise`, `commission_pct numeric null` (**[COMMISSION %] open**), `effective_from date`, `effective_to date null`, `published_at`, `published_by`, `note`
- Unpublished edits are held as drafts (`status` draft/published). RLS: read published for all; write finance/admin.

**surge_rules** - festival surge (A13).
- `name` (for example Diwali), `starts_on`, `ends_on`, `scope_service_id null`, `scope_category_id null`, `percent numeric`, `applies_to_payout boolean default true`

**packs** and **pack_items** (C16)
- packs: `slug`, `name_en`, `name_hi`, `price_paise`, `season`, `active`, `slot_capacity`
- pack_items: `pack_id`, `service_id`, `quantity`

### 2.3 Bookings

**bookings**
- `customer_id`, `address_id`, `category_id`, `pricing_model`, `status` (see PRD section 8), `scheduled_start`, `scheduled_end null`, `asap boolean`, `duration_hours null` (by-time), `crew_mason_count`, `crew_helper_count` (crew), `pack_id null`, `regular_help_plan_id null`
- `material_mode` (customer_provides, worker_buys_at_cost, none)
- `notes text`, `voice_note_path null`, `photo_paths text[]`
- Price snapshot: `items_total_paise`, `visit_charge_paise`, `convenience_fee_paise` (**[FEE] open**), `surge_percent`, `total_before_material_paise`, `material_total_paise`, `tip_paise`, `final_total_paise`
- `gate_code text` (4-digit), `start_code text` (4-digit), `cancel_reason`, `canceled_by`, `canceled_at`, `cancellation_fee_paise` (**[FEE] open**), `rework_guarantee_until timestamptz`
- RLS: customer reads own; assigned partner reads via API view limited to job fields (first name, society and tower before accept, full address after). Writes via API only.

**booking_items**
- `booking_id`, `service_id`, `name_snapshot`, `unit`, `unit_price_paise`, `quantity`, `line_total_paise`

**booking_status_events** - append-only history.
- `booking_id`, `from_status`, `to_status`, `actor_id null`, `actor_role`, `reason`, `meta jsonb`, `created_at`
- RLS: customer and assigned partner read their booking's events; insert by API only; no updates or deletes.

**offers** - matching rounds.
- `booking_id`, `partner_id`, `round int`, `status` (offered, accepted, declined, expired, taken), `offered_at`, `expires_at`, `responded_at`, `distance_km`, `offered_by null` (staff for manual offers)
- Unique `(booking_id, partner_id)`; accept updates with `WHERE status='offered'` to resolve races.
- RLS: partner reads own offers.

**assignments**
- `booking_id`, `partner_id`, `status` (assigned, on_the_way, arrived, in_progress, done, called_off, replaced), `is_substitute boolean`, `replaces_assignment_id null`, `assigned_via` (offer, manual), `assigned_by null`, `on_the_way_at`, `arrived_at`, `started_at`, `finished_at`, `arrival_lat`, `arrival_lng`, `start_code_attempts int`
- RLS: partner reads own; customer reads via booking.

**quotes** (painter)
- `booking_id`, `scope` (one_wall, one_room, full_flat_2bhk), `approx_sq_ft`, `needs_putty boolean`, `paint_buyer` (customer, painter_at_cost), `site_visit_fee_paise` (sample 9900), `site_visit_at`, `quoted_price_paise null`, `status` (requested, visit_scheduled, quoted, accepted, declined), `accepted_at`

**material_bills**
- `booking_id`, `submitted_by`, `photo_path`, `total_paise`, `status` (submitted, approved, question_asked, disputed), `customer_question`, `approved_at`
- **material_bill_items**: `bill_id`, `name`, `amount_paise`
- Paid at cost; no markup column by design.

### 2.4 Money

**payments**
- `booking_id`, `customer_id`, `amount_paise` (bill), `tip_paise`, `method` (upi_intent, upi_id, autopay), `gateway` (**[payment partner] open**), `gateway_ref`, `status` (created, pending, succeeded, failed), `failure_reason`, `paid_at`, `idempotency_key unique`
- RLS: customer reads own; writes by API/webhook.

**autopay_mandates**
- `customer_id`, `regular_help_plan_id`, `gateway_mandate_ref`, `cap_paise` (sample 1,200,000), `status` (active, paused, failed, canceled), `next_debit_on`

**refunds**
- `payment_id`, `booking_id`, `amount_paise`, `reason`, `status` (requested, approved, processed, failed), `requested_by`, `approved_by`, `processed_at`
- RLS: customer reads own; write finance/admin via API.

**payouts**
- `partner_id`, `assignment_id`, `amount_paise` (job pay + material reimbursement shown separately: `material_reimbursement_paise`, `tip_paise`), `upi_id_snapshot`, `status` (pending, sent, failed), `gateway_ref`, `sent_at`, `failure_reason`, `attempts`
- RLS: partner reads own; run by finance via API.

### 2.5 Trust, feedback, communication

**ratings**
- `booking_id`, `rater_id`, `ratee_id`, `rater_role`, `stars int check 1..5`, `reason text null` (required for 1-2), `comment`
- Unique `(booking_id, rater_id)`.

**disputes**
- `booking_id`, `opened_by`, `category`, `description`, `photo_paths`, `status` (open, in_review, resolved), `resolution` (rework, refund, rejected), `refund_id null`, `sla_due_at`, `resolved_by`, `resolved_at`
- Also covers material bill disputes.

**sos_alerts** (P24)
- `partner_id`, `booking_id null`, `lat`, `lng`, `status` (sent, acknowledged, resolved), `acknowledged_by`, `created_at`

**notifications**
- `profile_id`, `type`, `title`, `body`, `data jsonb` (deep link), `read_at`, `channel_sent text[]`
- RLS: owner only.

**broadcasts** (A18) - `audience` (customers, workers, filter jsonb), `channel`, `body`, `dlt_template_id null`, `status` (draft, sent, blocked), `sent_by`.

### 2.6 Recurring help

**regular_help_plans**
- `customer_id`, `address_id`, `category_id`, `regular_partner_id`, `frequency` (daily, weekdays, pick_days), `days int[]`, `slot_start`, `slot_end`, `hours_per_visit`, `starts_on`, `status` (active, paused, ended), `paused_from`, `paused_until`, `preferences jsonb` (vegetarian kitchen, female cook, cuisine, no onion no garlic), `hourly_rate_paise` (snapshot), `monthly_estimate_paise`
- **regular_help_visits**: `plan_id`, `visit_date`, `booking_id`, `outcome` (present, substitute, skipped_by_customer, missed), `substitute_partner_id`
- RLS: customer reads own; partner reads plans where they are the regular worker.

### 2.7 Administration

**audit_logs** - insert-only.
- `actor_id`, `actor_staff_role`, `action`, `entity_type`, `entity_id`, `before jsonb`, `after jsonb`, `ip`, `created_at`
- RLS: no client access; insert by API; read by admin role. No update or delete grants.

**settings** - key-value rules from Settings (A20).
- `key text pk`, `value jsonb`, `updated_by`, `updated_at`
- Keys (sample defaults from the mockup, not commitments): `service_area` (Greater Noida West), `radius_km` 5, `offer_timeout_seconds` 30, `workers_per_round` 6, `escalate_after_minutes` 10, `substitute_minutes_before_slot` 60, `cancellation_fee_after_assignment_paise` ([FEE]), `commission_by_category` ([COMMISSION %]), `rework_guarantee_days` 7, `languages` [hi, en].

## 3. RLS summary

- Enable RLS on every table. Default deny; no table is writable by anon.
- `profiles.role` read from a JWT claim set at sign-up by the API (not editable by the client).
- Customers: own profile, addresses, bookings (and children), payments, refunds, notifications, devices, plans.
- Partners: own profile fields, offers, assignments, payouts, ratings received, notifications, devices; job details through limited views.
- Staff (admin app): access through `hearthly-api` using staff role checks; the service role is used server-side only. Role matrix in PRD section 10.4.
- Append-only: `booking_status_events`, `audit_logs`.
- Storage: private buckets `kyc`, `bills`, `selfies`, `voice-notes`; paths prefixed by owner id; staff via signed URLs.

## 4. Indexes worth planning (Assumption)

`bookings(customer_id, status)`, `bookings(status, scheduled_start)`, `offers(partner_id, status)`, `assignments(partner_id, status)`, partial index on bookings in `unfilled`, geospatial index (PostGIS) on `addresses` and partner last location for matching.
