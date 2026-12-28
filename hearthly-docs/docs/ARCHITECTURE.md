# Hearthly Architecture

Proposed system overview. The repositories, stack and Supabase usage are given; third-party providers (payments gateway, SMS, maps, police verification) are not chosen yet and are marked as open in [PRD](PRD.md) section 16.

## 1. System overview

Built today: admin and customer sign-in, staff, audit log and customer onboarding. Bookings, jobs, payments, storage, realtime and the outside providers in the diagram are planned.

```mermaid
flowchart TB
  subgraph Clients
    MOB[hearthly-mobile<br/>React Native CLI<br/>customer + partner by role]
    ADM[hearthly-admin<br/>Next.js 16 App Router<br/>server-side /bff to the API]
  end
  subgraph Backend
    API[hearthly-api<br/>Node.js + Express 5 + TypeScript<br/>/api/v1, owns migrations]
    JOBS[Background jobs<br/>matching rounds, timers,<br/>payouts, AutoPay debits<br/>Assumption: worker in the API repo]
  end
  subgraph Supabase
    AUTH[Auth<br/>phone OTP, email + TOTP MFA]
    PG[(Postgres + RLS)]
    STO[Storage<br/>selfies, KYC, bill photos,<br/>voice notes, Hindi audio]
    RT[Realtime<br/>live tracking, offers, status]
  end
  PAY[Payments gateway<br/>UPI collect/intent, AutoPay,<br/>payouts, refunds<br/>provider TBD]
  SMS[SMS / OTP provider<br/>DLT templates]
  WA[WhatsApp messaging<br/>gate pass]
  PUSH[Push<br/>FCM and APNs]
  MAPS[Maps and geocoding<br/>provider TBD]
  DIGI[DigiLocker<br/>Aadhaar eKYC]
  POL[Police verification<br/>provider TBD]

  MOB -->|REST /api/v1| API
  ADM -->|REST /api/v1 from its server| API
  MOB -.->|planned: live offers and tracking| RT
  API --> PG
  API --> STO
  API --> AUTH
  API --> RT
  JOBS --> PG
  API --> PAY
  PAY -- webhooks --> API
  AUTH --> SMS
  API --> SMS
  API --> WA
  API --> PUSH
  PUSH --> MOB
  MOB --> MAPS
  API --> MAPS
  MOB --> DIGI
  API --> DIGI
  API --> POL
```

## 2. Repository responsibilities

| Repo | Responsibility |
|---|---|
| `hearthly-api` | Node.js + Express 5 + TypeScript. Public API under `/api/v1`. **Owns all database migrations** and RLS policies. Business logic: pricing, booking state machine, matching and offers, escalation, payments and payouts, notifications, KYC intake, audit logging. Webhook endpoints for the payments gateway. |
| `hearthly-admin` | Next.js 16 App Router web console. Talks only to hearthly-api (never to Supabase): a same-origin `/bff` route calls the API and keeps the session in httpOnly cookies. Email + TOTP MFA sign-in through the API, role-based routes (ops, verification, finance, admin). |
| `hearthly-mobile` | One React Native CLI codebase with two experiences chosen by `profiles.role` (customer, partner). Shared design system and components. Hindi and English string sets. Phone sign-in goes through the API; the app holds no Supabase key. Realtime for tracking and offers is planned. |
| `hearthly-docs` | This folder: PRD, data model, design spec, flows, architecture, module JSON for epics. |

## 3. Data and auth

- Supabase Auth: phone OTP (customers and partners), email + password + TOTP MFA (admin). `profiles.role` is `customer`, `partner` or `admin`; staff sub-role (ops, verification, finance, admin) lives in `staff_roles`. See [DATA_MODEL](DATA_MODEL.md).
- Postgres is the system of record. RLS restricts customers and partners to their own rows; admin access is through the API using role checks (Assumption: service role used server-side only).
- Storage buckets are private; clients get short-lived signed URLs.
- Realtime channels are scoped per booking (customer and assigned partner) and per partner (offers). Partner location is written only during `on_the_way`.

## 4. Key runtime flows

```mermaid
sequenceDiagram
  participant C as Customer app
  participant A as API
  participant D as Postgres
  participant P as Partner app
  participant G as Payments gateway
  C->>A: POST /bookings
  A->>D: insert booking (requested), status event
  A->>D: create offers for nearby verified partners
  A-->>P: push + realtime offer
  P->>A: POST /offers/:id/accept
  A->>D: assign (first accept wins)
  A-->>C: push + realtime: assigned, gate code
  P->>A: location updates (on the way)
  A-->>C: realtime ETA
  P->>A: arrived, start code
  A->>D: in_progress
  P->>A: material bill
  C->>A: approve bill
  P->>A: job done
  A->>D: awaiting_payment
  C->>A: pay (UPI)
  A->>G: create payment
  G-->>A: webhook success
  A->>D: paid, create payout
  A->>G: payout to partner UPI
  A-->>P: push: paid out
```

## 5. Environments

| Environment | Purpose | Notes |
|---|---|---|
| Local | Developer machines | Local Supabase (CLI) or a dev project; migrations applied from `hearthly-api` |
| Staging | QA and design review | Own Supabase project; gateway in test mode; DLT-exempt test SMS sender (Assumption) |
| Production | Live | Own Supabase project; production gateway, SMS, WhatsApp and push credentials |

CI runs lint, type-check and tests on every PR in each repo (M0). Secrets live in the host or CI secret store, never in the repos.

## 6. Non-functional notes

- Idempotent webhook handling and idempotency keys on payment and payout creation.
- Offers race: single UPDATE ... WHERE status = 'offered' decides the winner.
- Observability and alerting set up in M10 (PLT-REL), error format and request IDs from M0.
- Privacy: no full Aadhaar number stored, masked phones in admin, private storage (PRD section 14.3).
