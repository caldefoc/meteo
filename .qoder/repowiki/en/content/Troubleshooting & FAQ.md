# Troubleshooting & FAQ

<cite>
**Referenced Files in This Document **
- [package.json](file://package.json)
- [capacitor.config.ts](file://capacitor.config.ts)
- [index.html](file://index.html)
- [index.tsx](file://index.tsx)
- [App.tsx](file://App.tsx)
- [components/MapView.tsx](file://components/MapView.tsx)
- [components/Settings.tsx](file://components/Settings.tsx)
- [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [components/ErrorBoundary.tsx](file://components/ErrorBoundary.tsx)
- [services/weather.ts](file://services/weather.ts)
- [constants.tsx](file://constants.tsx)
- [types.ts](file://types.ts)
- [units.ts](file://units.ts)
- [vite.config.ts](file://vite.config.ts)
- [android/app/src/main/AndroidManifest.xml](file://android/app/src/main/AndroidManifest.xml)
- [android/app/capacitor.build.gradle](file://android/app/capacitor.build.gradle)
- [README.md](file://README.md)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)

## Introduction
This document is a practical troubleshooting and FAQ guide for the Meteo app. It focuses on real, observed failure modes across the web build, the Android WebView runtime, and release packaging. Each entry states: what happens, why it happens (with file references), how to confirm it, and exactly what to do next. Diagnostic questions and navigation links are included so you can jump back into the relevant section quickly.

## Project Structure
The application is a React + Vite project wrapped by Capacitor for Android. The build target is `dist/`, which Capacitor copies into `android/app/src/main/assets/www/` when you run `cap sync`. The app reads preferences from `localStorage` (`meteo_settings`) and last-used location (`meteo_last_location`). Network calls go to Open-Meteo's free endpoints; there is no API key.

```mermaid
graph TB
  subgraph "Build"
    TS["TypeScript / Vite source"]
    DIST["dist/ bundle"]
  end
  subgraph "Capacitor"
    CONFIG["capacitor.config.ts<br/>webDir = 'dist'"]
    SYNC["cap sync"]
    ASSETS["android/app/src/main/assets/www/"]
  end
  subgraph "Runtime"
    WEBVIEW["Android WebView (MainActivity)"]
    STORAGE["localStorage<br/>meteo_settings / meteo_last_location"]
    API["Open-Meteo REST APIs"]
  end
  TS -->|npm run build| DIST
  DIST -->|cap sync| ASSETS
  ASSETS --> WEBVIEW
  WEBVIEW --> STORAGE
  WEBVIEW --> API
```

**Diagram sources **
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [package.json:5-12](file://package.json#L5-L12)
- [index.html:1-14](file://index.html#L1-L14)

**Section sources**
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [package.json:1-37](file://package.json#L1-L37)
- [README.md:1-105](file://README.md#L1-L105)

## Core Components
- App component drives search debouncing, GPS request, weather fetching, settings persistence, and screen state transitions.
- Weather service module provides time-bound fetch helpers, timeouts, and abort-signal propagation.
- MapView renders an OpenStreetMap iframe behind a transparent overlay until the user taps it.
- Settings panel toggles appearance, units, modules, and visible metrics; it persists via `saveJson`.
- ErrorBoundary catches crashes at the root level and shows a reload button without losing stored settings.

These components interact around two persistent storage keys and two remote endpoints, as summarized in the diagrams below.

**Section sources**
- [App.tsx:1-330](file://App.tsx#L1-L330)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [components/MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)
- [components/Settings.tsx:1-150](file://components/Settings.tsx#L1-L150)
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)

## Architecture Overview
A single-page React app mounts inside an Android WebView. On launch it restores last-known coordinates and cached settings; search triggers geocoding requests; selection triggers a forecast request that flows through an AbortController and a timeout guard. UI rendering is split into conditional blocks governed by `selectedLocation`, `loading`, `error`, `weatherData`, and individual `settings.*` flags.

```mermaid
flowchart TD
  Start(["App boot"]) --> Restore["Read last location & settings from localStorage"]
  Restore --> Select{"Last location valid?"}
  Select -->|No| Idle["Show empty state: prompt for search or GPS"]
  Select -->|Yes| LoadWeather["Fetch current + forecast from Open-Meteo"]
  LoadWeather --> FetchOK{"Response ok?"}
  FetchOK -->|No| ShowErr["Set error + hide chart/map until fixed"]
  FetchOK -->|Yes| Render["Render dashboard with showChart / showMap flags"]
  Render --> UserSearch["User types place name"]
  UserSearch --> Debounce{"300 ms debounce elapsed?"}
  Debounce -->|No| Ignore["Ignore input"]
  Debounce -->|Yes| Geocode["Geocoding request with AbortSignal"]
  Geocode --> GeodeOk{"Abort? HTTP OK?"}
  GeodeOk -->|Aborted| Done["Discard result"]
  GeodeOk -->|Not OK| Warn["console.error('Error searching locations:')"]
  GeodeOk -->|OK| Results["Update dropdown results"]
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

## Detailed Component Analysis

### Search effect with debounce and AbortController cleanup
The search input is debounced at 300 ms. Each keystroke clears the previous timer and aborts the previous in-flight controller, preventing stale results from a slow prior query from overwriting a newer one. Errors surface via `console.error` only when the request was not aborted.

```mermaid
sequenceDiagram
  participant U as "User"
  participant A as "App.tsx useEffect(query)"
  participant S as "services/weather.ts searchLocations"
  participant G as "geocoding-api.open-meteo.com"
  U->>A: type a character
  A->>A: clear previous timer + controller.abort()
  A->>A: create new AbortController + 300ms timer
  Note over A: on return () => { clearTimeout(timer); controller.abort(); }
  A->>S: searchLocations(term, signal)
  S->>G: GET /v1/search?name=...&count=5
  G-->>S: JSON results
  S-->>A: resolved array
  A->>A: setSearchResults(results) if not aborted
  Note over A,C: If aborted, catch branch returns early
```

**Diagram sources **
- [App.tsx:1-330](file://App.tsx#L1-L330)
- [services/weather.ts:60-88](file://services/weather.ts#L60-L88)

**Section sources**
- [App.tsx:94-122](file://App.tsx#L94-L122)
- [services/weather.ts:60-88](file://services/weather.ts#L60-L88)

### GPS acquisition and permission handling
When the user taps the pin button, `useCurrentLocation` requests high-accuracy position with a 10 s timeout. If denied or unavailable, it logs the error via `console.error` and sets an error message telling the user to search a city instead. The permissions themselves are declared in the manifest.

```mermaid
flowchart TD
  Tap(["Tap 'Use my current location'"]) --> Perm["Geolocation.getCurrentPosition(timeout 10s)"]
  Perm --> Granted{"Permission granted?"}
  Granted -->|Yes| Sel["selectLocation(position) -> save last location"]
  Granted -->|No| Err["setError('Location access denied...')"]
  Sel --> Fetch["Trigger fetchWeather(...)"]
  Err --> End(["Awaited"])
```

**Diagram sources **
- [App.tsx:1-330](file://App.tsx#L1-L330)
- [android/app/src/main/AndroidManifest.xml:36-43](file://android/app/src/main/AndroidManifest.xml#L36-L43)

**Section sources**
- [App.tsx:165-180](file://App.tsx#L165-L180)
- [android/app/src/main/AndroidManifest.xml:36-43](file://android/app/src/main/AndroidManifest.xml#L36-L43)

### MapView tap-to-interact behavior
The map is inert while mounted. A transparent button covers the iframe with `pointer-events-none` applied to the iframe itself. The overlay hides the pointer so page scrolling works; tapping the overlay switches `interactive` true, enabling the iframe's pointer events and showing a "Done" button. The dark-mode classes apply CSS filters to make the light OSM map look correct under dark mode.

```mermaid
classDiagram
  class MapView {
    -boolean interactive
    +mapUrl string
    +onMouseLeave() void
    +onClickInteractive() void
    +onClickDone() void
  }
  class WeatherDashboard {
    +settings.showMap boolean
    +data.latitude number
    +data.longitude number
  }
  WeatherDashboard --> MapView : "renders when showMap enabled"
```

**Diagram sources **
- [components/MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)
- [components/WeatherDashboard.tsx:142-154](file://components/WeatherDashboard.tsx#L142-L154)

**Section sources**
- [components/MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)
- [components/WeatherDashboard.tsx:142-154](file://components/WeatherDashboard.tsx#L142-L154)

### Settings persistence model
Settings are loaded with `loadSettings`, which merges partial saved data over defaults, including a shallow merge of `visibleMetrics`. `saveJson` writes the whole settings object under the `meteo_settings` key whenever it changes. `DEFAULT_SETTINGS` comes from `constants.tsx` and defines all toggles and metric flags.

```mermaid
flowchart LR
  L["localStorage.meteo_settings"] --> Parse{"valid JSON object?"}
  Parse -->|No| Defaults["Apply DEFAULT_SETTINGS"]
  Parse -->|Yes| Merge["Merge saved fields + visibleMetrics"]
  Merge --> Save["On change: saveJson(SETTINGS_KEY, settings)"]
  Save --> L
```

**Diagram sources **
- [App.tsx:1-330](file://App.tsx#L1-L330)
- [constants.tsx:115-132](file://constants.tsx#L115-L132)

**Section sources**
- [App.tsx:20-66](file://App.tsx#L20-L66)
- [constants.tsx:115-132](file://constants.tsx#L115-L132)

### Chart and map visibility gates
Both the Surface Trends chart and the map are gated by settings flags: `showChart` and `showMap`. When either is false, its entire block is skipped, leaving the remaining sections in place. The dashboard receives `data` and `settings` as props and calculates hourly/day slices from them.

**Section sources**
- [components/WeatherDashboard.tsx:142-154](file://components/WeatherDashboard.tsx#L142-L154)
- [components/WeatherDashboard.tsx:318-354](file://components/WeatherDashboard.tsx#L318-L354)
- [App.tsx:1-330](file://App.tsx#L1-L330)

## Dependency Analysis
The app has a small, intentionally flat dependency graph. Build and runtime layers are clearly separated.

```mermaid
graph LR
  P["package.json scripts & deps"]
  CCFG["capacitor.config.ts"]
  APP["App.tsx"]
  SVC["services/weather.ts"]
  DASH["components/WeatherDashboard.tsx"]
  MAP["components/MapView.tsx"]
  SET["components/Settings.tsx"]
  CONS["constants.tsx"]
  TYPES["types.ts"]
  UNITS["units.ts"]
  EBC["components/ErrorBoundary.tsx"]
  ANDM["AndroidManifest.xml"]
  CAPB["capacitor.build.gradle"]

  P --> CCFG
  APP --> SVC
  APP --> DASH
  APP --> SET
  DASH --> MAP
  DASH --> CONS
  DASH --> UNITS
  DASH --> TYPES
  APP --> TYPES
  APP --> CONS
  EBC --> APP
  CCFG --> ANDM
  ANDM --> CAPB
```

**Diagram sources **
- [package.json:1-37](file://package.json#L1-L37)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [App.tsx:1-10](file://App.tsx#L1-L10)
- [components/WeatherDashboard.tsx:1-20](file://components/WeatherDashboard.tsx#L1-L20)
- [android/app/src/main/AndroidManifest.xml:1-44](file://android/app/src/main/AndroidManifest.xml#L1-L44)
- [android/app/capacitor.build.gradle:1-19](file://android/app/capacitor.build.gradle#L1-L19)

**Section sources**
- [package.json:1-37](file://package.json#L1-L37)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [android/app/src/main/AndroidManifest.xml:1-44](file://android/app/src/main/AndroidManifest.xml#L1-L44)
- [android/app/capacitor.build.gradle:1-19](file://android/app/capacitor.build.gradle#L1-L19)

## Performance Considerations
- Search requests are throttled at 300 ms and any earlier request is aborted before the next runs, limiting redundant network load during rapid typing.
- Every fetch has a hard timeout guard of 15 seconds, after which the promise rejects cleanly rather than hanging indefinitely.
- Dashboard computations for daily and hourly series use `useMemo` keyed on their dependencies, avoiding recomputation on unrelated re-renders.
- No caching layer exists; every view performs fresh requests. In low-connectivity scenarios the app shows errors rather than serving stale data.

**Section sources**
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [components/WeatherDashboard.tsx:106-140](file://components/WeatherDashboard.tsx#L106-L140)
- [README.md:1-105](file://README.md#L1-L105)

## Troubleshooting Guide

### Blank page in the Android WebView after deployment
Symptom: `cap sync` appears to succeed, but the installed app opens to a blank page.

Likely causes and checks:
- The web bundle is not present or is stale. Capacitor uses `capacitor.config.ts`, whose `webDir` is `dist`. If you skip the build step, `dist/` may not exist or may contain an outdated bundle. Verify your output directory before running `cap sync`.
- Confirm that `android/app/src/main/assets/www/` exists and contains a `index.html` and compiled JS/CSS. If that folder is missing or older than your local `dist/`, run the full sync flow.

Resolution workflow:
1. Run `npm run build` and confirm `dist/` is generated and up to date.
2. Run `npm run android:sync` (builds then copies assets).
3. Check `android/app/src/main/assets/www/index.html` exists and reflects recent changes.
4. Re-run the app. If it still blanks, reinstall/rebuild to force asset refresh.

Diagnostics to try first:
- Does `npm run build` succeed?
- Does `android/app/src/main/assets/www/index.html` exist and match the current `dist/`?

Navigation:
- See [Project Structure](#project-structure) for the asset pipeline.
- See [Release builds](#release-builds) for signing caveats that also affect installation.

**Section sources**
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [package.json:5-12](file://package.json#L5-L12)
- [index.html:1-14](file://index.html#L1-L14)
- [README.md:1-105](file://README.md#L1-L105)

### CORS issues loading the OSM iframe
Symptom: The map tiles fail to load, or cross-origin errors appear in console.

Root cause: The map is rendered by embedding an external page in an `<iframe>` (`https://www.openstreetmap.org/export/embed.html?...`). Because the iframe document belongs to another origin, some touch/drag gestures are consumed by it. The app works around this by starting the iframe with `pointer-events-none` and a transparent overlay, so user gestures pass through to the page until the user taps "Interact with map".

Checks:
- Ensure the device has internet access (the `INTERNET` permission is declared).
- Check whether the overlay is shown ("Tap to interact") — if it never disappears, the click handler is not reaching the button (possible style overlap or event bubbling issue).
- Review browser/console logs for cross-origin warnings; these are expected when interacting with a third-party embedded document.

Resolution:
- Keep the tap-to-interact flow intact. Do not remove the overlay or the `pointer-events` class.
- If the map loads but does not scroll, verify the overlay element and the "Done" toggle are both present.

Navigation:
- See [MapView tap-to-interact behavior](#mapview-tap-to-interact-behavior).

**Section sources**
- [components/MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)
- [android/app/src/main/AndroidManifest.xml:39-39](file://android/app/src/main/AndroidManifest.xml#L39-L39)

### Missing GPS permission: 'Location access denied or unavailable...'
Symptom: Tapping the pin yields the error "Location access denied or unavailable. Search for a city instead."

Why it happens: The code explicitly sets an error string in the `catch` branch of `useCurrentLocation`. This path runs when `Geolocation.getCurrentPosition` rejects — typically because the user denied the prompt, the OS disabled location, or hardware location is unavailable.

Diagnosis:
- Inspect device location settings (ensure Location is ON).
- On first launch, Android prompts for location permission automatically via Capacitor; deny that prompt triggers the branch above.
- Confirm manifest declarations include `ACCESS_COARSE_LOCATION` and `ACCESS_FINE_LOCATION` (they do).

Resolution:
- Enable Location in system settings and grant the prompt.
- Retry the "Use my current location" action.
- If it keeps failing, fall back to manual city search.

Navigation:
- See [GPS acquisition and permission handling](#gps-acquisition-and-permission-handling).

**Section sources**
- [App.tsx:165-180](file://App.tsx#L165-L180)
- [android/app/src/main/AndroidManifest.xml:36-43](file://android/app/src/main/AndroidManifest.xml#L36-L43)

### Stale search results appearing after rapid typing
Symptom: Typing fast shows results for an earlier query.

Explanation: Two mechanisms prevent this. First, a 300 ms debounce delays each request. Second, each keystroke creates a fresh `AbortController`; when the effect returns, it calls `controller.abort()`, so in-flight old requests are cancelled before later results can overwrite them. Only non-aborted results are written to state; only genuine errors log via `console.error`.

How to reproduce safely: Type several characters quickly, then wait. Observe the final result matches the latest term. If you see an older result, open developer tools and look for `console.error('Error searching locations:')` — that indicates the aborted-or-failed request surfaced differently.

Diagnostic questions:
- Did you clear `dist/` between edits before `cap sync`? (Outdated assets can mask logic changes.)
- Is the debug build actually running your latest source tree?

Navigation:
- See [Search effect with debounce and AbortController cleanup](#search-effect-with-debounce-and-abortcontroller-cleanup).

**Section sources**
- [App.tsx:94-122](file://App.tsx#L94-L122)
- [services/weather.ts:60-88](file://services/weather.ts#L60-L88)

### Settings not persisting
Symptom: Dark mode, units, or module toggles reset after restart.

What to check:
1. In the browser or Web Inspector, open Application > Local Storage and inspect the `meteo_settings` value.
2. Validate that the value is well-formed JSON. If `JSON.parse` throws, the app falls back to `DEFAULT_SETTINGS` and logs `Could not read saved settings; using defaults.`
3. Check for truncated or corrupted entries — incomplete truncation will parse as malformed JSON.
4. Confirm the write path works by checking the storage quota and that nothing (e.g., privacy apps or profile restrictions) blocks `localStorage`.

Notes about the schema:
- `loadSettings` merges partial objects over `DEFAULT_SETTINGS` and specially merges `visibleMetrics`. An unknown top-level key is simply ignored; a top-level key named `visibleMetrics` replaces the merged result with whatever is stored there, so a corrupt nested structure here silently loses metric visibility.

Quick fix: Clear the `meteo_settings` key entirely so a fresh default set is regenerated on next launch.

Navigation:
- See [Settings persistence model](#settings-persistence-model).

**Section sources**
- [App.tsx:20-66](file://App.tsx#L20-L66)
- [constants.tsx:115-132](file://constants.tsx#L115-L132)

### Last location not restored on launch
Symptom: The app shows the empty state on startup even though you selected a location previously.

Why it could happen:
- `meteo_last_location` in `localStorage` is missing, empty, or not valid JSON.
- The parsed shape lacks required properties (`name` as string, `latitude` as number, `longitude` as number). If any is missing, `loadLastLocation` returns `null`, and the app shows the empty state.
- Storage was cleared or the profile changed between sessions.

Diagnosis:
- Open Local Storage and confirm `meteo_last_location` exists and is a JSON object with the three required keys.
- Trigger a search and selection again; it should be rewritten by `selectLocation`, which also clears the search box and results.

Resolution:
- Select any city once to regenerate the record. Then relaunch to confirm restoration.

Navigation:
- See [Last location not restored on launch](#last-location-not-restored-on-launch).

**Section sources**
- [App.tsx:68-88](file://App.tsx#L68-L88)
- [App.tsx:130-140](file://App.tsx#L130-L140)

### Unsigned APK release builds when keystore.properties is absent
Symptom: Release assembly completes, but the produced APK is unsigned. Installing it on most devices fails.

Why it happens: Release signing configuration is read from `android/keystore.properties`, which is git-ignored. Without that file, Gradle cannot resolve keystore passwords or aliases, so the build produces an unsigned artifact.

Resolution steps:
1. Create a keystore on your machine.
2. Create `android/keystore.properties` alongside it with `storePassword`, `keyPassword`, `keyAlias`, and `storeFile`.
3. Re-run the sync and release tasks.
4. Verify outputs exist at `android/app/build/outputs/apk/release/app-release.apk` and `android/app/build/outputs/bundle/release/app-release.aab`.

Warning: Back up the keystore and `keystore.properties` separately. They cannot be recovered; Play Store updates must be signed with the same key.

Navigation:
- See [Release builds](#release-builds).

**Section sources**
- [README.md:1-105](file://README.md#L1-L105)

### Why is my chart empty?
Symptoms and causes:
- `settings.showChart` is `false`. The entire chart block is guarded by this flag, so nothing is rendered regardless of data.
- `weatherData` is `null` or the incoming `daily.time` array is empty, which leaves the chart data series empty even if the chart is shown.
- Recharts needs both parent width and data to paint; a zero-width container or missing `dailyData` produces a blank canvas.

Diagnosis:
- Open Settings and confirm "Weather Chart" is toggled on.
- Inspect the dashboard props to confirm `data.daily.time` has entries.
- If data is present and `showChart` is true, inspect the network response for the forecast endpoint to verify the daily arrays populate.

Fix:
- Toggle "Weather Chart" back on, then trigger a refresh (change forecast days or tap "Try Again").

Navigation:
- See [Chart and map visibility gates](#chart-and-map-visibility-gates).

**Section sources**
- [components/WeatherDashboard.tsx:318-354](file://components/WeatherDashboard.tsx#L318-L354)
- [constants.tsx:115-132](file://constants.tsx#L115-L132)

### Why is the map inert?
Explanation: This is intentional. The map embed is covered by a transparent clickable overlay with `pointer-events-none` on the iframe. Swiping while over the map scrolls the page instead of panning the map. Tap the overlay to enable interaction, then tap "Done" to disable it again.

If it never becomes interactive:
- Verify the overlay `<button>` is present and has no overlapping sibling absorbing clicks.
- Verify clicking the overlay fires `setInteractive(true)` (check that the "Tap to interact" label disappears and a "Done" button appears).
- Confirm `devicePixelRatio` is not causing layout shifts that push the button off-screen.

Navigation:
- See [MapView tap-to-interact behavior](#mapview-tap-to-interact-behavior).

**Section sources**
- [components/MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)

### General debugging workflow
Follow this ordered checklist to isolate issues consistently.

Step 1 — Confirm the bundle.
- Question: Does `npm run build` succeed?
- Action: Fix TypeScript or import errors first, since the Android WebView serves whatever `dist/` it found.

Step 2 — Confirm assets shipped.
- Check `android/app/src/main/assets/www/index.html` exists and timestamps reflect the latest build.
- Re-run `npm run android:sync` if unsure.

Step 3 — Read browser console for `console.error` logs.
- The fetch/search effects call `console.error` for location errors, search errors, and the global crash logger inside the error boundary logs the full component stack.
- Look for messages like `Error fetching weather:`, `Error searching locations:`, `Error getting current location:`, and `Meteo crashed:`.

Step 4 — Inspect the Network tab.
- Confirm the forecast request lands on `api.open-meteo.com/v1/forecast` and returns HTTP 200 with a valid body.
- Confirm the geocoding request lands on `geocoding-api.open-meteo.com/v1/search` and returns `results`.
- Verify timezone, `forecast_days`, and field lists match the constants used in the service module.

Step 5 — Use `cap log` to view Android WebView logs.
- Capture device logs while reproducing. Filter on `console.error` lines and any `Geolocation` exceptions.

Step 6 — Inspect storage.
- Verify `meteo_settings` is valid JSON.
- Verify `meteo_last_location` has `name`, `latitude`, `longitude`.

Step 7 — Verify manifest and permissions.
- Confirm `INTERNET`, `ACCESS_COARSE_LOCATION`, and `ACCESS_FINE_LOCATION` are declared.
- Confirm the device grants location when prompted.

Step 8 — Verify release signing when distributing.
- Ensure `android/keystore.properties` is present and points at a real keystore; otherwise the APK remains unsigned.

```mermaid
flowchart TD
  Q1{"Does npm run build succeed?"}
  Q1 -->|No| FixTS["Fix TS/import/build errors"]
  Q1 -->|Yes| Q2{"assets/www/index.html exists?"}
  Q2 -->|No| CapSync["Re-run cap sync"]
  Q2 -->|Yes| Q3{"Any console.error?"}
  Q3 -->|Yes| Net["Inspect Network tab for Open-Meteo responses"]
  Q3 -->|No| Log["Use cap log to capture WebView logs"]
  Log --> Storage["Inspect localStorage keys"]
  Net --> Storage
  Storage --> Perm["Check manifest permissions"]
  Perm --> Sign["Verify keystore.properties for release"]
  Sign --> Resolve(["Resolve root cause and re-test"])
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

## Conclusion
Most failures in this app trace back to three areas: the build-to-asset pipeline, the `localStorage` schema, and the remote network layer. Confirm the bundle reached the device first, then inspect the two storage keys, and finally validate the Open-Meteo responses and permission prompts. The built-in safeguards — debounced search with abort signals, per-request timeouts, settings fallback, and the root error boundary — mean that even when things go wrong, the app usually degrades gracefully, making these diagnostics straightforward.