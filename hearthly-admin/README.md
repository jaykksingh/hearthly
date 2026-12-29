# Hearthly Admin

Admin panel for Hearthly. One of the folders in this repository:

- [hearthly-api](../hearthly-api) - Node/Express API (port 4000, `/api/v1`)
- [hearthly-mobile](../hearthly-mobile) - React Native app
- hearthly-admin (this folder)

## Stack

Next.js 16 (App Router, `src/`), TypeScript, Tailwind CSS 4, Redux Toolkit with RTK Query, `motion` for animation, ESLint + Prettier. The console talks only to hearthly-api; it has no Supabase client.

Note: Next 16 uses `proxy.ts` instead of `middleware.ts`. Its docs ship in `node_modules/next/dist/docs/`.

## Setup

```bash
npm install
cp .env.example .env.local   # point API_URL at hearthly-api
npm run dev                  # http://localhost:3000
```

To check it:

```bash
npm test                     # Vitest, no env values needed
npm run typecheck && npm run lint && npm run build
```

Admins are users whose `profiles.role = 'admin'` with a staff role in `staff_members`, and who pass the two-step code step. See `docs/API_CONTRACT_M1.md` in hearthly-docs. Theme tokens (Tailwind `@theme` in `globals.css`) come from the Hearthly design spec. Migrations live in hearthly-api.

### How requests flow

```
browser  --(same origin)-->  /bff/admin/...  (src/app/bff/[...path]/route.ts)  -->  hearthly-api  -->  Supabase
```

- The browser calls `/bff/admin/...` only. The `/bff` route calls hearthly-api with the access token from an **httpOnly cookie**, so tokens never reach browser JavaScript and no CORS setup is needed.
- Sign-in and two-step verify responses carry a session: `/bff` stores it in the cookies and strips it from the body. Shortly before the access token expires (and once on a 401) `/bff` refreshes it through `POST /admin/auth/refresh`. If the API refuses the refresh (session gone, or the person is no longer staff) the cookies are cleared.
- `src/proxy.ts` makes **no network calls**: it routes on the cookie alone (no session → `/login`, session past its 12-hour end → `/login?error=session_limit&hours=12`, two-step pending → `/login/verify`, signed in on a sign-in page → `/`). Whether someone may use the console is decided by the API (`GET /admin/me`).
- A page renders only after `GET /admin/me` has answered and only if the role may use it; otherwise the page shows "You do not have access to this page" and never mounts (so it makes no API calls). An API `403 FORBIDDEN` inside a page shows the same message.
- `/admin/me` is loaded **once** per session: no polling, no refetch on navigation or window focus. Instead the shell keeps a **Server-Sent Events** stream open (`GET /bff/admin/auth/session/events`, passed through `/bff` unbuffered; `src/components/useSessionEvents.ts`). The API sends `ended` the moment the session is over: signed out on another device, two-step reset by a super admin, staff role removed, or the time limit. The console then signs out and says why, even on a page that makes no API calls (the dashboard). The stream is closed while the tab is hidden and reopened when it is shown (reopening checks the session), and reopened after the API recycles it every few minutes.
- **Sign out means everywhere**: the API ends every session of the person, so any other open console (another browser or device) is signed out at once with "You signed out on another device".
- Sessions end `ADMIN_SESSION_MAX_HOURS` (12) hours after sign-in; refreshing the token does not move that. `/admin/me` returns `session.ends_at`, and the shell sets one timer for it: at that moment the browser signs out and the sign-in page says "admin sessions last 12 hours" (no API call is needed to find out). The cookies live one hour past the end (grace), so a tab that was asleep still sends them and `/bff` answers `401` with `reason: session_limit` instead of the cookies silently vanishing.
- `/bff` forwards the browser's IP and user agent to the API (with `CLIENT_FORWARDING_SECRET`, which is **required**: without it `/bff` answers `500 CONFIG_ERROR` rather than letting every staff member share this server's IP in the API's per-IP limits). The IP is taken from `X-Forwarded-For`, `TRUSTED_PROXY_COUNT` entries from the right (what your own proxy appended); entries further left and `X-Real-IP` are client-supplied and ignored, and anything that is not a valid IP becomes "unknown". Deploy behind a proxy that appends to `X-Forwarded-For` (every hosting platform does): `next start` exposed directly keeps whatever header the client sent.
- A refresh that fails because Supabase Auth is busy or down (429, 5xx) or the API cannot be reached keeps the cookies and passes the error on; the next request tries again. Only a refused refresh (401, 403) clears them, so an outage never signs staff out.
- When the API says the session is over (401, or 403 from `/admin/me` because the staff role was removed), `SessionWatcher` signs the browser out, which clears the cookies, and goes to the sign-in page with the reason. That is what keeps the proxy and the API from sending someone back and forth.
- The sign-in page explains each reason in its own words (`src/app/(auth)/login/sessionNotice.ts`): `session_limit` (with the configured hours), `session_revoked` (for example a super admin reset your two-step sign-in: you were signed out on all devices), `expired`, `forbidden` (no admin access any more) and `signed_out`.

### Sign-in flow (ADM-AUTH)

1. `/login`: `POST /admin/auth/sign-in` (lockout and audit live in the API). When the account is locked or the API rate-limits, the Continue button shows a live countdown ("Try again in 1:45") and stays disabled until it runs out.
2. `/login/verify`: `GET /admin/auth/mfa` says whether to enrol or challenge. Enrolment shows the QR code from `POST /admin/auth/mfa/enrol`, which is idempotent: reloading the page shows the same QR code and never creates another pending authenticator. `POST /admin/auth/mfa/verify` checks the code; the API writes the audit entry before it issues the two-step session, so a failed audit keeps the person out. Five wrong codes lock the step for 15 minutes; like sign-in, the Verify button counts down a lockout or rate limit.
3. `GET /admin/me` gives the landing page: `/verification` for verification staff, `/payments` for finance, `/dashboard` for everyone else. Routes the role cannot use show an access-denied page.

Locally, sign in as `admin@hearthly.local` / `Hearthly#Admin1` (seeded by hearthly-api).

Layout: the sign-in, two-step and invite pages share `src/app/(auth)/layout.tsx`. On large screens (1024 px and up) the left half is `AuthShowcase`: a drawn picture of a housing society and a house at dusk (inline SVG in the brand colours, window lights, a worker's route with a booking travelling along it) with four floating cards for what the console does (verification, dispatch, payouts, staff and audit) and a caption that moves to the next one every 5 seconds (dots to pick one; it pauses while pointed at or focused). With "reduce motion" on it stays still. Smaller screens show the form alone. Password fields (sign-in, invite) have a show/hide eye button (`TextField revealable`).

### Staff invites (ADM-STF-02)

A super admin invites a work email with a role from Staff and roles. The API emails a link to `/invite#token=...` (the token stays in the URL fragment, so no server log sees it). That page is public: `src/proxy.ts` always lets it through and `/bff` forwards its two calls (`/admin/auth/invite/lookup`, `/admin/auth/invite/accept`) without a session. The person sets their name and a password (12+ characters), then signs in normally and sets up an authenticator. The API sends the email over SMTP (Mailpit locally); invite links are never written to a log. Changing someone's role signs them out everywhere; the sign-in page explains why (`?error=session_revoked&because=role_changed`).

### State and data

`src/store` holds the Redux store. `hearthlyApi` (RTK Query) is the data layer for everything hearthly-api already serves, so caching, loading states and invalidation are shared. The store also has a `ui` slice (toasts) and a `session` slice (why a session ended).

What uses the API today, and what is still static:

| Area                                                                                                                                                               | Data                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in, two-step (enrol and code), session, sign out, role landing                                                                                                | hearthly-api                                                                                                                             |
| Signed-in person: name, staff role, access list (sidebar locks, role-aware buttons via `useStaffUser()`)                                                           | hearthly-api (`GET /admin/me`)                                                                                                           |
| Staff: list, "Reset two-step", invites (send, list, revoke), role changes, the two-step deadline; the invite page `/invite`                                        | hearthly-api                                                                                                                             |
| Audit log: entries, filters (staff, action, entity, IST dates), pages, CSV export                                                                                  | hearthly-api (`GET /admin/audit-logs`)                                                                                                   |
| Worker verification (queue, checks, decisions) and its sidebar badge                                                                                               | `GET /admin/verification`, `GET /admin/verification/:userId` and its actions                                                             |
| Everything else (dashboard, dispatch, bookings, customers, workers, field camps, disputes, rate cards, societies, payouts, payments, reports, broadcast, settings) | Static data in `src/features/<area>/data.ts`, with local React state for actions. Each area moves to RTK Query when its API routes exist |

The static areas still read the fixed demo clock (`DEMO_NOW` in `src/lib/demo-user.ts`) so their sample data never drifts. Who is signed in comes from the session, not from the demo user (`useStaffUser()` falls back to the demo user only in unit tests that render one component without a session).

### Motion

Animations use `motion` (`motion/react`) through `LazyMotion` with the `m` component (`src/components/motion`). Durations are short: 150-200 ms for chrome (page transitions, sheets, selection), springs for cards and drawers, up to about 0.9 s only for content (count-ups, chart draws). Dialogs and drawers animate out as well as in. With the OS "reduce motion" setting on, `MotionConfig reducedMotion="user"` drops transform and layout animation, count-ups and charts show their final state at once, and the skeleton shimmer stops.

## Environment

Config is read from environment variables. Next.js loads `.env.local` for local work; staging and production set the same variables in the hosting provider. No secret is committed: `.env*` files are git-ignored except `.env.example`.

| Variable                    | Description                                                                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `API_URL`                   | hearthly-api base including `/api/v1`. Server only (used by `/bff`)                                                                                    |
| `CLIENT_FORWARDING_SECRET`  | **Required** (except mock mode). Same value as in hearthly-api. Server only. In production, 32+ random characters; the `.env.example` value is refused |
| `TRUSTED_PROXY_COUNT`       | Default `1`. Proxies in front of this app that append to `X-Forwarded-For`. Server only                                                                |
| `ADMIN_SESSION_MAX_HOURS`   | Default `12`; keep equal to the API's value. Server only                                                                                               |
| `NEXT_PUBLIC_API_MOCK`      | `1` serves canned data instead of calling the API (demo only, never in staging/prod)                                                                   |
| `NEXT_PUBLIC_API_MOCK_ROLE` | Staff role in mock mode (default `super_admin`)                                                                                                        |

`API_URL` defaults to `http://localhost:4000/api/v1`, which keeps `next build` working with no env (CI relies on this).

| Environment | Where values come from                                        |
| ----------- | ------------------------------------------------------------- |
| Local       | `.env.local` (copy `.env.example`); hearthly-api on `:4000`   |
| Staging     | Hosting provider env settings, pointing at the staging API    |
| Production  | Hosting provider env settings, pointing at the production API |

### Demo without the API (mock mode)

`NEXT_PUBLIC_API_MOCK=1 npm run dev` serves canned data from `src/lib/api/mock.ts`. It runs behind the same `/bff` route, cookies and proxy as the real API, so the sign-in flow, reloads and guards behave the same. `NEXT_PUBLIC_API_MOCK_ROLE` picks the staff role. Demo hooks:

- password `wrong` shows attempts left, counted per email (the fifth locks); an email containing `locked` shows the lockout; `customer` shows not-admin
- an email containing `new` is a first sign-in (authenticator enrolment; mock mode shows the setup key, not a real QR code)
- an email containing `removed` signs in, then loses access as if the staff role had been deleted (you are signed out to `/login`)
- the code `123456` passes the two-step step; five wrong codes lock it
- signing out in one browser signs the same account out in every other open console within a second (the same session event stream as the API)
- staff invites: mock mode sends no email and never logs the link; signed in as a super admin, open `/bff/admin/mock/outbox` to read the invite emails (then open the `/invite#token=...` link). An email containing `taken` answers "email in use". Invites, revokes, role changes and the two-step deadline appear in the audit log

CI (`.github/workflows/admin.yml` at the repository root) runs lint, typecheck, test and build.

## Scripts

`dev`, `build`, `start`, `lint`, `typecheck`, `test` (Vitest + Testing Library), `test:watch`, `format`

## Structure

```
src/
  app/(auth)/login        sign-in, then /login/verify (authenticator enrolment or code)
  app/(dashboard)/        sidebar shell, page transition template, pages
  app/bff/[...path]       same-origin proxy to hearthly-api; session cookies and refresh
  components/             shared UI (ui/ = design-system components, motion/ = animation helpers)
  features/<area>/        one folder per console area: screens, types, logic, static data.ts
  store/                  Redux store: RTK Query api slice, toasts, session state
  lib/auth/               session cookies and token decoding (routing only)
  lib/server/             server-side hearthly-api client (used by /bff)
  lib/api/                shared types, error helpers, mock layer
  proxy.ts                route gate on the session cookie (no network)
  types/                  shared types
```
