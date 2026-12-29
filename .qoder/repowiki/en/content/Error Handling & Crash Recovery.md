# Error Handling & Crash Recovery

<cite>
**Referenced Files in This Document**
- [index.tsx](file://index.tsx)
- [App.tsx](file://App.tsx)
- [components/ErrorBoundary.tsx](file://components/ErrorBoundary.tsx)
- [services/weather.ts](file://services/weather.ts)
- [types.ts](file://types.ts)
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
This document explains how the Meteo app handles errors and recovers from crashes. It focuses on three cooperating mechanisms:

- A class-based `ErrorBoundary` component that uses React's static lifecycle methods to capture render-phase exceptions (which `try/catch` cannot see), log them, and present a friendly crash screen with a reload button.
- The `App` component, which surfaces user-facing network and permission errors for recoverable failures — including a generic "Connection failed…" wrapper and a specific "Location access denied or unavailable…" message.
- An `errorMessage(error, fallback)` coercion helper that distinguishes proper `Error` instances from plain values so messages are meaningful.

The guide also clarifies the difference between recoverable errors (handled inline with retry/feedback) and unrecoverable ones (caught by the boundary), and provides practical guidance on where to place new error boundaries as the application grows.

## Project Structure
Error handling spans only a handful of files at the root and under `components` and `services`:

- `index.tsx` is the single entry point that renders the app inside an `<ErrorBoundary>` guard.
- `App.tsx` owns state-driven UI states: empty, loading, error, and data display.
- `components/ErrorBoundary.tsx` implements the class-based boundary.
- `services/weather.ts` throws structured errors for timeouts, HTTP failures, and aborts.
- `types.ts` defines the shape of location, weather, and settings data used throughout.

```mermaid
graph TB
    Entry["index.tsx<br/>React.createRoot + render"] --> Boundary["components/ErrorBoundary.tsx<br/>class ErrorBoundary"]
    Boundary --> AppComp["App.tsx<br/>main UI surface"]
    AppComp --> WeatherSvc["services/weather.ts<br/>fetchWeather / searchLocations"]
    AppComp --> Types["types.ts<br/>LocationData, WeatherData, AppSettings"]
```

**Diagram sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)
- [App.tsx:1-30](file://App.tsx#L1-L30)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [types.ts:1-84](file://types.ts#L1-L84)

**Section sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)
- [App.tsx:1-30](file://App.tsx#L1-L30)
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)

## Core Components
The following components and functions are central to error handling in this project.

| Component / Function | File | Responsibility |
| --- | --- | --- |
| `ErrorBoundary` | `components/ErrorBoundary.tsx` | Captures render-phase errors via `getDerivedStateFromError`, logs details via `componentDidCatch`, and renders a friendly crash screen with a reload button. |
| `errorMessage` | `App.tsx` | Coerces `error` arguments into user-readable strings; falls back to `fallback` when the argument is not an `Error` instance. |
| `App` component state machine | `App.tsx` | Renders empty/loading/error/data states; sets a readable `error` string for network failures and shows a "Try Again" button. |
| `useCurrentLocation` | `App.tsx` | Wraps Capacitor geolocation and presents a user-friendly message when GPS access is denied. |
| `fetchWeather` / `searchLocations` | `services/weather.ts` | Throw `Error` objects for timeouts, non-OK responses, and propagation of original errors. |

**Section sources**
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)
- [App.tsx:1-330](file://App.tsx#L1-L330)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)

## Architecture Overview
At boot, `index.tsx` creates the root and mounts `<App />` inside `ErrorBoundary`. All rendering below `ErrorBoundary` is therefore guarded. If any descendant throws during rendering, React calls the boundary hooks instead of crashing the whole page.

Network-layer errors are thrown as real `Error` objects. The `App` component catches those promises, converts them into a human-friendly message using `errorMessage(...)`, and displays it in the Error State region of the UI. Users can retry through the visible controls.

```mermaid
sequenceDiagram
    participant Boot as "index.tsx"
    participant EB as "ErrorBoundary"
    participant App as "App.tsx"
    participant Svc as "services/weather.ts"

    Boot->>EB: render(<App />)
    EB->>App: render children
    App->>Svc: fetchWeather(latitude, longitude, days, signal)
    Svc-->>App: Promise.resolve(WeatherData) or rejects with Error
    App->>App: catch(err) -> setError(errorMessage(err, 'Connection failed...') ...)
    Note over App: Displays "Retrieval Failed" with "Try Again" button
    Alt: Render-phase exception occurs below EB
        App->>EB: getDerivedStateFromError(error)
        EB->>EB: state.error = error
        EB-->>Boot: render crash screen + Reload button
        EB->>EB: componentDidCatch(error, info.componentStack)
    end
```

**Diagram sources**
- [index.tsx:12-20](file://index.tsx#L12-L20)
- [components/ErrorBoundary.tsx:10-50](file://components/ErrorBoundary.tsx#L10-L50)
- [App.tsx:88-135](file://App.tsx#L88-L135)
- [services/weather.ts:44-88](file://services/weather.ts#L44-L88)

## Detailed Component Analysis

### ErrorBoundary Class
`ErrorBoundary` is a classic React class component that intercepts render-time errors and converts them into a graceful UI.

- **Capture**: The static `getDerivedStateFromError` receives the thrown value during the render phase and returns a new state containing the error. Because this runs during rendering, it can catch bugs in child components' render logic that a `try/catch` block could never observe.
- **Telemetry**: `componentDidCatch` receives both the error object and a `React.ErrorInfo` object whose `componentStack` property names every React component in the stack, which is invaluable for diagnosing the exact failing subtree. It logs to `console.error`.
- **Fallback UI**: When `this.state.error` is truthy, the component renders a full-screen card with an icon, an explanatory sentence that reassuringly notes settings survive a reload, and a **Reload** button whose `onClick` calls `window.location.reload()`. Reloading re-invokes the bootstrap code in `index.tsx`, giving the app a clean mount again.
- **Normal path**: When no error has occurred, the component simply renders `this.props.children` — meaning all normal application content is unaffected until something fails.

```mermaid
classDiagram
    class ErrorBoundary {
        -state : { error : Error|null }
        +static getDerivedStateFromError(error) State
        +componentDidCatch(error, info) void
        +render() ReactNode
    }
    class AlertCircleIcon {}
    class RefreshCwIcon {}
    ErrorBoundary --> AlertCircleIcon : "renders icon"
    ErrorBoundary --> RefreshCwIcon : "renders reload button"
```

**Diagram sources**
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)

Key implementation locations (for reference only):

- Interface definitions (`Props`, `State`) and the class declaration: [components/ErrorBoundary.tsx:5-18](file://components/ErrorBoundary.tsx#L5-L18)
- Static capture hook: [components/ErrorBoundary.tsx:13-15](file://components/ErrorBoundary.tsx#L13-L15)
- Logging hook: [components/ErrorBoundary.tsx:17-19](file://components/ErrorBoundary.tsx#L17-L19)
- Fallback rendering with reload button: [components/ErrorBoundary.tsx:21-48](file://components/ErrorBoundary.tsx#L21-L48)

**Section sources**
- [components/ErrorBoundary.tsx:1-51](file://components/ErrorBoundary.tsx#L1-L51)

### App.tsx — User-Facing Error Surfaces
`App.tsx` does two distinct things with errors.

#### The `errorMessage(error, fallback)` Coercion Helper
The helper checks whether its first argument is an instance of JavaScript's native `Error` and, if so, extracts `error.message`; otherwise it returns the caller-provided `fallback` string. This matters because some libraries throw non-standard values (plain strings or numbers), and without this check the UI would show `"undefined"` or `[object Object]`. By forcing a string, downstream state such as `error: string | null` stays predictable.

Where it is used to build network failure copy:

- Network request rejection branch: [App.tsx:124-132](file://App.tsx#L124-L132)

#### Generic "Connection failed..." Wrapper
When the promise returned by `fetchWeather(...)` rejects, `App` constructs a message that starts with the coerced error text — normally `"Connection failed."` plus the suffix explaining that the weather data could not be retrieved and that the user should check their internet connection. The entire resulting string is assigned to the local `error` state and rendered inside the Error State region.

Where constructed: [App.tsx:124-132](file://App.tsx#L124-L132)

Where rendered: [App.tsx:254-274](file://App.tsx#L254-L274)

#### Specific "Location access denied or unavailable..." Message
Inside `useCurrentLocation`, which wraps Capacitor's `Geolocation.getCurrentPosition`, a rejection is caught and translated into a concise, actionable sentence telling the user their device location was denied or unavailable and suggesting they search for a city instead. Unlike network errors, this one does not go through `errorMessage`, because it is already a hand-written literal string describing a permission outcome.

Where handled: [App.tsx:137-147](file://App.tsx#L137-L147)

#### Retry UX
The Error State region renders a **Try Again** button only when there is a selected location. Its handler increments a `refreshKey` state value, which changes the key passed down to `WeatherDashboard` and triggers the `fetchWeather` effect again, effectively retrying the same request. This keeps the existing location choice intact while refreshing the underlying data.

Where rendered and wired: [App.tsx:254-274](file://App.tsx#L254-L274)

**Section sources**
- [App.tsx:58-60](file://App.tsx#L58-L60)
- [App.tsx:124-147](file://App.tsx#L124-L147)
- [App.tsx:254-274](file://App.tsx#L254-L274)

### Network Layer Errors (weather.ts)
The service layer is responsible for producing clean, consistent errors so callers can surface friendly messages.

- `getJson(url, signal)` wraps `fetch`. If the response is not OK, it throws `Error('Weather service responded with HTTP ${status}')`. If the internal timeout fires before the request resolves, it throws `Error('Request timed out')`. Otherwise it re-throws the original error unchanged. In every case, timers and abort event listeners are cleaned up in `finally`.
- `fetchWeather` builds query parameters and forwards the external `AbortSignal` so in-flight requests can be cancelled when the component unmounts or the user navigates away.
- `searchLocations` follows the same pattern for the geocoding endpoint.

These throwables are what `App.tsx` ultimately catches; because they are genuine `Error` objects, `errorMessage` successfully extracts `message`.

Relevant sections:

- HTTP and timeout error throwing: [services/weather.ts:44-70](file://services/weather.ts#L44-L70)
- `fetchWeather` contract: [services/weather.ts:72-86](file://services/weather.ts#L72-L86)
- `searchLocations` contract: [services/weather.ts:88-88](file://services/weather.ts#L88-L88)

```mermaid
flowchart TD
    Start(["fetchWeather called"]) --> BuildParams["Build URLSearchParams"]
    BuildParams --> GetJson["getJson(url, signal)"]
    GetJson --> FetchCall{"fetch completes?"}
    FetchCall -->|No| TimeoutCheck["timedOut?"]
    TimeoutCheck -->|Yes| ThrowTimeout["throw Error('Request timed out')"]
    TimeoutCheck -->|No| Rethrow["rethrow original err"]
    FetchCall -->|Yes| ResponseCheck{"response.ok?"}
    ResponseCheck -->|No| ThrowHttp["throw Error('HTTP status')"]
    ResponseCheck -->|Yes| ParseJson["return parsed JSON"]
    ThrowTimeout --> CatchInApp["App catches -> errorMessage(err, 'Connection failed.')"]
    ThrowHttp --> CatchInApp
    Rethrow --> CatchInApp
    ParseJson --> SetWeather["setWeatherData(data)"]
```

**Diagram sources**
- [services/weather.ts:44-86](file://services/weather.ts#L44-L86)
- [App.tsx:124-132](file://App.tsx#L124-L132)

**Section sources**
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)

### Where `ErrorBoundary` Is Installed
`index.tsx` mounts the application tree after verifying the DOM root exists; if the root element is missing it throws synchronously. The important detail for error handling is that `<App />` is wrapped in `<ErrorBoundary>` inside `<React.StrictMode>`. This means any render-time exception anywhere beneath the boundary is captured rather than leaking into a blank white page.

Install site: [index.tsx:12-20](file://index.tsx#L12-L20)

**Section sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)

## Dependency Analysis
The error-handling dependencies flow outward from the lowest layer:

- `services/weather.ts` depends only on built-ins (`fetch`, `AbortController`) and exports `fetchWeather` and `searchLocations`.
- `App.tsx` depends on `services/weather.ts` for data fetching and on `@capacitor/geolocation` for GPS.
- `App.tsx` imports types from `types.ts` for structuring data but does not depend on types for error behavior.
- `index.tsx` depends on `App.tsx` and `components/ErrorBoundary.tsx` for the top-level tree.

```mermaid
graph LR
    WeatherSvc["services/weather.ts"] -->|"throws Error"| AppComp["App.tsx"]
    Geolocation["@capacitor/geolocation"] --> AppComp
    Types["types.ts"] --> AppComp
    AppComp -->|"uses errorMessage, sets error state"| AppComp
    IndexTs["index.tsx"] -->|"wraps"| Boundary["components/ErrorBoundary.tsx"]
    Boundary -->|"protects render"| AppComp
```

**Diagram sources**
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [App.tsx:1-30](file://App.tsx#L1-L30)
- [index.tsx:1-20](file://index.tsx#L1-L20)

**Section sources**
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [App.tsx:1-30](file://App.tsx#L1-L30)
- [index.tsx:1-20](file://index.tsx#L1-L20)

## Performance Considerations
- The `errorMessage` helper performs a single `instanceof Error` type check, which is O(1) and negligible relative to network calls.
- `componentDidCatch` currently writes to `console.error`; in production this cost is minimal but consider piping to your analytics/telemetry provider for crash reporting.
- The reload button performs a full page reload, which tears down and rebuilds the React tree. This is intentionally cheap compared to attempting partial state recovery for a corrupted component tree.
- Debounced search already aborts stale requests via `AbortController`; pairing this with the same mechanism for weather requests avoids unnecessary work on fast typing, reducing error-prone in-flight noise.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Symptoms and Likely Causes

| Symptom | Where to Look | What It Means |
| --- | --- | --- |
| Blank white page after opening the app | `index.tsx` root check | The DOM container was not found; a custom host may be missing `#root`. |
| "Something went wrong" card with a Reload button | `components/ErrorBoundary.tsx` | A child component threw during render; the app itself is intact but unmounted. |
| "Retrieval Failed" with a "Try Again" button | `App.tsx` error region | A network request rejected; the error came through `catch` and was formatted with `errorMessage`. |
| Console contains `Meteo crashed:` followed by a stack | `components/ErrorBoundary.tsx` `componentDidCatch` | The boundary recorded a render-phase failure — use the `componentStack` value to locate the offending component. |
| Message reads "Location access denied or unavailable..." | `App.tsx` `useCurrentLocation` | The OS denied GPS access or the request timed out; the user should search manually. |

### How to Diagnose a Crash
1. Reproduce the crash so the console appears.
2. Read the `Meteo crashed:` line. The second argument is a `React.ErrorInfo` whose `componentStack` property lists each React component from root to leaf, ordered bottom-to-top, making it easy to spot the deepest failing component.
3. Determine whether the error originated in a render path (captured by `ErrorBoundary`) or in a promise rejection (handled inline in `App`). Only render-path errors jump directly to the boundary; promise rejections must be caught explicitly.

### Adding a New Error Surface Safely
Follow these rules when extending error handling:

1. **Prefer throwing `new Error(...)`** in service layers so callers receive a standard object. See how `services/weather.ts` throws for HTTP and timeout cases. [services/weather.ts:56-68](file://services/weather.ts#L56-L68)
2. **Coerce in presentation**, not deep in services. Use `errorMessage(error, fallback)` near the UI layer so users always see a string. [App.tsx:58-60](file://App.tsx#L58-L60)
3. **For asynchronous operations**, attach a `.catch(...)` and set user-facing state (such as `setError(...)`) so the UI remains interactive. Do not silently swallow errors. [App.tsx:124-132](file://App.tsx#L124-L132)
4. **For synchronous render-side concerns**, wrap only the smallest plausible subtree in a new `ErrorBoundary` once a feature becomes independently viewable. A broad boundary is a safety net; a tight boundary lets adjacent UI keep working.

### Recoverable vs Unrecoverable Errors
Understanding which category an error belongs to determines where it should be handled.

| Category | Examples | Handling Strategy |
| --- | --- | --- |
| Recoverable | Network timeout, HTTP 5xx, CORS denial, offline | Catch in the async flow, coerce with `errorMessage(...)`, set error state, render retry affordance. |
| Permission | Location service denied or timed out | Catch around `Geolocation.getCurrentPosition`, translate to a short directive ("Search for a city instead."). |
| Unrecoverable | Syntax error in a child component, calling a function on `undefined` during render | Let the `ErrorBoundary` catch it; show the friendly crash card and let `window.location.reload()` restore a fresh app. |

Why this split works: recoverable errors leave the component tree structurally sound, so we can stay in-place and update state. Unrecoverable errors indicate the tree may be corrupted, so the safest path is a full boundary trap followed by a complete page reload.

```mermaid
flowchart TD
    Throw(["Something fails"]) --> Async{"Is the call asynchronous?"}
    Async -->|Yes| CatchPromise["Catch promise rejection"]
    CatchPromise --> Coerce["errorMessage(error, 'Connection failed.')"]
    Coerce --> ShowRetry["Set error state and show 'Try Again'"]
    Async -->|No| RenderSide{"Did it happen during render?"}
    RenderSide -->|Yes| Boundary["getDerivedStateFromError sets state.error"]
    Boundary --> CrashCard["Render crash card with Reload"]
    CrashCard --> Reload["button calls window.location.reload()"]
    RenderSide -->|No| Log["Log and propagate (boundary will catch if above it)"]
```

**Diagram sources**
- [App.tsx:58-60](file://App.tsx#L58-L60)
- [App.tsx:124-132](file://App.tsx#L124-L132)
- [components/ErrorBoundary.tsx:13-19](file://components/ErrorBoundary.tsx#L13-L19)
- [components/ErrorBoundary.tsx:21-48](file://components/ErrorBoundary.tsx#L21-L48)

## Conclusion
Meteo separates error handling into two clear tiers:

- **Layer 1 (in-app recoverable errors):** `App.tsx` catches promise rejections, translates them via `errorMessage(error, fallback)`, and shows a labeled "Retrieval Failed" panel with a "Try Again" control. Permission failures follow the same pattern but carry a bespoke message because they describe a user-actionable situation rather than a transient network fault.
- **Layer 2 (unrecoverable render errors):** The class-based `ErrorBoundary` installed at `index.tsx` uses `getDerivedStateFromError` to capture exceptions that bypass `try/catch`, logs them with `componentDidCatch` for diagnostics, and renders a calm, branded crash screen with a `window.location.reload()` action that restarts the application cleanly.

Together, these mechanisms ensure that temporary problems become actionable feedback, while fatal programming mistakes become a helpful explanation plus a one-tap recovery path. As the app grows, add new boundaries around newly independent feature sections, continue throwing `Error` objects from services, and convert every promise rejection into a user-facing string rather than a silent failure.