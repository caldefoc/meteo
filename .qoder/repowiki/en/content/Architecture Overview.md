# Architecture Overview

<cite>
**Referenced Files in This Document**
- [index.tsx](file://index.tsx)
- [App.tsx](file://App.tsx)
- [services/weather.ts](file://services/weather.ts)
- [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [components/Settings.tsx](file://components/Settings.tsx)
- [components/MapView.tsx](file://components/MapView.tsx)
- [components/ErrorBoundary.tsx](file://components/ErrorBoundary.tsx)
- [types.ts](file://types.ts)
- [units.ts](file://units.ts)
- [constants.tsx](file://constants.tsx)
- [package.json](file://package.json)
- [README.md](file://README.md)
</cite>

## Table of Contents
1. Introduction
2. Project Structure
3. Core Components
4. Architecture Overview
5. Detailed Component Analysis
6. Dependency Analysis
7. Performance Considerations
8. Troubleshooting Guide
9. Conclusion
10. Appendices

## Introduction
Meteo is a React weather dashboard packaged for Android through Capacitor. It reads current conditions and multi-day forecasts from Open-Meteo, supports city search and GPS-based selection, renders hourly and daily charts, embeds an OpenStreetMap iframe, and persists user preferences locally. The project is organized as four logical layers with a strict separation between orchestration, data access, presentation, and shared types:

- **Entry**: `index.tsx` mounts the React tree under `ReactDOM.createRoot` and wraps `<App />` in the class-based `ErrorBoundary`.
- **Orchestrator**: `App.tsx` owns application-wide state (selected location, settings, loading, errors, search results), drives debounced search, fetches weather, and composes screens.
- **Data/services**: `services/weather.ts` is the singleton HTTP client that calls Open-Meteo endpoints, enforces timeouts, and propagates abort signals.
- **Presentation**: `components/*` contains pure display components with local child state only where appropriate, receiving data and settings through props.

The documentation explains the layered model, component composition, data contract, error handling, persistence strategy, and architectural constraints, including the implications of hoisted parent state.

[No sources needed since this section summarizes without analyzing specific files]

## Project Structure
The repository separates concerns by feature directory and layer:

- Entry point and bootstrap are at the repository root (`index.tsx`).
- Root orchestrator lives in `App.tsx`.
- Data access is isolated in `services/weather.ts`.
- Presentational components live in `components/`.
- Shared contracts and pure formatting utilities live at the root (`types.ts`, `units.ts`, `constants.tsx`).

```mermaid
graph TB
    Index["index.tsx<br/>Mount root and ErrorBoundary"] --> App["App.tsx<br/>State, search, fetch, screens"]
    App --> WeatherDashboard["components/WeatherDashboard.tsx"]
    App --> Settings["components/Settings.tsx"]
    WeatherDashboard --> MapView["components/MapView.tsx"]
    WeatherDashboard --> Units["units.ts"]
    WeatherDashboard --> Constants["constants.tsx"]
    WeatherDashboard --> Types["types.ts"]
    Settings --> Types
    App --> WeatherService["services/weather.ts"]
    WeatherService --> Types
    WeatherService --> Remote["Open-Meteo Forecast and Search APIs"]
```

**Diagram sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)
- [App.tsx:1-20](file://App.tsx#L1-L20)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [components/WeatherDashboard.tsx:1-30](file://components/WeatherDashboard.tsx#L1-L30)
- [components/Settings.tsx:1-15](file://components/Settings.tsx#L1-L15)
- [components/MapView.tsx:1-10](file://components/MapView.tsx#L1-L10)
- [types.ts:1-20](file://types.ts#L1-L20)
- [constants.tsx:1-10](file://constants.tsx#L1-L10)

**Section sources**
- [README.md:1-50](file://README.md#L1-L50)
- [package.json:1-37](file://package.json#L1-L37)

## Core Components
| Layer | Responsibility | Key Modules |
|---|---|---|
| Entry | Bootstrap React DOM root, wrap app in error boundary | [index.tsx:1-20](file://index.tsx#L1-L20) |
| Orchestrator | Hold global app state, drive search, handle location permission, request weather, persist settings | [App.tsx:1-200](file://App.tsx#L1-L200) |
| Data | Build URLs, enforce timeout, propagate `AbortSignal`, return typed promises | [services/weather.ts:1-88](file://services/weather.ts#L1-L88) |
| Presentation | Render dashboard, chart rows, map embed, settings UI | [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx), [components/Settings.tsx](file://components/Settings.tsx), [components/MapView.tsx](file://components/MapView.tsx) |
| Contracts and Conversion | Typed interfaces for remote payload and settings; unit conversion and labels | [types.ts](file://types.ts), [units.ts](file://units.ts) |
| Presentation Data | WMO interpretation mapping, help tooltips, default settings | [constants.tsx](file://constants.tsx) |
| Recovery | Class-based fallback screen for unhandled React errors | [components/ErrorBoundary.tsx](file://components/ErrorBoundary.tsx) |

**Section sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)
- [App.tsx:1-200](file://App.tsx#L1-L200)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [components/WeatherDashboard.tsx:1-365](file://components/WeatherDashboard.tsx#L1-L365)
- [components/Settings.tsx:1-150](file://components/Settings.tsx#L1-L150)
- [components/MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)
- [types.ts:1-84](file://types.ts#L1-L84)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)

## Architecture Overview
The architecture follows conventional React layering:

- `index.tsx` creates the render root and injects `<ErrorBoundary><App /></ErrorBoundary>`.
- `App.tsx` acts as the single orchestrator for the visible workflow: query → search debounce → location selection → weather fetch → UI rendering through `WeatherDashboard` and `Settings`.
- `services/weather.ts` centralizes all external I/O using module-level constants and functions exported for import. Every request passes through a generic JSON parser that attaches timing control and abort behavior.
- Components remain primarily presentational. State required by a single screen remains inside that screen when it makes sense; global navigation and cross-screen concerns live in `App.tsx`.

```mermaid
graph LR
    IndexNode["index.tsx"] --> Tree["React tree<br/>ErrorBoundary → App"]
    Tree --> Orchestrator["App.tsx"]
    Orchestrator --> Dashboard["components/WeatherDashboard.tsx"]
    Orchestrator --> SettingsComp["components/Settings.tsx"]
    Dashboard --> MapNode["components/MapView.tsx"]
    Dashboard --> Utils["units.ts"]
    Dashboard --> Interpretation["constants.tsx"]
    Orchestrator --> Service["services/weather.ts"]
    Service --> TypesNode["types.ts"]
    Service --> RemoteAPI["Open-Meteo REST"]
```

**Diagram sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)
- [App.tsx:1-40](file://App.tsx#L1-L40)
- [components/WeatherDashboard.tsx:1-15](file://components/WeatherDashboard.tsx#L1-L15)
- [components/Settings.tsx:1-10](file://components/Settings.tsx#L1-L10)
- [components/MapView.tsx:1-10](file://components/MapView.tsx#L1-L10)
- [services/weather.ts:1-12](file://services/weather.ts#L1-L12)
- [types.ts:1-20](file://types.ts#L1-L20)

## Detailed Component Analysis

### Entry and Root Mounting
The entry file locates the container element, throws immediately if it is missing, creates a React 19 root via `createRoot`, and mounts the tree inside `StrictMode` and `ErrorBoundary`. Errors occurring during component construction or initial render bubble into the boundary rather than leaving an empty page.

```mermaid
sequenceDiagram
    participant Browser as "Browser"
    participant Entry as "index.tsx"
    participant Root as "React 19 Root"
    participant Boundary as "ErrorBoundary.tsx"
    participant AppComp as "App.tsx"

    Browser->>Entry: "Load index.tsx"
    Entry->>Browser: "Find root element"
    Entry->>Root: "Create root"
    Root->>Boundary: "Render wrapper"
    Boundary->>AppComp: "Render App"
    AppComp-->>Boundary: "Mounted tree"
    Note over Boundary: "Catch synchronous and lifecycle exceptions"
```

**Diagram sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)
- [App.tsx:1-20](file://App.tsx#L1-L20)

**Section sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)

### Orchestrator: App.tsx
`App.tsx` implements the application’s primary responsibilities:

1. Loads persisted settings and last location from `localStorage` with validation defaults.
2. Debounces search input to reduce network load and avoids stale responses by passing an `AbortController`.
3. Fetches weather when the selected location changes, including when the forecast day count changes.
4. Persists updated settings automatically.
5. Toggles dark mode by adding or removing a class on `document.documentElement`.
6. Delegates map interaction to `MapView`, metric formatting to `units.ts`, and interpretation to `constants.tsx`.
7. Drives the `WeatherDashboard` and `Settings` panels through props.

The orchestrator does not implement formatting itself. Formatting stays in `units.ts`; WMO code interpretation stays in `constants.tsx`; structural layout and data binding stay in `components/WeatherDashboard.tsx`.

```mermaid
flowchart TD
    Start(["User Input"]) --> Query{"Query length ≥ 2?"}
    Query -->|No| ClearSearch["Clear results"]
    Query -->|Yes| Debounce["Wait SEARCH_DEBOUNCE_MS"]
    Debounce --> AbortNew["Abort previous search signal"]
    AbortNew --> SearchCall["searchLocations(signal)"]
    SearchCall --> Results["setSearchResults(data)"]

    SelectLoc["Select Location"] --> SaveLast["Persist last location"]
    SaveLast --> FetchWeather["fetchWeather(latitude, longitude, days, signal)"]
    FetchWeather --> SetData["setWeatherData(response)"]
    SetData --> RenderDashboard["Render WeatherDashboard"]
    FetchWeather --> Failed{"Fetch failed?"}
    Failed -->|Yes| ShowError["setError(message), clear data"]
```

**Diagram sources**
- [App.tsx:1-150](file://App.tsx#L1-L150)

**Section sources**
- [App.tsx:1-200](file://App.tsx#L1-L200)

### Data Service and Two-Layer Type Model
`services/weather.ts` is a thin but precise adapter over Open-Meteo REST. Its important design elements include:

- Endpoint base URLs and field lists are constants at the top of the module.
- `getJson<T>` creates its own internal controller so that both a propagated `signal` and a hardcoded `REQUEST_TIMEOUT_MS` deadline can cancel work. The timer throws a dedicated timeout message; otherwise original errors are rethrown.
- `fetchWeather` builds a URL query string for current, hourly, and daily fields and returns `Promise<WeatherData>`.
- `searchLocations` returns `LocationData[]` after extracting the optional `results` array safely.

At the same time, `types.ts` defines a typed model describing the exact shape consumed by the application. The distinction matters because the service layer converts raw JSON into typed values while presentation consumes those types. The generic `T` argument allows reuse across different endpoint responses while preserving type safety.

```mermaid
classDiagram
    class WeatherData {
        +latitude number
        +longitude number
        +current object
        +hourly object
        +daily object
    }

    class LocationData {
        +number id
        +string name
        +number latitude
        +number longitude
        +string country
        +string admin1
    }

    class WeatherService {
        +fetchWeather(latitude, longitude, days, signal) Promise~WeatherData~
        +searchLocations(name, signal) Promise~LocationData[]~
        -getJson~T~(url, signal) Promise~T~
    }

    class Units {
        +unitLabels(units) UnitLabels
        +formatTemp(celsius, units) number
        +formatWind(kmh, units) number
        +formatPrecip(mm, units) number
        +formatSnowDepth(meters, units) number
    }

    WeatherService --> WeatherData : "returns typed response"
    WeatherService --> LocationData : "search result"
    Units --> AppSettings : "reads units configuration"
```

**Diagram sources**
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [types.ts:1-84](file://types.ts#L1-L84)
- [units.ts:1-27](file://units.ts#L1-L27)

Why return `Promise<WeatherData>` instead of a plain object? TypeScript cannot infer runtime JSON shape from `fetch`. The explicit return type documents the boundary between network bytes and application data. By making `getJson<T>` generic, the service can also parse search results with a narrower interface such as `{ results?: LocationData[] }`. Only `fetchWeather` commits to the full `WeatherData` contract; callers receive their narrowed shape directly.

**Section sources**
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [types.ts:1-84](file://types.ts#L1-L84)

### Presentation Composition
`WeatherDashboard` receives `WeatherData` and `AppSettings`, computes derived metrics, formats values through `units.ts`, and interprets WMO codes through `constants.tsx`. Child-specific interactive state, such as tooltip visibility, remains inside the component. `MapView` holds its own `interactive` state because it controls overlay and event propagation. `Settings` holds no persistent state; it mutates settings passed down as props.

```mermaid
graph TB
    AppNode["App.tsx"] --> DashboardNode["WeatherDashboard.tsx"]
    DashboardNode --> MapNode["MapView.tsx"]
    DashboardNode --> UnitsNode["units.ts"]
    DashboardNode --> ConstNode["constants.tsx"]
    DashboardNode --> TypesNode["types.ts"]
    AppNode --> SettingsNode["Settings.tsx"]
    SettingsNode --> TypesNode
```

**Diagram sources**
- [App.tsx:1-20](file://App.tsx#L1-L20)
- [components/WeatherDashboard.tsx:1-20](file://components/WeatherDashboard.tsx#L1-L20)
- [components/Settings.tsx:1-10](file://components/Settings.tsx#L1-L10)
- [components/MapView.tsx:1-10](file://components/MapView.tsx#L1-L10)
- [types.ts:1-10](file://types.ts#L1-L10)

**Section sources**
- [components/WeatherDashboard.tsx:1-365](file://components/WeatherDashboard.tsx#L1-L365)
- [components/Settings.tsx:1-150](file://components/Settings.tsx#L1-L150)
- [components/MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [types.ts:1-84](file://types.ts#L1-L84)

### Error Boundary Behavior
`ErrorBoundary` is implemented as a React class component because it needs `getDerivedStateFromError` and `componentDidCatch`. On failure it replaces the rendered children with a recovery UI offering a reload button. Because it wraps `<App />`, mount-time failures and unexpected exceptions during rendering do not crash silently.

```mermaid
stateDiagram-v2
    [*] --> Healthy
    Healthy --> Recovering : "Component exception caught"
    Recovering --> Healthy : "User clicks Reload"
    Healthy --> Healthy : "Normal operation"
```

**Diagram sources**
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)

**Section sources**
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)

## Dependency Analysis
The dependency graph shows intentional isolation of I/O through `services/weather.ts`. Presentation components never call `fetch` directly. Shared interfaces flow downward through props and imported modules.

```mermaid
graph LR
    Index["index.tsx"] --> App["App.tsx"]
    App --> Dashboard["components/WeatherDashboard.tsx"]
    App --> SettingsC["components/Settings.tsx"]
    Dashboard --> Map["components/MapView.tsx"]
    Dashboard --> UnitsMod["units.ts"]
    Dashboard --> ConstMod["constants.tsx"]
    App --> Service["services/weather.ts"]
    Service --> TypesMod["types.ts"]
    Dashboard --> TypesMod
    SettingsC --> TypesMod
```

**Diagram sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)
- [App.tsx:1-20](file://App.tsx#L1-L20)
- [components/WeatherDashboard.tsx:1-20](file://components/WeatherDashboard.tsx#L1-L20)
- [components/Settings.tsx:1-10](file://components/Settings.tsx#L1-L10)
- [components/MapView.tsx:1-10](file://components/MapView.tsx#L1-L10)
- [services/weather.ts:1-12](file://services/weather.ts#L1-L12)
- [types.ts:1-10](file://types.ts#L1-L10)

**Section sources**
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [types.ts:1-84](file://types.ts#L1-L84)

## Performance Considerations
- **Debounced search**: Typing triggers one search after `SEARCH_DEBOUNCE_MS`, reducing unnecessary API calls and CPU work during rapid input.
- **Abort-on-replace**: Both search and weather fetch use `AbortController`. Cancelled requests do not update state or report errors, preventing memory leaks and race conditions caused by slow responses arriving after a newer selection.
- **Timeout protection**: `getJson` enforces `REQUEST_TIMEOUT_MS` even if the browser does not cancel the request quickly. Timeout errors are distinct from network and HTTP errors.
- **Local storage validation**: Settings and location loaders reject malformed objects and restore safe defaults, avoiding render-time crashes caused by corrupted storage.
- **Immutability for settings updates**: `Settings` uses functional state updates and shallow merge to keep derived properties correct while updating only changed fields.
- **Memoized preparation**: `WeatherDashboard` derives daily and hourly series once per relevant dependency set, avoiding repeated format and slice operations.
- **Dark-mode side effect scope**: The `documentElement` class toggle happens only when `settings.darkMode` changes.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and how the code handles them:

| Symptom | Cause | Evidence | Mitigation |
|---|---|---|---|
| Empty screen after refresh | Unhandled React exception | [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51) | Use reload from the recovery UI |
| “Connection failed” after search or view change | Network failure or rejected `AbortSignal` | [App.tsx:100-150](file://App.tsx#L100-L150) | Inspect network connectivity; ignore aborted errors |
| Stale search results shown | Response arrived after selection changed | [services/weather.ts:1-88](file://services/weather.ts#L1-L88) | Keep passing the current controller signal |
| Request never completes | No server response | [services/weather.ts:1-40](file://services/weather.ts#L1-L40) | Timeout throws after `REQUEST_TIMEOUT_MS` |
| Settings reset after browser clear | Missing key falls back to defaults | [App.tsx:15-55](file://App.tsx#L15-L55) | Restore settings before first interaction |
| Map blocks page scroll | Cross-origin iframe intercepts gestures | [components/MapView.tsx:1-57](file://components/MapView.tsx#L1-L57) | Tap overlay to interact, then tap Done |
| Dark mode not applied | Effect runs on mount and setting change | [App.tsx:80-105](file://App.tsx#L80-L105) | Toggle dark mode once after settings load |

Cross-cutting reliability behaviors are intentionally simple:

- **Network timeouts**: Controlled in `getJson`. Requests older than the configured limit throw a distinct error message.
- **AbortSignal propagation**: Every exported service function accepts an optional signal and passes it to `getJson`, which forwards it to the underlying `fetch`.
- **Local-storage schema drift protection**: Loaders verify that values are non-null objects and add missing fields through partial merge. Invalid strings or unexpected types fall back to `DEFAULT_SETTINGS`.
- **Dark mode toggling**: A `useEffect` synchronizes `settings.darkMode` with a CSS class on `document.documentElement`, giving Tailwind’s `dark:` variants consistent behavior.

**Section sources**
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [App.tsx:15-160](file://App.tsx#L15-L160)
- [components/MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)

## Conclusion
Meteo uses a small, deliberate React architecture centered around one orchestrating component, one I/O layer, one shared type model, and focused presentation components. The design favors simplicity over abstraction: there is no Redux, Zustand, or custom context store, and no caching layer. All data flow passes through props, making each component’s inputs explicit and testable in principle.

The strongest patterns are:

- Singleton service module centralizing HTTP, timeouts, and abort behavior.
- Two-layer model separating remote JSON from typed domain interfaces.
- Pure formatting and interpretation separated from UI.
- Partial-merge persistence protecting against corrupted or missing keys.
- Abort-on-replace handling fast search and changing locations.

Scalability costs exist mainly in `App.tsx`, where every cross-screen concern is hoisted as prop-driven state. As new features like saved locations, history, themes, or language options grow, that file will need more explicit state management. However, keeping the data service and types stable preserves the clean interface between layers, so future state refactoring can be introduced without rewriting I/O or presentation logic.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Constraints and Rationale
| Constraint | Current Implementation | Architectural Reasoning | Scalability Implication |
|---|---|---|---|
| One location at a time | `selectedLocation` plus last-location key | Keeps the mental model simple | Add list/history as separate data models if needed |
| No cache or offline behavior | Direct network call per view | Predictable, always current | Introduce local cache or background sync when readiness improves |
| No store abstraction | Props drill from `App.tsx` | Minimal dependencies for proof-of-concept | Refactor toward explicit reducers, context provider, or lightweight store if cross-screen coordination grows |
| Abandon stale requests | AbortController per search and fetch | Prevents race updates | Reuse signal factory if request patterns expand |
| Local-storage schema drift tolerance | Validation plus partial merge | Survives missing or incomplete stored keys | Track versioned schemas explicitly as settings grow |

**Section sources**
- [README.md:50-105](file://README.md#L50-L105)
- [App.tsx:15-200](file://App.tsx#L15-L200)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)