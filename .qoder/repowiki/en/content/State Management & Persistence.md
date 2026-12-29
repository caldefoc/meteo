# State Management & Persistence

<cite>
**Referenced Files in This Document**
- [App.tsx](file://App.tsx)
- [types.ts](file://types.ts)
- [constants.tsx](file://constants.tsx)
- [services/weather.ts](file://services/weather.ts)
- [components/Settings.tsx](file://components/Settings.tsx)
- [units.ts](file://units.ts)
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

Meteo is a proof-of-concept weather application that deliberately avoids any global state library. All shared state lives inside the root component as React `useState` hooks, and persistence to the browser is handled through two synchronous keys on `window.localStorage`. This approach keeps the bundle small (no Redux, Zustand, or Jotai), removes an external dependency surface, and makes the data flow explicit: UI changes update hooks, effects observe hook values and mutate `localStorage`, and child components receive settings via props.

The trade-off is that there is no undo/redo, no centralised store to debug with devtools, and no automatic cross-tab synchronisation — every instance of the page owns its own slice of storage. The README explicitly lists "Component state + localStorage; no state library, no backend" under the stack and acknowledges "No caching or offline behaviour."

This document explains exactly which pieces of root state exist, how each lifecycle effect reads/writes `localStorage`, what the storage contract looks like, and how failures are handled.

**Section sources**
- [README.md:1-40](file://README.md#L1-L40)

## Project Structure

The persistence-relevant code spans four files:

| File | Responsibility |
|---|---|
| `App.tsx` | Declares all root state, defines `loadSettings`, `loadLastLocation`, `saveJson`, dark-mode toggle, settings persistence, location fetch effect, debounced search, and geolocation. |
| `types.ts` | Declares `LocationData`, `WeatherData`, and `AppSettings` interfaces used throughout the app. |
| `constants.tsx` | Provides `DEFAULT_SETTINGS` object merged into persisted settings. |
| `services/weather.ts` | Fetches current weather and performs geocoding search using AbortController-based timeouts. |
| `components/Settings.tsx` | Renders preference toggles and writes back to parent state (which immediately persists). |
| `units.ts` | Format helpers for metric/imperial labels and conversions. |

```mermaid
graph TB
    subgraph "Root Component Layer"
        App["App.tsx<br/>useState + useEffect"]
    end
    subgraph "Persistence Layer"
        LS["localStorage<br/>meteo_settings / meteo_last_location"]
    end
    subgraph "Domain Services"
        WeatherSvc["services/weather.ts"]
        Constants["constants.tsx<br/>DEFAULT_SETTINGS"]
        Units["units.ts"]
    end
    subgraph "UI Layers"
        Dashboard["components/WeatherDashboard.tsx"]
        SettingsPanel["components/Settings.tsx"]
        MapView["components/MapView.tsx"]
    end
    App --> WeatherSvc
    App --> LS
    App --> Constants
    Dashboard --> SettingsPanel
    Dashboard --> Units
    SettingsPanel --> App
    App --> Dashboard
```

**Diagram sources**
- [App.tsx:20-120](file://App.tsx#L20-L120)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)
- [services/weather.ts:80-88](file://services/weather.ts#L80-L88)

**Section sources**
- [App.tsx:1-30](file://App.tsx#L1-L30)
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

## Core Components

### Root State Declaration

All shared state is declared at the top of the functional `App` component. There is no context provider, no store, and no reducer. Each piece is independently observable by effect hooks.

| State Variable | Type | Default Source | Mutated By | Notes |
|---|---|---|---|---|
| `query` | `string` | `''` | Search input `onChange` | Debounced 300 ms before calling the geocoding API. |
| `searchResults` | `LocationData[]` | `[]` | Debounced search effect | Replaced entirely per keystroke; stale responses discarded via abort signal. |
| `selectedLocation` | `LocationData \| null` | `loadLastLocation()` | `selectLocation()`, `useCurrentLocation()` | Triggers the weather fetch effect when non-null. |
| `weatherData` | `WeatherData \| null` | `null` | Fetch success callback | Populated from Open-Meteo `/forecast`. |
| `forecastDays` | `number` | `7` | Settings panel radio | Controls the `forecast_days` query parameter. |
| `refreshKey` | `number` | `0` | Refresh control | Forces the fetch effect to re-run without reloading the page. |
| `loading` | `boolean` | `false` | Fetch effect setup / finally | Shows loading UI while a request is pending. |
| `error` | `string \| null` | `null` | Fetch error path, geolocation error | Displayed to the user on failure. |
| `showSettings` | `boolean` | `false` | Toggle button | Opens the settings drawer. |
| `settings` | `AppSettings` | `loadSettings()` | `setSettings(...)`, then persisted by effect | Deep merged with defaults, written to `meteo_settings` on change. |

Two additional constants live next to these declarations: `SETTINGS_KEY = 'meteo_settings'` and `LAST_LOCATION_KEY = 'meteo_last_location'`, which define the exact `localStorage` keys.

**Section sources**
- [App.tsx:24-62](file://App.tsx#L24-L62)

### The Fetch Effect Dependency Contract

The weather fetch effect is the most important consumer of root state. Its dependencies array drives re-execution:

`[selectedLocation, forecastDays, settings.units, refreshKey]`

Every one of these four items causes the effect to tear down the previous request (via `controller.abort()`) and issue a fresh one:

- **`selectedLocation`** — selecting a different city invalidates the in-flight request and fetches again.
- **`forecastDays`** — changing the number of forecast days from the settings panel triggers a reload.
- **`settings.units`** — this is the critical one for units consistency. Switching between metric and imperial does *not* mutate the fetched payload (the API returns SI units), so re-running the fetch is the chosen way to give the UI updated display values. Because it lives inside `settings`, any other setting change (dark mode, chart visibility, visible metrics) will also accidentally re-trigger the network call. This is a notable coupling risk documented here.
- **`refreshKey`** — a manual refresh trigger that increments a counter solely to force a re-fetch.

Inside the effect body, the pattern is: guard (`if (!selectedLocation) return`), abort-controller construction, set `loading = true` / `error = null`, run `fetchWeather`, `.then` into `weatherData`, `.catch` into `error` + `null` data, and `.finally` clearing the loading flag — but only if the request was not aborted. The cleanup callback calls `controller.abort()` so cancelled requests never settle state.

```mermaid
flowchart TD
    Start(["Effect runs"]) --> CheckSel{"selectedLocation present?"}
    CheckSel -->|No| End(["Return early"])
    CheckSel -->|Yes| Setup["controller = new AbortController()<br/>setLoading(true)<br/>setError(null)"]
    Setup --> Fetch["fetchWeather(lat, lon, forecastDays, signal)"]
    Fetch --> Success{"Promise resolved?"}
    Success -->|Yes| SetData["setWeatherData(data)"]
    Success -->|No| IsAborted{"signal.aborted?"}
    IsAborted -->|Yes| SkipErr["Skip error handling"]
    IsAborted -->|No| SetError["console.error('Error fetching weather')<br/>setError(fallback text)<br/>setWeatherData(null)"]
    SetData --> Finally["finally: if not aborted -> setLoading(false)"]
    SetError --> Finally
    SkipErr --> Finally
    Finally --> Cleanup["return () => controller.abort()"]
```

**Diagram sources**
- [App.tsx:96-121](file://App.tsx#L96-L121)

**Section sources**
- [App.tsx:96-121](file://App.tsx#L96-L121)

### `loadSettings()` — Reading and Merging Preferences

`loadSettings()` is the initializer passed to `useState<AppSettings>(loadSettings)`. It must be pure for the initial render, which is why it is passed as a function reference rather than invoked inline.

Behaviour step by step:

1. Read `localStorage.getItem(SETTINGS_KEY)` — if nothing is stored, return `DEFAULT_SETTINGS` immediately.
2. `JSON.parse(saved)` cast to `unknown` — intentionally does not assert shape yet.
3. Malformed guard: `typeof parsed !== 'object' || parsed === null` rejects primitives such as `'hello'`, numbers, arrays, and JSON `null`. Any such value means the cookie/storage is corrupted, so return `DEFAULT_SETTINGS`.
4. Cast to `Partial<AppSettings>` and deep-merge: spread `...DEFAULT_SETTINGS`, then `...partial`, then an explicit override for `visibleMetrics` that spreads `DEFAULT_SETTINGS.visibleMetrics` first and overlays `partial.visibleMetrics`.

That third spread is deliberate — without it, a stored settings blob missing `visibleMetrics` entirely would produce `undefined.visibleMetrics` inside a consumer, since spreading a plain object without `visibleMetrics` yields `undefined` rather than falling back to defaults. The explicit merge guarantees `visibleMetrics` always exists even if the persisted snapshot was produced by an older version of the app.

Errors during parsing throw and are caught by the outer `try/catch`, which logs via `console.error('Could not read saved settings; using defaults.', error)` and returns `DEFAULT_SETTINGS`. No user-facing feedback is shown.

Note the type signature uses `Partial<AppSettings>`, so callers can legitimately omit fields — the default object covers the rest.

**Section sources**
- [App.tsx:13-30](file://App.tsx#L13-L30)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

### `loadLastLocation()` — Validating a Restored Location

`loadLastLocation()` mirrors the same defensive pattern but for locations, returning `LocationData | null`:

1. `localStorage.getItem(LAST_LOCATION_KEY)` — empty means no previous location; return `null` so the fetch effect's guard short-circuits.
2. `JSON.parse` to `unknown` and reject non-object/null just like settings.
3. Cast to `Partial<LocationData>`.
4. Type validation: `typeof loc.name !== 'string'` OR `typeof loc.latitude !== 'number'` OR `typeof loc.longitude !== 'number'` → return `null`. Only strings and numbers pass.
5. Return a coalesced `LocationData` object using `loc.id ?? 0` for the id, then `name`, `latitude`, `longitude`, plus the optional `country` and `admin1` fields.

The `?? 0` fallback means a legacy stored location without an `id` still resolves instead of being rejected outright. Returning `null` is the intended escape hatch: the caller treats it as "user has never picked a location" and stays idle until the user searches or taps the GPS pin.

Any `JSON.parse` exception bubbles up to the outer `catch` which also returns `null`, keeping corruption silent.

**Section sources**
- [App.tsx:32-47](file://App.tsx#L32-L47)

### `saveJson(key, value)` — The Shared Persistence Helper

Both `meteo_settings` and `meteo_last_location` are written through one helper:

- Wraps `localStorage.setItem(key, JSON.stringify(value))` in a `try/catch`.
- On `DOMException` (most commonly quota exceeded or Storage disabled in private/incognito contexts) it logs `console.error(`Could not persist ${key}.`, error)`.
- Returns nothing and swallows the error — there is no toast, no badge, and no retry.

Because the settings effect depends on `[settings]`, it fires after every state update. If `localStorage` is unavailable the settings UI appears correct locally but disappears after a page reload. This silent failure is the single most common cause of reported bugs and is called out explicitly below.

The helper also handles the `meteo_last_location` write path inside `selectLocation()`: setting the selected location, writing it to storage, then clearing the search box and results list.

**Section sources**
- [App.tsx:49-55](file://App.tsx#L49-L55)
- [App.tsx:123-129](file://App.tsx#L123-L129)

### Dark Mode Effect

A dedicated effect observes `settings.darkMode` and toggles the class `dark` on `document.documentElement`. Because this mutates a DOM element directly (outside React's tree), it cannot be expressed as JSX conditional classes alone without scanning the entire DOM — applying the class to the `<html>` root is the standard Tailwind dark-mode strategy.

The dependency is narrowly `[settings.darkMode]`, so switching units, toggling charts, or pressing refresh does **not** touch the DOM class. This is an intentional narrowing to avoid unnecessary work, and it contrasts with the broader fetch effect which re-runs on any settings change because it depends on the whole `settings` object reference.

**Section sources**
- [App.tsx:64-66](file://App.tsx#L64-L66)

### Settings Persistence Effect

Immediately above the search effect, another effect watches the full `settings` object and calls `saveJson(SETTINGS_KEY, settings)`. Its dependency array is `[settings]`, meaning every handler in `components/Settings.tsx` — `toggle`, `toggleMetric`, `setUnits` — produces a brand-new object (each builder copies `...prev` plus the updated field), which correctly schedules a write.

This is the bidirectional bridge: the user edits preferences in the panel, React state updates, the effect serialises, and the next load round-trips through `loadSettings()`.

**Section sources**
- [App.tsx:68-70](file://App.tsx#L68-L70)

### Debounced Location Search

The search effect guards on `term.length < 2` and resets `searchResults` to `[]`. For longer terms it creates an `AbortController` and a 300 ms `setTimeout`. Inside the timeout, `searchLocations(term, controller.signal)` is awaited and `setSearchResults` is called. The cleanup arrow function clears the timer and calls `controller.abort()`, discarding any response whose term is no longer current.

Caught errors check `controller.signal.aborted` first and `return` silently; otherwise they log to the console.

**Section sources**
- [App.tsx:72-95](file://App.tsx#L72-L95)
- [services/weather.ts:78-88](file://services/weather.ts#L78-L88)

### Settings Panel Wiring

`components/Settings.tsx` receives `settings` and `setSettings` as props. It exposes three mutation helpers — `toggle` for boolean properties, `toggleMetric` for `visibleMetrics` entries, and `setUnits` for the unit system — each constructing a new settings object so the dependency-sensitive effect detects the change. These are connected to `SettingRow` buttons and unit radio buttons.

**Section sources**
- [components/Settings.tsx:29-52](file://components/Settings.tsx#L29-L52)
- [components/Settings.tsx:84-146](file://components/Settings.tsx#L84-L146)

### Types That Bind the Contract

`AppSettings` is the canonical shape of the persisted settings object, including `visibleMetrics` with five boolean flags. `LocationData` carries `id`, `name`, `latitude`, `longitude` plus optional `country` and `admin1`. `WeatherData` describes the full Open-Meteo payload consumed by the dashboard.

```mermaid
classDiagram
    class AppSettings {
        +boolean showChart
        +boolean showMap
        +boolean showRawData
        +boolean darkMode
        +string units
        +visibleMetrics
    }
    class VisibleMetrics {
        +boolean humidity
        +boolean windSpeed
        +boolean apparentTemp
        +boolean cloudCover
        +boolean precipitation
    }
    class LocationData {
        +number id
        +string name
        +number latitude
        +number longitude
        +string country
        +string admin1
    }
    class WeatherData {
        +number latitude
        +number longitude
        +current
        +hourly
        +daily
    }
    AppSettings --> VisibleMetrics : contains
```

**Diagram sources**
- [types.ts:72-84](file://types.ts#L72-L84)
- [types.ts:1-15](file://types.ts#L1-L15)

## Architecture Overview

At runtime, Meteo's state management follows a strict unidirectional cycle driven by React's render-evaluate model:

1. On mount, `useState` initializes `selectedLocation` from `loadLastLocation()` and `settings` from `loadSettings()`. Both consult `localStorage` synchronously before the first paint.
2. Effects with narrow dependencies react: dark-mode syncs the DOM class; settings persistence serialises back to storage.
3. User input drives `setQuery`, `setSettings`, and the select/handler functions; these update state and optionally mutate `localStorage`.
4. The wide fetch effect observes `selectedLocation`, `forecastDays`, `settings.units`, and `refreshKey` — mutating any of these cancels the old request and starts a new one against Open-Meteo.
5. Result data lands in `weatherData`, surfacing to `components/WeatherDashboard.tsx` and the map view.

There is no action queue, no async thunk layer, and no deduplication across concurrent views — the single root component is effectively the store.

```mermaid
sequenceDiagram
    participant Browser as "Browser"
    participant App as "App (useState)"
    participant LS as "localStorage"
    participant Fetch as "Fetch Effect"
    participant Svc as "services/weather.ts"
    Browser->>App: Initial render
    App->>LS: getItem(meteo_last_location)
    LS-->>App: serialized location or undefined
    App->>LS: getItem(meteo_settings)
    LS-->>App: serialized settings or undefined
    Note over App: useState callbacks initialize from parsed data
    App->>Fetch: Effect deps: selectedLocation, forecastDays, settings.units, refreshKey
    Fetch->>Svc: fetchWeather(latitude, longitude, days, signal)
    Svc->>Browser: GET api.open-meteo.com/v1/forecast?...
    Browser-->>Svc: HTTP JSON
    Svc-->>Fetch: WeatherData
    Fetch->>App: setWeatherData(data)
    App->>LS: saveJson(meteo_settings, settings)
```

**Diagram sources**
- [App.tsx:24-121](file://App.tsx#L24-L121)
- [services/weather.ts:80-88](file://services/weather.ts#L80-L88)

## Detailed Component Analysis

### Storage Contract

The application writes exactly two keys into `localStorage`. Both are strings of the JSON format produced by `JSON.stringify`.

| Key | Produced By | Value Shape | Recovery on Corruption |
|---|---|---|---|
| `meteo_settings` | `saveJson(SETTINGS_KEY, settings)` from the settings effect | Full `AppSettings` object: `showChart`, `showMap`, `showRawData`, `darkMode`, `units` (`'metric'` \| `'imperial'`), and a `visibleMetrics` object with `humidity`, `windSpeed`, `apparentTemp`, `cloudCover`, `precipitation` booleans. | Parsed value is checked `typeof !== 'object' \|\| === null`; array values, strings, numbers, and `null` all fall through to `DEFAULT_SETTINGS`. A parse throw falls through to the outer catch logging `"Could not read saved settings; using defaults."`. In both cases the app runs with defaults. |
| `meteo_last_location` | `saveJson(LAST_LOCATION_KEY, location)` from `selectLocation()` | Object with `id` (`number`), `name` (`string`), `latitude` (`number`), `longitude` (`number`), plus optional `country` and `admin1` strings. The `id` field is coerced via `?? 0` at read time. | Same object guard as settings. Beyond that, individual type checks on `name`, `latitude`, `longitude` reject partially-formed blobs. A parse throw returns `null`, and a malformed result also returns `null` — the app simply opens without a location. |

Both writers use `JSON.stringify`, so numeric coordinates become numbers, booleans stay booleans, and enums remain their string forms. The read side does a shallow `Partial<AppSettings>` cast before merging, relying on the defaults-spread strategy to fill gaps.

Recovery semantics summary:

- Missing key → defaults for settings; `null` (no location) for last location.
- Garbage text in the key → defaults for settings; `null` for last location.
- An object with only some fields → partial merge fills remaining fields with defaults.
- `visibleMetrics` missing entirely → the explicit `...DEFAULT_SETTINGS.visibleMetrics, ...partial.visibleMetrics` merge restores it rather than leaving `undefined`.
- Quota exceeded on `setItem` → silent `console.error`, settings remain in memory but vanish on reload.

**Section sources**
- [App.tsx:13-55](file://App.tsx#L13-L55)
- [types.ts:72-84](file://types.ts#L72-L84)

### Error Handling Survey

| Failure Point | Where Handled | Behaviour |
|---|---|---|
| `localStorage` read throws (corrupt `meteo_settings`) | `loadSettings()` outer try/catch | Logs, returns `DEFAULT_SETTINGS`. |
| `localStorage` read throws (corrupt `meteo_last_location`) | `loadLastLocation()` outer catch | Returns `null`. |
| `localStorage` write throws (quota, private mode) | `saveJson()` catch | Logs `Could not persist ${key}.`, no user alert. |
| Geocoding search throws | Debounced effect catch | Checks `signal.aborted` first, then logs `Error searching locations:`. |
| Weather fetch rejects | Fetch effect catch | Checks abort, then sets localized `error` string with a connection-failure hint and clears `weatherData`. |
| Current-location permission denied | `useCurrentLocation()` catch | Sets `error` and stops loading. |
| Unknown WMO code | `constants.tsx` `getInterpretation` | Falls back to an `"Unknown"` entry with a generic cloud icon. |

Notably absent: no notification that saving failed, no retry button for expired or throttled remote endpoints, and no banner explaining why restored data differs from expectations. The README's "known gaps" list confirms there is "No caching or offline behaviour".

**Section sources**
- [App.tsx:32-55](file://App.tsx#L32-L55)
- [App.tsx:72-121](file://App.tsx#L72-L121)
- [constants.tsx:90-92](file://constants.tsx#L90-L92)

## Dependency Analysis

The fetch effect's broad dependency array is the dominant coupling in the state graph. The diagram below traces where each dependency originates and where changes originate.

```mermaid
graph LR
    LS["localStorage<br/>meteo_settings"] --> LoadS["loadSettings()"]
    LSL["localStorage<br/>meteo_last_location"] --> LoadL["loadLastLocation()"]
    LoadS --> StateSett["useState(settings)"]
    LoadL --> StateLoc["useState(selectedLocation)"]
    StateSett --> EffectDark["Effect: documentElement.classList"]
    StateSett --> EffectSave["Effect: saveJson(meteo_settings)"]
    StateSett --> EffectFetch["Effect: fetchWeather()"]
    StateLoc --> EffectFetch
    ForecastD["useState(forecastDays)"] --> EffectFetch
    RefreshK["useState(refreshKey)"] --> EffectFetch
    EffectSave --> LS
    SelectLoc["selectLocation()"] --> LSL
    SelectLoc --> StateLoc
    SetSettings["setSettings(...)"] --> EffectSave
```

**Diagram sources**
- [App.tsx:64-121](file://App.tsx#L64-L121)

Observations:

- **Settings → network calls.** Because `settings` is in the fetch effect's dependency list, editing dark mode, toggling the chart, hiding a metric, or switching units all cancel and refetch the same endpoint. This is acceptable given the endpoint is fast and free, but it means unit switches do not merely reformat cached data — they re-download the whole payload.
- **`settings.units` vs. `settings`.** Only `units` actually affects formatting, so the wider array wastes cycles. Narrowing it would remove unintended refetches on unrelated toggles.
- **`settings` reference instability.** Since `setSettings` always produces a new object, the persistence effect fires on every setting edit — necessary, but also the reason `saveJson` is the hottest path in the app.
- **`visibleMetrics` deep merge.** The explicit override inside `loadSettings()` breaks the symmetry that spreading `...partial` would otherwise create, ensuring nested objects are never dropped.

**Section sources**
- [App.tsx:64-121](file://App.tsx#L64-L121)

## Performance Considerations

- **`useState` initialisers passed as functions.** Both `useState(selectedLocation)` and `useState(loadSettings)` pass references rather than invoke eagerly, so `localStorage` is read once per mount, not per re-render.
- **Narrow effect dependencies.** The dark-mode and persistence effects depend only on `settings.darkMode` respectively `settings`, avoiding spurious DOM/class work.
- **Abort-based cancellation.** Every network call passes an `AbortSignal`, so navigation away or rapid input does not leak timers or resolve stale closures. `requests/weather.ts` adds its own 15-second internal timeout on top of that.
- **Debounced search.** A 300 ms throttle prevents a request per keystroke; the cleanup function ensures no orphaned timers survive unmounts.
- **Heavy serialisation path.** The settings effect writes on every edit, so long-lived sessions with many toggles perform many `JSON.stringify` + `setItem` operations. Because the object is small (one flat boolean map plus one nested boolean map), the cost is negligible, but it is worth noting that adding large derived fields would pay this cost repeatedly.
- **Render cost of the dashboard.** Charts and maps are controlled by `settings.showChart` / `settings.showMap`, so hiding them removes expensive layout work rather than just hiding pixels.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Settings Are Not Persisting

Symptoms: you change dark mode or units in the panel, the UI reflects it immediately, but after refreshing or reopening the page everything reverts to the defaults.

Diagnosis path:

1. Open the browser DevTools Application panel → Storage → Local Storage. Look for `meteo_settings`. If the key is completely absent, the persistence effect ran but wrote something else, or the write happened before the effect initialised.
2. If the key exists but on reload all options are reset to the defaults, the stored value is failing the `typeof parsed !== 'object' || parsed === null` guard in `loadSettings()`. Typical culprits: a leftover value written by a prior app version (e.g., a string, an array, or a boolean), or `JSON.parse` throwing due to truncated output from a quota-hit scenario.
3. If the key is absent and the console shows `Could not persist meteo_settings`, the `localStorage.setItem` threw — usually because the browser is in private/incognito mode, storage is disabled, or the quota was exhausted. This is a **silent** failure: no user-facing alert is emitted, so investigate via the console.
4. Confirm the `saveJson` helper catches rather than propagates, so a bad value is swallowed by design.

Remediation: clear the offending `meteo_settings` entry manually so `loadSettings()` takes the `!saved` branch and restores defaults cleanly. Verify the fix by checking that the key now appears after a settings change and survives a reload.

**Section sources**
- [App.tsx:13-30](file://App.tsx#L13-L30)
- [App.tsx:49-55](file://App.tsx#L49-L55)

### Last Location Is Not Restored

Symptoms: the app loads with no location selected, showing an empty dashboard instead of the previously viewed city.

Diagnosis path:

1. Check `meteo_last_location` in Local Storage. If the key is gone, `selectLocation()` was never called — meaning either the user searched and did not tap a result, the GPS prompt was declined, or `saveJson` failed.
2. If the key exists but `loadLastLocation()` returns `null`, verify the types the guard demands: `name` must be a `string`, `latitude` a `number`, and `longitude` a `number`. A value where any of these is wrong — for example `latitude` stored as `"45.123"` or a missing `id` that remained `undefined` — causes an early `return null`.
3. A `location.id` that is falsy is accepted (coalesced to `0`), so a missing `id` is not the problem; only `name`/`latitude`/`longitude` types matter.
4. If the console shows `Could not persist meteo_last_location.`, the write was blocked by storage policy.

Remediation: delete the corrupt entry so the app behaves as a fresh install. If the persisted blob predates the `name`/`latitude`/`longitude` validation rule, note that migration is not implemented — the loader will consistently skip it.

**Section sources**
- [App.tsx:32-47](file://App.tsx#L32-L47)
- [App.tsx:123-129](file://App.tsx#L123-L129)

### Unexpected Re-Fetches on Unrelated Settings Changes

Symptom: changing dark mode or toggling a chart visibly pauses and restarts the weather data request.

Cause: the fetch effect's dependency array includes `settings.units` inside a broader `settings`-driven dependency. Actually the fetch effect declares `selectedLocation`, `forecastDays`, `settings.units`, and `refreshKey` — only those four. The perceived broad coupling comes from `settings.units` being part of the array, and from any setter producing a new `settings` object that re-serialises via the persistence effect.

If this is considered excessive, the recommended fix is to extract `units` into its own state variable so the persistence effect needs only `settings` but the fetch effect needs only `units`, eliminating the cross-talk entirely.

**Section sources**
- [App.tsx:96-121](file://App.tsx#L96-L121)
- [App.tsx:68-70](file://App.tsx#L68-L70)

## Conclusion

Meteo's persistence story is intentionally minimal. Ten pieces of component state hold everything the app needs, two synchronous `localStorage` keys remember preferences and the last location, and four effect hooks form the bridge between React state and durable storage. The design trades robustness for simplicity: there is no store to crash, no middleware chain to trace, but there is also no retry logic, no version migration for `meteo_settings`, and no user-visible warning when storage is unavailable.

The most significant architectural decisions to retain awareness of are: the explicit `visibleMetrics` deep merge in `loadSettings()` (protects against `undefined` in downstream consumers), the strict `name`/`latitude`/`longitude` type gate in `loadLastLocation()` (prevents rendering a location with bad coordinates), the `[settings.units]` entry in the fetch effect (a cheap unit-consistency trick that incidentally couples unrelated toggles to the network), and the silent `console.error` in `saveJson` (the root cause of nearly every "settings disappeared" report).

Future improvements worth considering include: a small retry+notification wrapper around `saveJson`, migration logic that normalises legacy `meteo_settings` shapes, extracting `units` to an independent hook so the fetch effect's dependency window narrows, and optimistic local-first updates with eventual server reconciliation — though for a proof of concept the current implementation meets its stated goal of being dependency-free and easy to reason about.

[No sources needed since this section summarizes without analyzing specific files]