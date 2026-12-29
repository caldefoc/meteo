# Feature: GPS Location

<cite>
**Referenced Files in This Document**
- [App.tsx](file://App.tsx)
- [package.json](file://package.json)
- [capacitor.config.ts](file://capacitor.config.ts)
- [types.ts](file://types.ts)
- [services/weather.ts](file://services/weather.ts)
- [constants.tsx](file://constants.tsx)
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

The Meteo weather app offers two ways to pick a location for weather data: typing a city name into the search box (geocoding), or tapping the pin button to use the device's current GPS position. The GPS path is implemented as the `useCurrentLocation` async handler inside the top-level `App` component. It asks the native platform for the device's latitude and longitude through Capacitor's Geolocation plugin, wraps the raw result into a standard `LocationData` object, and routes it through the exact same state-persistence and weather-fetching pipeline that manual city selection uses.

Because this flow crosses the web-to-native boundary, it depends on three cooperating pieces of evidence: the React call site (`App.tsx`), the JavaScript runtime dependency (`@capacitor/geolocation` in `package.json`), and the Android build that wires the native bridge via `cap sync android`. This document explains each piece, walks the call sequence end to end, and provides troubleshooting guidance for denied permissions and blank-page behavior.

**Section sources**
- [App.tsx:1-30](file://App.tsx#L1-L30)
- [package.json:17-26](file://package.json#L17-L26)
- [README.md:1-12](file://README.md#L1-L12)

## Project Structure

The GPS feature touches only a small surface area of the repository, but its reach spans four layers:

| Layer | File | Role in GPS Flow |
|---|---|---|
| UI + handler | `App.tsx` | Declares `useCurrentLocation`, exposes the pin button, drives `loading`/`error` state |
| Types | `types.ts` | Defines `LocationData` that GPS results are cast into |
| Dependencies | `package.json` | Declares `@capacitor/geolocation` as a runtime dependency |
| Config | `capacitor.config.ts` | Identifies the Android wrapper bundle directory |
| Weather pipeline | `services/weather.ts` | Reused by `selectLocation` when resolving positions |

```mermaid
graph TB
  subgraph "React App"
    APP["App.tsx<br/>useCurrentLocation"]
    TYPES["types.ts<br/>LocationData"]
    WEATHER["services/weather.ts<br/>fetchWeather / searchLocations"]
  end

  subgraph "Capacitor Runtime"
    GEO_PKG["@capacitor/geolocation<br/>getCurrentPosition"]
    BRIDGE["Native Bridge"]
  end

  subgraph "Android Platform"
    ANDROID["com.meteo.app<br/>android/app/src/main/java/com/meteo/app"]
    PLATGPS["Android Location Services"]
  end

  APP --> GEO_PKG
  APP --> TYPES
  APP --> WEATHER
  GEO_PKG --> BRIDGE
  BRIDGE --> ANDROID
  ANDROID --> PLATGPS
```

**Diagram sources**
- [App.tsx:1-30](file://App.tsx#L1-L30)
- [App.tsx:150-175](file://App.tsx#L150-L175)
- [types.ts:1-7](file://types.ts#L1-L7)
- [services/weather.ts:1-8](file://services/weather.ts#L1-L8)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)

**Section sources**
- [App.tsx:1-30](file://App.tsx#L1-L30)
- [types.ts:1-7](file://types.ts#L1-L7)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)

## Core Components

### `useCurrentLocation` Handler

The handler is declared as an `async` function inside the `App` component. Its responsibilities are deliberately minimal and linear:

1. Set `loading` to `true` — puts the screen into the spinning "Syncing with satellites..." state.
2. Clear `error` — ensures a previous failure message does not persist when a new attempt starts.
3. Await `Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 })` — this is the single crossing point between the web layer and the native platform.
4. On success, wrap the result and hand it to `selectLocation`.
5. On rejection, log the error, reset `loading`, and set an actionable error message.

#### Options Explained

- **`enableHighAccuracy: true`** — requests the highest-precision fix available from the device's location providers (cell tower triangulation, Wi-Fi scanning, GPS). The trade-off is real: higher precision means the radios involved stay active longer, which drains battery faster. For a weather app that benefits from centimeter-to-meter accuracy, this is the correct choice; if the app needed periodic background polling this option would be the primary culprit behind rapid battery drain.
- **`timeout: 10000`** — limits the wait to ten seconds. If no provider can deliver a fix within that window, the promise rejects rather than hanging forever. This protects the UI from an indefinite spinner.

#### Success Path

When the position resolves, the handler builds a `LocationData`-shaped object using `{ id: 0, name: 'My Location', latitude, longitude }` where the coordinates come from `position.coords.latitude` and `position.coords.longitude`. Passing this object to `selectLocation` reuses the existing selection machinery:

- `setSelectedLocation` replaces the current location (which triggers the `selectedLocation` effect and calls `fetchWeather`).
- `saveJson(LAST_LOCATION_KEY, location)` persists it under the key `meteo_last_location` in `localStorage`, so it survives relaunch.
- `setQuery('')` and `setSearchResults([])` clear any partial text the user had typed before tapping the pin.

This is why GPS feels indistinguishable from manual selection — the weather dashboard, map centering, and URL-less persistence are all downstream of `selectedLocation`.

#### Rejection Branch

The `catch` block logs the original error to the console, resets `loading` to `false` so the spinner clears, and sets a user-facing error string: `'Location access denied or unavailable. Search for a city instead.'`. That message surfaces in the rendered error alert, which includes a "Try Again" button wired to increment `refreshKey` (resetting the weather fetch cycle).

**Section sources**
- [App.tsx:140-175](file://App.tsx#L140-L175)
- [App.tsx:127-139](file://App.tsx#L127-L139)
- [App.tsx:240-270](file://App.tsx#L240-L270)

### Pin Button and Selection Wiring

The pin button is a `type="button"` control inside the search input container. Its `onClick` invokes `useCurrentLocation`, carries an `aria-label="Use my current location"`, and renders a `MapPin` icon at 24px. The tooltip label reads "Current location". When a user selects a location via this path, the same `selectLocation` callback runs as for list items in the dropdown, so there is a single source of truth for what counts as "selected".

```mermaid
sequenceDiagram
  participant User as "User"
  participant App as "App.tsx"
  participant Geo as "@capacitor/geolocation"
  participant Native as "Android Native Bridge"
  participant Select as "selectLocation"

  User->>App: Tap pin button
  App->>App: setLoading(true); setError(null)
  App->>Geo: getCurrentPosition({ enableHighAccuracy, timeout })
  Geo->>Native: Resolve across bridge
  Native-->>Geo: Position (coords)
  Geo-->>App: Resolved position
  App->>Select: { id: 0, name: "My Location", latitude, longitude }
  Select->>App: setSelectedLocation(...)
  Select->>App: saveJson("meteo_last_location", location)
  Select->>App: setQuery("") / setSearchResults([])
  App->>App: selectedLocation effect triggers fetchWeather
```

**Diagram sources**
- [App.tsx:150-175](file://App.tsx#L150-L175)
- [App.tsx:190-200](file://App.tsx#L190-L200)
- [App.tsx:215-225](file://App.tsx#L215-L225)

### Error State Rendering

The error alert renders conditionally when `error` is truthy and `loading` is falsy, so the GPS denial message appears without the spinner overlay. It shows an `AlertCircle` icon, the heading "Retrieval Failed", and the body text from `error`. If a `selectedLocation` still exists, a "Try Again" button lets the user retry the last weather fetch without restarting the whole location acquisition.

**Section sources**
- [App.tsx:230-265](file://App.tsx#L230-L265)

## Architecture Overview

The GPS feature sits at the intersection of state management, native bridging, and API calling. The diagram below maps the full flow from the button press through to the weather dashboard rendering.

```mermaid
flowchart TD
  Start(["Tap Current Location Button"]) --> SetLoading["setLoading(true)<br/>setError(null)"]
  SetLoading --> CallGeolocation["await Geolocation.getCurrentPosition(options)"]
  CallGeolocation --> Prompt{"Permission prompt"}
  Prompt -->|Allowed| Resolve["native resolves with coords"]
  Prompt -->|Denied| Reject["promise rejects"]
  Resolve --> Wrap["Build LocationData:<br/>id=0, name='My Location'<br/>latitude, longitude"]
  Wrap --> Select["selectLocation(location)"]
  Select --> Persist["saveJson(LAST_LOCATION_KEY, location)"]
  Persist --> Fetch["selectedLocation effect calls fetchWeather"]
  Fetch --> Dashboard["WeatherDashboard renders"]
  Reject --> HandleError["console.error<br/>setLoading(false)<br/>setError('Location access denied...')"]
  HandleError --> Alert["Error alert displayed"]
  Alert --> Retry{"User taps Try Again?"}
  Retry -->|Yes| Fetch
  Retry -->|No| End(["Idle"])
```

**Diagram sources**
- [App.tsx:127-175](file://App.tsx#L127-L175)
- [App.tsx:190-225](file://App.tsx#L190-L225)

## Detailed Component Analysis

### Type Contract: `LocationData`

The GPS handler produces a plain object that must conform to `LocationData`. The interface requires `id` (number), `name` (string), `latitude` (number), and `longitude` (number), with optional `country` and `admin1`. Because the GPS object omits `country` and `admin1`, they remain `undefined` — the weather API and display code tolerate that, since those fields are primarily populated by geocoding lookups. Note that `id` is hard-coded to `0` for GPS selections, which differentiates them from server-assigned IDs returned by `searchLocations`.

```mermaid
classDiagram
  class LocationData {
    +number id
    +string name
    +number latitude
    +number longitude
    +string country
    +string admin1
  }

  class GPSResult {
    +number id
    +string name
    +number latitude
    +number longitude
  }

  class App {
    +useState~LocationData~ selectedLocation
    +useState~boolean~ loading
    +useState~string|null~ error
    +selectLocation(location)
    +useCurrentLocation()
  }

  GPSResult ..|> LocationData : "partial shape accepted"
  App --> LocationData : "selects / persists"
```

**Diagram sources**
- [types.ts:1-7](file://types.ts#L1-L7)
- [App.tsx:150-165](file://App.tsx#L150-L165)

### Selection Persistence Pipeline

`selectLocation` is the funnel every location path goes through, including `useCurrentLocation`:

1. `setSelectedLocation(location)` — replaces state and schedules the `selectedLocation` effect.
2. `saveJson(LAST_LOCATION_KEY, location)` — serializes to `localStorage` under `meteo_last_location`, catching and logging any storage failure.
3. `setQuery('')` — empties the search field.
4. `setSearchResults([])` — closes any open suggestions list.

The companion `loadLastLocation()` reads that same key on mount and validates the payload before restoring it, returning `null` for any malformed entry. This validation mirrors the structure produced by `useCurrentLocation`, which is why a GPS-derived location survives a relaunch without crashing `loadLastLocation`.

```mermaid
flowchart LR
  A["selectLocation(location)"] --> B["setSelectedLocation"]
  A --> C["saveJson(LAST_LOCATION_KEY, location)"]
  A --> D["setQuery('')"]
  A --> E["setSearchResults([])"]
  C --> F["localStorage.setItem('meteo_last_location', JSON.stringify)"]
  G["loadLastLocation()"] --> H["getItem('meteo_last_location')"]
  H --> I["JSON.parse + shape validation"]
  I --> J["Return LocationData or null"]
```

**Diagram sources**
- [App.tsx:127-139](file://App.tsx#L127-L139)
- [App.tsx:40-62](file://App.tsx#L40-L62)

### Weather Fetch Reuse

Once `selectedLocation` changes, the component's effect builds an `AbortController`, sets `loading` to `true` and `error` to `null`, and calls `fetchWeather` from `services/weather.ts`. That service issues a GET against Open-Meteo's forecast endpoint with `latitude`, `longitude`, field lists, `timezone=auto`, and `forecast_days`. A fifteen-second request-level timeout is layered on top of the browser's abort signal, and non-ok responses become thrown errors. Any rejected promise resets `weatherData` and sets a user-visible error string built through the shared `errorMessage` helper. The `.finally` block always clears `loading`, guarding against hung spinners even when an abort signal fires.

```mermaid
sequenceDiagram
  participant Effect as "selectedLocation effect"
  participant AC as "AbortController"
  participant Weather as "fetchWeather"
  participant API as "Open-Meteo Forecast"
  participant UI as "State"

  Effect->>AC: new AbortController()
  Effect->>UI: setLoading(true); setError(null)
  Effect->>Weather: fetchWeather(lat, lon, days, signal)
  Weather->>API: GET /v1/forecast?params
  API-->>Weather: JSON response
  Weather-->>Effect: WeatherData
  Effect->>UI: setWeatherData(data)
  Effect->>UI: finally -> setLoading(false)
  note over Weather,API: REQUEST_TIMEOUT_MS = 15000 ms
```

**Diagram sources**
- [App.tsx:110-140](file://App.tsx#L110-L140)
- [services/weather.ts:30-88](file://services/weather.ts#L30-L88)

## Dependency Analysis

The GPS capability is a three-part dependency chain. Missing any link breaks the feature at a different stage.

| Link | Where declared | Consequence of missing |
|---|---|---|
| JS import | `import { Geolocation } from '@capacitor/geolocation'` in `App.tsx` | Module resolution fails at build time |
| Runtime dependency | `"@capacitor/geolocation": "^8.2.7"` in `package.json` | Plugin is not installed; native bridge has nothing to load |
| Native registration | `npm run android:sync` (builds then `cap sync android`) | `@capacitor/geolocation` is never copied into `android/`; `Geolocation` call throws immediately |

```mermaid
graph LR
  TS["App.tsx<br/>import Geolocation"] --> Pkg["@capacitor/geolocation<br/>package.json dependency"]
  Pkg --> Sync["cap sync android<br/>copies plugin"]
  Sync --> Native["android/app/<br/>generated native bridge"]
  Native --> AppRuntime["App runtime<br/>getCurrentPosition resolves"]
```

**Diagram sources**
- [App.tsx:3](file://App.tsx#L3)
- [package.json:17-26](file://package.json#L17-L26)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [README.md:42-56](file://README.md#L42-L56)

The remaining dependencies are structural rather than conditional: `types.ts` defines the `LocationData` shape the handler consumes, and `services/weather.ts` supplies the shared fetch pipeline invoked after selection. `constants.tsx` (default settings and WMO table) and `capacitor.config.ts` (bundle identifier and output directory) support the broader app but are not part of the GPS control flow.

**Section sources**
- [package.json:17-26](file://package.json#L17-L26)
- [README.md:42-56](file://README.md#L42-L56)

## Performance Considerations

- **Battery cost of high precision.** `enableHighAccuracy: true` keeps GPS hardware active during the acquisition window. Ten seconds is a reasonable cap, but it is worth noting that repeated invocations (for example, auto-retry loops) multiply that cost. The handler deliberately retries only through the explicit "Try Again" button, so accidental looping is avoided.
- **Single-flight guarantee.** The handler holds a single promise per invocation; there is no debouncing of the pin button, so repeated taps start independent native queries. Each will resolve or reject independently, but only the first successful resolution advances state because `selectLocation` unconditionally overwrites `selectedLocation`. Adding a `loading` guard before invoking `useCurrentLocation` would prevent redundant native round-trips while a prior attempt is outstanding.
- **Request-level timeout separation.** The ten-second `getCurrentPosition` timeout is separate from the fifteen-second HTTP timeout used by `fetchWeather`. Two distinct timeouts mean a slow location fix never holds up a network timeout indefinitely, and a dead network never delays the location dialog clearing.
- **LocalStorage overhead.** Persistance is synchronous and lightweight, but happens on every selection change. Since GPS triggers exactly one selection, the cost is negligible.

## Troubleshooting Guide

### Blank Page After Tapping the Pin

A completely blank page usually means a synchronous exception occurred before React could render anything. In the GPS flow, this points at the package or native bridge rather than permissions.

| Symptom | Likely cause | Resolution |
|---|---|---|
| White screen, no console message visible | `@capacitor/geolocation` not listed in `package.json` or not synced | Confirm `"@capacitor/geolocation"` is present under `dependencies` and run `npm run android:sync` |
| Runtime error about `Geolocation` being undefined | Web view lacks the Capacitor bridge | Run `cap sync android` so the plugin files land under `android/` |
| Immediate rejection with no prompt | Permission permanently denied or unavailable | See the "Permission Denied" section below |

### Permission Denied or Unavailable

The `catch` branch handles all rejection cases uniformly: it logs the underlying error object, resets `loading`, and displays "Location access denied or unavailable. Search for a city instead." This covers several distinct root causes:

- **User denied the first permission prompt.** Android shows the prompt on first use. If the user declines, subsequent calls reject immediately. The message guides them to the search fallback rather than leaving a stuck spinner.
- **Location services disabled system-wide.** Even if the app was granted permission, turning off GPS/Location in system settings makes the provider unreachable, producing a rejection identical to a denial.
- **Running in a context without location hardware** (emulator without location, or a restricted WebView profile). Same rejection path.
- **`enableHighAccuracy` impossible on the device.** Some low-cost devices cannot satisfy the accuracy flag; the native layer rejects rather than silently downgrading, surfacing through the same error branch.

To debug, inspect the console log line prefixed with the error-message tag produced by the `catch` block. The logged value is the native error object, which typically contains a human-readable message indicating whether the denial came from the OS or from an unavailable provider. Verify the prompt actually appeared by checking Android Settings → Apps → Meteo → Permissions, where you can re-toggle Location or Force Stop / Clear Storage to re-trigger the prompt.

### Debugging the Permission Request Flow

Follow this ordered checklist to isolate the layer at fault:

1. **Verify the dependency.** Confirm `@capacitor/geolocation` is declared in `package.json` and that the lockfile reflects it.
2. **Re-sync the native project.** Run `npm run android:sync` (which builds and then copies assets plus plugins) and confirm the generated bridge files exist under `android/`.
3. **Observe the prompt.** On first launch, Android should display a modal asking to allow location access. Absence of the modal indicates the plugin was not registered during sync.
4. **Read the rejected promise.** The `catch` block calls `console.error` with the raw error. Capture that log to distinguish "denied" from "provider unavailable".
5. **Clear persisted state if needed.** If the app believes it already has a location but refuses to show the prompt again, clear the `meteo_last_location` key in DevTools Application → Local Storage so the initial state returns to empty.
6. **Test both branches.** Confirm success (dashboard renders with "My Location") and failure (error alert with "Try Again") paths by toggling system location off and back on.

### Existing Failure-Guard Hygiene Worth Noting

The handler already clears `loading` in both branches, so a rejected attempt cannot leave a permanent spinner. It also resets `error` at the top, preventing stale denial messages from surviving a second attempt. The only gap worth flagging is that the pin button can be tapped repeatedly while a request is in flight, launching multiple native queries; a guard around `useCurrentLocation` would eliminate this redundancy.

**Section sources**
- [App.tsx:150-175](file://App.tsx#L150-L175)
- [App.tsx:230-265](file://App.tsx#L230-L265)
- [package.json:17-26](file://package.json#L17-L26)
- [README.md:42-56](file://README.md#L42-L56)

## Conclusion

The GPS location feature is intentionally small in code and deliberately broad in reach. The `useCurrentLocation` handler is roughly twelve lines that encapsulate lifecycle gating (`loading`, `error`), the single native call through `@capacitor/geolocation`, and reuse of the established selection-and-fetch pipeline. By wrapping the resolved coordinates as `{ id: 0, name: 'My Location', latitude, longitude }` and routing them through `selectLocation`, the feature avoids duplicating persistence, search-state cleanup, and weather retrieval logic.

Its correctness depends on three synchronized pieces: the TypeScript import, the `@capacitor/geolocation` runtime dependency in `package.json`, and a successful `cap sync android` that registers the native bridge. When permissions are denied or the platform cannot supply a fix, the rejection branch preserves usability by resetting the spinner and presenting a direct fallback to city search. With the troubleshooting checklist above, most failures narrow quickly to either a missing sync step, a permanently-denied system permission, or a device incapable of the requested accuracy level.

[No sources needed since this section summarizes without analyzing specific files]