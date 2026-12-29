# Hearthly

A home services marketplace for gated societies in India: a customer app, a Hindi-first partner app and an admin console.

| Folder | What it is | What works today |
|---|---|---|
| [hearthly-api](hearthly-api) | Node.js 22, Express 5, TypeScript, Supabase | Admin sign-in with a two-step code, staff invites and roles, audit log, customer and partner phone sign-in and onboarding, worker verification |
| [hearthly-admin](hearthly-admin) | Next.js 16 admin console | Sign-in, session, staff, worker verification and audit log use the API. The other areas run on static data |
| [hearthly-mobile](hearthly-mobile) | React Native app for customers and partners | Customer and partner sign-in and onboarding, and the partner's online switch, use the API. The other screens run on static data |
| [hearthly-docs](hearthly-docs) | Product requirements, data model, design spec, flows and API contracts | Contracts for sign-in, catalog, account, booking and dispatch |

There is no booking or dispatch in the API yet. Its design is in [API_CONTRACT_M4.md](hearthly-docs/docs/API_CONTRACT_M4.md), and the order of work is in [ROADMAP.md](hearthly-docs/docs/ROADMAP.md).

## Install and test

You need Node 22 or later. Each app installs on its own. The unit tests need no network, database or Docker.

```bash
cd hearthly-api && npm ci && npm test && npm run typecheck && npm run lint
cd hearthly-admin && npm ci && npm test && npm run typecheck && npm run lint
cd hearthly-mobile && npm ci && npm test && npm run typecheck && npm run lint
```

The API's integration tests need a local Supabase, which runs in Docker. See [hearthly-api/README.md](hearthly-api/README.md).

GitHub runs the same checks on every pull request, plus the API's integration tests: see `.github/workflows` (`api.yml`, `admin.yml`, `mobile.yml`). `mobile-apk.yml` builds the Android test app when the mobile app changed.

## License

[MIT](LICENSE)
