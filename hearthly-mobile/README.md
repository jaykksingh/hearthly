# Hearthly Mobile

React Native app for Hearthly, an India home-services marketplace. One codebase hosts two role-based experiences: **customer** (book services) and **partner** (service professionals). 

> **Sign-in and onboarding use hearthly-api, for customers and partners; everything else is still UI-only.** Phone + OTP sign-in, the customer's Name and Address, the partner's application (trade, Aadhaar, selfie, police consent, UPI, review status), the partner's online switch, the saved session and log out call the API. The rest of the app (home, booking, account, partner offers, jobs, earnings and profile) still runs on static dummy data (`src/features/<area>/data.ts`). There is no Supabase client or key in the app. Push (FCM) is set up and gets a token after sign-in, but the token is not registered with the API yet (Task 4).

Related folders: [hearthly-api](../hearthly-api) and [hearthly-admin](../hearthly-admin).

## Stack

React Native 0.88 (CLI, no Expo), TypeScript, React Navigation 7 (native stack + bottom tabs), i18next (en, hi, language persisted in AsyncStorage), react-native-dotenv, Jest.

## Prerequisites

Node 22+, Xcode + CocoaPods/Ruby bundler (iOS), Android Studio + JDK 17 (Android). See the [React Native environment setup](https://reactnative.dev/docs/set-up-your-development-environment).

## Setup

```sh
npm install
cp .env.example .env      # fill in values
cd ios && bundle install && bundle exec pod install && cd ..
```

Pods are not committed; run `pod install` after adding native dependencies. `react-native-keychain` (Keychain/Keystore) was added in Task 2: run `cd ios && bundle exec pod install` once on a Mac and commit the updated `ios/Podfile.lock`. Android picks it up through autolinking.

## Running (static UI)

```sh
npm run start:staging      # Metro
npm run android:staging    # or ios:staging
```

Set `API_URL` in `.env` to hearthly-api including `/api/v1` (see `.env.example`: `http://10.0.2.2:4000/api/v1` from the Android emulator, `http://localhost:4000/api/v1` from the iOS simulator). Debug builds allow plain `http` to a local API. With the local Supabase stack, the numbers `88888 88888` and `99999 99999` take the code `123456` (hearthly-api `supabase/config.toml`); other numbers need an SMS provider in Supabase. The other env values are `HELPLINE_NUMBER` (optional) and `APP_ENV` (staging/prod build variant). `.env` is gitignored; after editing it restart Metro with `--reset-cache`.

To preview the offline state on every screen, long-press the app version in Account / Profile to open the Demo switcher (`src/config/demo.ts`), which toggles offline and jumps to rare states (there is no connectivity detection).

### Build variants and Firebase (PLT-INF-09, PLT-INF-10)

| | Staging | Prod |
| --- | --- | --- |
| Android applicationId | `com.hearthly.app.staging` | `com.hearthly.app` |
| iOS bundle ID | `com.hearthly.app` (same as prod; see below) | `com.hearthly.app` |
| Name | Hearthly Staging (STG-badged Android icon) | Hearthly |
| Android | flavor `staging` | flavor `prod` |
| iOS | scheme `HearthlyMobile-Staging`, configs `Debug-Staging` / `Release-Staging` | scheme `HearthlyMobile-Prod`, configs `Debug-Prod` / `Release-Prod` |
| Env file | `.env.staging` | `.env.prod` |
| Firebase project | Android: `hearthly-staging`. iOS: `hearthly-62e37` | `hearthly-62e37` |

iOS staging uses the prod bundle ID and the `hearthly-62e37` iOS app (17 Nov 2026), because no iOS app is registered in `hearthly-staging`. To separate them again, register `com.hearthly.app.staging` for iOS in `hearthly-staging`, put its plist in `~/.secrets/hearthly/firebase/staging/`, and set `PRODUCT_BUNDLE_IDENTIFIER` back to `com.hearthly.app.staging` for `Debug-Staging` and `Release-Staging`.

**Env approach: react-native-dotenv + `APP_ENV`** (already in the project). `APP_ENV=staging|prod` selects `.env.<APP_ENV>` (layered over `.env`) at bundle time on both platforms, and is readable as `env.appVariant`. Set `APP_ENV` for the process that bundles: the npm scripts do it for Metro and Gradle, the Xcode "Bundle React Native code" phase exports the `APP_ENV` build setting of the configuration, and a Gradle guard fails release bundles when `APP_ENV` does not match the flavor. Copy `.env.staging.example` / `.env.prod.example` to `.env.staging` / `.env.prod`. After changing env, restart Metro with `--reset-cache` (`npm run start:staging`).

```sh
npm run android:staging   # or android:prod, ios:staging, ios:prod
npm run start:staging     # Metro with the right env (run first if you launch from Xcode/Studio)
```

**Firebase files** are private and never committed. `scripts/firebase-config.sh [staging|prod|all]` copies them from `~/.secrets/hearthly/firebase/<env>/` (`google-services.json`, `GoogleService-Info.plist`) to `android/app/src/<env>/google-services.json` and `ios/firebase/<env>/GoogleService-Info.plist` (all gitignored). In CI it reads base64 env vars instead (`GOOGLE_SERVICES_STAGING_B64`, `GOOGLE_SERVICE_INFO_STAGING_B64`, and the `_PROD_` equivalents). The Xcode phase "Copy Firebase config" puts the plist for `$APP_ENV` into the app bundle: never add a `GoogleService-Info.plist` to the Xcode project or its Resources phase (that would put one environment's file in every build). When no file exists the app still builds and runs: Gradle skips the google-services plugin, `AppDelegate` skips `FirebaseApp.configure()`, and `src/services/push.ts` does nothing.

**Push** (`src/services/push.ts`, `src/app/PushProvider.tsx`): after sign-in the app asks for notification permission (Android 13+ and iOS), gets the FCM token and listens for token changes. A message that arrives while the app is open shows as a banner at the top for 5 seconds; in the background or closed the OS draws it, and `index.js` registers the background handler. Log out deletes the token, so the next person on the phone gets none of the previous person's messages. Debug builds log the token (`[push] token:`) for test sends from the Firebase console. The token is not sent to hearthly-api yet: device registration (`POST /devices`) comes with push devices in M2 (Task 4).

**iOS push is blocked on PLT-VND-04** (APNs key not available yet). iOS builds and runs with Firebase; delivery needs the APNs auth key uploaded to Firebase (`hearthly-62e37`), the Push Notifications capability/entitlement and a real device.

iOS pods use dynamic linkage (`use_frameworks! :linkage => :dynamic`) because react-native-firebase resolves Firebase through SwiftPM.

CI builds the staging debug APK (`android-staging-apk` in `.github/workflows/mobile-apk.yml`) when this folder changed. To give it real Firebase config:

```sh
base64 -i ~/.secrets/hearthly/firebase/staging/google-services.json | gh secret set GOOGLE_SERVICES_STAGING_B64 --repo <owner>/<repo>
```

## Scripts

`npm install` / `npm ci` also run `postinstall` (`scripts/make-executable.mjs`): it makes `android/gradlew` and `scripts/*.sh` executable again when an archive (zip) dropped their file modes, which otherwise fails builds with `./gradlew: Permission denied`. Git records both as executable, and `.gitattributes` keeps `gradlew` with LF line endings on every OS.

`npm start`, `npm run ios`, `npm run android`, `npm run android:staging|prod`, `npm run ios:staging|prod`, `npm run start:staging|prod`, `npm run lint`, `npm test`, `npm run typecheck`.

## Structure

```
src/
  app/App.tsx            SafeAreaProvider + i18n bootstrap + RootNavigator
  navigation/            RootNavigator (static flow), flow.ts (reset/go helpers),
                         AuthStack, CustomerStack/Tabs, PartnerStack/Tabs
  features/
    auth/                Welcome, PartnerLanguage, Phone, Otp
    customer/            home, catalog, booking, bookings, packs, account, onboarding
                         data.ts (static dummy data), types.ts
    partner/             home, jobs, earnings, profile, onboarding
                         data.ts (static dummy data), types.ts
  services/              device-only stubs: audio (ListenButton), location, selfie, voiceRecorder, bookingMedia
  shared/                components, theme, lib (phoneHint, addresses), i18n, format
  config/                env.ts (APP_ENV, helpline), demo.ts (demo flags)
  types/
```

Import with the `@/*` alias (`src/*`). State is local to each screen (`useState`/`useReducer`); screens import their data from the feature's `data.ts`.

## Sign-in and the session (CUS-AUTH)

- `src/services/api.ts`: the hearthly-api client (`{ data }` / `{ error: { code, message, details } }`, 20 s timeout, `NETWORK_ERROR` when there is no answer).
- `src/features/auth/session.ts`: the session store (module-level, `useAuth()` hook). It is restored before the first screen, so a signed-in customer opens on Home (or on Name if they have no name yet). The access token is renewed through `POST /auth/refresh` when it has under a minute left and once after a 401. Renewal works as a queue: only one refresh runs at a time; every request that gets a 401, or starts, while it runs waits for it (never going out with the old token) and is then sent again with the new access token. A 401 that comes back after the renewal already finished is retried with the newest token, without a second refresh (the rotated refresh token is never used twice). A refused renewal (401), or a 401 for a brand new token, signs the app out to Welcome, which says why (session ended, logged out on another phone, signed out for safety, or this phone could not keep the session). A 429, 503 or no network keeps the session; after a 429 the app waits the time the API asked before renewing again.
- Saving a renewed session: the rotated refresh token is written before the waiting requests go on. If the Keychain/Keystore refuses, the session stays in memory (requests keep working), a marker without any secret (`hearthly.session.unsaved` in AsyncStorage) is set, and the write is tried again after 2 s, 10 s and 60 s, before the next request, and when the app goes to the background. An item that cannot even be read any more (an invalidated Android Keystore key) is replaced by a clean one; a readable one is never deleted. If the app still closes first, the next launch knows the saved session is out of date and, if the API refuses it, Welcome explains.
- `src/features/auth/secureStore.ts`: the tokens (and the profile with them) are kept only in the **iOS Keychain** (`AfterFirstUnlockThisDeviceOnly`: not backed up, never moved to another phone) and the **Android Keystore** (AES-GCM, key in the Keystore), through `react-native-keychain`. Never in AsyncStorage: a session an older build saved there is moved on first launch and the copy deleted. iOS keeps Keychain items after the app is deleted, so a fresh install (no `hearthly.installed.v1` marker in AsyncStorage) clears any leftover session instead of signing in with it. If the Keychain refuses a write, nothing is written elsewhere; the person signs in again next launch.
- `src/features/auth/api.ts`: `POST /auth/otp`, `POST /auth/otp/verify`, `GET /auth/me`, `POST /onboarding/customer`. `useOtpSignIn.ts` is the OTP step both sign-in screens share. The partner application calls are in `src/features/partner/api.ts`; each answer is kept with the session (`usePartner()`). `errors.ts` turns the API's error codes into English or Hindi text.

## Navigation flow

`RootNavigator` starts on Welcome, Home or Name depending on the saved session (`initialRouteFor`).

- **Customer:** Welcome -> Phone (sends the code) -> OTP (checked by the API; wrong code shows tries left; five lock the number for 15 minutes, and the screen counts down to the unlock time with no resend or code entry until then) -> new number: Name -> Address (saved in one call) -> `navigation.reset` into CustomerApp (tabs + booking screens); returning number: straight to CustomerApp.
- **Partner** (link on the Phone screen): Language -> Phone + OTP (checked by the API, same rules as customers) -> Trade -> Identity (KYC) -> UPI -> Under review. "Check status" asks the API; once staff approve, "Go to Home" resets into PartnerApp. Not approved shows the reason and "Fix and send again". A returning partner opens where the application stands (`resetAfterSignIn`, `initialRouteFor`). With a stub API the DigiLocker page does not exist, so nothing opens: tap "I am back from DigiLocker".
- **Log out** (Account / Profile, after a confirm) clears the session on the phone, ends it on the API and resets to Welcome; Back on Name signs out too.
- Outside sign-in and onboarding, buttons that will call the API just navigate or update local UI state (for example "finding a worker" is a fake progress timer). The Account tab still shows the sample customer.

`src/navigation/flow.ts` holds the `go*` / `reset*` helpers (they use the navigation container ref, so any screen can call them).

## Location (CUS-AUTH-05)

"Use my current location" on the address form (`src/services/location.ts`, `src/features/customer/AddressFields.tsx`, `LocationSheets.tsx`):

- Not asked yet: a short sheet explains why first; "Continue" shows the system prompt (Android `PermissionsAndroid`, iOS on the first position read), "Not now" keeps typing.
- Already allowed: the position is read at once (spinner in the icon's place, 30 s limit, then "could not find your location").
- Refused for good (iOS after "Don't Allow", Android after "Don't ask again"): a sheet offers Settings (`Linking.openSettings`) or typing the address. iOS cannot report the status without a native module, so the app remembers the last answer (`hearthly.location.permission` in AsyncStorage) and still tries one read, which answers at once either way.
- The position is read with `getCurrentPosition` only. `Geolocation.requestAuthorization` is not used: on iOS it never calls back once the person has said no, which left "Fetching location" spinning.
- Only the coordinates are saved with the address; there is no reverse geocoding, so the fields are still typed.

## Notes

- Audio: ListenButton plays through a stub player (`src/services/audio.ts`); no recordings exist yet.
- Language: switching (`setLanguage`) applies immediately and persists to AsyncStorage; it is restored at startup.

## Design system (M0)

Tokens, fonts, icons and components are built once and screens only compose them.

- **Tokens**: `src/shared/theme` (colours, type scale, spacing, radius, sizes, elevation) match `docs/DESIGN_SPEC.md`. Do not use raw hex or magic sizes in screens; add a token.
- **Text**: always use `AppText` (or `Title`, `Body`, `Caption`...). It applies the type token and the Devanagari rules (line height at least 1.3, never uppercase or letter-spaced).
- **Fonts**: Baloo 2 (SemiBold, Bold, ExtraBold) and Hind (Regular, Medium, SemiBold, Bold) TTFs live in `assets/fonts` and are linked with `npx react-native-asset` (iOS `UIAppFonts` + Xcode resources, Android `android/app/src/main/assets/fonts`; configured in `react-native.config.js`). Hind comes from `google/fonts` (`ofl/hind`) at commit `5bb28733cec313b63fbd415b574b5ae35c8aa8b8`. Upstream ships Baloo 2 only as a variable font (`ofl/baloo2/Baloo2[wght].ttf`), and React Native needs static files, so the 600/700/800 instances were cut with `fonttools varLib.instancer wght=<n> --update-name-table`. Both families contain Latin, Devanagari and the rupee sign (checked). Licences: `assets/fonts/OFL-*.txt`. Use the family names as the weight (for example `Hind-SemiBold`); do not set `fontWeight` on custom fonts.
- **Icons**: `Icon` in `src/shared/components/Icon.tsx` maps meanings to Lucide (`lucide-react-native`, needs `react-native-svg`) and exports `iconSize` per context.
- **Text alignment**: `src/shared/theme/textLayout.ts` holds the fonts' vertical metrics and `naturalLineHeight` / `centeredLine` / `markerOffset`. Use them for one-line text that must line up with a box, icon or checkbox: with a lineHeight below the font's own line (1.6 em for Hind and Baloo 2) iOS draws the glyphs higher than Android.
- **Top bar tone and motion**: `HeaderTone.tsx` (`brand` for the customer app, `plain` for partner screens, set by the navigators) decides how `Screen` and `TopBar` draw the bar and which status bar style the focused screen sets (`useStatusBarStyle`). `Motion.tsx` has `Reveal` (content fade and lift, used by `Screen`) and follows the OS "reduce motion" setting.
- **Components**: `src/shared/components` (buttons, chips, segmented control, radio card, stepper, text/phone/OTP fields, cards, pills, banner, step progress, top bar, sticky footer, bottom sheet, confirm dialog, tab bar, skeleton, error state, empty state).
- **Formatting**: `src/shared/format` (INR with Indian grouping, IST dates and times in English and Hindi, +91 5+5 phones, masked Aadhaar).

## Conventions (PLT-FND-06)

- Issues carry the module and requirement ID in the title (`CUS-AUTH-03 ...`) and an M0-M10 milestone label.
- Branches: `m<n>-<topic>`; PRs target the previous milestone branch until it merges. Commits are small and logical and end with `Refs <owner>/hearthly-mobile#<issue>`.
- Before a PR: `npm run lint`, `npm run typecheck`, `npm test`. CI runs the same three on every PR; mark the `check` job as a required status check on `main` in GitHub branch protection (a repo setting, not code).

## Status

Design system (M0) is in place: tokens, fonts, Lucide icons, shared components, state patterns and formatting helpers. Customer sign-in, onboarding, the session and log out use hearthly-api (M1, CUS-AUTH); the rest of the app is UI-only on static data, and its backend wiring comes with each module.

### Android phone number hint

The shared `PhoneField` (customer and partner sign-in) offers the device's number through Google's Phone Number Hint API (`com.google.android.gms:play-services-auth`) on Android. When the field is focused while empty it asks once per mount; a picked Indian mobile number is normalised to 10 digits (`src/shared/lib/phoneHint.ts`) and only fills the field: the OTP is never sent automatically. Dismissal, no SIM number, missing Play services, iOS and non-Indian numbers all resolve to nothing. The native side is `PhoneNumberHintModule` in `android/app/src/main/java/com/hearthly/app`. Opt out per screen with `<PhoneField phoneHint={false} />`. `autoComplete="tel"` stays for iOS and keyboard autofill.
