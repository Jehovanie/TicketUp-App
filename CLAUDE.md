# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

TicketUp mobile app — browse events, buy and manage tickets. Expo SDK 58 / React Native 0.88 / React 19.3, expo-router, NativeWind (Tailwind) for styling, TypeScript strict. Consumes a separate REST backend ([ticketup-api](https://github.com/jehovanie/ticketup-api)), which is an API Platform / Symfony service (responses carry `@context` / `@id` / `@type` JSON-LD fields — see `_core/model/*`).

## Commands

```bash
npm run start          # expo start (dev server + QR)
npm run android        # expo start --android
npm run ios            # expo start --ios
npm run web            # expo start --web
npm run lint           # expo lint
npm test               # jest --watchAll (jest-expo preset)
```

`npm test -- --watchAll=false path/to/file.test.tsx` runs a single suite non-interactively.

Caveats:
- There are **no test files yet**, and **jest currently fails to start**: `jest-expo` needs the missing peer `@react-native/jest-preset` (and `@types/jest` is absent, so a test file would also break `tsc`). `environment/environement.test.ts` is an *environment config* (test/staging tier), not a Jest test — but its name matches jest's default pattern, so it will be picked up as an empty suite.
- `npm run reset-project` is declared in package.json but `scripts/reset-project.js` does not exist.

## Backend URL / environments

`environment/environement.ts` is the only file actually imported (by `_config/api/client.ts`). It hardcodes a LAN IP (`http://192.168.16.108:8000`) — **change it to your machine's LAN IP** for a device/emulator to reach the local API. `environement.prod.ts` and `environement.staging.ts` exist but are empty; there is no build-time environment switching wired up yet.

## Architecture

Directory prefixes are deliberate (underscore keeps them out of expo-router's file-based routing, which only scans `app/`):

- `app/` — routes only. Anything non-route must live outside it.
- `_core/` — domain, no styling: `model/` (interfaces mirroring API resources), `context/` (providers), `selectors/` (pure functions over API data), `hooks/`.
- `_config/api/client.ts` — the single fetch wrapper. `client.get<T>(path, { query })` / `client.post<T>(path, body, { skipAuth })` return `{ status, data, header, url }` and **throw `ApiError`** (`status`, `payload`, `url`; `status === 0` means the device never reached the host). It prepends `environment.apiUrl`, forces `Accept: application/json` — without it API Platform answers JSON-LD — and attaches `Authorization: Bearer` from the module-level token set by `setAuthToken()`. All network access goes through it.
- `_config/api/` also holds one module per resource (`events.ts`, `categories.ts`, `auth.ts`); screens and contexts call those, not `client` directly.
- `_shard/` — shared presentational components and asset constant maps (`icons.ts`, `images.ts`, `data.ts`). Note the spelling: `_shard`, not `_shared`.
- `environment/` — API base URL per tier.

Path alias `@/*` maps to the repo root (`tsconfig.json`), so imports read `@/_core/model/IEvent`, `@/_shard/components/Cards`.

### Routing

```
app/_layout.tsx              loads Poppins fonts, hides splash, wraps <Slot/> in SessionProvider > CategoryProvider > EventProvider
app/(root)/_layout.tsx       headerless Stack; initialRouteName = "(tabs)"
app/(root)/(tabs)/           index (home) | explore | profile — custom TabIcon, absolute white tab bar
app/(root)/(auth)/           signin | signup — both built on <AuthShell/>
app/(root)/event/[id].tsx    event detail, fetches /api/events/:id directly
app/(root)/payment.tsx       payment methods — design only, see below
```

`typedRoutes` is enabled in `app.json`, so route strings are type-checked. Navigation uses absolute paths: `router.push('/(root)/event/${id}')`.

### Data flow

Two React contexts fetch once on mount at app root and expose `{ data, isLoading, errors }` — there is no refetch, cache, or mutation layer:

- `EventContext` → `GET /api/events`
- `CategoryContext` → `GET /api/categories`

Screens `useContext` these and throw if the value is missing. Detail screens bypass the contexts and call `client` directly. Filtering/search is done client-side over the context arrays (see `app/(root)/(tabs)/explore.tsx`).

### Auth

`SessionContext` is the single source of truth for logged-in / logged-out — never add a parallel guard. `signIn()` calls `POST /api/auth/login` (Symfony's `json_login` firewall, so the response skips the house envelope and a 401 comes back in Lexik's `{ code, message }` shape), stores the JWT via `setAuthToken()`, then fetches `GET /api/user/me` — which also answers **flat**, outside the envelope.

`signUp()` posts to `POST /api/auth/register`, which **creates the account and returns the tokens in one call** — no follow-up `login`. The `user` it returns is partial (no `roles`, no dates), so the context re-reads `getMe()` and the app only ever handles one shape of `IUser`.

Three gaps to know about:
- **The token lives in memory only.** No `expo-secure-store` / `async-storage` is installed, so the session dies with the app. Hook persistence into `SessionProvider`.
- **The access token expires after 15 minutes** (`exp = iat + 900`). `refresh_token` is stored in the context but `POST /api/auth/refresh` is never called. Harmless today — `getMe()` is the only authenticated request — but any authenticated feature added later needs the refresh wired first.
- **The API answers 500 for business errors on register.** `RegisterController` catches nothing: a duplicate e-mail (Doctrine unique violation) and an invalid `RegisterDTO` both surface as 500 with the cause in `detail`. `registerErrorMessage()` in `SessionContext` reads that string to tell the cases apart, and falls back to a generic message in prod where Symfony hides the detail. Delete those heuristics the day the back returns 409 / 422.

Browsing stays public. The wall sits on the *action*, not on navigation: `useRequireAuth()(action)` runs the action when logged in, otherwise pushes `signin` with the current path in `redirect`, which the screen `replace`s back to on success.

### Forms and the on-screen keyboard

Since SDK 54, Expo forces **edge-to-edge** on Android, so the window is no longer resized when the keyboard opens: `adjustResize` moves nothing, and `KeyboardAvoidingView` leaves the form buried under the keyboard. Every screen with text input must therefore lift its own content.

The auth screens do it through three pieces — reuse them rather than reinventing per screen:

- `_core/hooks/useKeyboardInset.ts` — the number of pixels the content must rise. iOS reads `window.height - endCoordinates.screenY` (correct for floating/split keyboards), Android reads `endCoordinates.height`. **Never combine it with a `KeyboardAvoidingView` on the same subtree** — the offset would be applied twice.
- `_shard/components/AuthShell.tsx` — the shared scaffold: night gradient, collapsing logo, and a light sheet whose *own* bottom padding carries the keyboard inset, so the sheet docks onto the keyboard instead of sliding under it. It also owns the scroll: fields report their position through the `RevealContext`, and the shell scrolls only as far as needed (`measureLayout` against an inner content `View`, re-run whenever the keyboard height changes).
- `_shard/components/AuthField.tsx` — labelled input; forwards its `ref` to the `TextInput` so screens chain fields with `returnKeyType` + `submitBehavior="submit"` + `onSubmitEditing`, and announces its focus to the shell.

Validation convention: errors surface only after a first submit attempt (a `submitted` flag), then live-update as the user types, and the submit handler focuses the first invalid field so an off-screen message is never missed.

## Styling

NativeWind v4 — style with `className`, not `StyleSheet`. `app/global.css` holds the Tailwind directives and is fed to Metro via `withNativeWind` in `metro.config.js`.

`tailwind.config.js` `content` globs `./app/**` and `./_shard/**`. **Classes written outside those two trees (e.g. `_core/`) will not be generated** — keep styled components in `_shard/components/`, or add the path to `content`.

Design tokens live in **`_shard/constants/palette.js`** — a single CommonJS module `require`d by `tailwind.config.js` and re-exported, typed, by `_shard/constants/colors.ts`. Edit the palette there, never in the Tailwind config.

The scheme is *bleu nuit & or*: `primary` (deep royal blue, `DEFAULT` = `#1B2A5B`, full `50`→`950` scale), `gold` (accent — prices, featured badges; used sparingly, never as a fill), `ink` (cool neutrals for text and borders), `surface` (`DEFAULT` page background / `raised` cards / `sunken` skeletons), plus `success` / `warning` / `danger`. The legacy `black-100/200/300` and `accent-100` aliases are kept, remapped onto `ink`, for screens not yet reworked.

Use `colors`, `GRADIENTS`, `withAlpha()`, `readableOn()` and `coverGradient()` from `_shard/constants/colors.ts` wherever `className` cannot reach — `LinearGradient`, `tintColor`, `ActivityIndicator`, `RefreshControl`.

Fonts are `font-poppins`, `font-poppins-light`, `-medium`, `-semibold`, `-bold`, `-extrabold`. Every Poppins face must be registered in both `app.json`'s `expo-font` plugin and `useFonts` in `app/_layout.tsx`.

The tab bar is `position: "absolute"`, and React Navigation publishes whatever number sits in `tabBarStyle.height` — not a measured value. `TAB_BAR_HEIGHT` / `LIST_BOTTOM_GUTTER` in `_shard/constants/layout.ts` are that number: every scrollable screen reserves its own bottom gutter from them, so never swap the explicit `height` for a `minHeight`.

Display strings go through `_shard/constants/format.ts`: the UI is French (`LOCALE = "fr-FR"`), prices are integers in ariary rendered `50 000 Ar`, and a null/zero price is a *Gratuit* badge — never « 0 Ar ».

Code style: tabs for indentation, double quotes.

Refs to RN components take the exported **instance** types — `useRef<ScrollViewInstance>`, `TextInputInstance`, `ViewInstance` — not the component itself: since RN 0.88's generated types, `ScrollView` / `TextInput` / `View` are plain functions and `useRef<ScrollView>` no longer type-checks.

## Conventions in flight

The codebase is mid-refactor from a real-estate template: several constants still carry property/rental naming (`bed`/`bath` icons, `_shard/constants/data.ts` sample cards). Prefer event-domain names in new code. `app/(root)/(tabs)/explore.tsx` and `profile.tsx` still hold template-era markup and `any`-typed state; the home screen, `Cards`, `Filters` and the empty states have been reworked.

**Event images.** The API stores up to 3 images per event (table `event_image`) and returns them as `images: IEventImage[]` (`_core/model/IEventImage.ts`), sorted by `position` (0 = main image): **all** of them on `GET /api/events/{id}`, **at most one** (the main one) on every list endpoint. The API never returns the uploaded original, only an optimized WebP **variant** (`variant`, `width`, `height` on each image): `thumbnail` (150 × 150, center-cropped) in lists, `medium` (≤ 800 × 800) by default in the detail; `GET /api/events/{id}?imageVariant=thumbnail|medium|large` picks another one (`getEventById(id, variant)`). What the app shows:
  - list cards (`FeaturedCard`, `Card`…): the list's `thumbnail`;
  - « à la une » (`HeroCard`): `medium`, fetched by `useMainImageUrl(hero, "medium")` (`_core/hooks/`) and laid over the thumbnail once loaded (`EventCover`'s `hiResUrl`) — the thumbnail is the preview;
  - detail screen (`EventGallery`): `large` — `app/(root)/event/[id].tsx` calls `getEventById(id, "large")`. The API sends `path` **without host** (`/<bucket>/events/…`); `_config/api/events.ts` fills `url = environment.imageBaseUrl + path` on reception, so components only read `image.url`. Event images are publicly readable in MinIO (prefix `events/` only): no signature, no expiry. Read images through `displayableImages()` / `mainImageUrl()` in `_core/selectors/events.ts` (they sort and drop images without `url`).

- Cards: `EventCover` in `_shard/components/Cards.tsx` lays the main image **over** the generated cover (category-colour gradient, rings, initial), so an event without image — or an image that fails to load — still shows the generated cover. Note that `color` is *not* in the `events:lists` group: `event.category` only carries `id` and `name`, so screens resolve the colour through `buildCategoryColorMap(categories)` from `CategoryContext` and pass it to cards via the `accent` prop.
- Detail: `_shard/components/EventGallery.tsx` pages horizontally through all images (dots + `n/N` counter), same generated-cover fallback. Never put a stock photo in place of a missing image — it reads as the event's own picture.
- `environment.imageBaseUrl` must be reachable from the phone: the LAN IP of the machine running MinIO (port 9000), never `localhost`.

`GET /api/events` neither filters drafts (`status = false`) nor past events, and sorts by `createdAt` DESC. Any public listing must therefore rebuild its own programme with the selectors in **`_core/selectors/events.ts`** (`isPublished`, `isBookable`, `eventPhase`, `compareByStartAsc`, `minPriceTicket`, …) rather than rendering the raw array. Because that filtering happens client-side, a page of 20 can yield very few dates — the home screen keeps calling `loadMore()` until it holds enough.

`ticket_type` can be empty (roughly one event in twelve): `minPriceTicket()` returns `null`, which is a third state distinct from a free ticket — render « Tarifs à venir », not « 0 Ar ».

**Payment methods are a mock-up, not a feature.** `app/(root)/payment.tsx` lets the user configure MVola / Airtel Money / Orange Money / PayPal / Stripe, but the API has no payment entity or endpoint: the list lives in a `useState` and dies with the screen. The provider catalogue — brand colours, account kind, operator prefixes, validation and masking — is in `_shard/constants/payments.ts`, the shape in `_core/model/IPaymentMethod.ts`. Only the source of `methods` has to change when the back catches up. Partner logos live in `assets/logos` and are mapped by `_shard/constants/logos.ts`; they are trademarks, so they are shown as delivered — never tinted or redrawn. Their framing differs wildly (full-bleed brand squares, a transparent PNG, a 16:9 canvas), which is what `logoFit` / `logoPadding` on each provider are for.

Branches: work lands on `develop` via feature branches (`features/<name>`); `main` is the release branch.
