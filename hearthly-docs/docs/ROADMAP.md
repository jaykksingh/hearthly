# Hearthly roadmap

Generated from `docs/modules.json`. Counts are requirements per folder. PRD: [docs/PRD.md](PRD.md).

## Milestone order

Milestones are named the same way in every folder and delivered in this order: M0 · Foundation → M1 · Auth & Onboarding → M2 · Home & Catalog (dashboard) → M3 · Profile & Account → M4 · Booking & Dispatch → M5 · Job Execution & Safety → M6 · Payments & Payouts → M7 · Ratings, Support & Notifications → M8 · Regular Help & Partner Growth → M9 · Admin Back-office → M10 · Release.

## Dependency flow

API work in a milestone lands first; admin and mobile consume it. Within each module, API requirements come before the admin/mobile requirements that depend on them. Module-level dependencies are listed in each epic and in the tables below. Foundation (PLT-FND) gates everything; API-AUTH gates every app module; API-CAT, API-BKG, API-JOB, API-PAY and API-NTF gate their customer, partner and admin counterparts.

## M0 · Foundation

| Module | Epic | Surface | Repos | api | admin | mobile | Depends on |
|---|---|---|---|---|---|---|---|
| PLT-FND | Foundation, environments & CI | Platform | api, admin, mobile | 6 | 4 | 4 | - |
| PLT-DSN | Design system & shared components | Platform | admin, mobile | - | 6 | 6 | PLT-FND |
| PLT-INF | Infrastructure & deployment | Platform | api, admin, mobile | 8 | 4 | 4 | PLT-FND |
| PLT-VND | Vendor & account onboarding (long lead time) | Platform | docs | - | - | - | - |

## M1 · Auth & Onboarding

| Module | Epic | Surface | Repos | api | admin | mobile | Depends on |
|---|---|---|---|---|---|---|---|
| PLT-I18N | Localisation (English and Hindi) | Platform | api, mobile | 2 | - | 3 | PLT-DSN |
| API-AUTH | Auth, profiles & KYC services | Backend/API | api | 8 | 1 | - | PLT-FND |
| CUS-AUTH | Customer sign-up & login | Customer app | mobile | - | - | 7 | API-AUTH, PLT-I18N |
| PAR-ONB | Partner sign-up: language, phone, trade | Partner app | mobile | 1 | - | 5 | API-AUTH, PLT-I18N |
| PAR-KYC | Partner identity, UPI & review status | Partner app | api, mobile | 1 | - | 6 | API-AUTH, PAR-ONB |
| ADM-AUTH | Admin sign-in with two-step code | Admin console | admin | - | 6 | - | API-AUTH |
| ADM-VER | Worker verification queue | Admin console | admin, api | 2 | 4 | - | ADM-AUTH, PAR-KYC |

## M2 · Home & Catalog (dashboard)

| Module | Epic | Surface | Repos | api | admin | mobile | Depends on |
|---|---|---|---|---|---|---|---|
| PLT-OFF | Offline & resilience states | Platform | mobile | - | - | 2 | PLT-DSN |
| API-CAT | Catalog, rate cards & pricing service | Backend/API | api | 5 | - | - | PLT-FND |
| CUS-HOME | Customer home & catalog | Customer app | mobile | - | - | 7 | API-CAT, CUS-AUTH |
| ADM-RTC | Rate cards | Admin console | admin, api | 2 | 5 | - | ADM-AUTH, API-CAT |

## M3 · Profile & Account

| Module | Epic | Surface | Repos | api | admin | mobile | Depends on |
|---|---|---|---|---|---|---|---|
| API-ACC | Account, address & societies API | Backend/API | api | 4 | - | - | API-AUTH |
| CUS-ACC | Customer account & saved addresses | Customer app | mobile | - | - | 5 | API-ACC, CUS-AUTH |
| PAR-PRO | Partner profile | Partner app | mobile | 1 | - | 3 | API-ACC, PAR-KYC |

## M4 · Booking & Dispatch

| Module | Epic | Surface | Repos | api | admin | mobile | Depends on |
|---|---|---|---|---|---|---|---|
| API-BKG | Booking & dispatch engine | Backend/API | api | 9 | 1 | - | API-CAT, API-ACC |
| CUS-BOOK | Fixed-task and by-time booking, matching | Customer app | mobile | - | - | 7 | API-BKG, CUS-HOME |
| CUS-BKGS | Bookings list, detail & cancel | Customer app | mobile | - | - | 4 | API-BKG |
| CUS-QUOTE | Painter quote request | Customer app | api, mobile | 1 | - | 3 | API-BKG, CUS-HOME |
| CUS-CREW | Mason and helpers for a day | Customer app | api, mobile | 1 | - | 4 | API-BKG, CUS-HOME |
| CUS-FEST | Festival packs | Customer app | api, mobile | 1 | - | 3 | API-CAT, CUS-BOOK |
| PAR-HOME | Partner home, job offers, my jobs & availability | Partner app | api, mobile | 2 | - | 8 | API-BKG, PAR-KYC |
| ADM-DSP | Dispatch desk | Admin console | admin, api | 1 | 4 | - | ADM-AUTH, API-BKG |

## M5 · Job Execution & Safety

| Module | Epic | Surface | Repos | api | admin | mobile | Depends on |
|---|---|---|---|---|---|---|---|
| API-JOB | Job execution, tracking & safety services | Backend/API | api | 8 | - | - | API-BKG |
| CUS-TRACK | Worker tracking, job in progress & material bill | Customer app | mobile | - | - | 5 | API-JOB, CUS-BOOK |
| PAR-JOB | Partner job execution | Partner app | api, mobile | - | - | 5 | API-JOB, PAR-HOME |
| PAR-SAF | Partner safety: SOS | Partner app | api, mobile | 1 | 1 | 2 | API-JOB |

## M6 · Payments & Payouts

| Module | Epic | Surface | Repos | api | admin | mobile | Depends on |
|---|---|---|---|---|---|---|---|
| API-PAY | Payments, refunds & payouts services | Backend/API | api | 7 | - | - | API-JOB |
| CUS-PAY | Job done, pay & receipt | Customer app | mobile | - | - | 3 | API-PAY, CUS-TRACK |
| PAR-ERN | Partner earnings & payouts | Partner app | mobile | - | - | 4 | API-PAY, PAR-JOB |
| ADM-FIN | UPI payouts, payments & refunds | Admin console | admin, api | 2 | 4 | - | ADM-AUTH, API-PAY |

## M7 · Ratings, Support & Notifications

| Module | Epic | Surface | Repos | api | admin | mobile | Depends on |
|---|---|---|---|---|---|---|---|
| API-NTF | Notifications, ratings & support services | Backend/API | api | 5 | - | - | API-BKG |
| CUS-SUP | Ratings, problems, help & notifications | Customer app | mobile | - | - | 5 | API-NTF, CUS-PAY |
| PAR-SUP | Partner ratings & notifications | Partner app | mobile | - | - | 3 | API-NTF, PAR-JOB |

## M8 · Regular Help & Partner Growth

| Module | Epic | Surface | Repos | api | admin | mobile | Depends on |
|---|---|---|---|---|---|---|---|
| API-REG | Regular help & partner growth services | Backend/API | api | 6 | - | - | API-PAY |
| CUS-REG | Regular help management & substitute notice | Customer app | mobile | - | - | 5 | API-REG, CUS-BOOK |
| PAR-GRO | Partner growth: regular clients & training | Partner app | mobile | 1 | - | 4 | API-REG, PAR-HOME |

## M9 · Admin Back-office

| Module | Epic | Surface | Repos | api | admin | mobile | Depends on |
|---|---|---|---|---|---|---|---|
| ADM-OPS | Ops dashboard | Admin console | admin, api | 4 | 5 | - | ADM-DSP, API-BKG |
| ADM-BKG | Bookings & booking detail | Admin console | admin, api | 1 | 3 | - | API-BKG |
| ADM-CUS | Customers & Customer 360 | Admin console | admin, api | - | 2 | - | API-BKG |
| ADM-WRK | Workers directory & Worker 360 | Admin console | admin, api | 1 | 3 | - | ADM-VER |
| ADM-CAMP | Field camps & skill tests | Admin console | admin, api | 2 | 3 | - | ADM-VER |
| ADM-DIS | Disputes | Admin console | admin, api | 1 | 2 | - | API-NTF |
| ADM-SOC | Societies & RWAs | Admin console | admin, api | 1 | 2 | - | API-ACC |
| ADM-RPT | Reports | Admin console | admin, api | 1 | 2 | - | ADM-BKG, ADM-FIN |
| ADM-BRD | Broadcast | Admin console | admin, api | 2 | 2 | - | API-NTF |
| ADM-STF | Staff & roles | Admin console | admin, api | 3 | 4 | - | ADM-AUTH |
| ADM-SET | Settings | Admin console | admin, api | 3 | 5 | - | ADM-AUTH, API-BKG |
| ADM-AUD | Audit log | Admin console | admin, api | 1 | 1 | - | ADM-AUTH |

## M10 · Release

| Module | Epic | Surface | Repos | api | admin | mobile | Depends on |
|---|---|---|---|---|---|---|---|
| PLT-REL | Release: hardening, store builds, go-live | Platform | api, admin, mobile | 4 | 4 | 5 | PLT-FND |

## Totals

53 modules; requirements: api 109, admin 78, mobile 122 (309 total).
