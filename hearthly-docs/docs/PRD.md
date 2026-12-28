# Hearthly Product Requirements Document

| | |
|---|---|
| Product | Hearthly (the mockup used the placeholder "[Name]") |
| Status | Draft v0.1, derived from the design canvas |
| Source of truth | The design mockup (shared separately) |
| Scope of launch | Greater Noida West service area (the only area shown in the mockup) |
| Related docs | [DATA_MODEL](DATA_MODEL.md), [DESIGN_SPEC](DESIGN_SPEC.md), [FLOWS](FLOWS.md), [ARCHITECTURE](ARCHITECTURE.md), [modules.json](modules.json) |

Conventions used in this document:

- **Sample values.** Prices, ratings, counts and admin numbers in the mockup are sample values. Where this document quotes one, it is labelled "sample".
- **Open policy numbers.** `[FEE]` (convenience fee and post-assignment cancellation fee) and `[COMMISSION %]` (platform commission per category) are still to be decided. They are open questions (section 16), never invented numbers. `[payment partner]` is also undecided.
- **Assumption.** Anything the mockup does not show is labelled "Assumption" or listed in section 16.
- **Requirement IDs.** `SURFACE-MODULE-NN`, for example `CUS-AUTH-01`. Each module is intended to become one GitHub Epic and each requirement one issue (see section 6 preamble).

## 1. Overview and problem

Hearthly is a marketplace for on-demand and recurring home services in gated residential societies in India. Households book verified workers (house help, cook, electrician, plumber, carpenter, painter, mason and helpers, party helper) for fixed-price tasks, by the hour, by the day, or by quote. Workers receive offers, travel to the home, start the job with a code, and are paid the same day to their UPI ID.

Problems the mockup addresses:

1. **Trust at the door.** Households let strangers into their homes. Workers must pass Aadhaar eKYC (DigiLocker), selfie match and police verification before any home job; entry is controlled with a gate code and a start code.
2. **Unreliable recurring help.** A cook or maid who does not come disrupts the household. Hearthly promises a verified substitute and the customer pays the regular rate only.
3. **Opaque pricing.** Fixed rate cards, visible hourly and day rates, and material billed at cost with a photographed bill approved by the customer, with no markup.
4. **Low-literacy, Hindi-first workers.** The partner app is Hindi first with large targets, a ListenButton with recorded audio, and one-thumb actions.
5. **Off-app leakage.** Customers who book repeatedly and then go quiet (often with the same worker) are an explicit risk tracked on the ops dashboard.
6. **Operational control.** An ops team needs live dispatch, verification, disputes, rate card, payout and refund tooling.

Surfaces:

| Surface | Users | Platform | Languages |
|---|---|---|---|
| Customer app | Households | React Native (iOS and Android) | English, with a Hindi toggle |
| Partner app | Workers | Same React Native codebase, selected by role | Hindi first, with an English toggle |
| Admin console | Ops, Verification, Finance, Admin staff | Web (Next.js), designed at 1440 px, works down to 1024 px | English |

The mockup contains 79 screens: 33 customer, 25 partner, 21 admin, plus 4 flow diagrams.

## 2. Module index

Each module becomes one GitHub Epic. Milestones are M0 Foundation, M1 Auth & Onboarding, M2 Home & Catalog (dashboard), M3 Profile & Account, M4 Booking & Dispatch, M5 Job Execution & Safety, M6 Payments & Payouts, M7 Ratings, Support & Notifications, M8 Regular Help & Partner Growth, M9 Admin Back-office, M10 Release. The same table is available as machine-readable JSON in [modules.json](modules.json).

| Module ID | Name | Surface | Milestone | Repos | Depends on |
|---|---|---|---|---|---|
| PLT-FND | Foundation, environments & CI | Platform | M0 | api, admin, mobile | - |
| PLT-DSN | Design system & shared components | Platform | M0 | admin, mobile | PLT-FND |
| PLT-I18N | Localisation (English and Hindi) | Platform | M1 | api, mobile | PLT-DSN |
| PLT-OFF | Offline & resilience states | Platform | M2 | mobile | PLT-DSN |
| PLT-REL | Release: hardening, store builds, go-live | Platform | M10 | api, admin, mobile | PLT-FND |
| PLT-INF | Infrastructure & deployment | Platform | M0 | api, admin, mobile | PLT-FND |
| PLT-VND | Vendor & account onboarding (long lead time) | Platform | M0 | docs | - |
| API-AUTH | Auth, profiles & KYC services | Backend/API | M1 | api | PLT-FND |
| API-CAT | Catalog, rate cards & pricing service | Backend/API | M2 | api | PLT-FND |
| API-ACC | Account, address & societies API | Backend/API | M3 | api | API-AUTH |
| API-BKG | Booking & dispatch engine | Backend/API | M4 | api | API-CAT, API-ACC |
| API-JOB | Job execution, tracking & safety services | Backend/API | M5 | api | API-BKG |
| API-PAY | Payments, refunds & payouts services | Backend/API | M6 | api | API-JOB |
| API-NTF | Notifications, ratings & support services | Backend/API | M7 | api | API-BKG |
| API-REG | Regular help & partner growth services | Backend/API | M8 | api | API-PAY |
| CUS-AUTH | Customer sign-up & login | Customer app | M1 | mobile | API-AUTH, PLT-I18N |
| CUS-HOME | Customer home & catalog | Customer app | M2 | mobile | API-CAT, CUS-AUTH |
| CUS-ACC | Customer account & saved addresses | Customer app | M3 | mobile | API-ACC, CUS-AUTH |
| CUS-BOOK | Fixed-task and by-time booking, matching | Customer app | M4 | mobile | API-BKG, CUS-HOME |
| CUS-BKGS | Bookings list, detail & cancel | Customer app | M4 | mobile | API-BKG |
| CUS-QUOTE | Painter quote request | Customer app | M4 | api, mobile | API-BKG, CUS-HOME |
| CUS-CREW | Mason and helpers for a day | Customer app | M4 | api, mobile | API-BKG, CUS-HOME |
| CUS-FEST | Festival packs | Customer app | M4 | api, mobile | API-CAT, CUS-BOOK |
| CUS-TRACK | Worker tracking, job in progress & material bill | Customer app | M5 | mobile | API-JOB, CUS-BOOK |
| CUS-PAY | Job done, pay & receipt | Customer app | M6 | mobile | API-PAY, CUS-TRACK |
| CUS-SUP | Ratings, problems, help & notifications | Customer app | M7 | mobile | API-NTF, CUS-PAY |
| CUS-REG | Regular help management & substitute notice | Customer app | M8 | mobile | API-REG, CUS-BOOK |
| PAR-ONB | Partner sign-up: language, phone, trade | Partner app | M1 | mobile | API-AUTH, PLT-I18N |
| PAR-KYC | Partner identity, UPI & review status | Partner app | M1 | api, mobile | API-AUTH, PAR-ONB |
| PAR-PRO | Partner profile | Partner app | M3 | mobile | API-ACC, PAR-KYC |
| PAR-HOME | Partner home, job offers, my jobs & availability | Partner app | M4 | api, mobile | API-BKG, PAR-KYC |
| PAR-JOB | Partner job execution | Partner app | M5 | api, mobile | API-JOB, PAR-HOME |
| PAR-SAF | Partner safety: SOS | Partner app | M5 | api, mobile | API-JOB |
| PAR-ERN | Partner earnings & payouts | Partner app | M6 | mobile | API-PAY, PAR-JOB |
| PAR-SUP | Partner ratings & notifications | Partner app | M7 | mobile | API-NTF, PAR-JOB |
| PAR-GRO | Partner growth: regular clients & training | Partner app | M8 | mobile | API-REG, PAR-HOME |
| ADM-AUTH | Admin sign-in with two-step code | Admin console | M1 | admin | API-AUTH |
| ADM-VER | Worker verification queue | Admin console | M1 | admin, api | ADM-AUTH, PAR-KYC |
| ADM-RTC | Rate cards | Admin console | M2 | admin, api | ADM-AUTH, API-CAT |
| ADM-DSP | Dispatch desk | Admin console | M4 | admin, api | ADM-AUTH, API-BKG |
| ADM-FIN | UPI payouts, payments & refunds | Admin console | M6 | admin, api | ADM-AUTH, API-PAY |
| ADM-OPS | Ops dashboard | Admin console | M9 | admin, api | ADM-DSP, API-BKG |
| ADM-BKG | Bookings & booking detail | Admin console | M9 | admin, api | API-BKG |
| ADM-CUS | Customers & Customer 360 | Admin console | M9 | admin, api | API-BKG |
| ADM-WRK | Workers directory & Worker 360 | Admin console | M9 | admin, api | ADM-VER |
| ADM-CAMP | Field camps & skill tests | Admin console | M9 | admin, api | ADM-VER |
| ADM-DIS | Disputes | Admin console | M9 | admin, api | API-NTF |
| ADM-SOC | Societies & RWAs | Admin console | M9 | admin, api | API-ACC |
| ADM-RPT | Reports | Admin console | M9 | admin, api | ADM-BKG, ADM-FIN |
| ADM-BRD | Broadcast | Admin console | M9 | admin, api | API-NTF |
| ADM-STF | Staff & roles | Admin console | M9 | admin, api | ADM-AUTH |
| ADM-SET | Settings | Admin console | M9 | admin, api | ADM-AUTH, API-BKG |
| ADM-AUD | Audit log | Admin console | M9 | admin, api | ADM-AUTH |

## 3. Target users and personas

### 3.1 Customer household (Anita, a resident of a gated society)

- Lives in a flat in a society (for example "Tower B, Flat 1204"); some customers live in independent houses.
- Wants dependable daily help (cook, house help) and quick, fairly priced repairs.
- Pays by UPI, after the job; uses WhatsApp.
- Cares that the worker is verified, that the gate is informed, that her number stays private on calls, and that a no-show is handled.
- Language: English in the mockup, with a Hindi toggle.

### 3.2 Partner / worker (Ramesh, electrician; Sunita, cook; Suresh, mason)

- Trades in the mockup: house help, cook, electrician, plumber, carpenter, painter, mason (mistri) and helper (beldar), party helper.
- Two tiers visible in the mockup: **Helper tier** (helper/beldar jobs only) and **Trade tier** (trade jobs and day rate after a passed skill test). The dispatch desk also labels candidates Skilled, Standard and Helper; how these map to tiers is an open question.
- Phone-first, Hindi first, may have low literacy: large text (body 16-18), buttons 60 high, recorded Hindi audio, every action reachable with one thumb.
- May sign up alone or with an ops agent at a field camp.
- Wants same-day payment to UPI, accident cover, clear job details, and a safe way to call off.

### 3.3 Ops, verification and finance staff

- **Ops:** dispatch, bookings, customers, disputes, broadcast.
- **Verification:** approve workers, skill-test results.
- **Finance:** UPI payouts, refunds, rate cards, commission.
- **Admin:** everything, including staff, settings and audit log.
- Roles matrix: section 10.4.

### 3.4 Others (not users of the apps)

- Gate security and RWAs: receive a gate pass/code via WhatsApp; societies have RWA records in admin.

## 4. Goals and non-goals

### 4.1 Goals

1. Let a household book any supported service in a few steps and pay after the job.
2. Match each booking to a verified, nearby worker quickly, and escalate to ops when matching stalls.
3. Make every home visit safe: verification before entry, gate code, start code, geofence, SOS.
4. Guarantee continuity of recurring help through substitutes.
5. Keep prices transparent: rate cards, no markup on material, tips 100% to the worker.
6. Pay workers the same day to their UPI ID.
7. Give ops one set of tools for dispatch, verification, disputes, pricing and finance.
8. Make the partner app usable by Hindi-first, low-literacy workers.

### 4.2 Non-goals (for this release)

- Languages other than Hindi and English. The mockup states "No other languages."
- Service areas other than the Greater Noida West service area (a settings field, so expansion is configuration, but not scoped).
- Password sign-in for customers or partners (OTP only).
- Card, net-banking or wallet payments (Assumption: UPI only, as in the mockup).
- Staff self sign-up for admin.
- A worker-to-customer marketplace with free-form bidding. Pricing is set by rate cards, day rate or quote.
- Native admin mobile app.

## 5. Success metrics (to track, no targets set)

Targets are intentionally not defined here. The admin mockup shows sample targets; the real ones are an open question (section 16).

**Marketplace health**
- Fill rate (filled bookings divided by booked), overall and by category.
- Median time to assign, overall and by category.
- No-shows (worker no-show count and how many were covered by substitutes).
- Bookings per day by category.
- Workers online versus verified workers.
- Offer acceptance rate and offer timeout rate.
- Substitute coverage rate and time to substitute.

**Customer**
- New customers, activation (first booking), repeat bookings.
- Off-app risk: repeat customers (3 or more bookings) with no booking for 14+ days.
- Rating of workers, dispute rate, rework requests inside the guarantee window.
- Payment success rate; AutoPay failure rate.
- Cancellation rate before and after assignment.

**Partner**
- Sign-up funnel conversion by onboarding step (language, phone, trade, identity, UPI, review).
- Time from submission to approval; police verification turnaround.
- Skill test pass rate and helper-to-trade tier conversion.
- Payout success and same-day payout rate.
- Partner retention and rating.

**Operations and finance**
- Disputes opened, SLA breaches, time to resolve.
- Refund amount and rate.
- Payout failures.
- SOS alerts and time to acknowledge.

## 6. Scope per surface and functional requirements

Each surface is split into modules. A module is one GitHub Epic: its heading carries the module ID, milestone, repos and dependencies; each requirement (`XXX-YYY-NN`) is sized for one issue and has acceptance criteria written as a checklist. A requirement whose acceptance list covers several independent behaviours may be split into several issues when it is picked up. Repos: `api` = hearthly-api, `admin` = hearthly-admin, `mobile` = hearthly-mobile. The Screens line refers to IDs in the Screen index (C = customer, P = partner, A = admin) in [DESIGN_SPEC](DESIGN_SPEC.md).

### 6.1 Platform and foundation

#### PLT-FND · Foundation, environments & CI

- **Milestone:** M0 Foundation
- **Repos:** api, admin, mobile
- **Depends on:** none
- **Screens:** none
- **Goal:** Three repos running locally and in CI with a shared Supabase project and migration ownership in hearthly-api.

**PLT-FND-01 · Repo scaffolds and tooling** (repos: api, admin, mobile)
- [ ] hearthly-api (Node.js, Express 5, TypeScript, /api/v1), hearthly-admin (Next.js 16 App Router) and hearthly-mobile (React Native CLI) build and lint cleanly from main.
- [ ] Each repo has a README with run instructions.

**PLT-FND-02 · Supabase project and migration pipeline** (repos: api)
- [ ] Migrations live only in hearthly-api and apply to local, staging and production in order.
- [ ] An empty database can be rebuilt from migrations alone.

**PLT-FND-03 · Environments and secrets** (repos: api, admin, mobile)
- [ ] Local, staging and production environments are documented; no secret is committed.
- [ ] Each client reads its API base URL and Supabase keys from environment config.

**PLT-FND-04 · CI pipeline** (repos: api, admin, mobile)
- [ ] Every pull request runs lint, type-check and tests in each repo.
- [ ] Main is protected and requires a green run.

**PLT-FND-05 · API skeleton: health, versioning, error format, request validation** (repos: api)
- [ ] GET /api/v1/health returns 200.
- [ ] All errors use one JSON error shape with a stable code field.
- [ ] Request bodies are validated and rejected with 400 on failure.

**PLT-FND-06 · GitHub Project and issue conventions** (repos: api, admin, mobile)
- [ ] Issues carry the module ID and requirement ID in the title and the milestone label M0-M10.
- [ ] Issues are on the "Hearthly Roadmap" project.

#### PLT-DSN · Design system & shared components

- **Milestone:** M0 Foundation
- **Repos:** admin, mobile
- **Depends on:** PLT-FND
- **Screens:** none
- **Goal:** Tokens and shared components built once from the Design spec; screens only compose them.

**PLT-DSN-01 · Design tokens in code (mobile theme.ts and admin CSS variables)** (repos: admin, mobile)
- [ ] Colors, type scale, spacing, radius and size tokens match docs/DESIGN_SPEC.md exactly.
- [ ] No screen uses a raw value that is not a token.

**PLT-DSN-02 · Fonts: Baloo 2 and Hind** (repos: admin, mobile)
- [ ] Mobile bundles the TTF files; admin loads them from Google Fonts.
- [ ] Devanagari and Latin glyphs render in both fonts.

**PLT-DSN-03 · Mobile shared components** (repos: mobile)
- [ ] PrimaryButton (customer and partner), SecondaryButton, DestructiveButton, IconButton, ListenButton, ChoiceChip, FilterChip, SegmentedControl, RadioCard, Stepper, TextField, PhoneField, OtpField, Card, WorkerCard, StatusPill, Banner, StepProgress, BottomTabBar, BottomSheet, StickyFooter and TopBar exist per ComponentsMobile.
- [ ] Each has loading, disabled and error states where the spec lists them.

**PLT-DSN-04 · Admin shared components** (repos: admin)
- [ ] Sidebar, NavItem, PageHeader, KpiTile, Panel, DataTable, Pills, FilterBar and Tabs exist per ComponentsAdmin.
- [ ] Layout works from 1440 px down to 1024 px and stacks the sidebar below about 800 px.

**PLT-DSN-05 · Icon set** (repos: admin, mobile)
- [ ] Lucide icons (lucide-react-native and lucide-react) are used with the mapping in the spec.
- [ ] Sizes follow the spec (14-16 pills, 18-20 rows, 22 top bar, 24 partner tabs).

**PLT-DSN-06 · State patterns: loading, error, empty** (repos: admin, mobile)
- [ ] Every screen has a skeleton (indigoSoft), an error Banner with retry, and an empty state (icon, one line, one action).

**PLT-DSN-07 · Formatting helpers** (repos: admin, mobile)
- [ ] Money uses Intl.NumberFormat en-IN with no decimals unless paise exist.
- [ ] Dates use month-name style (Mon, Nov 2); times are IST.
- [ ] Phone numbers format as +91 5+5; Aadhaar only ever shows as XXXX XXXX 4821.

#### PLT-I18N · Localisation (English and Hindi)

- **Milestone:** M1 Auth & Onboarding
- **Repos:** api, mobile
- **Depends on:** PLT-DSN
- **Screens:** none
- **Goal:** Customer app English with a Hindi toggle; Partner app Hindi first with an English toggle; admin English only.

**PLT-I18N-01 · String catalogue and language switch in mobile** (repos: mobile)
- [ ] All user-facing strings come from a catalogue with en and hi sets.
- [ ] Switching language applies without restart and persists.

**PLT-I18N-02 · Language preference stored on the profile** (repos: api)
- [ ] profiles.language accepts en or hi and is returned by the profile API.
- [ ] The app uses it on next sign-in.

**PLT-I18N-03 · Hindi layout rules** (repos: mobile)
- [ ] Devanagari text uses line height of at least 1.3 and is never uppercased or letter-spaced.
- [ ] Layouts hold at 130% system font size without clipping.

**PLT-I18N-04 · Recorded Hindi audio for ListenButton** (repos: api, mobile)
- [ ] Each partner screen with instructions plays a recorded Hindi clip from the ListenButton.
- [ ] Audio assets are served from Storage or the CDN.

#### PLT-OFF · Offline & resilience states

- **Milestone:** M2 Home & Catalog
- **Repos:** mobile
- **Depends on:** PLT-DSN
- **Screens:** C33
- **Goal:** A shared offline state used by every mobile screen.

**PLT-OFF-01 · Connectivity detection and offline screen** (repos: mobile)
- [ ] When connectivity is lost, screens show the shared Offline state with a retry action (C33).
- [ ] Returning online refreshes the current screen.

**PLT-OFF-02 · Cached read-only data** (repos: mobile)
- [ ] Home, bookings list and earnings show last known data with a "last updated" cue when offline.
- [ ] Write actions are disabled with an explanation while offline.

#### PLT-REL · Release: hardening, store builds, go-live

- **Milestone:** M10 Release
- **Repos:** api, admin, mobile
- **Depends on:** PLT-FND
- **Screens:** none
- **Goal:** Production readiness across all three repos.

**PLT-REL-01 · Observability** (repos: api, admin, mobile)
- [ ] Errors and API latency are captured in each repo with alerts to the team.
- [ ] Booking, payment and payout events are traceable end to end by booking ID.

**PLT-REL-02 · Security and privacy review** (repos: api, admin, mobile)
- [ ] RLS policies are reviewed for every table; DPDP checklist in PRD section 14.3 is signed off.
- [ ] Penetration test findings of high severity are closed.

**PLT-REL-03 · Accessibility and device QA** (repos: mobile)
- [ ] Screens pass the 44 x 44 target rule, 130% text scale and screen-reader labels on Android and iOS.
- [ ] A screenshot from Android and iOS sits beside each artboard in review.

**PLT-REL-04 · Store submissions** (repos: mobile)
- [ ] Android and iOS builds are submitted with privacy disclosures matching PRD section 14.3.

**PLT-REL-05 · Production data setup** (repos: api, admin)
- [ ] Service area, rate cards, settings, staff accounts and DLT SMS templates are loaded in production.

**PLT-REL-06 · Pilot launch runbook** (repos: api, admin, mobile)
- [ ] Support, dispatch and verification runbooks exist; on-call owner is named.

#### PLT-INF · Infrastructure & deployment

- **Milestone:** M0 Foundation
- **Repos:** api, admin, mobile
- **Depends on:** PLT-FND
- **Screens:** none
- **Goal:** Hosted staging and production environments with automated deploys, so every merged change is running somewhere testable and production releases are controlled.

**PLT-INF-01 · Hosted Supabase projects: staging and production** (repos: api)
- [ ] Both projects exist in the Mumbai region with phone auth and TOTP MFA enabled.
- [ ] Migrations reach staging automatically after merge and production only through an approved release job.
- [ ] Anon and service-role keys live only in secret stores.

**PLT-INF-02 · API hosting and continuous deployment** (repos: api)
- [ ] After a merge to main, the staging API answers GET /api/v1/health with 200 within 10 minutes.
- [ ] Production deploys only through an approved job, and a rollback to the previous release is documented and tested once.

**PLT-INF-03 · Admin hosting on Vercel with preview deploys** (repos: admin)
- [ ] Every PR gets a preview URL that signs in against staging.
- [ ] Production promotion is a manual step.

**PLT-INF-04 · Secrets and environment configuration in CI/CD** (repos: api, admin, mobile)
- [ ] Deploy jobs read secrets only from GitHub environments or the host's secret store.
- [ ] A committed secret is blocked or flagged by CI.

**PLT-INF-05 · Domains, DNS and TLS** (repos: api, admin)
- [ ] Staging and production API and admin are reachable on HTTPS custom domains.
- [ ] CORS allows only the admin origins of the same environment.

**PLT-INF-06 · Transactional email (SMTP) for Supabase Auth** (repos: api)
- [ ] Admin invite and password reset emails are delivered from the product domain and pass SPF/DKIM.
- [ ] The built-in Supabase email sender is not used in staging or production.

**PLT-INF-07 · Branch protection and required checks** (repos: api, admin, mobile)
- [ ] A direct push or a PR with failing CI cannot land on main.

**PLT-INF-08 · Database backups and point-in-time recovery** (repos: api)
- [ ] PITR is enabled on production.
- [ ] One restore drill has been completed and the runbook is in the docs.

**PLT-INF-09 · Mobile build variants and CI builds** (repos: mobile)
- [ ] Staging and production builds install side by side and point at their own backends.
- [ ] Each PR produces a downloadable Android build.

**PLT-INF-10 · Firebase project and APNs key for push notifications** (repos: api, mobile)
- [ ] A test push from the Firebase console reaches a staging build on Android and iOS.
- [ ] The API can send a push using the stored service account (unblocks API-NTF-01).

#### PLT-VND · Vendor & account onboarding (long lead time)

- **Milestone:** M0 Foundation
- **Repos:** docs
- **Depends on:** none
- **Screens:** none
- **Goal:** Start the business sign-ups the product depends on now, because approvals take days to weeks and block real OTP, KYC, payments and store releases. These are non-code tasks; each ends with credentials in the secret store and the stub adapter swapped for the real one. Checklist: docs/VENDORS.md.

**PLT-VND-01 · SMS and WhatsApp provider with TRAI DLT registration** (repos: docs), lead time 1-3 weeks
- [ ] OTP SMS is delivered to numbers on all major Indian operators from staging.
- [ ] Approved template IDs are recorded in docs/VENDORS.md.

**PLT-VND-02 · DigiLocker / API Setu access for Aadhaar eKYC** (repos: docs), lead time 2-6 weeks
- [ ] Sandbox credentials work against the DigiLocker adapter in staging.
- [ ] Production access is approved or a dated plan exists.

**PLT-VND-03 · Payment gateway: UPI collect, AutoPay, payouts and VPA validation** (repos: docs), lead time 1-3 weeks
- [ ] Test-mode keys are in the staging secret store and VPA validation works in sandbox.
- [ ] Live activation is submitted.

**PLT-VND-04 · Apple Developer Program and Google Play Console accounts** (repos: docs), lead time 1-2 weeks (longer if a D-U-N-S number is needed)
- [ ] Both accounts are active, bundle IDs are reserved, and a test build can reach TestFlight and Play internal testing.

**PLT-VND-05 · Police verification provider** (repos: docs), lead time 1-3 weeks
- [ ] A provider is chosen with known turnaround and cost; API or manual status update path is decided (feeds ADM-VER).

**PLT-VND-06 · Maps, geocoding and live location provider** (repos: docs), lead time days
- [ ] Restricted keys exist for Android, iOS and server, with billing alerts configured.

**PLT-VND-07 · Face match and liveness provider for partner selfies** (repos: docs), lead time 1-2 weeks
- [ ] A provider and thresholds are chosen; sandbox credentials work against the face-match adapter.

**PLT-VND-08 · Legal and compliance basics: privacy policy, terms, DPDP** (repos: docs), lead time 1-4 weeks
- [ ] Privacy policy and terms are published at stable URLs.
- [ ] A grievance officer and retention periods are named in the PRD.

### 6.2 Backend / API

#### API-AUTH · Auth, profiles & KYC services

- **Milestone:** M1 Auth & Onboarding
- **Repos:** api
- **Depends on:** PLT-FND
- **Screens:** none
- **Goal:** Phone OTP for customers and partners, email plus TOTP MFA for admin, role claims and KYC intake.

**API-AUTH-01 · Phone OTP request and verify** (repos: api)
- [ ] POST /api/v1/auth/otp sends a 6-digit OTP through Supabase Auth.
- [ ] Verify returns a session; returning users get an existing profile, new numbers get a new profiles row with the chosen role.

**API-AUTH-02 · OTP abuse limits** (repos: api)
- [ ] Resend is blocked for 30 seconds.
- [ ] Five wrong codes lock the number for 15 minutes with a clear error code.

**API-AUTH-03 · Role model and guards** (repos: api)
- [ ] profiles.role is customer, partner or admin; middleware rejects calls from the wrong role with 403.
- [ ] Roles cannot be changed by the client.

**API-AUTH-04 · Customer profile and first address endpoints** (repos: api)
- [ ] Name (required), email (optional) and first address can be saved in one onboarding call.
- [ ] Empty name returns a validation error.

**API-AUTH-05 · Partner onboarding endpoints** (repos: api)
- [ ] Trade, experience, work area, optional referral code, UPI ID and consent flags are stored on partner_profiles.
- [ ] Status values: draft, under_review, approved, not_approved.

**API-AUTH-06 · KYC intake: DigiLocker, selfie, police consent** (repos: api)
- [ ] Aadhaar result is stored as last 4 digits plus a verification reference; full Aadhaar number is never stored.
- [ ] Selfie is stored in a private bucket and compared to the ID photo; mismatch sets a reviewable flag.
- [ ] Police consent timestamp is recorded.

**API-AUTH-07 · UPI ID validation with name match** (repos: api)
- [ ] Submitted UPI ID is validated through the payments provider and its account name is compared with the KYC name.
- [ ] Mismatch returns name_mismatch without clearing the entered value.

**API-AUTH-08 · Admin sign-in with TOTP MFA enforcement** (repos: api, admin)
- [ ] Admin accounts require email, password and a 6-digit authenticator code.
- [ ] Five wrong passwords lock the account for 15 minutes.
- [ ] Every sign-in is written to audit_logs.

#### API-CAT · Catalog, rate cards & pricing service

- **Milestone:** M2 Home & Catalog
- **Repos:** api
- **Depends on:** PLT-FND
- **Screens:** none
- **Goal:** Service categories, services, rate cards, packs and the pricing calculator used by all booking types.

**API-CAT-01 · Categories and services read API** (repos: api)
- [ ] GET /api/v1/catalog returns active categories (House help, Cook, Electrician, Plumber, Carpenter, Painter, Mason and helper, Party helper) and their services.
- [ ] Inactive items are hidden from customers.

**API-CAT-02 · Rate card model with effective dates** (repos: api)
- [ ] A rate card row holds unit, customer price, worker payout, commission, and effective-from date.
- [ ] Only the version effective now is used for new bookings.

**API-CAT-03 · Pricing calculator** (repos: api)
- [ ] Given selected items, quantities, duration or crew, returns line items, subtotal, convenience fee ([FEE], configurable) and totals.
- [ ] Material is returned as "at cost, approved by customer", never as a number.

**API-CAT-04 · Festival surge rules** (repos: api)
- [ ] A surge applies a percentage to the customer price and the same percentage to worker payout within its date window.
- [ ] Prices shown before booking include the surge.

**API-CAT-05 · Packs read API** (repos: api)
- [ ] Packs (for example Diwali packs) list included services, price and slot availability.

#### API-ACC · Account, address & societies API

- **Milestone:** M3 Profile & Account
- **Repos:** api
- **Depends on:** API-AUTH
- **Screens:** none
- **Goal:** Customer and partner account data, saved addresses and the societies list.

**API-ACC-01 · Saved addresses CRUD** (repos: api)
- [ ] Customers can create, edit, delete and set a default address; at least one address must remain.
- [ ] Address stores society, tower, flat or independent-house flag, gate approval note and coordinates.

**API-ACC-02 · Societies lookup** (repos: api)
- [ ] GET /api/v1/societies searches society names; a society record carries RWA contact and gate rules.

**API-ACC-03 · Profile read and update** (repos: api)
- [ ] Name, email, language and WhatsApp opt-in can be changed.

**API-ACC-04 · Account deletion and data export request** (repos: api)
- [ ] A deletion request is recorded and processed per the DPDP section; open bookings block deletion with a clear message.

#### API-BKG · Booking & dispatch engine

- **Milestone:** M4 Booking & Dispatch
- **Repos:** api
- **Depends on:** API-CAT, API-ACC
- **Screens:** none
- **Goal:** Booking creation for all pricing models, matching, offers, assignment and the state machine.

**API-BKG-01 · Booking creation endpoint** (repos: api)
- [ ] POST /api/v1/bookings accepts fixed-task, by-time, crew, quote and pack bookings.
- [ ] The response includes price breakdown and initial status requested.

**API-BKG-02 · Booking state machine and status events** (repos: api)
- [ ] Only transitions in docs/FLOWS.md are allowed; each change writes a booking_status_events row with actor and time.

**API-BKG-03 · Matching and offer rounds** (repos: api)
- [ ] Offers go to verified, available partners of the right trade and tier near the address (radius from settings, sample 5 km).
- [ ] Each round offers to N workers at once (setting) with a timeout (setting).

**API-BKG-04 · Accept and decline offers with race safety** (repos: api)
- [ ] First valid accept wins; others see "taken by someone else".
- [ ] Expired offers cannot be accepted.

**API-BKG-05 · Escalation to dispatch desk** (repos: api)
- [ ] Bookings unfilled after the configured minutes appear in the dispatch queue.

**API-BKG-06 · Manual assign and offer by ops** (repos: api, admin)
- [ ] Ops can assign or offer to a ranked candidate; assignment confirms without waiting.

**API-BKG-07 · Cancellation rules** (repos: api)
- [ ] Cancelling before assignment is free; after assignment a fee applies ([FEE], customer-paid, worker-paid).

**API-BKG-08 · Quote request lifecycle** (repos: api)
- [ ] Painter quote request creates a site visit, then a quote the customer can accept or decline.

**API-BKG-09 · Gate code issuance** (repos: api)
- [ ] A 4-digit gate code is generated per assignment and shared with the worker and gate via WhatsApp.

#### API-JOB · Job execution, tracking & safety services

- **Milestone:** M5 Job Execution & Safety
- **Repos:** api
- **Depends on:** API-BKG
- **Screens:** none
- **Goal:** Live tracking, start code, material bills, completion and SOS.

**API-JOB-01 · Realtime location and ETA** (repos: api)
- [ ] Partner location is written during on-the-way and read by the customer through Supabase Realtime channel scoped to the booking.
- [ ] Location sharing stops when the job starts.

**API-JOB-02 · Arrival with geofence check** (repos: api)
- [ ] Start-code entry is accepted only inside the address geofence.
- [ ] Outside the fence returns outside_geofence.

**API-JOB-03 · Start code verification** (repos: api)
- [ ] 4-digit start code is checked against the booking; wrong codes are rejected and counted.

**API-JOB-04 · Material bill submit and approve** (repos: api)
- [ ] Partner submits bill photo and line items; customer approves or asks a question.
- [ ] Approval is recorded with time and amount; no markup is added.

**API-JOB-05 · Job completion** (repos: api)
- [ ] Partner marks done; booking moves to awaiting_payment with the final bill.

**API-JOB-06 · Call-off and substitute trigger** (repos: api)
- [ ] When a partner calls off, the substitute flow is started and the customer is notified.

**API-JOB-07 · SOS alert intake** (repos: api)
- [ ] SOS creates an alert with location, notifies ops and stores an audit record.

**API-JOB-08 · Masked calling** (repos: api)
- [ ] Customer and worker calls go through a masked number; real numbers are not exposed.

#### API-PAY · Payments, refunds & payouts services

- **Milestone:** M6 Payments & Payouts
- **Repos:** api
- **Depends on:** API-JOB
- **Screens:** none
- **Goal:** UPI collection, AutoPay mandates, tips, same-day worker payouts and refunds.

**API-PAY-01 · Payment intent and UPI collection** (repos: api)
- [ ] Creates a payment for the final bill plus tip through the payments gateway.
- [ ] Success and failure webhooks update payment status idempotently.

**API-PAY-02 · Tip handling** (repos: api)
- [ ] Tip is recorded separately and paid out 100% to the worker.

**API-PAY-03 · UPI AutoPay mandate** (repos: api)
- [ ] A mandate with a monthly cap can be created, debited and cancelled for regular help.

**API-PAY-04 · Worker payout to UPI** (repos: api)
- [ ] Each completed and paid job creates a payout to the worker UPI the same day; failures are retried and surfaced.

**API-PAY-05 · Refunds** (repos: api)
- [ ] A refund can be created, approved by finance and linked to the payment.

**API-PAY-06 · Receipts** (repos: api)
- [ ] Each paid booking has a receipt with line items, material at cost and tip.

**API-PAY-07 · Ledger and reconciliation export** (repos: api)
- [ ] Payments, refunds and payouts are exportable per day for reconciliation.

#### API-NTF · Notifications, ratings & support services

- **Milestone:** M7 Ratings, Support & Notifications
- **Repos:** api
- **Depends on:** API-BKG
- **Screens:** none
- **Goal:** Push, SMS, WhatsApp, ratings and dispute intake.

**API-NTF-01 · Device token registry and push send** (repos: api)
- [ ] Devices register FCM or APNs tokens; push is sent per event with deep link payloads.

**API-NTF-02 · Notification inbox** (repos: api)
- [ ] Each event writes a notifications row readable by its owner only.

**API-NTF-03 · SMS and WhatsApp with DLT templates** (repos: api)
- [ ] Transactional SMS use approved DLT templates; broadcast is blocked when no template exists.

**API-NTF-04 · Ratings both ways** (repos: api)
- [ ] Customer rates worker and worker rates customer once per booking; ratings of 1-2 stars require a reason.

**API-NTF-05 · Problem reports and disputes** (repos: api)
- [ ] A report creates a dispute linked to the booking with category, text and photos.
- [ ] Disputes have an SLA timestamp.

#### API-REG · Regular help & partner growth services

- **Milestone:** M8 Regular Help & Partner Growth
- **Repos:** api
- **Depends on:** API-PAY
- **Screens:** none
- **Goal:** Recurring plans, substitutes, availability, training and referrals.

**API-REG-01 · Regular help plan model** (repos: api)
- [ ] A plan stores worker, schedule (daily, weekdays, picked days), time slot, start date and AutoPay mandate.
- [ ] Daily visit bookings are generated ahead of time from the plan.

**API-REG-02 · Skip, pause and end** (repos: api)
- [ ] Skip a day, pause for a date range and end service all update future visits and billing.

**API-REG-03 · Substitute logic** (repos: api)
- [ ] If the regular worker cannot come, a verified substitute is offered first, preferring a known substitute; the radius widens if none accepts in the configured time.
- [ ] Customer pays the regular rate only.

**API-REG-04 · Monthly billing against AutoPay** (repos: api)
- [ ] Visits are totalled and debited within the mandate cap; failures notify customer and ops.

**API-REG-05 · Partner availability and training records** (repos: api)
- [ ] Partners save weekly availability; skill tests and training completions are stored.

**API-REG-06 · Referrals** (repos: api)
- [ ] A referral code links a new partner to the referring partner.

### 6.3 Customer app

#### CUS-AUTH · Customer sign-up & login

- **Milestone:** M1 Auth & Onboarding
- **Repos:** mobile
- **Depends on:** API-AUTH, PLT-I18N
- **Screens:** C01, C02, C03, C04, C05
- **Goal:** One flow for new and returning customers; mobile number plus OTP is the only sign-in, no password.

**CUS-AUTH-01 · Welcome with language choice** (repos: mobile)
- [ ] Shows English or हिंदी selection; choice persists.
- [ ] Signed-in users skip straight to Home.

**CUS-AUTH-02 · Mobile number entry** (repos: mobile)
- [ ] Fixed +91 prefix, numeric keypad, 5+5 formatting, WhatsApp opt-in.
- [ ] Invalid number shows an inline error; Sending state is visible.

**CUS-AUTH-03 · OTP verification** (repos: mobile)
- [ ] 6 boxes auto-fill from SMS on Android and iOS.
- [ ] Wrong code shows an error; resend is available after 30 s; five wrong tries lock for 15 min.

**CUS-AUTH-04 · Name (new users only)** (repos: mobile)
- [ ] Name is required, email optional; empty name shows an error.
- [ ] Helper text states workers see first name only.

**CUS-AUTH-05 · Home address (new users only)** (repos: mobile)
- [ ] Collects society, tower, flat and how the gate approves visitors; supports flat or independent house.
- [ ] Location permission denied falls back to manual entry.

**CUS-AUTH-06 · Returning customers see only phone and OTP** (repos: mobile)
- [ ] An existing number skips name and address and lands on Home.

**CUS-AUTH-07 · Session persistence and log out** (repos: mobile)
- [ ] Session survives app restarts; log out clears it after a confirm dialog.

#### CUS-HOME · Customer home & catalog

- **Milestone:** M2 Home & Catalog
- **Repos:** mobile
- **Depends on:** API-CAT, CUS-AUTH
- **Screens:** C06, C07
- **Goal:** Home with address, search, regular help card, category grid and festival card; category rate card.

**CUS-HOME-01 · Home layout with address header and account button** (repos: mobile)
- [ ] Shows current address and account entry; tapping address opens switcher.

**CUS-HOME-02 · Search with voice entry** (repos: mobile)
- [ ] Search field filters services and workers by text; mic button starts a voice note describing the job.

**CUS-HOME-03 · Category grid** (repos: mobile)
- [ ] Eight categories (House help, Cook, Electrician, Plumber, Carpenter, Painter, Mason, Party helper) route to their booking screens.

**CUS-HOME-04 · Your regular help card** (repos: mobile)
- [ ] Shows regular worker, schedule and today status with Manage link; hidden when the customer has none.

**CUS-HOME-05 · Festival card** (repos: mobile)
- [ ] Seasonal card (Diwali packs) with See packs action; hidden off-season.

**CUS-HOME-06 · Electrician rate card screen** (repos: mobile)
- [ ] Segments Fixed task, By time and Quote; steppers for fixed items; footer shows item count and total.
- [ ] Not listed? Describe it opens voice note or text.

**CUS-HOME-07 · Bottom tab bar** (repos: mobile)
- [ ] Tabs Home, Bookings, Help, Account; active tab uses marigoldText.

#### CUS-ACC · Customer account & saved addresses

- **Milestone:** M3 Profile & Account
- **Repos:** mobile
- **Depends on:** API-ACC, CUS-AUTH
- **Screens:** C29, C30
- **Goal:** Account tab and saved address management.

**CUS-ACC-01 · Account screen** (repos: mobile)
- [ ] Shows name, phone, language switch, saved addresses, notifications, help and log out.

**CUS-ACC-02 · Saved addresses list and edit** (repos: mobile)
- [ ] Add, edit, delete and choose default; with one address, delete is disabled.

**CUS-ACC-03 · Language toggle** (repos: mobile)
- [ ] English and हिंदी switch is available and persists.

**CUS-ACC-04 · Log out confirm** (repos: mobile)
- [ ] Log out asks for confirmation before ending the session.

**CUS-ACC-05 · Delete account request** (repos: mobile)
- [ ] Customer can request deletion; confirmation explains what is kept for legal reasons.

#### CUS-BOOK · Fixed-task and by-time booking, matching

- **Milestone:** M4 Booking & Dispatch
- **Repos:** mobile
- **Depends on:** API-BKG, CUS-HOME
- **Screens:** C08, C09, C10, C11, C12, C13
- **Goal:** Job summary, scheduling, review, confirm, matching and cook by time.

**CUS-BOOK-01 · Job summary** (repos: mobile)
- [ ] Lists items with steppers and totals; supports photos, voice note, text notes and who buys material.
- [ ] Material choices: I provide, or worker buys at cost with bill approval.

**CUS-BOOK-02 · Pick a time** (repos: mobile)
- [ ] Date and slot picker with As soon as possible; fully booked days are disabled.

**CUS-BOOK-03 · Review and confirm** (repos: mobile)
- [ ] Shows address, slot, items, price (items, visit charge, material at cost, convenience fee [FEE]) and the pay-after-job note.
- [ ] Confirm shows a Submitting state and creates the booking.

**CUS-BOOK-04 · Finding a worker** (repos: mobile)
- [ ] Animated searching state until a worker accepts, then moves to tracking.

**CUS-BOOK-05 · No worker found** (repos: mobile)
- [ ] After escalation fails, shows apology with retry, change time or contact support.

**CUS-BOOK-06 · Book a cook by time** (repos: mobile)
- [ ] Choose 1 to 4 hours, frequency (Once, Daily, Weekdays, Pick days), slot, start date and preferences (vegetarian kitchen, female cook, cuisine, no onion no garlic).
- [ ] Price shows per-hour rate x hours and monthly estimate; daily sets up UPI AutoPay.

**CUS-BOOK-07 · Gate approval info** (repos: mobile)
- [ ] Review screen states the customer approves the worker at the gate and a 4-digit gate code is shared.

#### CUS-BKGS · Bookings list, detail & cancel

- **Milestone:** M4 Booking & Dispatch
- **Repos:** mobile
- **Depends on:** API-BKG
- **Screens:** C24, C25, C27
- **Goal:** Upcoming and past bookings and cancellation.

**CUS-BKGS-01 · Bookings tab with Upcoming, Regular help and Past** (repos: mobile)
- [ ] Tabs list bookings by status; empty state per tab.

**CUS-BKGS-02 · Past booking detail** (repos: mobile)
- [ ] Shows items, bill, material, tip, worker and the rework guarantee status (expired state).

**CUS-BKGS-03 · Cancel booking sheet** (repos: mobile)
- [ ] Free cancel shown before assignment; after assignment shows the fee ([FEE]) and a safe Keep booking primary.

**CUS-BKGS-04 · Reschedule** (repos: mobile)
- [ ] Assumption: customer can change time before assignment using Pick a time.

#### CUS-QUOTE · Painter quote request

- **Milestone:** M4 Booking & Dispatch
- **Repos:** api, mobile
- **Depends on:** API-BKG, CUS-HOME
- **Screens:** C15
- **Goal:** Quote-based booking for painting.

**CUS-QUOTE-01 · Quote request form** (repos: mobile)
- [ ] Captures scope (one wall, one room, full flat 2 BHK), approximate sq ft, putty needed, who buys paint, photos and preferred site-visit days.

**CUS-QUOTE-02 · Site visit fee** (repos: api, mobile)
- [ ] A site visit fee (sample ₹99) is shown and credited to the job if the painter is booked.
- [ ] Customer pays the quote only after accepting it.

**CUS-QUOTE-03 · Quote received card** (repos: mobile)
- [ ] Shows quoted price with Accept and Decline.

#### CUS-CREW · Mason and helpers for a day

- **Milestone:** M4 Booking & Dispatch
- **Repos:** api, mobile
- **Depends on:** API-BKG, CUS-HOME
- **Screens:** C14
- **Goal:** Day-rate crew booking.

**CUS-CREW-01 · Crew composition** (repos: mobile)
- [ ] Stepper for mason and helpers; at least 1 mason; shows per-day rates.

**CUS-CREW-02 · Date, duration, photos and voice note** (repos: mobile)
- [ ] Date picker, full-day duration, photos and voice note.

**CUS-CREW-03 · Material options** (repos: mobile)
- [ ] I provide material, or mistri buys and customer pays at cost with bill photo and no markup.

**CUS-CREW-04 · Request crew and total** (repos: api, mobile)
- [ ] Total shows mason plus helpers per day with material at cost; Request crew submits.

#### CUS-FEST · Festival packs

- **Milestone:** M4 Booking & Dispatch
- **Repos:** api, mobile
- **Depends on:** API-CAT, CUS-BOOK
- **Screens:** C16
- **Goal:** Seasonal packs such as Diwali deep cleaning and light decoration.

**CUS-FEST-01 · Pack list and detail** (repos: mobile)
- [ ] Lists packs with contents and price; sold-out slots are disabled.

**CUS-FEST-02 · Pack booking** (repos: api, mobile)
- [ ] A pack flows through the standard schedule, review and confirm steps.

**CUS-FEST-03 · Festival surge price display** (repos: mobile)
- [ ] Any active surge is included in the displayed price before booking.

#### CUS-TRACK · Worker tracking, job in progress & material bill

- **Milestone:** M5 Job Execution & Safety
- **Repos:** mobile
- **Depends on:** API-JOB, CUS-BOOK
- **Screens:** C17, C18, C19
- **Goal:** Everything the customer sees between assignment and completion.

**CUS-TRACK-01 · Worker on the way** (repos: mobile)
- [ ] Shows worker card, ETA, live map position, call button (masked), gate code and states assigned, arriving, arrived.

**CUS-TRACK-02 · Job in progress** (repos: mobile)
- [ ] Shows started time, running timer and any pending material bill; no-bill state is covered.

**CUS-TRACK-03 · Material bill sheet** (repos: mobile)
- [ ] Bill photo (tap to zoom), line items, total, "paid at cost, no markup"; Approve and Ask a question actions; sheet cannot be dismissed without an answer.

**CUS-TRACK-04 · Share gate pass** (repos: mobile)
- [ ] Customer can share the visitor code with the gate through WhatsApp.

**CUS-TRACK-05 · Call-off handling in tracking** (repos: mobile)
- [ ] If the worker calls off, the screen shows the substitute status.

#### CUS-PAY · Job done, pay & receipt

- **Milestone:** M6 Payments & Payouts
- **Repos:** mobile
- **Depends on:** API-PAY, CUS-TRACK
- **Screens:** C20, C21
- **Goal:** UPI payment after the job.

**CUS-PAY-01 · Job done bill** (repos: mobile)
- [ ] Shows line items, approved material, total, tip chips (No tip, ₹20, ₹50, ₹100) and "tips go 100% to the worker".

**CUS-PAY-02 · Pay with any UPI app or UPI ID** (repos: mobile)
- [ ] Pay launches a UPI intent; Enter UPI ID is the alternative.
- [ ] Failed payment shows an error with Retry.

**CUS-PAY-03 · Payment successful** (repos: mobile)
- [ ] Shows confirmation and receipt link, then moves to rating.

#### CUS-SUP · Ratings, problems, help & notifications

- **Milestone:** M7 Ratings, Support & Notifications
- **Repos:** mobile
- **Depends on:** API-NTF, CUS-PAY
- **Screens:** C22, C26, C31, C32
- **Goal:** Feedback loops, support and the notification inbox.

**CUS-SUP-01 · Rate the worker** (repos: mobile)
- [ ] 1-5 stars; 1-2 stars asks what went wrong.

**CUS-SUP-02 · Report a problem** (repos: mobile)
- [ ] Choose a category, add text and photos; a sent confirmation follows.

**CUS-SUP-03 · Notifications inbox** (repos: mobile)
- [ ] Chronological list with unread marker and empty state; items deep-link to the booking.

**CUS-SUP-04 · Help and support** (repos: mobile)
- [ ] Searchable help topics with contact action; search results state covered.

**CUS-SUP-05 · Push permission and handling** (repos: mobile)
- [ ] App requests push permission after first booking and routes taps to the right screen.

#### CUS-REG · Regular help management & substitute notice

- **Milestone:** M8 Regular Help & Partner Growth
- **Repos:** mobile
- **Depends on:** API-REG, CUS-BOOK
- **Screens:** C23, C28
- **Goal:** Recurring help such as a daily cook.

**CUS-REG-01 · Manage regular help** (repos: mobile)
- [ ] Shows worker, schedule, month calendar (Present, Substitute, Skipped by you), visit count and amount so far.

**CUS-REG-02 · Skip a day, pause, change time or worker, end service** (repos: mobile)
- [ ] Each action confirms and updates the calendar and next debit.

**CUS-REG-03 · UPI AutoPay mandate card** (repos: mobile)
- [ ] Shows monthly cap and next debit date; failed state prompts a fix.

**CUS-REG-04 · Substitute arranged notice** (repos: mobile)
- [ ] Tells the customer who is coming instead; still-searching and skipped-today states covered.

**CUS-REG-05 · Substitute guarantee message** (repos: mobile)
- [ ] Customer sees "Substitute guarantee applied" and pays the regular rate only.

### 6.4 Partner app

#### PAR-ONB · Partner sign-up: language, phone, trade

- **Milestone:** M1 Auth & Onboarding
- **Repos:** mobile
- **Depends on:** API-AUTH, PLT-I18N
- **Screens:** P01, P02, P03
- **Goal:** First three steps of partner onboarding, Hindi first.

**PAR-ONB-01 · Language selection** (repos: mobile)
- [ ] Hindi is default with English option; choice persists.

**PAR-ONB-02 · Mobile and OTP with optional referral** (repos: mobile)
- [ ] Phone and OTP on one screen; optional referral by a fellow worker; wrong code state covered.

**PAR-ONB-03 · Trade and experience** (repos: mobile)
- [ ] Choose trade, years of experience and work area; nothing selected blocks Continue.

**PAR-ONB-04 · Step progress and ListenButton** (repos: mobile)
- [ ] Every step shows StepProgress (चरण n / 4) and a ListenButton that plays Hindi instructions.

**PAR-ONB-05 · Ops-assisted sign-up at field camps** (repos: api, mobile)
- [ ] An ops agent can complete the same steps on behalf of a worker (Assumption: via the admin camp tool).

#### PAR-KYC · Partner identity, UPI & review status

- **Milestone:** M1 Auth & Onboarding
- **Repos:** api, mobile
- **Depends on:** API-AUTH, PAR-ONB
- **Screens:** P04, P05, P06
- **Goal:** Aadhaar via DigiLocker, selfie, police consent, UPI ID and review status.

**PAR-KYC-01 · Identity via DigiLocker** (repos: mobile)
- [ ] Fetches Aadhaar through DigiLocker and shows name with XXXX XXXX 4821 only; full number is not stored.
- [ ] Pending state is shown while DigiLocker is in progress.

**PAR-KYC-02 · Selfie capture and match** (repos: mobile)
- [ ] Selfie is matched to the ID photo; mismatch asks to retake.

**PAR-KYC-03 · Police verification consent** (repos: mobile)
- [ ] Consent text explains data is sent to police and may take days; consent is required to continue.

**PAR-KYC-04 · UPI ID entry** (repos: api, mobile)
- [ ] Validates format (name@bank) and checks the bank name against the Aadhaar name; shows name mismatch and invalid ID errors.

**PAR-KYC-05 · Under review status** (repos: mobile)
- [ ] Shows police check sent and skill test booked; approved and not approved states (reason shown) covered.

**PAR-KYC-06 · Go online after approval** (repos: mobile)
- [ ] Approved partners can go online; accident cover is switched on.

#### PAR-PRO · Partner profile

- **Milestone:** M3 Profile & Account
- **Repos:** mobile
- **Depends on:** API-ACC, PAR-KYC
- **Screens:** P22
- **Goal:** Profile tab for partners.

**PAR-PRO-01 · Profile screen** (repos: mobile)
- [ ] Shows name, trade, tier (Helper or Trade), verification badges, language toggle and documents.

**PAR-PRO-02 · Expired document state** (repos: mobile)
- [ ] An expired document shows a danger banner with the action to renew.

**PAR-PRO-03 · Edit details** (repos: api, mobile)
- [ ] Partner can edit work area and trade details; sensitive KYC fields are read-only.

#### PAR-HOME · Partner home, job offers, my jobs & availability

- **Milestone:** M4 Booking & Dispatch
- **Repos:** api, mobile
- **Depends on:** API-BKG, PAR-KYC
- **Screens:** P07, P08, P09, P15, P16, P21
- **Goal:** Online toggle, nearby offers, incoming offer, job detail, my jobs and call-off.

**PAR-HOME-01 · Partner home** (repos: mobile)
- [ ] Greeting, language toggle, SOS button, online toggle with radius, today earnings and nearby jobs list with Accept and Decline; offline and no-offers states covered.

**PAR-HOME-02 · Incoming job offer** (repos: mobile)
- [ ] Full-screen offer with countdown ring, price, distance, time, society and tower only; full address is shown after accepting; ListenButton available.

**PAR-HOME-03 · Offer expired or taken** (repos: mobile)
- [ ] Expired and taken-by-someone-else states are shown.

**PAR-HOME-04 · Job detail** (repos: mobile)
- [ ] After accept, shows full address, items, photos, voice note, material choice and customer first name.

**PAR-HOME-05 · My jobs** (repos: mobile)
- [ ] Upcoming and Done tabs with empty states.

**PAR-HOME-06 · Call off (Can not come)** (repos: mobile)
- [ ] Partner picks a reason and sends; sent and substitute-found states covered.

**PAR-HOME-07 · Availability** (repos: api, mobile)
- [ ] Weekly availability saved with a toast; used by matching.

**PAR-HOME-08 · Realtime offers** (repos: api, mobile)
- [ ] New offers arrive by push and in-app update within the offer timeout.

#### PAR-JOB · Partner job execution

- **Milestone:** M5 Job Execution & Safety
- **Repos:** api, mobile
- **Depends on:** API-JOB, PAR-HOME
- **Screens:** P10, P11, P12, P13, P14
- **Goal:** On the way, arrival with start code, working, material bill and done.

**PAR-JOB-01 · On the way** (repos: mobile)
- [ ] Starts location sharing and shows navigation and ETA; running-late prompt covered.

**PAR-JOB-02 · Arrived and start code** (repos: mobile)
- [ ] Geofence confirms the partner is at the address; 4-digit start code from the customer is entered; outside-geofence and wrong-code states covered.
- [ ] Fallback explains the customer sees the code in their app and to call them.

**PAR-JOB-03 · Job in progress** (repos: mobile)
- [ ] Shows timer, items and actions to add a material bill or finish.

**PAR-JOB-04 · Add material bill** (repos: mobile)
- [ ] Photograph shop bill, enter lines and total; waits for approval; customer-asked-a-question state covered.

**PAR-JOB-05 · Job done** (repos: mobile)
- [ ] Marks complete; waiting-for-payment state until the customer pays.

#### PAR-SAF · Partner safety: SOS

- **Milestone:** M5 Job Execution & Safety
- **Repos:** api, mobile
- **Depends on:** API-JOB
- **Screens:** P24
- **Goal:** Emergency SOS available across the partner app.

**PAR-SAF-01 · SOS entry point on key screens** (repos: mobile)
- [ ] An SOS pill (rose, white 14/700, height 44) appears on home and offer or job screens.

**PAR-SAF-02 · SOS flow and alert sent** (repos: mobile)
- [ ] Confirms intent, sends location to ops, shows Alert sent state.

**PAR-SAF-03 · Ops handling of SOS** (repos: api, admin)
- [ ] SOS appears at the top of the ops dashboard and dispatch desk (Assumption).

#### PAR-ERN · Partner earnings & payouts

- **Milestone:** M6 Payments & Payouts
- **Repos:** mobile
- **Depends on:** API-PAY, PAR-JOB
- **Screens:** P17, P18
- **Goal:** Earnings tab with same-day UPI payouts.

**PAR-ERN-01 · Earnings screen** (repos: mobile)
- [ ] Shows today total, UPI destination, today payments with status, last 7 days chart and total; no-jobs-yet state covered.

**PAR-ERN-02 · Payout history** (repos: mobile)
- [ ] Lists payouts with date, amount and status.

**PAR-ERN-03 · Material refund line** (repos: mobile)
- [ ] Material reimbursed at cost is shown separately from earnings.

**PAR-ERN-04 · Accident cover and e-Shram help** (repos: mobile)
- [ ] Shows accident cover on and an offer to help create an e-Shram card (Assumption: opens a help request).

#### PAR-SUP · Partner ratings & notifications

- **Milestone:** M7 Ratings, Support & Notifications
- **Repos:** mobile
- **Depends on:** API-NTF, PAR-JOB
- **Screens:** P19, P25
- **Goal:** Ratings view and inbox.

**PAR-SUP-01 · Ratings screen** (repos: mobile)
- [ ] Shows average and recent reviews; fewer-than-5-ratings state explains why the average is hidden.

**PAR-SUP-02 · Rate the customer** (repos: mobile)
- [ ] After each job the partner rates the customer.

**PAR-SUP-03 · Notifications inbox** (repos: mobile)
- [ ] List with empty state and deep links.

#### PAR-GRO · Partner growth: regular clients & training

- **Milestone:** M8 Regular Help & Partner Growth
- **Repos:** mobile
- **Depends on:** API-REG, PAR-HOME
- **Screens:** P20, P23
- **Goal:** Cook regular clients and skill training.

**PAR-GRO-01 · Regular clients (cook)** (repos: mobile)
- [ ] Lists recurring households, schedule and monthly earnings; empty state covered.

**PAR-GRO-02 · Training and skill test** (repos: mobile)
- [ ] Shows training videos and the skill test booking (field camp); Test booked state covered.

**PAR-GRO-03 · Tier upgrade** (repos: mobile)
- [ ] After passing the skill test the partner sees the Trade tier and day rate; otherwise Helper tier only.

**PAR-GRO-04 · Referral share** (repos: api, mobile)
- [ ] Partner can share a referral code (Assumption).

### 6.5 Admin console

#### ADM-AUTH · Admin sign-in with two-step code

- **Milestone:** M1 Auth & Onboarding
- **Repos:** admin
- **Depends on:** API-AUTH
- **Screens:** A01
- **Goal:** Staff-only access; no self sign-up.

**ADM-AUTH-01 · Email and password sign-in** (repos: admin)
- [ ] Uses @supabase/ssr; wrong password shows an error; five tries lock for 15 minutes.

**ADM-AUTH-02 · TOTP code step** (repos: admin)
- [ ] 6-digit authenticator code is required after the password; wrong-code state covered; Verify is the only marigold button in admin.

**ADM-AUTH-03 · Role-based landing and route guards** (repos: admin)
- [ ] After sign-in users land on the dashboard for their role (ops, verification or finance).
- [ ] Routes the role cannot use return an access-denied page.

**ADM-AUTH-04 · Lost phone reset** (repos: admin)
- [ ] Another admin can reset two-step authentication for a user.

**ADM-AUTH-05 · Sign-in audit** (repos: admin)
- [ ] Every sign-in attempt is written to the audit log.

**ADM-AUTH-06 · Admin shell and navigation** (repos: admin)
- [ ] Sidebar with 17 fixed items and count badges; main layout per the spec.

#### ADM-VER · Worker verification queue

- **Milestone:** M1 Auth & Onboarding
- **Repos:** admin, api
- **Depends on:** ADM-AUTH, PAR-KYC
- **Screens:** A10
- **Goal:** Approve partners once ID, police verification and photo match pass.

**ADM-VER-01 · Verification queue** (repos: admin)
- [ ] Lists waiting workers with status (Police pending, Ready to approve, Skill test due, Name mismatch, New) and age.

**ADM-VER-02 · Checks panel** (repos: admin)
- [ ] Shows Phone OTP, Aadhaar eKYC, Photo match, UPI name check, Police verification, Skill test each with a status.

**ADM-VER-03 · Approval rules** (repos: admin, api)
- [ ] Approve is disabled with a reason until police verification passes.
- [ ] Before the skill test the worker is limited to helper jobs.

**ADM-VER-04 · Actions: approve, chase police, ask for document, reject** (repos: admin, api)
- [ ] Each action is written to the audit log; reject sends a reason by SMS.

#### ADM-RTC · Rate cards

- **Milestone:** M2 Home & Catalog
- **Repos:** admin, api
- **Depends on:** ADM-AUTH, API-CAT
- **Screens:** A13
- **Goal:** Customer prices, worker payouts and commission per service.

**ADM-RTC-01 · Rate card editor** (repos: admin)
- [ ] Shows services of a category with unit, customer price, worker payout, commission ([COMMISSION %]) and Active toggle.

**ADM-RTC-02 · Draft changes and publish with effective date** (repos: admin, api)
- [ ] Edits are unpublished until Publish changes with an effective date; Discard reverts.

**ADM-RTC-03 · Festival surge** (repos: admin, api)
- [ ] Add surge by category or service with a date window and percentage.

**ADM-RTC-04 · Change history** (repos: admin)
- [ ] Shows effective date, change, author and note.

**ADM-RTC-05 · Add service** (repos: admin)
- [ ] Creates a service under a category.

#### ADM-DSP · Dispatch desk

- **Milestone:** M4 Booking & Dispatch
- **Repos:** admin, api
- **Depends on:** ADM-AUTH, API-BKG
- **Screens:** A03
- **Goal:** At-risk bookings and manual assignment.

**ADM-DSP-01 · At-risk queue** (repos: admin)
- [ ] Lists urgent, late and unfilled bookings with age and reason; empty state covered.

**ADM-DSP-02 · Booking panel with substitute rule** (repos: admin)
- [ ] Shows booking details and the substitute rule: offer a verified substitute first, widen radius if none accepts.

**ADM-DSP-03 · Ranked candidates** (repos: admin, api)
- [ ] Ranks police-verified workers by distance, rating, load and tier; Assign confirms and Offer sends a push with a timer.

**ADM-DSP-04 · Dispatch actions** (repos: admin)
- [ ] Offer to top 3, Call customer, Widen radius.

#### ADM-FIN · UPI payouts, payments & refunds

- **Milestone:** M6 Payments & Payouts
- **Repos:** admin, api
- **Depends on:** ADM-AUTH, API-PAY
- **Screens:** A15, A16
- **Goal:** Finance operations.

**ADM-FIN-01 · Payouts list** (repos: admin)
- [ ] Lists payouts by status with retry for failures; no-failures state covered.

**ADM-FIN-02 · Payments list and detail** (repos: admin)
- [ ] Search payments by booking or phone with status.

**ADM-FIN-03 · Refund issue and approval** (repos: admin, api)
- [ ] Finance can issue and approve refunds; role matrix restricts it to Finance and Admin.

**ADM-FIN-04 · Daily reconciliation export** (repos: admin, api)
- [ ] Export CSV of payments, refunds and payouts.

#### ADM-OPS · Ops dashboard

- **Milestone:** M9 Admin Back-office
- **Repos:** admin, api
- **Depends on:** ADM-DSP, API-BKG
- **Screens:** A02
- **Goal:** Live health of the service area.

**ADM-OPS-01 · KPI tiles** (repos: admin, api)
- [ ] Fill rate, median time to assign, no-shows, workers online and bookings today with target footnotes (targets are config, not fixed).

**ADM-OPS-02 · Needs action list** (repos: admin)
- [ ] Urgent, Late and Review items with actions; empty state covered.

**ADM-OPS-03 · Live coverage by society** (repos: admin, api)
- [ ] Grid of societies showing worker free, job in progress and unfilled.

**ADM-OPS-04 · Today by category table** (repos: admin, api)
- [ ] Booked, filled, median assign time and no-shows by category.

**ADM-OPS-05 · Off-app risk** (repos: admin, api)
- [ ] Flags repeat customers (booked 3 or more times then quiet for 14+ days) with a household list.

#### ADM-BKG · Bookings & booking detail

- **Milestone:** M9 Admin Back-office
- **Repos:** admin, api
- **Depends on:** API-BKG
- **Screens:** A04, A05
- **Goal:** Search, filter and act on bookings.

**ADM-BKG-01 · Bookings list with tabs and filters** (repos: admin)
- [ ] Tabs with counts, search and filters; no-results state covered.

**ADM-BKG-02 · Booking detail** (repos: admin)
- [ ] Timeline from booking_status_events, customer, worker, items, bill, payments and notes.

**ADM-BKG-03 · Reassign and cancel** (repos: admin, api)
- [ ] Allowed for Ops and Admin; canceled and refunded states visible.

#### ADM-CUS · Customers & Customer 360

- **Milestone:** M9 Admin Back-office
- **Repos:** admin, api
- **Depends on:** API-BKG
- **Screens:** A06, A07
- **Goal:** Customer directory and history.

**ADM-CUS-01 · Customers list** (repos: admin)
- [ ] Search by name or phone with masked phone numbers (+91 98••• ••210).

**ADM-CUS-02 · Customer 360** (repos: admin)
- [ ] Bookings, spend, ratings, complaints; gone-quiet risk flag.

#### ADM-WRK · Workers directory & Worker 360

- **Milestone:** M9 Admin Back-office
- **Repos:** admin, api
- **Depends on:** ADM-VER
- **Screens:** A08, A09
- **Goal:** Worker directory and detail.

**ADM-WRK-01 · Workers list with tabs** (repos: admin)
- [ ] Filter by status, trade, tier; no-results state covered.

**ADM-WRK-02 · Worker 360** (repos: admin)
- [ ] Jobs, ratings, earnings, documents, verification state, tier and suspend action.

**ADM-WRK-03 · Suspend and change tier** (repos: admin, api)
- [ ] Allowed for Ops, Verification and Admin; audited.

#### ADM-CAMP · Field camps & skill tests

- **Milestone:** M9 Admin Back-office
- **Repos:** admin, api
- **Depends on:** ADM-VER
- **Screens:** A11
- **Goal:** Run on-site camps for sign-up and skill tests.

**ADM-CAMP-01 · Camp schedule** (repos: admin)
- [ ] Create camps with place, date and capacity; camp full state shown.

**ADM-CAMP-02 · Skill test results entry** (repos: admin, api)
- [ ] Enter results per worker; passing moves the worker to the trade tier.

**ADM-CAMP-03 · Assisted sign-up at camp** (repos: admin, api)
- [ ] Ops agent can register a worker at a camp (Assumption).

#### ADM-DIS · Disputes

- **Milestone:** M9 Admin Back-office
- **Repos:** admin, api
- **Depends on:** API-NTF
- **Screens:** A12
- **Goal:** Resolve customer problems and material bill disputes.

**ADM-DIS-01 · Disputes queue with SLA** (repos: admin)
- [ ] Open and Resolved tabs with SLA timer; breached state highlighted.

**ADM-DIS-02 · Resolution actions** (repos: admin, api)
- [ ] Arrange rework, issue refund or reject with a note; audited.

#### ADM-SOC · Societies & RWAs

- **Milestone:** M9 Admin Back-office
- **Repos:** admin, api
- **Depends on:** API-ACC
- **Screens:** A14
- **Goal:** Manage societies and RWA contacts.

**ADM-SOC-01 · Societies list and drawer** (repos: admin)
- [ ] List with worker coverage and RWA contact; drawer shows gate rules.

**ADM-SOC-02 · Add and edit societies** (repos: admin, api)
- [ ] Create or edit a society record.

#### ADM-RPT · Reports

- **Milestone:** M9 Admin Back-office
- **Repos:** admin, api
- **Depends on:** ADM-BKG, ADM-FIN
- **Screens:** A17
- **Goal:** Operational and financial reporting.

**ADM-RPT-01 · Reports with date ranges** (repos: admin, api)
- [ ] Choose a date range; show bookings, fill rate, GMV, commission, payouts (final metrics list is an open question).

**ADM-RPT-02 · Export** (repos: admin)
- [ ] Export any report as CSV.

#### ADM-BRD · Broadcast

- **Milestone:** M9 Admin Back-office
- **Repos:** admin, api
- **Depends on:** API-NTF
- **Screens:** A18
- **Goal:** Send messages to customers or workers.

**ADM-BRD-01 · Compose and target** (repos: admin, api)
- [ ] Select audience, channel and message; Ops and Admin can send.

**ADM-BRD-02 · DLT template guard** (repos: admin, api)
- [ ] Sending is blocked with an explanation when there is no approved DLT template.

#### ADM-STF · Staff & roles

- **Milestone:** M9 Admin Back-office
- **Repos:** admin, api
- **Depends on:** ADM-AUTH
- **Screens:** A19
- **Goal:** Invite staff and manage role permissions.

**ADM-STF-01 · Staff list** (repos: admin)
- [ ] Shows name, email, role (Admin, Ops, Verification, Finance), two-step status and last sign-in.

**ADM-STF-02 · Invite staff sheet** (repos: admin, api)
- [ ] Invite by email with a role; pending invites are listed.

**ADM-STF-03 · Roles matrix enforcement** (repos: admin, api)
- [ ] The roles matrix in PRD section 10.4 is enforced in the API and in route guards.

**ADM-STF-04 · Require two-step by date** (repos: admin, api)
- [ ] Staff without two-step are flagged with a required-by date.

#### ADM-SET · Settings

- **Milestone:** M9 Admin Back-office
- **Repos:** admin, api
- **Depends on:** ADM-AUTH, API-BKG
- **Screens:** A20
- **Goal:** Rules that apply across the service area.

**ADM-SET-01 · Service area and matching settings** (repos: admin, api)
- [ ] Edit area, radius, offer timeout, workers per round and escalation minutes; changes apply to new bookings only.

**ADM-SET-02 · Substitute, cancellation fee and rework guarantee settings** (repos: admin, api)
- [ ] Configurable minutes before slot, fee after assignment and rework days.

**ADM-SET-03 · Commission by category** (repos: admin, api)
- [ ] Edit commission for house help, cook, repair trades, project trades and party helper ([COMMISSION %]).

**ADM-SET-04 · Languages** (repos: admin)
- [ ] Shows Hindi and English as the supported languages.

**ADM-SET-05 · Unsaved changes bar** (repos: admin)
- [ ] Shows count of unsaved changes with Discard changes and Save settings.

#### ADM-AUD · Audit log

- **Milestone:** M9 Admin Back-office
- **Repos:** admin, api
- **Depends on:** ADM-AUTH
- **Screens:** A21
- **Goal:** Immutable record of staff actions.

**ADM-AUD-01 · Audit log viewer** (repos: admin)
- [ ] Filter by actor, action, entity and date.

**ADM-AUD-02 · Write path** (repos: api)
- [ ] All admin mutations and sign-ins insert an audit_logs row; rows are insert-only.

## 7. Key flows

Diagrams are in [FLOWS.md](FLOWS.md). Summary:

### 7.1 Customer sign-up and login
Open app, check for a session on this phone; if none, Welcome (English or हिंदी), Mobile number (+91, WhatsApp opt-in), 6-digit OTP (auto-filled from SMS). A wrong code allows retry; resend after 30 s; five wrong tries lock for 15 minutes. A new number continues to Your name (email optional), then Home address (society, tower, flat, how the gate approves). A returning number goes straight to Home. There is no password.

### 7.2 Partner sign-up and verification
Language (हिंदी or English), Mobile and OTP (optional referral by a fellow worker), Trade (experience and work area), Identity (Aadhaar via DigiLocker, selfie, police consent), UPI ID (bank name must match Aadhaar), Under review (police check sent, skill test booked). An ops agent can do these steps at a field camp. If the police check passes, the skill test decides the tier: passed gives the Trade tier (trade jobs and day rate); failed gives Helper tier only with a retest at the next camp. After approval the partner goes online, accident cover is on and job offers start. If police check fails: Not approved, reason sent by SMS. No home job until police verification passes.

### 7.3 Booking, from request to rating
Pick a category (fixed task, by time or quote), add details (time, photos, voice note, material), confirm (pay after the job by UPI, or AutoPay for recurring), offer to verified workers within 3-5 km (the service radius setting), accepted in time? If not, the ops desk assigns by hand. Worker assigned (gate pass shared on WhatsApp). Worker on track? If not, a substitute slot is offered nearby and the customer is told. Worker arrives (gate OTP, geofence clock-in). Work done and material bills approved. Customer confirms or reports a problem (a problem goes to the dispute desk for rework or refund). UPI payment (labor plus material at cost). Same-day payout to the worker's UPI. Both rate each other.

### 7.4 Admin sign-in
Open the admin site, work email and password, 6-digit code from an authenticator app, then the dashboard for the role (ops, verification or finance). Wrong password: 5 tries lock for 15 minutes. Lost phone: another admin resets two-step. Staff accounts are created by an admin; there is no self sign-up. Every sign-in goes to the audit log.

## 8. Booking and job state machine

The mockup shows the states below in screens and pills (Assigned, Finding worker, Canceled, Done, and so on). The exact state names are a proposal for the API; the diagram is in [FLOWS.md](FLOWS.md).

| State | Meaning | Entered when | Next states |
|---|---|---|---|
| `requested` | Customer confirmed; nothing charged | Confirm booking | `finding_worker`, `quote_pending` (quote jobs), `canceled` |
| `quote_pending` | Painter quote: site visit requested | Request site visit | `quote_received`, `canceled` |
| `quote_received` | Quote price card shown | Painter submits quote | `finding_worker` (accepted), `canceled` (declined) |
| `finding_worker` | Offers out to workers (customer sees searching rings) | Matching starts | `assigned`, `unfilled`, `canceled` (free) |
| `unfilled` | Escalated to dispatch desk; customer may see No worker found | Escalation timer | `assigned` (manual), `finding_worker` (retry or widen radius), `canceled` |
| `assigned` | Worker accepted; gate code shared | Worker accepts or ops assigns | `on_the_way`, `substitute_pending`, `canceled` (fee applies) |
| `substitute_pending` | Worker called off or is late; substitute search | Call-off or ops action | `assigned`, `unfilled`, `canceled` (free) |
| `on_the_way` | Worker sharing location | Worker taps On the way | `arrived`, `substitute_pending` |
| `arrived` | Inside geofence, awaiting start code | Worker taps Arrived | `in_progress` |
| `in_progress` | Start code verified; timer running; material bill may be submitted | Correct start code | `awaiting_payment` |
| `awaiting_payment` | Worker marked done; customer sees bill | Worker taps Job done | `paid`, `disputed` |
| `paid` | UPI payment succeeded; payout queued | Payment webhook | `completed`, `disputed` |
| `completed` | Payout done and ratings exchanged (or window closed) | Payout and rating | `disputed` (inside rework window) |
| `disputed` | Customer reported a problem | Report a problem | `completed`, `refunded` |
| `refunded` | Refund issued | Finance approves | terminal |
| `canceled` | Canceled by customer, ops or system | Cancel | terminal |

Parallel sub-states: **material bill** (`none`, `submitted`, `approved`, `question_asked`, `disputed`) and **payout** (`pending`, `sent`, `failed`). Cancellation is free until a worker is assigned, then [FEE] applies. Recurring help generates visit bookings that follow the same machine plus `skipped` and `paused` at plan level.

## 9. Pricing models (as seen in the mockup)

All amounts below are sample values from the mockup.

| Model | Where | How it prices | Mockup example |
|---|---|---|---|
| Fixed rate card | Electrician rate card (C07), also plumber, carpenter | Price per task with steppers | Ceiling fan fitting ₹249, switch or socket change ₹199, MCB repair ₹199, light or tube fitting ₹149, doorbell fitting ₹149 |
| Per hour inside a category | Electrician rate card "Diwali lights" | Per-hour unit | Diwali lights (jhalar) ₹250 per hour |
| Time-based (cook, house help) | Book a cook (C13) | Hourly rate x hours per visit; Once, Daily, Weekdays or Pick days; daily becomes a monthly estimate with UPI AutoPay | ₹180/hr x 2 hrs, daily = ₹10,800 per month |
| Day-rate crew | Mason and helpers (C14) | Mason per day + helpers per day, plus material at cost | ₹900 + 2 x ₹600 = ₹2,100 per day |
| Quote-based | Painter quote request (C15) | Site visit fee, then a quote the customer accepts | Site visit ₹99, credited to the job if booked; pay the quote only after accepting |
| Festival packs | Diwali packs (C16) and home card | Fixed packs; festival surge by percentage | Admin surge sample: Deep cleaning +15%, Festival lights fitting +10% (Diwali week) |
| Material bill | Job in progress (C19), crew, painter | Worker buys, uploads shop-bill photo with items and total; customer approves; paid at cost, no markup | Fan clamp ₹60 + wire 3 m ₹80 = ₹140 |
| Convenience fee | Review (C10) | [FEE] (open) | |
| Cancellation fee | Cancel sheet (C27), settings | Free until assigned, then [FEE] charged to the customer and paid to the worker | |
| Tips | Pay (C20) | Chips No tip, ₹20, ₹50, ₹100; 100% to the worker | |
| Commission | Admin rate cards and settings | [COMMISSION %] per category (house help, cook, repair trades, project trades, party helper) | |

Totals shown to the customer: items + visit charge (sample ₹0) + material (at cost, approved) + convenience fee. Worked sample from the mockup: bill ₹837 (₹498 + ₹199 + ₹140 material) + tip ₹50 = ₹887 to pay.

## 10. Trust and safety

### 10.1 Worker verification (KYC)
- Phone OTP, Aadhaar eKYC through DigiLocker (name match; only the last 4 digits kept, shown XXXX XXXX 4821), selfie matched with the ID photo, UPI ID name check against KYC name, police verification (consent captured at sign-up; takes days), skill test (field camp).
- Rule: no home job until police verification passes. Until the skill test, the worker takes helper (beldar) jobs only; afterwards the Trade tier and day rate.
- Only police-verified workers appear in dispatch candidates.
- Photos are not shown in lists until the worker's selfie is approved; avatars are initials.

### 10.2 Entry controls
- Customer approves the worker at the gate; a 4-digit gate code is shared with the worker, and a gate pass on WhatsApp.
- Start code: the customer shows a 4-digit code in the app; the worker enters it after arriving inside the geofence to start the job and clock in.
- Customer number stays private on calls (masked calls).
- Workers see only the customer's first name; the full address is revealed only after accepting the job (offer shows society and tower only).

### 10.3 SOS, call-off and substitutes
- Partner SOS: a filled-rose pill available on home and job screens; sends an alert with location to ops (P24).
- Call-off (P16): worker says they cannot come; the system finds a substitute. For recurring help: offer a verified substitute first; if none accepts within 15 minutes (sample from the dispatch screen) widen the radius to 4 km. Customer sees "Substitute guarantee applied" and pays the regular rate only.
- Accident cover is on for every job; help with e-Shram cards is offered (partner earnings screen).
- Rework guarantee: repairs redone free within the guarantee window (7 days in the mockup, configurable).

### 10.4 Staff roles (admin)
Source: the Staff and roles screen (A19).

| Permission | Ops | Verification | Finance | Admin |
|---|---|---|---|---|
| View bookings, dispatch, customers | yes | no | no | yes |
| Reassign workers and cancel bookings | yes | no | no | yes |
| Approve workers and enter test results | no | yes | no | yes |
| Suspend or change worker tier | yes | yes | no | yes |
| Run UPI payouts, issue refunds | no | no | yes | yes |
| Edit rate cards and commission | no | no | yes | yes |
| Send broadcasts to customers or workers | yes | no | no | yes |
| Manage staff, settings and audit log | no | no | no | yes |

Two-step sign-in is required for all staff (one staff member shows "Off, required by Nov 2"). Every sign-in and admin action goes to the audit log.

## 11. Payments

- **Customer pays after the job** by UPI: "Pay with any UPI app" or "Enter UPI ID". Nothing is charged at booking. Failed payments can be retried. The payment partner is undecided ("[payment partner]" in the mockup).
- **Recurring help** uses UPI AutoPay with a monthly cap (sample: up to ₹12,000 per month, next debit on a date); failures prompt the customer.
- **Material** is paid at cost with no markup after bill approval. The worker is reimbursed the material amount separately from earnings.
- **Tips** go 100% to the worker.
- **Worker payouts** go to the worker's UPI ID the same day, per job; payout failures are retried and shown in admin (UPI payouts, A15).
- **Refunds** are issued and approved by Finance or Admin (A16), including from disputes.
- **Rework or refund** outcomes from the dispute desk.

## 12. Notifications

| Channel | Used for (from the mockup) |
|---|---|
| Push (FCM/APNs) | Job offers, assignment, worker on the way, arrival, job done, payment, substitute arranged, payout, verification result (Assumption for the exact list) |
| SMS | OTP; verification not-approved reason; transactional messages under approved DLT templates |
| WhatsApp | Gate pass to the gate; opt-in at customer sign-up |
| In-app inbox | Customer (C31) and partner (P25) notification lists with empty state |
| Admin broadcast | To customers or workers; blocked when there is no approved DLT template (A18) |

Open item: the full event-to-channel matrix.

## 13. Localisation

- Customer app: English, with a Hindi toggle (Hindi date format "शनि, 31 अक्टूबर"; times "सुबह 7:00").
- Partner app: Hindi first, English toggle; recorded Hindi audio for ListenButton.
- Admin: English only. No other languages.
- Hindi strings run about 20% longer than English; layouts must wrap and hold at 130% system font size. Devanagari line height at least 1.3, never uppercase or letter-spaced.
- Formats: ₹ with Indian grouping, no decimals unless paise exist; dates in month-name style; phone as +91 5+5; all times in IST.

## 14. Non-functional requirements

### 14.1 Performance
No numeric budgets appear in the mockup; targets are an open question. Mockup-implied behaviours: offer countdown with a linear ring; sheets and selection animate in 200 ms ease-out; skeleton loading states on every screen.

### 14.2 Offline
- A shared Offline state appears on every mobile screen (C33; partner "Offline" state on home).
- Assumption: read-only cached data is shown when offline; writes are disabled with an explanation.

### 14.3 Security and privacy (DPDP Act 2023)
- Role-based access with Postgres Row Level Security on every table (see DATA_MODEL); `profiles.role` is customer, partner or admin.
- Customers and partners: phone OTP. Admin: email plus TOTP MFA, lockout after five wrong passwords for 15 minutes.
- Data minimisation: Aadhaar number is never stored (last 4 digits and verification reference only); admin screens mask phone numbers (+91 98••• ••210).
- Consent: police verification consent captured at sign-up; WhatsApp opt-in at customer sign-up. Assumption: purpose-specific consent records and a privacy notice at first launch.
- Private storage for selfies, KYC and bill photos; signed URLs only.
- Customer number is masked on calls; workers see first name only.
- Audit log for staff actions; insert-only.
- Data subject rights (access, correction, erasure) handled through support and an account-deletion request (CUS-ACC-05). Retention periods and grievance officer are open questions.
- All times IST; secrets never in clients.

### 14.4 Accessibility
- Touch targets at least 44 x 44, with at least 8 between adjacent targets.
- Partner app: body text 16-18, buttons 60, chips 44+, ListenButton on any screen with instructions.
- Contrast ratios from the token sheet (for example ink on marigold 6.6:1); never white text on marigold.
- Severity is stated in words as well as colour.
- Respect system text scaling to 130% and "reduce motion".
- Every icon button has an accessible label.

## 15. Release plan by milestone

| Milestone | Theme | Modules |
|---|---|---|
| M0 Foundation | Repos, CI, Supabase, design system | PLT-FND, PLT-DSN |
| M1 Auth & Onboarding | OTP auth, partner KYC, admin MFA, verification queue | PLT-I18N, API-AUTH, CUS-AUTH, PAR-ONB, PAR-KYC, ADM-AUTH, ADM-VER |
| M2 Home & Catalog (dashboard) | Home, catalog, rate cards, offline state | PLT-OFF, API-CAT, CUS-HOME, ADM-RTC |
| M3 Profile & Account | Account, addresses, partner profile | API-ACC, CUS-ACC, PAR-PRO |
| M4 Booking & Dispatch | Booking, matching, offers, dispatch desk | API-BKG, CUS-BOOK, CUS-BKGS, CUS-QUOTE, CUS-CREW, CUS-FEST, PAR-HOME, ADM-DSP |
| M5 Job Execution & Safety | Tracking, start code, material bill, SOS | API-JOB, CUS-TRACK, PAR-JOB, PAR-SAF |
| M6 Payments & Payouts | UPI, AutoPay, tips, payouts, refunds | API-PAY, CUS-PAY, PAR-ERN, ADM-FIN |
| M7 Ratings, Support & Notifications | Ratings, problems, help, push and inbox | API-NTF, CUS-SUP, PAR-SUP |
| M8 Regular Help & Partner Growth | Recurring plans, substitutes, training | API-REG, CUS-REG, PAR-GRO |
| M9 Admin Back-office | Remaining admin screens | ADM-OPS, ADM-BKG, ADM-CUS, ADM-WRK, ADM-CAMP, ADM-DIS, ADM-SOC, ADM-RPT, ADM-BRD, ADM-STF, ADM-SET, ADM-AUD |
| M10 Release | Hardening and go-live | PLT-REL |

Sequencing notes (Assumptions): ADM-VER is pulled forward to M1 because partners cannot go online without approval; ADM-DSP is at M4 because assignment fallback is part of Booking & Dispatch; ADM-FIN is at M6 with payouts. Settings consumed by matching (radius, offer timeout) are stored from M4 in a `settings` table with defaults and edited through ADM-SET at M9.

## 16. Open questions and assumptions

### 16.1 Open questions

1. **[FEE]**: the convenience fee on bookings and the cancellation fee after a worker is assigned. Amounts, whether flat or percent, per category?
2. **[COMMISSION %]**: commission per category (house help, cook, electrician/plumber/carpenter, painter/mason/helpers, party helper).
3. **[payment partner]**: which UPI gateway (collect, intent, AutoPay mandates, payouts)?
4. **Product name and brand assets**: the mockup used "[Name]"; Hearthly is final. Domain, email domain (`@[domain]`) and the society name placeholders are undecided.
5. **Service area**: only Greater Noida West is shown; launch societies and boundaries.
6. **Offer timeout**: the admin settings sample shows 30 seconds, the partner offer screen counts down from 0:24 (sample), and the dispatch desk "Offer" says 5 minutes. Which applies to which path?
7. **Substitute window**: dispatch desk says offer a substitute first and widen to 4 km after 15 minutes; settings sample says find a substitute up to 60 minutes before the slot. Reconcile.
8. **Tier model**: how do Helper tier / Trade tier map to the dispatch labels Skilled, Standard, Helper?
9. **Success-metric targets**: the admin sample shows targets (for example fill rate above 90%, median assign under 30 min); are these real?
10. **Police verification integration**: provider, API availability and turnaround; how a status is updated (manual by Verification staff?).
11. **Skill tests**: format, who scores, retest cadence, fee.
12. **Payout timing**: "same day" per job vs a batch; the earnings sample says "will be sent by 7 PM" for the day's last job.
13. **Notification matrix**: full event-to-channel mapping, DLT template ownership.
14. **Rework guarantee**: 7 days in the mockup; categories it covers; what rework requests look like for cook/house help.
15. **Dispute policy**: SLA lengths, refund rules, who can approve above what amount.
16. **Reports**: definitive metric list and export formats.
17. **DPDP**: retention periods, data processor agreements, grievance officer, consent records, children's data.
18. **Insurance**: accident cover provider and terms ("accident cover is on for every job").
19. **Maps provider** and pricing for tracking and geofence.
20. **Guest browsing before sign-in**: the mockup requires OTP first.
21. **Partner-side billing** for cancellations and no-show penalties.
22. **Crew bookings**: partial fill rules (for example 1 helper still missing) and customer communication.
23. **Customer rating of crews**: per worker or per crew?
24. **Voice notes**: transcription and retention.
25. **Hindi strings and audio**: who writes, records and QAs them.

### 16.2 Assumptions

- Payments are UPI only.
- Customer app is English with Hindi toggle; Partner app Hindi first; admin English only.
- The state names in section 8 are a proposal.
- ADM-VER at M1, ADM-DSP at M4, ADM-FIN at M6 (section 15).
- Ops-assisted sign-up at camps uses the admin camp tool.
- Customers can reschedule before assignment.
- Push permission requested after first booking.
- Realtime tracking uses Supabase Realtime.
- Settings defaults (sample values from the mockup): radius 5 km, offer timeout 30 seconds, 6 workers per offer round, escalate to dispatch after 10 minutes, find substitute up to 60 minutes before the slot, rework guarantee 7 days. These are editable in ADM-SET and are not commitments.
- Lucide icons replace the mockup's hand-drawn paths.
