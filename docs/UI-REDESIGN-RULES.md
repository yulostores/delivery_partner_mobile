# UI redesign rules (rider app v3)

Rules Claude follows while restyling this app to match the FoodHub Rider prototype.
Sources live one folder up, outside the repo:

- `../FoodHub-Rider-Prototype.html` (QA v3): **source of truth for look, motion and behaviour**.
- `../FoodHub-Rider-App-Frontend-Handoff-Spec.pdf` (Nov 30, 2026): timings, states, the 26 QA fixes.
- Figma is older (no Crew, no QA fixes). Use it only when the prototype and spec say nothing.

When the prototype and the spec disagree, follow the spec's "fixed" behaviour and flag it.

## 1. Scope

1. This is a UI and motion change. Keep every API call, query, socket event and context the screen uses today. Restyle around the data; never swap real data for prototype sample data.
2. Keep features the prototype doesn't have (veg checkpoint, training, selfie, bank details, fleet change, report issue). Restyle them in the same design language.
3. Never build the prototype shortcuts: OTP 000000, any pickup code accepted, "any 4 chars finds Manoj", self-confirming UPI or deposit, illustrated camera, static map.
4. Features with no backend yet are built on mock data (user decision, 2026-12-07). Each goes through a small adapter in `src/api/` (e.g. `src/api/crew.js`) marked `// MOCK: no backend endpoint yet`, so swapping in the real endpoint later touches only that file. Checked against `yulo_backend` on 2026-12-07:
   - **Crew, Top 10, Yulo rewards**: no endpoints at all. Mock.
   - **Photo proof**: no endpoint. Pickup (`POST /partner/orders/:id/verify-pickup`) takes only `otp` + `packagingChecklist`; delivery (`/deliver`) takes the customer's 4-digit doorstep code + `codCollected`. Build the bag and door photo UI with the camera and skip-with-reason, keep the photo on the device, and never send it or block the real API calls on it.
   - **Notification inbox / unread count**: backend has only preferences + push token, no inbox. Mock the unread count and list.
   - The real flow has steps the prototype lacks (pickup OTP, doorstep code). Keep them, styled like the prototype's 4-digit code boxes.
5. Brand is **Yulo** (user decision, 2026-12-07). Every "FoodHub" in the prototype becomes "Yulo"; "Yulo rewards" stays as named.
6. No new dependencies without asking. Use reanimated 4 + gesture-handler, which are already installed.
7. Don't commit, push or touch `yulo_backend` without being asked.

## 2. Design tokens

All tokens live in `src/theme/tokens.js`; `tailwind.config.js` reads that file (global.css holds no variables any more). Class names: `primary`, `primary-pressed|border|soft|tint|wash`, `ink`, `ink-2`, `ink-3`/`faint`, `border`, `border-strong`, `success|warning|destructive|info|rewards` (`-tint`, `-strong`), radii `rounded-chip|tile|input|card|hero|panel|sheet`, type `text-money|display|title|heading|body|label|caption`. Shadows are style objects: `style={shadows.card}`. No hex values in screen files; if a colour is missing, add a token.

| Prototype var | Hex | Role |
|---|---|---|
| `--o` | #FF5F00 | primary (already `--primary`) |
| `--o7` | #D9480F | primary pressed, orange text on light |
| `--o4` | #F0592A | secondary button border, dashed borders |
| `--o2` | #F7C9B8 | chart bars (not highlighted) |
| `--o5` | #FDEEE6 | primary tint, selected option bg |
| `--bg` | #FAFAF8 | screen background |
| `--c` | #FFFFFF | card |
| `--k` / `--k2` / `--k3` | #1A1A1A / #666 / #999 | text: main / secondary / tertiary |
| `--ln` / `--ln2` | #E8E2D9 / #D7D7D7 | border / strong border |
| `--nb` | #F5F5F5 | neutral button, round icon buttons |
| `--g` `--g1` `--g7` | #22A853 #E8F8ED #17803D | success |
| `--y` `--y1` `--y7` | #F59E0B #FFF8E1 #B45309 | warning |
| `--r` `--r1` `--r7` | #E53E3E #FCE8E8 #B91C1C | danger |
| `--b` `--b1` `--b7` | #3B73D4 #E8F0FE #1E4E8C | info |
| yulo teal | #0E7C7B, stub #E6F4F3 / #0B5E5D, dash #7DC4C3 | Yulo rewards only |

Shapes and type (Plus Jakarta Sans; weight via `fontFamily`, see `src/components/ui/Text.jsx`):

- Button: height 54, radius 16, orange shadow `0 8 20 rgba(255,95,0,.28)`. Variants: primary, `sec` (white, orange border 1.5), `neu` (#F5F5F5), `red`, `ok` (green), disabled (`--ln` bg, `--k3` text, no shadow). Loading = three bouncing dots.
- Card: radius 16, 1 px `--ln` border, soft double shadow, padding 16.
- Sheet: radius 28 top, padding 14/24/34, handle 36×4.
- Input: height 52, radius 14, focus = orange border + 4 px orange 12% ring.
- Icon tile: 40×40 square, radius 12 (36–40 allowed, always square, icon centred). Menu tile 32, radius 10.
- Chip: pill, 12/600, tinted bg + dark text of the same hue.
- Screen padding 24; header/hdr cards inset 16; CTA pinned 24 from sides.
- Type: h1 32/800/-3% tracking · h2 22/700 · h3 18/700 · label 14/600 · meta 14/400 `--k2` · caption 12/500 · money "big" 40/800/-4%.
- Icons: stroke 1.8, round caps, 24 / 20 / 16.

## 3. Motion

All motion lives in `src/motion/` (import from `@/motion`): `MOTION`/`EASE` tokens, `animateTo(value, "sheet")`, `enter.rise()/pop()/tab()/pane()/fade()` for `entering`, loop hooks (`usePulse`, `useBlink`, `useShimmer`, `useSpin`, `useDing`, `useHandheld`, `useLoadingDot`), one-shots (`useShake`, `useSwing`, `useBump`), `CountUp`, `PressableScale`, and navigator transitions. Use `useReducedMotion` from `@/motion`, not reanimated's (that one never updates). Never use reanimated `Keyframe` for `entering`: on web it collapses the view (unitless transforms); `enter.*` is built on the predefined animations instead. `@/motion` also registers `Animated.View`/`Animated.Text` with NativeWind, so `className` works on them. `cn()` knows the custom `text-*`/`rounded-*` token names (src/lib/utils.js). It runs on the UI thread with reanimated. Animate transform and opacity; avoid animating layout props except where the prototype does (accordions, chart bars).

| Name | Duration | Easing | Used for |
|---|---|---|---|
| push | 380 ms | bezier(.2,.8,.2,1) | forward nav: new screen in from right, old shifts 30% left and dims |
| back | 340 ms | same | reverse of push |
| fade | 320 ms | ease-out | splash→phone, approved→home, trip step changes |
| tab | 220 ms | ease-out | bottom tabs and segmented tabs: 8 px rise + fade |
| sheet | 500 ms | spring, ~4% overshoot (bezier(.2,1.1,.3,1)) | all bottom sheets |
| toast | 200 ms in/out, 2.6 s visible | spring-ish | confirmations, soft errors |
| count-up | 700 ms | ease-out | money and counters, from the value already shown |
| camera | 420 ms | bezier(.2,.9,.25,1) | full-screen camera slides up |

Named effects to reproduce (from the prototype keyframes): splash rings + logo pop + rise; button press scale .97; round/back press .9–.92; OTP digit tap pop, cursor blink, error shake; doc upload progress fill 1.2 s; timeline pulse dot; success badge pop + confetti fall 1.9 s; heat zones spring in when online; online pill dot pulse; toggle knob spring + shimmer when offline; offer ring countdown (red at ≤5 s); bell swing 700 ms + dot pop 300 ms / scale-out 200 ms; route draw 1.4 s; checkbox tick spring; QR / accordion expand; chart bars grow; segmented thumb spring; friend count bump; podium blocks grow; SOS hold fill 1.2 s; camera autofocus box, shutter flash 320 ms, handheld sway.

Reduced motion (`useReducedMotion()` + `AccessibilityInfo`): every slide or spring becomes a 150 ms fade, counters show final values, pulses/rings/shimmer/sway stop. Check this for every screen.

## 4. Shared primitives (build first, before any screen)

1. **Navigation rules**: hardware back pops one screen; an open sheet closes first. Screens that reset history on entry and ignore back: review, approved, pickup, drop, delivered, deposit-done. Bottom tabs don't push history. Orders is a plain tab: live offer/trip card on top, past orders below (changed 2026-12-08 for the client's order-history request; it used to resume-or-toast and never open).
2. **Sheet**: 40% black scrim; dismiss by scrim tap, drag down > 90 px, or back. `locked` variant (order offer): no handle, ignores scrim and drag.
3. **Toast**: one at a time, newest replaces current, 2.6 s, `accessibilityLiveRegion="polite"` + `accessibilityRole="alert"` equivalent. Position: **top**, as in the prototype (user decision, 2026-12-07).
4. **Screen timers** (`useScreenTimers`): every timeout/interval a screen starts is cleared on blur/unmount. Never two offers at once; never an offer during a trip.
5. **CountUp**, **PressableScale**, **Confetti**, **RingTimer**, **HoldToConfirm** (SOS), **TwoTapConfirm** (remove friend), **SegmentedTabs**, **IconTile**, **Chip**, **PhotoProofCard** + camera (extend the existing `PhotoCapture.jsx`; native camera only, no gallery).

Built (2026-12-08): `ui/Sheet`, `ui/Toast` (`toast()` + `ToastHost`), `lib/useScreenTimers`, `navigation/useNoBack`, `ui/Button` (`loading`, `neutral`, `success`), `ui/Card` (`onPress`, `flat`), `ui/Badge` (= Chip), `ui/Input` (`icon`, `left`, `invalid`), `ui/Field` + `FormMessage`, `ui/SegmentedTabs`, `ui/IconTile`, `motion/Confetti`, `partner/OptionCard`, `StepHeader`, `Timeline`, `OnboardingLayout` + `PageTitle`, `CaptureScreen`. Home + offer (2026-12-07): `partner/RingTimer`, `partner/OnlineToggle`, `api/notifications` (mock inbox), `closeOffer()` in navigation/tabs. Trip (2026-12-07): `partner/TripSteps`, `partner/CheckRow`, `partner/TripFormScreen`, `partner/PhotoProofCard` + `partner/ProofCamera` (new full-screen camera; `PhotoCapture.jsx` stays as the onboarding document camera), `api/photoProof` (mock, on-device), `lib/geo`, `onLocation` on the native map. Earnings (2026-12-07): `partner/BarChart`, `partner/EarningsCalendar`, `lib/earningsView` (any past month or day comes from the server: `month=` / `date=`, client request 2026-12-20; only the time-of-day chart is grouped client-side). Profile + help (2026-12-07): `partner/HoldToConfirm` (SOS: 1.2 s hold → 3 s cancellable countdown → `onConfirm`, resets on blur), `partner/InfoList`, `partner/AppBar` restyled (round back button + 18/700 title; every Profile sub-screen uses it). Crew (2026-12-07): `partner/TwoTapConfirm` (3 s armed window), `partner/Avatar`, `ui/SmallButton`, `api/crew` (mock; `CREW_AVAILABLE = __DEV__`, so release builds have no entry points), medal + avatar colours in tokens. Every primitive in this list is now built.

## 5. Screen map (prototype → current route)

Confirm each mapping by reading the screen before restyling it.

| Prototype | Current |
|---|---|
| splash | (none yet; app boot) |
| phone / otp | `OnboardingPhoneEntry` / `OnboardingOtp` |
| about | `OnboardingPersonalInfo` |
| vehicle | `OnboardingVehicleDetails` |
| docs | `OnboardingDocuments` (+ `OnboardingDocumentCapture`, `SelfieCapture`, `OnboardingBankDetails`) |
| review / approved | `OnboardingStatus` / `OnboardingTraining` (YouTube videos set in the super admin, optional to watch; also opened from Profile) |
| home + offer + skip | `HomeOffline` + `OrdersIncoming` (transparent route: locked offer sheet + reason sheet; skip/expiry = toast, the old `OrdersReject` / `OrdersSkipConfirmed` routes are gone) |
| pickup / restaurant | `DeliveryPickup` / `DeliveryVegCheckpoint` |
| drop / collect | `DeliveryNavigate` / `DeliveryHandover`, `DeliveryCodCollection`, `DeliveryPaymentReceived` |
| delivered | `DeliverySummary` (`DeliveryPaymentReceived` re-exports it; one screen for cash and prepaid, fades in) |
| earnings / deposit / depdone | `Earnings` / `EarningsCashDeposit` / `EarningsDepositConfirmed` (deposit = record a store hand-over; no UPI, no hub list, no deadline: none exist on the server) |
| profile / help | `Profile` (+ `Profile*` edit screens) / `ProfileHelpSupport` |
| crew | `Crew` (tabs friends/top/rewards; entry: Home crew strip + Profile row, dev builds only, sample-data banner; codes use Share since no clipboard package is installed) |

## 6. Accessibility

- Tap targets ≥ 44×44 (use `hitSlop` on smaller visuals).
- Every pressable has `accessibilityRole` and a label; bell label carries the unread count.
- Status never by colour alone: always an icon or a word.
- Body text contrast ≥ 4.5:1.
- Test at 360 px wide: no horizontal overflow, no clipped text.

## 7. How the work runs

1. Order: tokens → motion module → primitives → onboarding → home + offer → trip → earnings + deposit → profile + help → crew.
2. One flow at a time. Before a screen, open the matching prototype section and the spec rows; after it, run the app (web + Android), compare against the prototype, and check reduced motion.
3. Build the fixed behaviour from the spec's 26 QA fixes, never the old one.
4. Keep JS/JSX and NativeWind. Shared components go in `src/components/ui` (generic) or `src/components/partner` (rider-specific).
5. No tests exist, so report honestly what was run on which platform and what wasn't checked.
6. Update the project memory when a flow is finished or blocked.

## 8. Client decisions (answered 2026-12-07, questions PDF `../Yulo-Rider-App-Questions-for-Client.pdf`)

1. **Crew**: build the backend for friends + Top 10 in `yulo_backend` (no longer mock). **Yulo rewards: UI only** on sample data; Ayush will say who does the payment side. Top 10 shows first name + initial only.
2. **Photo proof**: default stands (both photos every order, skippable with a reason, kept on the phone).
3. **Notifications**: build the inbox backend (list + unread count + mark read) in `yulo_backend`.
4. **Extra screens** (veg checkpoint, training, bank, selfie, fleet change, report issue): keep, restyled.
5. **Figma-only ideas** (account standing, paid wait, locked bonus, heat break, unreachable customer): not in this build.
6. **SOS**: NOT on every screen; it stays on Help only (dials 112). **Past order history: build it** (Orders tab). **Language**: English only, except the Terms & Conditions page, which also has Hindi (client, 2026-12-20).
7. **Splash**: add the prototype's animated splash. Figma is not updated.

Backend work runs against a LOCAL backend + local MongoDB (user decision, 2026-12-07); never against the shared cloud database.
