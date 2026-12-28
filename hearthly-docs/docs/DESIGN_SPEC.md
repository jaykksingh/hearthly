# Hearthly Design Spec

Source: the Design spec pages of the design mockup: Tokens, Mobile components, Admin components and layout, Mobile layout / icons / code, Screen index. Values below are transcribed from those pages. Product name in the canvas was "[Name]"; it is now Hearthly.

Rule from the canvas: each artboard is the spec for its screen. Copy is literal; only [BRACKETED] placeholders and sample data (names, prices, times, counts) become real values. Build every drawn state; also build loading (skeleton blocks in indigoSoft), error (danger Banner plus retry) and empty (icon, one line, one action).

## 1. Tokens

### 1.1 Color

| Token | Hex | Use |
|---|---|---|
| ink | #1B1F3B | Text, dark heroes, admin sidebar, choice-chip fill |
| textMuted | #565C7E | Secondary text, captions, inactive tabs |
| bg | #F5F6FB | Screen and page background |
| surface | #FFFFFF | Cards, inputs, bottom bars, panels |
| border | #DCDFEC | 1px borders, dividers, empty progress |
| indigoSoft | #E7E9F6 | Segmented track, neutral pills, info boxes, avatars |
| darkSurface | #2B3054 | Raised blocks on dark, active sidebar item |
| onDarkMuted | #C9CCE3 | Secondary text on ink; chart bars |
| marigold | #E8930C | Customer primary button fill (ink text), highlights |
| marigoldText | #9A5800 | Links, active tab, warning text on light |
| marigoldSoft | #FDF0DA | Notice banners, warning pills, selected list row |
| onDarkMarigold | #F7BC55 | Brand word, eyebrows and money on ink |
| leaf | #2C7A57 | Partner primary button (white text), done steps, success |
| leafText | #1F5E42 | Success text, prices in partner offers |
| leafSoft | #E2F2EA | Verified badges, success pills, selected preference |
| onDarkLeaf | #5CC497 | Success icons and switches on ink |
| rose | #B1305A | SOS, destructive borders, failure lines |
| roseText | #8E2448 | Error and danger text on light |
| roseSoft | #FBE5EC | Danger pills, risk panels, failure cards |
| scrim | rgba(27,31,59,0.5) | Behind bottom sheets and dialogs |

Contrast (from the canvas): ink on marigold 6.6:1, white on leaf 5.3:1, marigoldText on white 5.9:1, textMuted on white 6.3:1. Never put white text on marigold. Pressed states: marigold button #D4850A, partner leaf button #24664A. Unavailable chip label #9A9EB8.

### 1.2 Typography

Two Google Fonts, both with Devanagari and Latin: **Baloo 2** (600, 700, 800) for titles, prices and big numbers; **Hind** (400, 500, 600, 700) for everything else. React Native bundles the TTFs; the web loads them from Google Fonts. IBM Plex Mono is used only on the design spec pages.

| Token | Font and weight | Size / line | Used for |
|---|---|---|---|
| displayXL | Baloo 2 800 | 40 / 44 | Earnings total, brand word |
| displayL | Baloo 2 800 | 34 / 38 | Partner hero numbers |
| pageTitle | Baloo 2 700 | 30 / 36 | Admin page title, KPI value |
| heroQuestion | Baloo 2 700 | 28 / 32 | Mobile step question, home greeting |
| price | Baloo 2 800 | 24 / 28 | Prices on offer cards, partner name |
| screenTitle | Baloo 2 700 | 22 / 26 | Mobile top-bar title |
| sectionTitle | Baloo 2 700 | 18-20 / 24 | Section headings, sheet titles |
| bodyL | Hind 400/600/700 | 17 / 24 | Partner body, card titles, buttons |
| body | Hind 400/600 | 16 / 24 | Default text, inputs |
| bodyS | Hind 400/600 | 15 / 22 | Admin table cells, list rows |
| caption | Hind 400 | 14 / 20 | Secondary lines, helper text |
| small | Hind 400/600 | 13 / 18 | Tab labels, pills, table headers |
| eyebrow | Hind 600-700 | 12 / 16, uppercase, +0.08em | Labels above cards (English only) |

Hindi needs room: Devanagari text at least 1.3 line height, never uppercase or letter-spaced. Prices and times use tabular figures.

Text that must line up with a box, icon or checkbox (OTP digits, the +91 prefix, checkbox labels): Hind and Baloo 2 have a natural line of 1.6 em (ascent + descent), taller than the token line heights. When a lineHeight is smaller than that, Android trims evenly above and below but iOS trims from the top, so the glyphs sit 3-4 px high on iOS only. For such text use the font's natural line height and `includeFontPadding: false` (`naturalLineHeight`, `centeredLine` and `markerOffset` in the mobile theme, `textLayout.ts`; checked against the TTF files by a test).

### 1.3 Spacing, radius, sizes, elevation

- **Spacing scale:** 4, 6, 8, 10, 12, 14, 16, 18, 20 (mobile side gutter), 24 (sign-up gutter), 28, 32 (admin side padding).
- **Radius:** 8 admin controls; 10 OTP box, small; 12 buttons and inputs; 14 cards; 20 sheet top; 999 pills and chips.
- **Sizes:** touch 44; customer button 56; partner button 60; secondary button 48; input 56; chip 44.
- **Elevation:** shadowSm `0 1px 2px rgba(27,31,59,.12)` (selected segment); shadowMd `0 1px 4px rgba(27,31,59,.3)` (map pins, floating chips). Cards use a 1px border, not a shadow. Focused or filled inputs use a 2px ink border (partner: 2px leaf).

`theme.ts` from the canvas (reference for mobile):

```ts
export const colors = {
  ink: '#1B1F3B',          textMuted: '#565C7E',
  bg: '#F5F6FB',           surface: '#FFFFFF',
  border: '#DCDFEC',       indigoSoft: '#E7E9F6',
  darkSurface: '#2B3054',  onDarkMuted: '#C9CCE3',
  marigold: '#E8930C',     marigoldText: '#9A5800',
  marigoldSoft: '#FDF0DA', onDarkMarigold: '#F7BC55',
  leaf: '#2C7A57',         leafText: '#1F5E42',
  leafSoft: '#E2F2EA',     onDarkLeaf: '#5CC497',
  rose: '#B1305A',         roseText: '#8E2448',
  roseSoft: '#FBE5EC',     scrim: 'rgba(27,31,59,0.5)',
} as const;
export const radius = { admin: 8, sm: 10, md: 12, card: 14, sheet: 20, pill: 999 } as const;
export const size = { touch: 44, buttonCustomer: 56, buttonPartner: 60,
                      buttonSecondary: 48, input: 56, chip: 44 } as const;
```

Font family names in RN: `Baloo2-SemiBold`, `Baloo2-Bold`, `Baloo2-ExtraBold`, `Hind-Regular`, `Hind-Medium`, `Hind-SemiBold`, `Hind-Bold`.

## 2. Layout and icon rules

### 2.1 Mobile layout
- Design frame 390 x 844 pt; lay out with flex and percentages so 360 pt Android works (content width = screen minus 2 x 20).
- Top bar 60 = 12 + 44 + 4. Gutter 20 (24 on sign-up). Card padding 14 16, radius 14. Gap 14-20 between blocks.
- Sticky footer: 14 + 56 + 18 + safe area. Tab bar: 8 + 48 + 14 + home indicator.
- A screen has either a sticky footer (task screens) or a tab bar (the four tab roots), never both.
- Respect safe areas; never draw a fake status bar. Taller artboards (1000-1240 pt) are one scroll view.
- Partner app: body text 16-18, buttons 60, chips 44+, a ListenButton on any screen with instructions, every action reachable with one thumb in the lower half.
- Layouts hold at 130% system font size; rows wrap, never clip. Hindi runs about 20% longer.
- Touch targets at least 44 x 44, spacing at least 8.
- Motion: 200 ms ease-out for sheets and selection; offer countdown ring animates linearly; respect "reduce motion". Stack screens slide in from the right, switching between sign-in, onboarding and the app fades, and tabs shift. Screen content fades in while rising 12 pt (260 ms, ease-out; lists stagger 50 ms). The active tab pill springs in. With "reduce motion" on, content appears at once.
- Top bar and status bar (customer app): screens with a top bar draw it on the brand ink, which also covers the status bar area (light status bar content). Screens without a top bar (sign-in steps, sheets) keep the light background and dark status bar content. The status bar style follows the focused screen. The partner app keeps the plain bar on the screen background.

### 2.2 Admin layout
- Designed at 1440 px wide, works down to 1024 px; below about 800 px the sidebar stacks above content.
- Sidebar: ink fill, width 240 (flex basis 220, max 240), padding 20 14, item gap 4; brand line Baloo 2 22/800 marigold plus "Admin" 14/600.
- Nav item: height 40, padding 0 12, radius 8, Hind 16. Idle onDarkMuted; active darkSurface fill, white 600. Count badge: marigold pill 12/700. Order fixed, 17 items (Ops, Bookings, Dispatch, Customers, Workers, Verification, Disputes, Rate cards, Societies and RWAs, Field camps, UPI payouts, Payments and refunds, Reports, Broadcast, Staff and roles, Settings, Audit log).
- Main: padding 24 top, 32 sides, 40 bottom; sections gap 20. Page header: title pageTitle 30, subtitle textMuted 16, right side "Sample data" pill (remove in production) or page actions.
- KPI row: grid auto-fit min 180, gap 12. Two-panel rows: flex-wrap gap 16; list panel flex 1 1 420, side panel 1 1 360; detail views 1:2. Under 800 px tables scroll sideways inside their panel.

### 2.3 Formatting
- Money: ₹ with Indian grouping and no decimals unless paise exist: ₹1,25,000 · ₹10,800 · ₹249 (`Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })`).
- Dates: month-name style: "Mon, Nov 2". Hindi: "शनि, 31 अक्टूबर". Times: "7:00 AM" / "सुबह 7:00". All times IST.
- Phone: +91 then 5 + 5 digits. Masked in admin: +91 98••• ••210. Aadhaar only ever as XXXX XXXX 4821.

### 2.4 Icons
Line icons on a 24 grid, 2 px stroke, round caps and joins, colour from text. The mockups use hand-drawn paths; in code use Lucide (lucide-react-native and lucide-react). Sizes: 14-16 in pills, 18-20 in rows, 22 in the top bar and customer tabs, 24 in partner tabs, 26 in category tiles (stroke 1.8).

| Meaning | Lucide | Meaning | Lucide | Meaning | Lucide |
|---|---|---|---|---|---|
| Back | ChevronLeft | Location, address | MapPin | Current location | LocateFixed |
| Search | Search | Voice note | Mic | Listen (सुनें) | Volume2 |
| Home tab | House | Bookings, jobs tab | Calendar | Help, message | MessageSquare |
| Account, profile | User | Call | Phone | Verified | ShieldCheck |
| Time, ETA | Clock | Rating (filled marigold) | Star | Photo, bill | Camera |
| Done, selected | Check | Substitute, swap | ArrowLeftRight | Private data | Lock |
| House help (cleaning) | SprayCan (closest) | Cook | CookingPot | Electrician | Zap |
| Plumber | Droplet | Carpenter | Ruler | Painter | PaintRoller |
| Mason | BrickWall | Party helper | PartyPopper (closest) | Helper (बेलदार) | Hand |
| Play video | Play | Dropdown | ChevronDown | Earnings tab | IndianRupee |

## 3. Component inventory

### 3.1 Mobile (shared by customer and partner apps)

| Component | Key spec |
|---|---|
| PrimaryButton, customer | Full content width (350 = 390 - 2x20), height 56, radius 12, marigold fill, ink label Hind 18/700. Pressed #D4850A. Disabled: border-colour fill, textMuted label. Loading: 20 px ink spinner. In sheets: height 52, label 17. |
| PrimaryButton, partner | Height 60, radius 12, leaf fill, white label Hind 20/700. Pressed #24664A. In a row of two both 52 high with 8 gap. |
| SecondaryButton | Height 48, radius 12, 1px border, white fill, ink label 16/600. Pressed bg fill. Compact: height 44, radius 10. |
| DestructiveButton | Secondary shape with rose border and roseText label; always paired with a safe primary ("Keep booking"). SOS is the only filled rose button: height 44, pill, white 14/700. |
| IconButton, ListenButton | Icon buttons at least 44x44 with accessible label; top-bar back is 44x44 with a 22 px chevron; voice note 52x52 ink radius 12. ListenButton (partner): pill 44 high, speaker 20 + "सुनें", plays recorded Hindi audio. |
| ChoiceChip | Single select. Height 44, pill, padding 0 16, Hind 16. On: ink fill, white 16/600. Unavailable: bg fill, dashed border, label #9A9EB8 struck through, not focusable. |
| FilterChip | Multi select. Height 40, pill, padding 0 14. On: leafSoft fill, 1px leaf border, leafText 600 with 16 px check. |
| SegmentedControl | Track indigoSoft, radius 12, padding 4, gap 4. Segment height 40 (44 on sign-up), radius 9. Selected: white, ink 700, shadowSm. |
| RadioCard | Padding 12 14, radius 12, 20 px radio, title 16/600, helper 13 textMuted. Selected: 2px ink border. Checkbox rows same layout (partner: leaf accent). |
| Stepper | Two 44x44 buttons, radius 10: minus outlined, plus ink-filled. Count 18/700. Minus disables at 0 (at 1 for crew masons). |
| TextField | Label above (15/600, gap 6), field height 56 (52 dense), radius 12, padding 0 14, value 18. Filled or focused: 2px ink border (partner leaf). Helper 14 textMuted. Error: 2px rose border, roseText 14/600 message; never clear the value on error. Every field has an example placeholder (textMuted, "e.g. ..."). A one-line field that is focused and not empty shows a clear button at the right: 20 px textMuted circle with a 14 px white X, 44 px target, label "Clear <field>"; it empties the field and keeps focus. No clear button on multi-line or read-only fields. |
| PhoneField | Fixed "+91" prefix cell (18/600, right divider), number 20 with +0.04em tracking, formatted 5+5. Numeric keypad. Prefix and number are vertically centred on one line on both platforms (natural line height, see 1.2). |
| OtpField | 6 boxes (4 for gate and start codes), equal width, gap 8, height 56 (60 partner), radius 10, digit 24/700 centred in the box on both platforms (natural line height, see 1.2). Filled: 2px ink (partner leaf). Current: 2px marigold. Auto-fills from SMS (SMS Retriever on Android, one-time-code on iOS). |
| Card, WorkerCard | White, 1px border, radius 14, padding 14 16. Avatar: initials circle 44 or 52 (no photos until selfie approved), 18/700. Name 17/700, meta 14 textMuted. Trailing status pill. |
| StatusPill | 13/700, padding 4 10 (2 10 dense), pill. success leafSoft/leafText; warning marigoldSoft/marigoldText; danger roseSoft/roseText; neutral indigoSoft/ink. Badge variant adds a 14 px icon (shield-check for "Aadhaar verified", "Police verified"). |
| Banner | Radius 12, padding 12 14, 22 px icon, text 14-15 / 1.45. Info marigoldSoft; success leafSoft with leafText; danger roseSoft with roseText; neutral indigoSoft. No left border stripe. |
| StepProgress | Equal segments, gap 6, height 4 (customer, marigold) or 5 (partner, leaf), radius 2-3; remaining border colour. Label "Step 1 of 2" / "चरण 2 / 4" in the top bar. |
| BottomTabBar | 4 equal tabs, padding 8 8 10 + home indicator. Tab min height 48, icon 22 (partner 24), label 12 (partner 13). Customer: brand ink bar with top radius 20; the active tab has a marigold pill (64 x 32, radius 16) behind an ink icon and a soft marigold 700 label; others muted on ink, 500. Partner: white bar with top 1px border; active tab on a leafSoft pill, leafText icon and label. The pill springs in when a tab becomes active. Customer: Home, Bookings, Help, Account. Partner: होम, मेरे काम, कमाई, प्रोफ़ाइल. |
| BottomSheet | Scrim; sheet white, top radius 20, padding 10 20 + safe area, drag handle 40x4. Title sectionTitle 20. Actions stacked: primary 52, secondary 48, gap 10. Dismiss by scrim or drag, except decisions needing an answer (bill approval). |
| StickyFooter | White, top 1px border, padding 14 20 18, gap 12. Optional summary row (label 14 textMuted, amount Baloo 2 20/700). Scroll content gets bottom padding equal to its height. |
| TopBar | Padding 12 12 4, 44 back target, gap 8, title screenTitle 22 with optional 13 subtitle. Right slot: step label, ListenButton, or SOS. On sign-up and hero screens the title moves into the body as heroQuestion 28. Customer app: on the brand ink bar (white title and icons, muted step label and subtitle, step progress on a dark track); the four tab roots put their title in the bar. Partner app: plain, as before. |

### 3.2 Admin

| Component | Key spec |
|---|---|
| Buttons | Height 40 (44 for the main page action), padding 0 14-18, radius 8, Hind 15-16/600. Primary ink with white text; secondary white with border; destructive white with rose border and roseText; disabled border fill with textMuted and a reason in the label ("Approve (waiting for police verification)"). Admin never uses marigold buttons except sign-in "Verify". |
| KpiTile | White, 1px border, radius 12, padding 14 16, gap 2. Label 14 textMuted; value Baloo 2 30/700 tabular; footnote 13/600 coloured by status (leafText good, marigoldText watch, roseText bad, textMuted neutral). |
| Panel and DataTable | Panel white, 1px border, radius 12; header 17/700, padding 14 16, bottom border. Table header 13/600 textMuted, cells padding 10 16, Hind 15, row divider 1px. Numbers right-aligned and tabular. Selected or flagged row: marigoldSoft. Wide tables scroll in an overflow-x box. |
| Pills | Same four semantic colours as mobile at 12/700, padding 2 10; severity always said in words too. Sample-data pill: indigoSoft, 13/600. |
| Filter bar and fields | Fields 40 high (48 on sign-in and forms), radius 8-10, label 13/600 textMuted above, value 15. Filters in one wrapping row, gap 10, above the table. |
| Tabs | Text tabs with counts, padding 10 14; active ink 700 with 3px marigold underline; inactive textMuted. Counts are part of the label. |
| Sidebar and NavItem | See 2.2. |

## 4. Screen index

79 screens: 33 customer, 25 partner, 21 admin, plus 4 flow diagrams (see [FLOWS](FLOWS.md)). "Canvas board" is the artboard file under `project/` in the canvas (the file name without `.dc.html`). "Module" and "Milestone" map the screen to [PRD](PRD.md) section 6. IDs go in ticket titles and PRs; the route is a suggested navigation name.

| ID | Screen | Canvas board (artboard) | Route | App | Module | Milestone | States to build |
|---|---|---|---|---|---|---|---|
| C01 | Welcome | `auth/CustWelcome` | `Welcome` | Customer | CUS-AUTH | M1 | English / हिंदी selected |
| C02 | Mobile number | `auth/CustPhone` | `PhoneEntry` | Customer | CUS-AUTH | M1 | Invalid number error, sending |
| C03 | OTP | `auth/CustOtp` | `OtpVerify` | Customer | CUS-AUTH | M1 | Typing, wrong code, resend timer, locked 15 min (banner counts down to the unlock time; no resend or code entry while locked; then "ask for a new code") |
| C04 | Name (new users) | `auth/CustProfile` | `ProfileSetup` | Customer | CUS-AUTH | M1 | Empty name error |
| C05 | Home address (new users) | `auth/CustAddress` | `AddressSetup` | Customer | CUS-AUTH | M1 | Flat / independent house, location explainer sheet before the system prompt, locating (spinner in the icon slot), location denied (note, then a Settings sheet), location unavailable |
| C06 | Home | `Main` | `Home (tab)` | Customer | CUS-HOME | M2 | No regular help, festival card off-season |
| C07 | Electrician rate card | `customer/CustCategory` | `Category` | Customer | CUS-HOME | M2 | By time and Quote tabs, nothing added |
| C08 | Job summary | `customer/CustCart` | `JobSummary` | Customer | CUS-BOOK | M4 | Recording voice note |
| C09 | Pick a time | `customer/CustSchedule` | `Schedule` | Customer | CUS-BOOK | M4 | As soon as possible selected, day fully booked |
| C10 | Review and confirm | `customer/CustReview` | `BookingReview` | Customer | CUS-BOOK | M4 | Submitting |
| C11 | Finding a worker | `customer/CustSearching` | `Matching` | Customer | CUS-BOOK | M4 | Animated rings, found (goes to C17) |
| C12 | No worker found | `customer/CustNoWorker` | `MatchingFailed` | Customer | CUS-BOOK | M4 | — |
| C13 | Book a cook by time | `BookCook` | `BookByTime` | Customer | CUS-BOOK | M4 | Once vs daily price |
| C14 | Mason and helpers for a day | `CrewQuote` | `CrewBooking` | Customer | CUS-CREW | M4 | I provide material |
| C15 | Painter quote request | `customer/CustQuote` | `QuoteRequest` | Customer | CUS-QUOTE | M4 | Quote received (price card) |
| C16 | Diwali packs | `customer/CustFestivalPacks` | `FestivalPacks` | Customer | CUS-FEST | M4 | Sold out slots |
| C17 | Worker on the way | `WorkerOnTheWay` | `BookingTracking` | Customer | CUS-TRACK | M5 | Assigned, arriving, arrived |
| C18 | Job in progress | `customer/CustJobInProgress` | `JobInProgress` | Customer | CUS-TRACK | M5 | No bill pending |
| C19 | Material bill sheet | `customer/CustMaterialBill` | `MaterialBillSheet` | Customer | CUS-TRACK | M5 | Approved, question sent |
| C20 | Job done, pay | `customer/CustPay` | `Payment` | Customer | CUS-PAY | M6 | UPI app open, payment failed + retry |
| C21 | Payment successful | `customer/CustPaySuccess` | `PaymentSuccess` | Customer | CUS-PAY | M6 | — |
| C22 | Rate the worker | `customer/CustRate` | `RateWorker` | Customer | CUS-SUP | M7 | 1–2 stars asks what went wrong |
| C23 | Substitute arranged | `Substitute` | `SubstituteNotice` | Customer | CUS-REG | M8 | Still searching, skipped today |
| C24 | Bookings | `customer/CustBookings` | `Bookings (tab)` | Customer | CUS-BKGS | M4 | Regular help and Past tabs, empty |
| C25 | Past booking detail | `customer/CustBookingDetail` | `BookingDetail` | Customer | CUS-BKGS | M4 | Guarantee expired |
| C26 | Report a problem | `customer/CustReportProblem` | `ReportProblem` | Customer | CUS-SUP | M7 | Sent confirmation |
| C27 | Cancel booking | `customer/CustCancel` | `CancelBookingSheet` | Customer | CUS-BKGS | M4 | Free cancel (before assignment) |
| C28 | Manage regular help | `customer/CustRegularHelp` | `RegularHelp` | Customer | CUS-REG | M8 | Paused, AutoPay failed |
| C29 | Account | `customer/CustAccount` | `Account (tab)` | Customer | CUS-ACC | M3 | Log out confirm |
| C30 | Saved addresses | `customer/CustAddresses` | `Addresses` | Customer | CUS-ACC | M3 | One address only |
| C31 | Notifications | `customer/CustNotifications` | `Notifications` | Customer | CUS-SUP | M7 | Empty |
| C32 | Help and support | `customer/CustHelp` | `Help (tab)` | Customer | CUS-SUP | M7 | Search results |
| C33 | Offline | `customer/CustEmptyOffline` | `OfflineState` | Customer | PLT-OFF | M2 | Shared by every screen |
| P01 | Language | `auth/PartnerLanguage` | `PartnerLanguage` | Partner | PAR-ONB | M1 | English selected |
| P02 | Mobile and OTP | `auth/PartnerSignupPhone` | `PartnerPhoneOtp` | Partner | PAR-ONB | M1 | Before OTP sent, wrong code |
| P03 | Trade and experience | `auth/PartnerTrade` | `PartnerTrade` | Partner | PAR-ONB | M1 | Nothing selected |
| P04 | Identity | `auth/PartnerKyc` | `PartnerIdentity` | Partner | PAR-KYC | M1 | DigiLocker pending, selfie mismatch |
| P05 | UPI ID | `auth/PartnerUpi` | `PartnerUpi` | Partner | PAR-KYC | M1 | Name mismatch, invalid ID |
| P06 | Under review | `auth/PartnerStatus` | `PartnerReviewStatus` | Partner | PAR-KYC | M1 | Approved, not approved |
| P07 | Home and job offers | `PartnerHome` | `PartnerHome (tab)` | Partner | PAR-HOME | M4 | Offline, no offers, English |
| P08 | Incoming job offer | `partner/PartnerOffer` | `JobOffer` | Partner | PAR-HOME | M4 | Expired, taken by someone else |
| P09 | Job detail | `partner/PartnerJobDetail` | `JobDetail` | Partner | PAR-HOME | M4 | — |
| P10 | On the way | `partner/PartnerOnTheWay` | `OnTheWay` | Partner | PAR-JOB | M5 | Running late prompt |
| P11 | Arrived, start code | `partner/PartnerStartCode` | `StartCode` | Partner | PAR-JOB | M5 | Outside geofence, wrong code |
| P12 | Job in progress | `PartnerJob` | `ActiveJob` | Partner | PAR-JOB | M5 | No bill |
| P13 | Material bill | `partner/PartnerMaterialBill` | `AddMaterialBill` | Partner | PAR-JOB | M5 | Approved, customer asked a question |
| P14 | Job done | `partner/PartnerJobDone` | `JobDone` | Partner | PAR-JOB | M5 | Waiting for payment |
| P15 | My jobs | `partner/PartnerMyJobs` | `MyJobs (tab)` | Partner | PAR-HOME | M4 | Upcoming and Done tabs, empty |
| P16 | Can't come (call off) | `partner/PartnerCallOff` | `CallOff` | Partner | PAR-HOME | M4 | Sent, substitute found |
| P17 | Earnings | `PartnerEarnings` | `Earnings (tab)` | Partner | PAR-ERN | M6 | No jobs yet |
| P18 | Payout history | `partner/PartnerPayouts` | `Payouts` | Partner | PAR-ERN | M6 | — |
| P19 | Ratings | `partner/PartnerRatings` | `Ratings` | Partner | PAR-SUP | M7 | Fewer than 5 ratings |
| P20 | Regular clients (cook) | `partner/PartnerRegularClients` | `RegularClients` | Partner | PAR-GRO | M8 | No regular clients |
| P21 | Availability | `partner/PartnerAvailability` | `Availability` | Partner | PAR-HOME | M4 | Saved toast |
| P22 | Profile | `partner/PartnerProfile` | `Profile (tab)` | Partner | PAR-PRO | M3 | Helper tier, document expired |
| P23 | Training and skill test | `partner/PartnerTraining` | `Training` | Partner | PAR-GRO | M8 | Test booked |
| P24 | Emergency SOS | `partner/PartnerSos` | `Sos` | Partner | PAR-SAF | M5 | Alert sent |
| P25 | Notifications | `partner/PartnerNotifications` | `Notifications` | Partner | PAR-SUP | M7 | Empty |
| A01 | Sign in, two-step code | `auth/AdminLogin` | `/login` | Admin | ADM-AUTH | M1 | Wrong password, locked, code wrong. Large screens: two halves, an animated brand picture of what the console does on the left (ink), the form card on the page background on the right; password has a show/hide button |
| A02 | Ops dashboard | `AdminOps` | `/ops` | Admin | ADM-OPS | M9 | Nothing needs action |
| A03 | Dispatch desk | `admin/AdminDispatch` | `/dispatch` | Admin | ADM-DSP | M4 | Queue empty, no candidates |
| A04 | Bookings | `admin/AdminBookings` | `/bookings` | Admin | ADM-BKG | M9 | Filtered, no results |
| A05 | Booking detail | `admin/AdminBookingDetail` | `/bookings/:id` | Admin | ADM-BKG | M9 | Canceled, refunded |
| A06 | Customers | `admin/AdminCustomers` | `/customers` | Admin | ADM-CUS | M9 | No results |
| A07 | Customer 360 | `admin/AdminCustomerDetail` | `/customers/:id` | Admin | ADM-CUS | M9 | Gone quiet (risk) |
| A08 | Workers directory | `admin/AdminWorkers` | `/workers` | Admin | ADM-WRK | M9 | Other tabs, no results |
| A09 | Worker 360 | `admin/AdminWorkerDetail` | `/workers/:id` | Admin | ADM-WRK | M9 | Other tabs, suspended |
| A10 | Worker verification | `AdminVerification` | `/verification` | Admin | ADM-VER | M1 | Ready to approve, name mismatch |
| A11 | Field camps and skill tests | `admin/AdminFieldCamps` | `/field-camps` | Admin | ADM-CAMP | M9 | Camp full |
| A12 | Disputes | `admin/AdminDisputes` | `/disputes` | Admin | ADM-DIS | M9 | Resolved tab, SLA breached |
| A13 | Rate cards | `admin/AdminRateCards` | `/rate-cards` | Admin | ADM-RTC | M2 | Unpublished changes, published |
| A14 | Societies and RWAs | `admin/AdminSocieties` | `/societies` | Admin | ADM-SOC | M9 | Drawer closed |
| A15 | UPI payouts | `admin/AdminPayouts` | `/payouts` | Admin | ADM-FIN | M6 | No failures |
| A16 | Payments and refunds | `admin/AdminPayments` | `/payments` | Admin | ADM-FIN | M6 | Refund approved |
| A17 | Reports | `admin/AdminReports` | `/reports` | Admin | ADM-RPT | M9 | Other date ranges |
| A18 | Broadcast | `admin/AdminBroadcast` | `/broadcast` | Admin | ADM-BRD | M9 | Sent, blocked (no DLT template) |
| A19 | Staff and roles | `admin/AdminStaff` | `/staff` | Admin | ADM-STF | M9 | Invite sheet |
| A20 | Settings | `admin/AdminSettings` | `/settings` | Admin | ADM-SET | M9 | Saved |
| A21 | Audit log | `admin/AdminAuditLog` | `/audit-log` | Admin | ADM-AUD | M9 | Filtered |

### Flow diagrams (Flows page)

| Board | Content | Doc |
|---|---|---|
| flows/FlowCustomerAuth | Customer sign-up and login | [FLOWS](FLOWS.md) 1 |
| flows/FlowPartnerOnboarding | Partner sign-up and verification | [FLOWS](FLOWS.md) 2 |
| flows/FlowBooking | Booking, from request to rating | [FLOWS](FLOWS.md) 3 |
| flows/FlowAdminLogin | Admin sign-in | [FLOWS](FLOWS.md) 4 |

## 5. Build notes from the canvas

- Strings: customer and admin in English; partner in Hindi with an English set. No other languages.
- Review: put an Android and an iOS screenshot next to each artboard in the PR; anything that differs is decided on the canvas first.
- Prototype: open an artboard and press Play to click through linked screens.
