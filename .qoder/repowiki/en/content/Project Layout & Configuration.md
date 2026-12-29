# Project Layout & Configuration

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [package.json](file://package.json)
- [App.tsx](file://App.tsx)
- [index.tsx](file://index.tsx)
- [types.ts](file://types.ts)
- [constants.tsx](file://constants.tsx)
- [units.ts](file://units.ts)
- [services/weather.ts](file://services/weather.ts)
- [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [components/MapView.tsx](file://components/MapView.tsx)
- [components/Settings.tsx](file://components/Settings.tsx)
- [components/ErrorBoundary.tsx](file://components/ErrorBoundary.tsx)
- [capacitor.config.ts](file://capacitor.config.ts)
- [vite.config.ts](file://vite.config.ts)
- [tsconfig.json](file://tsconfig.json)
- [index.css](file://index.css)
- [android/app/build.gradle](file://android/app/build.gradle)
- [android/app/src/main/AndroidManifest.xml](file://android/app/src/main/AndroidManifest.xml)
- [android/settings.gradle](file://android/settings.gradle)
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
Meteo is a small React-based weather dashboard packaged for Android with Capacitor. The project’s root files are intentionally minimal: Vite compiles TypeScript into `dist/`, and the Android wrapper loads that bundle through `capacitor.config.ts`. There is no client-side router. Instead, all screens are rendered from `App.tsx` by toggling state such as `showSettings`.

The application has three clear layers:
- Shared configuration and types at the root: `types.ts`, `constants.tsx`, and `units.ts`.
- UI components under `components/`.
- Network logic under `services/`.

View-level components never call the service layer directly; `App.tsx` fetches data and passes results down as props.

## Project Structure

The README documents this exact top-level shape:

```text
App.tsx                          search, fetch, state, screen switching
components/WeatherDashboard.tsx  current conditions, hourly strip, forecast cards, charts
components/MapView.tsx           OpenStreetMap iframe
components/Settings.tsx          preferences panel
components/ErrorBoundary.tsx     last-resort error screen with a reload button
constants.tsx                    WMO weather-code table, help texts, default settings
units.ts                         metric/imperial conversion and labels
services/weather.ts              Open-Meteo API calls (timeouts, abort signals)
types.ts                         Shared TypeScript interfaces
index.css                        Tailwind entry point and global styles
capacitor.config.ts              Android wrapper config
android/                         Capacitor Android project
```

| File or directory | Responsibility |
|---|---|
| [index.html](file://index.html) | Entry HTML document containing the `root` element where React mounts. |
| [index.tsx](file://index.tsx) | Mounts `<ErrorBoundary>` and `<App />` inside `React.StrictMode` and imports global styles. |
| [index.css](file://index.css) | Imports Tailwind, defines the dark variant, base font stack, body resets, and scrollbar styling. |
| [App.tsx](file://App.tsx) | Single-route orchestrator: debounced search, GPS usage, Open-Meteo fetching, `localStorage` persistence, conditional view rendering, and settings overlay switching through `showSettings`. |
| [types.ts](file://types.ts) | Shared `LocationData`, `WeatherData`, and `AppSettings` interfaces used across services, constants, and components. |
| [constants.tsx](file://constants.tsx) | WMO code interpretation table, per-metric `HELP_TEXTS`, and the exported `DEFAULT_SETTINGS` object consumed by `App.tsx` and `components/Settings.tsx`. |
| [units.ts](file://units.ts) | Metric and imperial label maps plus formatting functions for temperature, wind, precipitation, and snow depth. |
| [services/weather.ts](file://services/weather.ts) | Two HTTP exports: `fetchWeather` and `searchLocations`, both using timeouts and `AbortSignal`. |
| [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx) | Current temperature display, hourly timeline, daily charts, and toggleable technical metrics. |
| [components/MapView.tsx](file://components/MapView.tsx) | An inert OpenStreetMap iframe activated only when the user taps it. |
| [components/Settings.tsx](file://components/Settings.tsx) | Dark mode, unit system, visibility toggles, and visible-metric checkboxes driven by `setSettings`. |
| [components/ErrorBoundary.tsx](file://components/ErrorBoundary.tsx) | Class component fallback UI backed by `getDerivedStateFromError`, with a reload action. |
| [capacitor.config.ts](file://capacitor.config.ts) | Capacitor metadata: application ID, app name, and web asset directory `dist`. |
| [vite.config.ts](file://vite.config.ts) | Development server port and host, plus React and Tailwind plugins. |
| [tsconfig.json](file://tsconfig.json) | ES2022 target, `strict` mode, JSX transform, bundler module resolution, and type-only compilation. |
| [package.json](file://package.json) | Scripts for development, build, type checking, preview, and `npm run android:sync`. |
| [android/](file://android/) | Native Capacitor wrapper including manifest, Gradle build, resources, stub activities, and generated outputs. |
| [public/](file://public/) | Static assets served unchanged; icons and public URLs are resolved relative to this directory. |

### Directory-by-directory owner

| Directory | Owner | Single responsibility |
|---|---|---|
| `components/` | View components | Pure presentational React components receiving data and settings from `App.tsx`. They may import `types`, `constants`, and `units`, but not `services`. |
| `services/` | Networking | Only network requests, URL assembly, timeout wrapping, and abort handling. Dependencies flow downward to `types.ts`. |
| `android/` | Native platform output | Contains the Capacitor Android wrapper: `app/` with the manifest, Java launcher, resources, Gradle configuration, and generated build artifacts. It does not import TypeScript. |

There is no router package and no nested route configuration. `App.tsx` renders either the main weather interface or the settings panel by controlling visibility through local state.

**Section sources**
- [README.md:77-104](file://README.md#L77-L104)
- [package.json:1-37](file://package.json#L1-L37)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)
- [index.tsx:1-20](file://index.tsx#L1-L20)

## Core Components

### App.tsx as the single orchestrator
`App.tsx` owns the feature-flagged presentation state. Notably, it declares `const [showSettings, setShowSettings] = useState(false)` and persists settings through `meteo_settings`, while restoring the last selected location from `meteo_last_location`. The component imports shared types, default settings, and the weather service without importing routing logic because routing does not exist here.

Key concerns implemented in the same file include:
- Debounced geocoding input.
- Abort-controlled search and weather requests.
- Restoration and saving of `LocationData`.
- Toggling the `dark` class on the document root.
- Conditionally opening and closing the settings overlay.
- Error formatting and transient loading state.

### WeatherDashboard.tsx
The dashboard composes current conditions, an hourly scroll row, and Recharts-based daily visualization. It reads metric formatting from `units.ts`, WMO descriptions from `constants.tsx`, and `visibleMetrics` from its `AppSettings` prop. It conditionally shows the embedded map and raw-data sections based on settings rather than navigating elsewhere.

### MapView.tsx
The map is deliberately a lightweight `iframe` pointing at OpenStreetMap. A transparent overlay disables pointer events until the user confirms interaction, preserving normal page scrolling over the map area.

### Settings.tsx
The settings panel is purely declarative. It receives `settings` and `setSettings` from the parent and produces updated settings objects without touching `localStorage` or the network. That separation lets `App.tsx` handle persistence centrally.

### ErrorBoundary.tsx
This class component catches render-time exceptions in its subtree and offers a full-page fallback with a reload button. It is mounted above `App` in [index.tsx](file://index.tsx), making it the final safety net rather than per-view error handling.

**Section sources**
- [App.tsx:1-200](file://App.tsx#L1-L200)
- [components/WeatherDashboard.tsx:1-200](file://components/WeatherDashboard.tsx#L1-L200)
- [components/MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)
- [components/Settings.tsx:1-150](file://components/Settings.tsx#L1-L150)
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)

## Architecture Overview

Because there is no navigation library, the SPA behaves like a one-page dashboard whose routes are replaced by conditional rendering.

```mermaid
flowchart TD
    Index["index.tsx mounts React"] --> ErrorBoundary["ErrorBoundary wraps tree"]
    ErrorBoundary --> AppRoot["App.tsx"]
    AppRoot --> SearchState["Query and search state"]
    AppRoot --> LocationState["Selected location and last location"]
    AppRoot --> SettingsState["showSettings and AppSettings"]
    SettingsState --> SettingsPanel["components/Settings.tsx"]
    AppRoot --> MainView["WeatherDashboard"]
    MainView --> UnitFormatting["units.ts"]
    MainView --> WeatherDescriptions["constants.tsx"]
    MainView --> EmbeddedMap["components/MapView.tsx"]
    AppRoot --> WeatherService["services/weather.ts"]
    WeatherService --> Types["types.ts"]
    Constants["constants.tsx"] --> Types["types.ts"]
    Units["units.ts"] --> Types["types.ts"]
```

The dependency direction is strictly downward:
- `services/weather.ts` → `types.ts`.
- `components/*` → `types.ts`, `constants.tsx`, `units.ts`.
- `App.tsx` → `services/`, `components/`, `types.ts`, `constants.tsx`.

There is no cycle: services never import components, and views do not call `services/weather.ts` directly.

```mermaid
graph TB
    subgraph "Orchestrator"
        App["App.tsx"]
    end

    subgraph "View layer"
        Dashboard["components/WeatherDashboard.tsx"]
        MapComponent["components/MapView.tsx"]
        SettingsComponent["components/Settings.tsx"]
        ErrorBoundaryComponent["components/ErrorBoundary.tsx"]
    end

    subgraph "Network layer"
        WeatherService["services/weather.ts"]
    end

    subgraph "Shared layer"
        TypesFile["types.ts"]
        ConstantsFile["constants.tsx"]
        UnitsFile["units.ts"]
    end

    App --> Dashboard
    App --> SettingsComponent
    Dashboard --> MapComponent
    App --> WeatherService
    Dashboard --> UnitsFile
    Dashboard --> ConstantsFile
    SettingsComponent --> TypesFile
    WeatherService --> TypesFile
    ConstantsFile --> TypesFile
    UnitsFile --> TypesFile
```

**Diagram sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)
- [App.tsx:1-200](file://App.tsx#L1-L200)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [components/WeatherDashboard.tsx:1-100](file://components/WeatherDashboard.tsx#L1-L100)
- [components/MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)
- [components/Settings.tsx:1-150](file://components/Settings.tsx#L1-L150)
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [units.ts:1-27](file://units.ts#L1-L27)

## Detailed Component Analysis

### Screen selection inside App.tsx

Instead of routing, the application uses boolean flags to switch panels. The `showSettings` flag controls whether the settings panel overlays the weather dashboard. The same principle governs visibility of chart rows, map previews, and raw JSON inside `components/WeatherDashboard.tsx`. This makes the app a single-route SPA controlled by state rather than URL fragments.

```mermaid
stateDiagram-v2
    [*] --> MainView
    MainView --> MainView : Search updates selectedLocation
    MainView --> SettingsOverlay : showSettings becomes true
    SettingsOverlay --> MainView : showSettings becomes false
```

[No sources needed since this diagram describes the general flag-driven screen-selection pattern rather than a specific implementation detail.]

### Feature-toggled conditional rendering

```mermaid
flowchart TD
    Start["User interacts with dashboard"] --> CheckMetric["Check visibleMetrics and settings.flags"]
    CheckMetric --> ToggleMetric{"Metric or module enabled?"}
    ToggleMetric -->|Yes| RenderBlock["Render corresponding chart, map, or text block"]
    ToggleMetric -->|No| SkipBlock["Omit DOM branch"]
    RenderBlock --> End["Paint frame"]
    SkipBlock --> End
```

[No sources needed since this diagram expresses a general rendering contract.]

### Service orchestration flow

The request lifecycle begins in `App.tsx`, which supplies an `AbortSignal` produced from `useState`-driven effects. `services/weather.ts` then creates its own controller, attaches the passed signal, enforces a 15-second timeout, validates non-OK responses, and returns typed promises conforming to `WeatherData` and `LocationData`.

```mermaid
sequenceDiagram
    participant User as "User"
    participant App as "App.tsx"
    participant WeatherService as "services/weather.ts"
    participant OpenMeteo as "Open-Meteo HTTP endpoints"
    participant Storage as "localStorage"

    User->>App: "Type place or tap location button"
    App->>App: "Debounce and create AbortController"
    App->>WeatherService: "searchLocations(name, signal)"
    WeatherService->>OpenMeteo: "GET /v1/search"
    OpenMeteo-->>WeatherService: "Search results"
    WeatherService-->>App: "LocationData[]"
    User->>App: "Select location"
    App->>Storage: "Save last location"
    App->>WeatherService: "fetchWeather(lat, lon, days, signal)"
    WeatherService->>OpenMeteo: "GET /v1/forecast"
    OpenMeteo-->>WeatherService: "WeatherData"
    WeatherService-->>App: "Resolved result"
    App->>App: "Update weatherData and loading/error"
    App-->>Components: "Render dashboard with fetched data"
```

**Diagram sources**
- [App.tsx:1-200](file://App.tsx#L1-L200)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)

### Capacitor and Android synchronization

`capacitor.config.ts` points Capacitor at `dist`. The build pipeline is declared in [package.json](file://package.json):

| Script | Behavior |
|---|---|
| `dev` | Starts Vite with port `3000` and host `0.0.0.0`. |
| `build` | Runs `tsc --noEmit` before building `dist/`. |
| `typecheck` | Type-checks without emitting JavaScript. |
| `preview` | Serves the production `dist/` bundle locally. |
| `android:sync` | Builds first, then runs `cap sync android`. |
| `android:open` | Opens the Android workspace. |

Running `npm run android:sync` therefore performs two distinct steps:
1. Vite writes compiled assets to `dist/`.
2. `cap sync android` copies those assets into the native project, producing `android/app/src/main/assets/www/`.

The Android Gradle configuration under `android/app/build.gradle` references Capacitor as a project dependency, applies `capacitor.build.gradle`, and configures optional release signing via `keystore.properties`. The application manifest declares `MainActivity` as the launcher activity, adds the internet permission, and registers fine and coarse location permissions required by geolocation.

```mermaid
flowchart LR
    Sources["src/*.tsx and *.ts"] --> ViteBuild["Vite build"]
    ViteBuild --> DistDir["dist/"]
    DistDir --> CapSync["cap sync android"]
    CapSync --> AssetsWww["android/app/src/main/assets/www/"]
    AssetsWww --> Gradle["Gradle assembleDebug or assembleRelease"]
    Gradle --> ApkOrBundle["APK or Android App Bundle"]
```

**Diagram sources**
- [package.json:5-12](file://package.json#L5-L12)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)
- [android/app/src/main/AndroidManifest.xml:1-44](file://android/app/src/main/AndroidManifest.xml#L1-L44)
- [android/settings.gradle:1-5](file://android/settings.gradle#L1-L5)

**Section sources**
- [App.tsx:1-200](file://App.tsx#L1-L200)
- [package.json:1-37](file://package.json#L1-L37)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)
- [android/app/src/main/AndroidManifest.xml:1-44](file://android/app/src/main/AndroidManifest.xml#L1-L44)

## Dependency Analysis

The following matrix shows which modules depend on each shared file. Note that only `services/weather.ts`, view components, and `App.tsx` participate in the upward direction, and nothing imports across the horizontal boundaries between components and services.

| Producer | Consumers | Direction |
|---|---|---|
| `types.ts` | `services/weather.ts`, `components/WeatherDashboard.tsx`, `components/Settings.tsx`, `App.tsx` | Downward leaf |
| `constants.tsx` | `components/WeatherDashboard.tsx`, `App.tsx` | Downward leaf except default-settings consumption |
| `units.ts` | `components/WeatherDashboard.tsx` | Downward leaf |
| `services/weather.ts` | `App.tsx` | View-to-service boundary |
| `components/ErrorBoundary.tsx` | `index.tsx` | Mounted once at boot |

```mermaid
graph LR
    Types["types.ts"] --> WeatherService["services/weather.ts"]
    Types --> Dashboard["components/WeatherDashboard.tsx"]
    Types --> Settings["components/Settings.tsx"]
    Types --> App["App.tsx"]
    Constants["constants.tsx"] --> Dashboard
    Constants --> App
    Units["units.ts"] --> Dashboard
    WeatherService --> App
    ErrorBoundary["components/ErrorBoundary.tsx"] --> Index["index.tsx"]
```

**Diagram sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [units.ts:1-27](file://units.ts#L1-L27)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [components/WeatherDashboard.tsx:1-100](file://components/WeatherDashboard.tsx#L1-L100)
- [components/Settings.tsx:1-150](file://components/Settings.tsx#L1-L150)
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)
- [index.tsx:1-20](file://index.tsx#L1-L20)

The architecture satisfies acyclic ownership because:
1. Services use only `types.ts`.
2. Components use only shared configuration types and constants plus their sibling view components.
3. `App.tsx` is the only place wiring services into the component tree.
4. `index.tsx` mounts the tree exactly once, above the error boundary.

## Performance Considerations

- Debouncing location searches prevents excessive geocoding requests during typing.
- Every network call accepts an `AbortSignal`, so stale searches and rapid location changes cancel prior requests cleanly.
- `components/WeatherDashboard.tsx` computes derived arrays with `useMemo` to avoid recomputing transformed series on unrelated re-renders.
- Hourly indices use direct string comparison against timestamps, avoiding repeated date creation for fast lookup.
- The map remains inert until explicitly activated, avoiding unnecessary painting of cross-origin content until interaction is confirmed.
- Build validation runs TypeScript first, catching unused variables and strict-mode errors before generating assets.

## Troubleshooting Guide

Common layout or build-related issues and where to inspect them:

| Symptom | Where to look | Reason |
|---|---|---|
| React cannot mount | [index.tsx](file://index.tsx) | Throws if the `root` element is absent. |
| No settings appear after launch | `App.tsx` local storage helpers | Fallback returns `DEFAULT_SETTINGS` from `constants.tsx`. |
| Weather data stops updating after quick searches | `App.tsx` effects and `services/weather.ts` | New requests replace previous `AbortSignal`; aborted handlers ignore cancellation errors. |
| Geolocation fails on Android | [App.tsx](file://App.tsx) and [AndroidManifest.xml](file://android/app/src/main/AndroidManifest.xml) | The app requires `ACCESS_FINE_LOCATION` and `ACCESS_COARSE_LOCATION`; Android prompts on first use. |
| Capacitor reports missing web assets | `capacitor.config.ts` and `dist/` | `webDir` must match the actual Vite output directory. |
| Android build signs unexpectedly | [android/app/build.gradle](file://android/app/build.gradle) | Release signing depends on `keystore.properties`; without it, `assembleRelease` remains unsigned. |
| Type errors prevent builds | [tsconfig.json](file://tsconfig.json) and `npm run typecheck` | Strict mode rejects unused locals and parameters. |

A failed network request sets `error` rather than crashing the view tree. For crashes that escape components, `ErrorBoundary.tsx` presents a recovery UI with a reload action.

**Section sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)
- [App.tsx:1-200](file://App.tsx#L1-L200)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)
- [android/app/src/main/AndroidManifest.xml:1-44](file://android/app/src/main/AndroidManifest.xml#L1-L44)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)

## Conclusion
Meteo follows a compact, unidirectional layout. A single orchestrator component replaces a router by toggling UI state, while services remain pure network accessors and components remain pure presentational consumers. Shared contracts live under `types.ts`, `constants.tsx`, and `units.ts`, and every layer depends downward on them. Capacitor bridges the built `dist/` folder to the sibling `android/` wrapper, producing installable Android outputs without introducing any reverse dependencies between native code and the TypeScript source tree.