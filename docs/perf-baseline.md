# LifeOS — Performance Baseline & Tracking

> Version: v1.2.1 · Build 3  
> Established: 2026-09-19  
> Targets: 120Hz device p95 ≤ 8.3ms · 60Hz device p95 ≤ 16.7ms · Janky frames < 1% · INP < 100ms

---

## Targets (All Must Pass on Release APK)

| Metric | Target |
|--------|--------|
| Janky frames | < 1% |
| Frame time p95 @ 120Hz | ≤ 8.3ms |
| Frame time p95 @ 60Hz | ≤ 16.7ms |
| Long task (> 50ms) during taps / scroll | 0 |
| Tap-to-visual-response (INP) | < 100ms |
| More button — 50 rapid taps responded | 50/50 |
| More button — mid-animation tap responded | Yes |

---

## Phase 0 — Baseline (Pre-Build-3)

> Run with: real device, release APK, chrome://inspect DevTools Performance tab.  
> Throttle CPU: 4× slowdown on desktop Chrome as proxy for low-end device.

### Scenario A — Cold Start (after APK update install)

| Metric | Measured | Notes |
|--------|----------|-------|
| Time to Interactive | _TODO_ | Record from APK launch to first tap response |
| First Contentful Paint | _TODO_ | |
| Long tasks during startup | _TODO_ | |

### Scenario B — Hub Open / Close (×10)

| Metric | Before Build 3 (static analysis) | After Build 3 | Delta |
|--------|-----------------------------------|---------------|-------|
| Worst frame time | ~40-60ms (blur filter + height anim) | TBD | TBD |
| Janky frames % | ~8-15% | TBD | TBD |
| Long tasks on open | 1-2 (MutationObserver + navigate) | TBD | TBD |
| More button miss rate | ~10-20% rapid taps | TBD | TBD |

**Root causes identified (Build 3 fixes applied):**
- `filter: blur(75px)` on SectionAccentBlob → replaced with radial-gradient (0 GPU blur passes)
- `MutationObserver` on full DOM subtree → removed (was firing synchronously at tap time)
- `AnimatePresence mode="wait"` in squircle → changed to `mode="popLayout"` (icon swap no longer blocks re-taps)
- No `touch-action: manipulation` on nav → added globally (removes 300ms tap delay)
- `navigate()` in hub not wrapped in `startTransition` → wrapped (new route render is now low-priority)

### Scenario C — Settings (scroll + 10 toggle switches)

| Metric | Before Build 3 | After Build 3 | Delta |
|--------|----------------|---------------|-------|
| Frame time on accordion open | ~30-50ms (height anim layout reflow) | TBD | TBD |
| Toggle response time | < 16ms (optimistic update already in place) | TBD | TBD |

**Root causes identified (Build 3 fixes applied):**
- `height: 0 → 'auto'` accordion animation (8 instances) → replaced with `scaleY + opacity` (no layout reflow)
- `backdrop-blur-xl` on header buttons → removed (no more compositor layer per button)

### Scenario D — Tab Switching (Home → Gym → Nutrition)

| Metric | Before Build 3 | After Build 3 | Delta |
|--------|----------------|---------------|-------|
| Route transition frame drop | TBD | TBD | TBD |

### Scenario E — Rapid More Button Taps (50×)

| Metric | Before Build 3 | After Build 3 | Delta |
|--------|----------------|---------------|-------|
| Registered taps / 50 | TBD | TBD | TBD |

---

## Build 3 Changes Summary

### GPU / Compositor (Biggest Wins)
- **SectionAccentBlob**: `filter: blur(75px)` → `radial-gradient` (eliminates GPU blur pass)
- **Layout header**: `backdrop-filter: blur` → solid `bg-black/50` (eliminates compositor layer)
- **Settings accordions** (×8): `height: 0 → auto` → `scaleY + opacity` (no layout reflow)

### Input Responsiveness
- **Global**: `touch-action: manipulation` on all `button`, `[role=button]`, `a` (removes 300ms delay)
- **Nav bar**: `touchAction: 'manipulation'` inline on `motion.nav`
- **Squircle**: `AnimatePresence mode="popLayout"` (icon swap never blocks re-taps)
- **Squircle**: `squircleAnimatingRef` guard with `setMenuOpen(prev => !prev)` (every tap registers)
- **Scrim**: `pointer-events: none` on exit (taps pass through during close animation)

### Main Thread
- **MutationObserver removed**: was firing on every DOM mutation synchronously
- **Hub navigate**: wrapped in `startTransition` (route render deferred, close animation unblocked)
- **Service Worker**: skipped inside Capacitor native APK (was adding startup overhead)

---

## How to Re-Measure (After Each Release)

1. Install release APK on device
2. Open `chrome://inspect` on desktop Chrome → find device WebView → Open DevTools
3. Performance tab → Record while running each scenario
4. Check for long tasks (red blocks > 50ms)
5. Run `adb shell dumpsys gfxinfo com.avineesh.lifeos framestats` — check janky frames row
6. Also test on desktop Chrome with CPU 4× throttle as low-end proxy

---

## Guardrails (Enforced from Build 3 Forward)

See `AGENTS.md` Performance Rules section.

- Never animate `height`, `width`, `top`, `left`, `margin`, `box-shadow`, or `filter`
- No `backdrop-filter` or `filter: blur` anywhere
- No permanent `willChange`
- All buttons must have `touch-action: manipulation`
- `navigate()` inside sheets must use `startTransition`
- Every new animation must be profiled on 4× CPU throttle before merge

---

## Anti-Lag & Zero-Page-Transition Engineering Checklist (Strict Future Rules)

> Added after Root-Cause Audit (Zero-Transition Fix): eliminates dual-DOM route freezes, layout thrashing, GPU blur passes, and synchronous main-thread JSON serialization stalls.

| Category | Forbidden Pattern (Causes Lag / Stuck Routes) | Required Pattern (Zero-Lag Standard) |
|---|---|---|
| Route Switching | `<AnimatePresence>` wrapping `<Routes>` / `useRoutes(...)` or `FrozenRouteOutlet` | Direct `{routeElements}` render with instant `window.scrollTo(0, 0)` |
| Shared Element Transitions | Framer Motion `layoutId="..."` across tabs, calendars, or pills | Instant conditional background color / CSS `transform` highlight |
| Blocking Exit Animations | `<AnimatePresence mode="wait">` on wizards/sheets/tabs | `<AnimatePresence mode="popLayout">` or plain conditional JSX |
| Layout Reflow CSS | `transition-all` or animating `height`/`width`/`box-shadow`/`filter` | `transition-colors` or `transition-transform` (GPU compositor only) |
| GPU Blur Layers | `backdrop-filter: blur(...)`, `filter: blur(...)`, or non-zero `--blur` vars | Radial gradients + translucent dark fills (`--blur: 0px`, `none`) |
| Main-Thread Storage | Synchronous `localStorage.setItem(key, JSON.stringify(fullData))` on every tap | Debounced idle write (`180ms` + `requestIdleCallback`) with `pagehide` flush |
| Bottom Dock Input | Deferring tab `onChange` inside `requestAnimationFrame` or >100ms click lock | Immediate `onChange` dispatch + fast ≤80ms swipe guard + CSS `transform` pill slide |
| Dead Routes / Links | Navigating to unmounted routes (`/study/timer` without `<Route>`) | Verify every `navigate(...)` target exists in `App.tsx` route table |

### Pre-Merge Mandatory Static Audit Commands (PowerShell)
1. Confirm zero `AnimatePresence` around routes in `src/App.tsx`.
2. Confirm zero `layoutId=` or `mode="wait"` across `src/`: `Select-String -Path src\**\*.tsx,src\*.tsx -Pattern 'mode="wait"|layoutId='`
3. Confirm zero `backdrop-filter: blur` or `filter: blur` (except `AppLockOverlay.tsx`): `Select-String -Path src\**\*.css,src\**\*.ts,src\**\*.tsx -Pattern 'backdrop-filter:\s*blur|filter:\s*blur'`
4. Run full verification: `npx tsc --noEmit; npm run build; npm run check:emojis; npm run check:palette`

---

## v4.0.0 Smoothness & Interface Architecture Audit (2026-11-28)

### Static Guard & Production Bundle Verification (Measured)
- `transition-all` / `transition: all`: **0** occurrences across `src/`
- `height: 0 → 'auto'` layout accordions: **0** occurrences across `src/` (converted to GPU `scaleY + opacity`)
- `backdrop-blur` / `filter: blur(...)`: **0** occurrences in JSX/TSX; `backdrop-filter: none !important` on all `.glass-*` surfaces
- `layoutId` / `mode="wait"`: **0** occurrences across `src/`
- `npm run build` (`vite v8.2.2`, 7629 modules): **Passed in 10.03s**
  - Entry chunk `index`: `399.81 kB` (`107.64 kB` gzip)
  - Offloaded lazy chunks: `quotes` (`153.97 kB`), `messMenu` (`57.89 kB`), `DownloadPage` (`55.85 kB`), `OutingDetailPage` (`51.97 kB`), `Drive` (`47.75 kB`), `LunaChatPage` (`45.09 kB`), `AskLifeOSModal` (`35.42 kB`), `GymOnboarding` (`32.16 kB`), `CalendarPage` (`29.77 kB`), `Focus` (`22.91 kB`), `Journal` (`22.73 kB`)
- `npm run check:palette`: **Passed** (all 8 contrast & Delta-E rules)
- `npm run check:emojis`: **Passed** (zero emojis in `src/`)

### Architectural Optimizations Implemented
- **Non-Blocking Transitions**: `startTransition(...)` navigation + `prefetchRoute(...)` touch (`onPointerDown` / `onTouchStart`) and idle `requestIdleCallback` chunk pre-warming (`src/utils/routePrefetch.ts`).
- **Mount-on-First-Open Modals & Two-Phase Hydration**: Heavy modals in `Layout.tsx` mount lazily on first user open; lower sections/lists in `Nutrition`, `Spending`, `Settings`, and `CalendarPage` defer past initial route paint via `startTransition`.
- **Compositor & Paint Isolation**: 2-pass specular gradients in `glassStyles.css`, `contain: layout style paint` on `.glass-card` / `.droplet-card` / `ListRow`, `.lifeos-contain-item` (`content-visibility: auto`) on long scrollable lists, and `latestDataRef` listener stabilization in `App.tsx`.
- **Live Device Profiling**: Pending next Android APK install (`adb shell dumpsys gfxinfo` / `chrome://inspect`).

---

## v4.4.0 (Build 97) — Zero-Lag Architecture, Domain Store & Instant Navigation (2026-11-30)

### 4× CPU-Throttled Mobile Verification (`360×800`, 3× DPR)
- **Home (`/`) scroll p95**: `34.4 ms` → **`17.2 ms`** (`max 18.2 ms`)
- **Gym (`/gym`) scroll p95**: `38.5 ms` → **`17.8 ms`** (`max 18.4 ms`)
- **Nutrition (`/nutrition`) scroll p95**: `29.4 ms` → **`17.3 ms`** (`max 17.4 ms`)
- **21/22 audited routes** scored `≤ 25 ms` p95 under 4× CPU throttling; `/ai` measured `35.4 ms` p95.
- **26/26 routes & 10/10 interactive pop-ups**: `0` horizontal overflows, `0` header collisions, `0` blank screens, `0` console/page errors.

### Architecture & Bottleneck Fixes
- **External Domain Store (`src/context/lifeDataStore.ts`)**: `Layout`, `CapsuleHeader`, `TabBar`, and unrelated routes stay isolated from single-domain updates; partial `sanitizePartialData` + self-write Firestore echo guard in `useData.ts` / `db.ts`.
- **Non-Blocking Tap Pipeline**: Removed `m3StateLayer.ts` synchronous `getBoundingClientRect()` + DOM ripple `appendChild()` and deferred `haptics.ts` hardware dispatch out of the click frame without cold `AudioContext` blocking.
- **Instant Routing & Modular Pop-Ups**: Eager primary tabs (`Home`, `Gym`, `Nutrition`), synchronous button/tab `navigate()`, static conditional feature sheets, and removal of artificial `160–240 ms` content delays.
- **Compositor & Lookup Efficiency**: Cached `resolveItemProteinLocal()` (`aiNutrition.ts`), deferred WebGL probe (`performanceEngine.ts`), added `contain: layout style paint` on `.glass-hero`/`.glass-tile`/`MealSlotCard`, and removed residual `backdropFilter` blur & `animate-pulse` on Home/glass primitives.

---

## v4.6.2 (Build 101) — UI-Preserving Kotlin Background Engine, Non-Blocking Sheets & Nutrition Smoothness (2026-12-03)

### Production Preview Baseline (`baseline_perf.mjs`, `390×844`, `3×` DPR)
- **1× CPU**: **0.0% jank**, **16.7 ms** avg, **16.7–16.8 ms** p95/max, **0** severe drops, **0** post-nav long tasks across `/`, `/gym`, `/nutrition`, `/tasks`, `/spending`, `/settings`, and 5× rapid Profile Hub open/close (`479 ms` TTI, `0` console/page errors).
- **4× CPU Throttle**: **0.0% jank**, **16.7 ms** avg, **16.7–16.8 ms** p95/max, **0** severe drops across **ALL 6 routes** (`/`, `/gym`, `/nutrition`, `/tasks`, `/spending`, `/settings`).

### Real User-Flow Trace Verification (`profile_user_flows.mjs`, `390×844`, `3×` DPR, `4×` CPU Throttle)
- **Profile Icon → More Interfaces (4× CPU)**: **`33 ms` p95** (`483 ms` max, `770 ms` total action, `1` severe frame).
- **Dock → Nutrition Cold Open + Hydration (4× CPU)**: **`50 ms` p95** (`550 ms` max, `1,395 ms` total action).
- **Nutrition Scroll Down + Back Up (4× CPU)**: **`17 ms` p95**, **`17 ms` max**, **0** stalls (`>34 ms`), **0** severe drops (`>50 ms`), **0** long tasks across 183 frames.
- **Secondary Route Transitions (`MoreHub` → Route, 4× CPU)**:
  - `/spending`: **`67 ms` p95** (`283 ms` max)
  - `/notes`, `/drive`, `/settings`: **`100–150 ms` p95** (`150–283 ms` max)
  - `/calendar`, `/focus`: **`167 ms` p95** (`167–183 ms` max)

### Architecture & Android Release Build Summary
- **UI-Preserving Kotlin Hybrid Engine (`android/app/src/main/java/com/avineesh/lifeos/`)**:
  - `LocalDatabasePlugin.kt` (`SQLiteOpenHelper` WAL on `Dispatchers.IO` + off-thread warm-up in `MainActivity.java`) paired with `src/utils/nativeDatabase.ts` in `useData.ts` (skips duplicate IndexedDB writes when native SQLite persists cleanly, avoids synchronous `localStorage` blocking on Android backgrounding, and uses `O(1)` `Map` auto-healing).
  - `NativeComputePlugin.kt` (Kotlin Coroutines `Dispatchers.Default` for EXIF-aware JPEG bitmap downsampling/compression and SHA-256 PIN verification digest) wired via `src/utils/nativeCompute.ts` into `imagePicker.ts` and `cryptoVault.ts` with web/Node fallbacks preserved.
  - `WebView.RENDERER_PRIORITY_IMPORTANT` enabled in `MainActivity.java`.
- **100% Preserved React Liquid Glass UI & Non-Blocking Gestures**:
  - Zero visual UI changes; static `MoreHubSheet` bundling in `Layout.tsx` eliminates cold click `Suspense` stalls while rendering DOM only when opened (`hasOpenedMore`).
  - Moved `Sheet.tsx` pointer-events wrapper outside `<AnimatePresence>` with `onExitComplete` so closing sheets never block taps behind fading backdrops; native pointer-delta swipe/sheet tracking in `Sheet.tsx`, `FloatingPopup.tsx`, `Toast.tsx`, `SwipeActions.tsx`; pure-CSS transitions on `Button`, `Chip`, `Badge`, `RatingButton`, `Switch`, `TabBar`; lazy sheets in `Spending.tsx`, `CalendarPage.tsx`, and `Nutrition.tsx` (`AddCustomFoodSheet`); unified 5-slot mount in `Nutrition.tsx` eliminating mid-scroll rAF hydration stalls.
- **R8 Shrinking & Platform Policy**: Enabled `minifyEnabled true` with hardened `proguard-rules.pro`, raised `minSdkVersion` from `24` to `29` (Android 10+), set `android:allowBackup="false"`, and removed redundant `USE_FINGERPRINT`.
- **Automated Verification**: `tsc --noEmit`, `check:emojis`, `check:palette`, `check:squircles`, `check:borders`, `test:updater`, `test:backup`, `test:plugins`, `test:app-guide`, `test:ai-privacy` (`23/23`), `test:ai-models` (`15/15`), `test-new-ai-safety`, `test:matrix` (`910/910`), `test:scroll` (`98/98`), `audit_interfaces` (`38/38` routes, `380/380` checks), `audit_interactions` (`64/64` states), and `verify_v46` passed with `0` console/page errors.
- **Pending On-Device Validation**: Live physical-device/emulator profiling (`adb shell dumpsys gfxinfo com.avineesh.lifeos framestats`), native `LocalDatabase` & `NativeCompute` bridge execution on Android, home screen widgets, soft keyboard insets, BiometricPrompt, Google Sign-In, WorkManager, and Outings Firebase CRUD remain to be tested on an Android device.

---

## v4.6.10 (Build 109) — Hardware Tier Engine, Domain-Scoped Stores & Anti-Bottleneck Rework (2026-12-09)

> Status: Shipped in v4.6.10 (Build 109); production bundle & signed release APK built (`vite build` 6.65s, `assembleRelease` passed).

### 4× CPU-Throttled Dev-Server Verification (`perf_bench.mjs`, `390×844`, `2×` DPR)
Measured before vs. after against seeded large datasets (65 tasks, 50 notes, 55 expenses, 12 folders, 60 files, 24 workouts):

| Route | Metric | Before (`auto`) | After (`auto`, Tier 1) | After (`tier-3`, Low-RAM) |
|---|---|---|---|---|
| `/` | Boot Time | `7,773 ms` | **`6,374 ms`** (-18%) | `8,303 ms` |
| `/` | Long Tasks Total / Jank | `4,742 ms` / `33.3%` | **`3,133 ms`** (-34%) / **`16.7%`** | `4,886 ms` / **`19.4%`** (`796` DOM vs `891`) |
| `/gym` | Long Tasks Total / p95 | `517 ms` / `16.7 ms` | **`220 ms`** (-57%) / **`16.8 ms`** (`0%` jank) | `433 ms` / **`16.8 ms`** (`0%` jank) |
| `/nutrition` | Long Tasks Total / Jank | `187 ms` / `11.1%` | **`71 ms`** (-62%) / **`5.6%`** | `2,057 ms` (cold `messMenu` load, prefetch off) |
| `/tasks` | DOM Nodes / Long Tasks / Jank | `1,048` / `575 ms` / `8.3%` | **`793`** (-24%) / **`258 ms`** (-55%) / **`0%`** | **`724`** (-31%) / `538 ms` / **`0%`** |
| `/spending` | p95 / Jank | `33.4 ms` / `13.9%` | **`16.8 ms`** / **`0%`** | **`16.7 ms`** / **`0%`** |
| `/ai` | Long Tasks Total / p95 | `594 ms` / `16.7 ms` | **`262 ms`** (-56%) / **`16.7 ms`** (`0%` jank) | **`0 ms`** / **`16.8 ms`** (`0%` jank) |

- **Errors (`console.error` / `pageerror`)**: `0` across all 8 routes in both `auto` and `tier-3` modes (also hardened `WorkHistory.tsx` non-string `updatedAt` filter guard).

### Architecture & Hardware Engine Changes
- **Native Telemetry (`DeviceHardwarePlugin.kt`, `MainActivity.java`)**: Exposed `availRamBytes`, `availRamMb`, `isLowRamDevice`, `lowMemory`, `memoryClassMb`, `socModel`, `refreshRateHz`, added `getLiveMemoryState()`, and forwarded `Activity.onTrimMemory(level)` OS memory trim signals to JS via `lifeos-memory-pressure`.
- **`PerformanceBudget` Engine (`src/utils/performanceEngine.ts`, `src/hooks/usePerformanceBudget.ts`)**: Replaced pure CSS-only tier toggles with live runtime budgets (`enableIdlePrefetch`, `idlePrefetchRouteLimit`, `motionMode`, `enableChartAnimation`, `enableAmbientMarquee`, `initialListWindow`, `localCacheDebounceMs`, `allowRichShadows`, `progressiveHydration`), skipped WebGL probe allocation on native Android APK, and wired `lifeos-trim-caches` / `lifeos-memory-pressure` eviction into `messMenuCache.ts` and `HomeStreakQuotesCard.tsx`.
- **Domain-Scoped Subscriptions & Partitioned Bridge Persistence (`DomainRouteAdapter.tsx`, `useLifeDataStore.ts`, `App.tsx`, `useData.ts`, `LunaChatPage.tsx`)**: Added `useLifeDomains(domains)` so route pages subscribe only to relevant domains, partitioned `LocalDatabasePlugin` / IndexedDB writes into dirty domain keys (`lifeos_dom_<uid>_<domain>`) with tier-scaled debouncing (`650/1000/1500 ms`), and moved AI chat history persistence off synchronous `localStorage` into `idbStorage`.
- **Windowed Lists & Motion/Chart Governors (`useWindowedList.ts`, `index.css`, `Tasks.tsx`, `Notes.tsx`, `Drive.tsx`, `DailySpendView.tsx`, `OutingsListPage.tsx`, `Nutrition.tsx`, `routePrefetch.ts`, `Chart.tsx`, `App.tsx`)**: Applied progressive `IntersectionObserver` list windows + `.lifeos-window-row` (`content-visibility: auto`), `O(files + folders)` folder stats precomputation in `Drive.tsx`, two-stage progressive slot mounting in `Nutrition.tsx`, `<MotionConfig reducedMotion={budget.motionMode}>`, and `isAnimationActive={budget.enableChartAnimation}`.
