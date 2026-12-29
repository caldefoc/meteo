# Contribution Guide

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [package.json](file://package.json)
- [tsconfig.json](file://tsconfig.json)
- [types.ts](file://types.ts)
- [units.ts](file://units.ts)
- [constants.tsx](file://constants.tsx)
- [services/weather.ts](file://services/weather.ts)
- [App.tsx](file://App.tsx)
- [components/Settings.tsx](file://components/Settings.tsx)
- [android/app/build.gradle](file://android/app/build.gradle)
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

Meteo is a React weather dashboard packaged for Android through Capacitor. It loads free Open-Meteo data, displays current conditions and forecasts, shows an embedded map, and persists user settings on the device.

This guide helps contributors extend Meteo safely. It explains:
- A simple fork-and-branch workflow.
- The TypeScript and purity standards used by the repository.
- Where to place units, WMO codes, and network calls.
- A review checklist aligned with the known gaps listed in `README.md`.
- How to add a new metric or WMO code.
- Local verification commands and Android release considerations.

The repository is intentionally minimal. There is no test runner or linter at present; type-checking is the primary shared quality gate.

**Section sources**
- [README.md:1-20](file://README.md#L1-L20)
- [README.md:60-105](file://README.md#L60-L105)
- [package.json:1-37](file://package.json#L1-L37)

## Project Structure

The front end lives at the repository root, while the native Android project is under `android/`.

```mermaid
graph TB
    App["App.tsx<br/>Search, selection, lifecycle"] --> WeatherDashboard["components/WeatherDashboard.tsx"]
    App --> Settings["components/Settings.tsx"]
    App --> MapView["components/MapView.tsx"]
    WeatherDashboard --> Units["units.ts"]
    WeatherDashboard --> Constants["constants.tsx"]
    App --> Services["services/weather.ts"]
    Services --> Types["types.ts"]
    Constants --> Types
    Settings --> Types
```

**Diagram sources**
- [App.tsx:1-20](file://App.tsx#L1-L20)
- [components/Settings.tsx:1-20](file://components/Settings.tsx#L1-L20)
- [units.ts:1-10](file://units.ts#L1-L10)
- [constants.tsx:1-10](file://constants.tsx#L1-L10)
- [services/weather.ts:1-8](file://services/weather.ts#L1-L8)
- [types.ts:1-20](file://types.ts#L1-L20)

### Working Directory Rules
- Keep feature-specific logic in one directory when it touches types, UI state, and rendering.
- Do not add top-level files when a small sibling file exists.
- Prefer existing module boundaries, especially `services/` for network requests.

### Version-Control Rules
- Do not commit generated build output from `android/app/build/`.
- Do not commit `android/keystore.properties`.
- Add generated artifacts only if explicitly requested by the issue you are resolving.

**Section sources**
- [README.md:60-105](file://README.md#L60-L105)
- [android/app/build.gradle:1-20](file://android/app/build.gradle#L1-L20)

## Core Components

| Area | Responsibility | Recommended location |
|---|---|---|
| Search and navigation | Query input, result selection, screen switching | `App.tsx` |
| Forecast display | Current weather, hourly strip, daily chart, raw JSON view | `components/WeatherDashboard.tsx` |
| Embedded map | Inert OpenStreetMap iframe | `components/MapView.tsx` |
| Settings panel | Appearance, units, visibility toggles, persisted metrics | `components/Settings.tsx` |
| Network layer | Open-Meteo requests, 15 s timeout, abort signals | `services/weather.ts` |
| Conversion helpers | Metric/imperial formatting without side effects | `units.ts` |
| Descriptions and defaults | WMO labels, icons, help text, `DEFAULT_SETTINGS` | `constants.tsx` |
| Shared interfaces | Location, weather payload, `AppSettings` | `types.ts` |

### Branching Convention

There is no enforced branch policy. Use a simple model:

1. Fork the repository.
2. Create a descriptive branch for each issue:
   - `add-soil-temperature-metric`
   - `fix-wmo-code-99-label`
   - `preserve-legacy-local-storage-keys`
3. Keep branches short-lived and up to date with the default branch.
4. Squash small commit fixes into a single logical change where possible.
5. Reference the GitHub issue in commit messages and pull-request descriptions.

A minimal workflow:

```mermaid
flowchart TD
    Checkout["Fork and clone"] --> NewBranch["Create branch from main"]
    NewBranch --> Implement["Implement change locally"]
    Implement --> Typecheck["Run npm run typecheck"]
    Typecheck --> BuildTest["Build web bundle"]
    BuildTest --> AndroidVerify{"Release signing available?"}
    AndroidVerify -->|Yes| Signed["Verify signed release build"]
    AndroidVerify -->|No| Unsigned["Verify unsigned release build succeeds"]
    Signed --> OpenPR["Open pull request"]
    Unsigned --> OpenPR
    OpenPR --> Review["Review against checklist"]
    Review --> Merge["Merge to main"]
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

## Architecture Overview

Data flows from the service layer outward. Components render; they do not own direct HTTP requests.

```mermaid
sequenceDiagram
    participant User as "User"
    participant App as "App.tsx"
    participant Service as "services/weather.ts"
    participant OpenMeteo as "Open-Meteo API"
    participant Store as "localStorage"

    User->>App: Enter search term
    App->>Service: searchLocations(term, signal)
    Service->>OpenMeteo: GET /v1/search
    OpenMeteo-->>Service: results
    Service-->>App: LocationData[]
    App->>Store: Save last selected location

    User->>App: Select location
    App->>Service: fetchWeather(latitude, longitude, days, signal)
    Service->>OpenMeteo: GET /v1/forecast
    OpenMeteo-->>Service: WeatherData
    Service-->>App: WeatherData
    App->>App: Update dashboard state
```

**Diagram sources**
- [App.tsx:1-20](file://App.tsx#L1-L20)
- [services/weather.ts:62-88](file://services/weather.ts#L62-L88)
- [App.tsx:90-160](file://App.tsx#L90-L160)

## Detailed Component Analysis

### Request Timeout and Abort Signal Contract

Every exported service method accepts an optional `AbortSignal`. The internal helper:

- Creates its own `AbortController`.
- Subscribes to the caller’s signal so cancellation still aborts the request.
- Sets a 15-second timeout.
- Throws `'Request timed out'` when the timer fires before a usable response.
- Cleans up timers and event listeners in all paths.

Callers should create their own `AbortController`, pass the signal, treat abort events as expected flow, and update loading states accordingly.

```mermaid
flowchart TD
    Start(["getJson(url, signal)"]) --> Listen["Listen for abort signal"]
    Listen --> Timer["Start 15 second timeout"]
    Timer --> Fetch["fetch(url, controller.signal)"]
    Fetch --> Ok{"response.ok?"}
    Ok -->|No| ThrowHttp["Throw HTTP status error"]
    Ok -->|Yes| Parse["Parse JSON"]
    Parse --> Success(["Return typed data"])
    Ok --> AbortCheck{"Abort occurred?"}
    AbortCheck -->|Yes| Cleanup(["Clean up timer and listeners"])
    AbortCheck -->|No| Success
    Timeout(["Timeout reaches 15 seconds"]) --> Abandon["Abandon controller"]
    Abandon --> Cleanup
```

**Diagram sources**
- [services/weather.ts:24-60](file://services/weather.ts#L24-L60)

**Section sources**
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)

### Pure Unit Helpers

`units.ts` contains pure conversion and formatting functions. They depend only on their parameters and never touch I/O, timers, globals, or component state. This makes them safe to reuse across components and future tests.

When extending this module:
- Add new conversions near related helpers.
- Keep helper functions free of side effects.
- Export only stable formatter interfaces.
- Update `types.ts` before changing numeric fields that affect these converters.

```mermaid
classDiagram
    class UnitLabels {
        +unitLabels(units): Record~UnitSystem, string~
    }
    class TemperatureConverter {
        +formatTemp(celsius, units): number
    }
    class WindConverter {
        +formatWind(kmh, units): number
    }
    class PrecipitationConverter {
        +formatPrecip(mm, units): number
    }
    class SnowConverter {
        +formatSnowDepth(meters, units): number
    }
    UnitLabels --> TemperatureConverter : "uses units value"
    UnitLabels --> WindConverter : "uses units value"
    UnitLabels --> PrecipitationConverter : "uses units value"
    UnitLabels --> SnowConverter : "uses units value"
```

**Diagram sources**
- [units.ts:1-27](file://units.ts#L1-L27)

**Section sources**
- [units.ts:1-27](file://units.ts#L1-L27)

### WMO Code Table

All meteorological descriptions are stored in `constants.tsx`. Each known WMO code maps to a label and an icon factory. Unknown codes return a safe fallback entry rather than crashing.

When adding a WMO code:
- Insert the number in the `WMO` table.
- Provide a human-readable label.
- Choose an appropriate icon or icon variant.
- Test both day and night icon behavior because the interface receives an `isDay` flag.

**Section sources**
- [constants.tsx:1-132](file://constants.tsx#L1-L132)

### App State and localStorage Schema

`App.tsx` loads and writes two keys:

| Key | Purpose | Default fallback strategy |
|---|---|---|
| `meteo_settings` | Dark mode, units, visible modules, and metric toggles | Uses `DEFAULT_SETTINGS` with partial merge |
| `meteo_last_location` | Last searched or GPS-selected city | Returns `null` if parsed incorrectly |

Both loaders parse defensively and return safe defaults on malformed data.

```mermaid
stateDiagram-v2
    [*] --> ReadStored
    ReadStored --> HasData : "key exists"
    ReadStored --> NoData : "key missing"
    HasData --> ParsedOk : "value is object"
    HasData --> ResetToDefault : "parse fails or invalid shape"
    ParsedOk --> MergedSettings : "merge with defaults"
    MergedSettings --> ValidState
    NoData --> ValidState
    ResetToDefault --> ValidState
    ValidState --> PersistOnChange : "settings update"
    PersistOnChange --> ValidState
```

**Diagram sources**
- [App.tsx:11-60](file://App.tsx#L11-L60)

**Section sources**
- [App.tsx:1-60](file://App.tsx#L1-L60)
- [constants.tsx:107-132](file://constants.tsx#L107-L132)

### Settings Interface and Persisted Fields

The current `AppSettings` interface declares boolean view flags, unit system, and `visibleMetrics`. `components/Settings.tsx` exposes those toggles but does not perform network calls directly.

When adding a persisted setting:
1. Extend `AppSettings` in `types.ts`.
2. Update `DEFAULT_SETTINGS` in `constants.tsx`.
3. Add persistence handling in the loaded- and saved-state logic in `App.tsx`.
4. Add a toggle or control in `components/Settings.tsx`.
5. Verify the merged-persistence path can tolerate unknown legacy values.

**Section sources**
- [types.ts:70-84](file://types.ts#L70-L84)
- [constants.tsx:107-132](file://constants.tsx#L107-L132)
- [components/Settings.tsx:1-150](file://components/Settings.tsx#L1-L150)
- [App.tsx:11-60](file://App.tsx#L11-L60)

### Adding a New Metric

Adding a metric affects several layers. Follow this order:

```mermaid
flowchart LR
    Type["Update WeatherData in types.ts"] --> Service["Add field to HOURLY_FIELDS or DAILY_FIELDS"]
    Service --> ServiceExport["Re-export via fetchWeather"]
    ServiceExport --> Constant["Add HELP_TEXTS entry in constants.tsx"]
    Constant --> Unit["Add conversion in units.ts if needed"]
    Unit --> Dashboard["Render metric in WeatherDashboard"]
    Dashboard --> Settings["Add visibleMetric toggle"]
    Settings --> Validate["Run npm run typecheck"]
```

Requirements for every step:
- Keep services responsible for field lists.
- Keep presentation logic in components.
- Keep conversions pure.
- Treat every optional external field defensively.

**Diagram sources**
- [types.ts:1-70](file://types.ts#L1-L70)
- [services/weather.ts:8-30](file://services/weather.ts#L8-L30)
- [constants.tsx:60-106](file://constants.tsx#L60-L106)
- [units.ts:1-27](file://units.ts#L1-L27)

**Section sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [services/weather.ts:1-30](file://services/weather.ts#L1-L30)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [units.ts:1-27](file://units.ts#L1-L27)

### Adding a New WMO Code

A new WMO code is metadata-only and generally low risk. Confirm the following:

1. The integer key belongs in `constants.tsx`.
2. The label is internationally understandable.
3. The icon represents the condition correctly for day and night.
4. The forecast payload uses the same `weather_code` field already defined in `types.ts`.
5. Existing dashboards display the code instead of falling back silently.
6. The README table of endpoints remains accurate if the underlying Open-Meteo contract changes.

**Section sources**
- [constants.tsx:1-60](file://constants.tsx#L1-L60)
- [types.ts:1-70](file://types.ts#L1-L70)

## Dependency Analysis

```mermaid
graph LR
    Types["types.ts"] --> Services["services/weather.ts"]
    Types --> App["App.tsx"]
    Types --> Settings["components/Settings.tsx"]
    Constants["constants.tsx"] --> App
    Constants --> Services
    Constants --> Dashboard["WeatherDashboard"]
    Units["units.ts"] --> Dashboard
    Services --> OpenMeteo["Open-Meteo REST API"]
    App --> OpenMeteo
    Capacitor["@capacitor/geolocation"] --> App
    Capacitor --> AndroidProj["android/app/build.gradle"]
```

**Diagram sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [units.ts:1-27](file://units.ts#L1-L27)
- [App.tsx:1-20](file://App.tsx#L1-L20)
- [android/app/build.gradle:50-74](file://android/app/build.gradle#L50-L74)

**Section sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)

## Performance Considerations

Keep lightweight performance improvements conservative. Known limitations include no caching and no offline support.

Guidelines:
- Respect the 15-second timeout in `services/weather.ts`. Do not disable the timer unless adding explicit timeout documentation.
- Cancel previous geocode or weather requests when query or location changes.
- Avoid re-fetching identical locations in rapid succession. If caching is ever added, design expiration, stale validation, and storage-size limits first.
- Defer heavy computations out of render callbacks.
- Use pure unit converters to avoid recomputing complex side effects during repaints.
- Remember that the current app falls back to an error screen rather than serving cached content when offline.

The existing debounce interval is `300 ms`; preserve that contract when refining search responsiveness.

**Section sources**
- [services/weather.ts:24-60](file://services/weather.ts#L24-L60)
- [App.tsx:60-90](file://App.tsx#L60-L90)
- [README.md:40-55](file://README.md#L40-L55)

## Troubleshooting Guide

| Symptom | Likely cause | Action |
|---|---|---|
| `npm run typecheck` reports unused variables | TypeScript strict mode disables unused local detection | Remove unused locals or use them |
| Missing parameter warning | Strict `noUnusedParameters` | Prefix unused parameters with `_` or remove them |
| Release APK cannot be installed | Release build is unsigned because signing properties are absent | Create `android/keystore.properties` or accept an unsigned artifact per README guidance |
| Weather request stalls | Open-Meteo request exceeded 15 seconds | Keep the configured timeout; surface the `'Request timed out'` message to the user |
| Search results lag behind typing | Previous request was not cancelled | Pass an `AbortSignal` from the calling component |
| Legacy user settings break | Stored JSON shape changed | Merge new fields over `DEFAULT_SETTINGS` and keep unknown keys tolerated |
| New metric renders as `NaN` | Field exists in `types.ts` but not in service field list | Add the field to the matching Open-Meteo field array |
| Release task fails even without signing configuration | Android Gradle expects optional keystore properties, but the task itself may still need toolchain or SDK configuration | Ensure the SDK, Java, and NDK setup match `android/gradle.properties` and your machine |

The TypeScript compiler options enforce:
- `strict`
- `noUnusedLocals`
- `noUnusedParameters`

These must remain enabled when changing `tsconfig.json`.

The build script runs `tsc --noEmit` before Vite builds, so passing type-checking is part of the normal web build.

**Section sources**
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)
- [package.json:5-14](file://package.json#L5-L14)
- [README.md:60-90](file://README.md#L60-L90)
- [services/weather.ts:24-60](file://services/weather.ts#L24-L60)
- [android/app/build.gradle:1-40](file://android/app/build.gradle#L1-L40)

## Conclusion

Meteo favors simplicity over infrastructure. Contributors should respect that style:
- Use a fork with one issue per branch.
- Run `npm run typecheck` before opening a pull request.
- Keep utilities pure and free of I/O.
- Place all HTTP access in `services/weather.ts`.
- Preserve `localStorage` keys when changing settings.
- Observe the 15-second request timeout.
- Introduce ad-hoc caching only with clear invalidation rules.
- Keep the app free of external API keys.
- Verify Android release behavior with and without `keystore.properties`.

Following these conventions keeps contributions predictable, reviewable, and compatible with both development and release builds.