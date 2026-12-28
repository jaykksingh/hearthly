# Hearthly docs

Product documentation for Hearthly: on-demand and recurring home services (house help, cook, electrician, plumber, carpenter, painter, mason and helpers, party helper) for gated societies in India, with a customer app, a Hindi-first partner app and an admin console.

Source of truth: the design mockup (shared separately). The mockup's placeholder name "[Name]" is now **Hearthly**. Prices, ratings and admin numbers in the mockup are sample values. `[FEE]` and `[COMMISSION %]` are policy numbers still to be decided and are tracked as open questions in the PRD.

## Documents

| Doc | What it covers |
|---|---|
| [docs/PRD.md](docs/PRD.md) | Product requirements: problem, personas, goals, metrics, module index, requirements with IDs and acceptance criteria per module, flows, state machine, pricing, trust and safety, payments, notifications, localisation, NFRs, release plan, open questions |
| [docs/modules.json](docs/modules.json) | Machine-readable module index with requirements |
| [docs/DATA_MODEL.md](docs/DATA_MODEL.md) | Proposed Supabase entities, key columns, RLS notes, ER diagram |
| [docs/DESIGN_SPEC.md](docs/DESIGN_SPEC.md) | Tokens, component inventory, layout and icon rules, screen index (79 screens) mapped to board, app, module and milestone |
| [docs/FLOWS.md](docs/FLOWS.md) | Mermaid diagrams: customer auth, partner onboarding, booking, admin sign-in, booking state machine |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System overview, repo responsibilities, environments |
| [docs/API_CONTRACT_M1.md](docs/API_CONTRACT_M1.md) | API contract for M0 and M1 (auth, onboarding, KYC, admin sign-in, verification) shared by all three repos |
| [docs/API_CONTRACT_M2_M3.md](docs/API_CONTRACT_M2_M3.md) | API contract for M2 and M3 (home, catalog, pricing, profile, account) and push devices |
| [docs/API_CONTRACT_M4.md](docs/API_CONTRACT_M4.md) | API contract for M4 (booking, matching and offers, cancellation, quotes, crew, packs, partner offers, dispatch desk) shared by all three repos |
| [docs/VENDORS.md](docs/VENDORS.md) | Vendor and account onboarding checklist (SMS/DLT, eKYC, payments, app stores, police verification, maps, face match, legal) |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Modules per milestone with requirement counts and dependencies |

## Repositories

- [hearthly-api](../hearthly-api): Node.js, Express 5, TypeScript, Supabase; owns migrations; `/api/v1`
- [hearthly-admin](../hearthly-admin): Next.js 16 App Router; talks only to hearthly-api
- [hearthly-mobile](../hearthly-mobile): React Native CLI; customer and partner experiences by role
- hearthly-docs (this folder)

## Planning

- Roadmap: [docs/ROADMAP.md](docs/ROADMAP.md) lists every epic per milestone, with requirement counts per folder and dependencies
- Milestones: M0 Foundation, M1 Auth & Onboarding, M2 Home & Catalog, M3 Profile & Account, M4 Booking & Dispatch, M5 Job Execution & Safety, M6 Payments & Payouts, M7 Ratings, Support & Notifications, M8 Regular Help & Partner Growth, M9 Admin Back-office, M10 Release
