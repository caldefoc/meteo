# Networking & Resilience Design

<cite>
**Referenced Files in This Document**
- [weather.ts](file://services/weather.ts)
- [App.tsx](file://App.tsx)
- [types.ts](file://types.ts)
- [constants.tsx](file://constants.tsx)
- [package.json](file://package.json)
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
This document explains the networking and resilience design of the Meteo weather dashboard application, focusing on the shared HTTP client helper `getJson<T>` inside `services/weather.ts` and how React components cancel in-flight requests via `AbortController`. It covers request lifecycle, timeout behavior, error translation, signal propagation across the component tree, localStorage fallbacks, and how user-facing messages are assembled from network errors. The goal is to help both new contributors and users understand why stale results are discarded when a user navigates away mid-flight and how failures degrade gracefully rather than crash the app.

## Project Structure
At the top level the project is a Vite + React application configured for Capacitor (Android). The relevant networking surface lives in `services/weather.ts`, while the React wiring that owns request lifecycles lives in `App.tsx`. Supporting types live in `types.ts` and shared constants/defaults in `constants.tsx`.

```mermaid
graph TB
    subgraph "React Layer"
        App["App.tsx"]
    end
    subgraph "Services Layer"
        WeatherSvc["services/weather.ts"]
    end
    subgraph "Types"
        Types["types.ts"]
    end
    API["Open-Meteo REST API"]
    LS["localStorage (browser)"]

    App --> WeatherSvc
    WeatherSvc --> API
    App --> LS
    WeatherSvc --> Types
```

**Diagram sources**
- [weather.ts:1-88](file://services/weather.ts#L1-L88)
- [App.tsx:1-200](file://App.tsx#L1-L200)
- [types.ts:1-84](file://types.ts#L1-L84)

**Section sources**
- [weather.ts:1-88](file://services/weather.ts#L1-L88)
- [App.tsx:1-200](file://App.tsx#L1-L200)
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [package.json:1-37](file://package.json#L1-L37)

## Core Components
The networking stack has three key parts:

- `getJson<T>(url, signal?)` — A generic typed fetch wrapper used by every HTTP call in the app. It creates its own internal `AbortController`, wires it to an optional caller-supplied `signal`, enforces a 15-second `REQUEST_TIMEOUT_MS` limit, and translates non-OK HTTP responses into a readable `Error`.
- `fetchWeather(latitude, longitude, forecastDays, signal)` — Builds the forecast URL query parameters and delegates to `getJson<WeatherData>`.
- `searchLocations(name, signal)` — Builds the geocoding URL query parameters and returns the unwrapped `results` array as `LocationData[]`.

All three public functions accept an optional `signal` so callers can abort them, which enables per-user-request cancellation during navigation or typing.

**Section sources**
- [weather.ts:24-88](file://services/weather.ts#L24-L88)

## Architecture Overview
The overall flow is: React components in `App.tsx` create an `AbortController` for each interaction, pass `controller.signal` down into `searchLocations` / `fetchWeather`, which forward it to `getJson`. Inside `getJson`, that signal is observed via `addEventListener('abort')`; the internal `AbortController` also fires a timer at `REQUEST_TIMEOUT_MS` to guarantee termination. When either source signals abort, the underlying `fetch` promise rejects, the `catch` block upgrades timeout errors, and the `finally` block always tears the timer and listener down. Callers then check `controller.signal.aborted` before calling any state setters, ensuring no stale data is committed after unmount or re-render.

```mermaid
sequenceDiagram
    participant User as "User"
    participant App as "App.tsx useEffect"
    participant Svc as "services/weather.ts"
    participant GH as "getJson<T>"
    participant Net as "fetch (network)"

    User->>App: type search / change location
    App->>App: const controller = new AbortController()
    App->>Svc: searchLocations(term, controller.signal)<br/>or fetchWeather(lat, lon, days, controller.signal)
    Svc->>GH: getJson(url, signal)
    GH->>GH: const controller = new AbortController()<br/>signal?.addEventListener('abort', onAbort)
    GH->>GH: timer = setTimeout(... REQUEST_TIMEOUT_MS ...)
    GH->>Net: fetch(url, { signal: controller.signal })
    alt Request succeeds within timeout
        Net-->>GH: Response (ok status)
        GH-->>Svc: Parsed JSON as T
        Svc-->>App: resolved result
        App->>App: setState only if !controller.signal.aborted
    else Timeout expires first
        GH->>GH: timedOut = true; controller.abort()
        Net-->>GH: Promise rejected (abort)
        GH-->>Svc: Error('Request timed out')
        Svc-->>App: rejection handled below
    else Non-ok HTTP status
        Net-->>GH: Response (!response.ok)
        GH-->>Svc: Error('Weather service responded with HTTP ...')
        Svc-->>App: rejection handled below
    end
    Note over GH: finally clears timer and removes abort listener
```

**Diagram sources**
- [weather.ts:24-88](file://services/weather.ts#L24-L88)
- [App.tsx:88-142](file://App.tsx#L88-L142)

## Detailed Component Analysis

### `getJson<T>` Internals
`getJson<T>` is the single entry point for all network calls. Its responsibilities are:

- **Per-call isolation.** It constructs a fresh `AbortController` for every invocation, so concurrent independent requests cannot accidentally share a cancellation boundary.
- **Caller-signal forwarding.** If the caller supplies a `signal` (for example the `controller.signal` passed down from `useEffect`), the helper registers an `'abort'` listener that aborts its own controller. This lets a parent-owned lifecycle own the lifetime of the child's network operation.
- **Hard timeout.** A `setTimeout` is created at `REQUEST_TIMEOUT_MS` (15000 ms). When it fires, a local `timedOut` flag is set and the internal controller is aborted. The flag exists so the inner `catch` can distinguish a real timeout from other aborts.
- **Fetch with signal.** `fetch(url, { signal: controller.signal })` propagates the abort into the browser network stack, so cancelled requests stop releasing resources at the network layer too.
- **Non-ok translation.** Any response where `!response.ok` throws `new Error('Weather service responded with HTTP ${response.status}')`, preserving the numeric status so UI code can surface a clear message.
- **Timeout rewriting.** The `try/catch` block inspects `timedOut`: when true it throws `new Error('Request timed out')`, masking the raw abort reason and producing a stable, user-friendly message.
- **Cleanup in `finally`.** `clearTimeout(timer)` runs regardless of outcome, preventing leaked timers. `signal?.removeEventListener('abort', onAbort)` detaches the caller-signal handler so nothing stays reachable after the promise settles.

```mermaid
flowchart TD
    Start(["getJson(url, signal)"]) --> NewCtrl["const controller = new AbortController()"]
    NewCtrl --> AddListener["signal?.addEventListener('abort', onAbort)"]
    AddListener --> SetTimer["timer = setTimeout(() => { timedOut=true; controller.abort(); }, REQUEST_TIMEOUT_MS)"]
    SetTimer --> Fetch["await fetch(url, { signal: controller.signal })"]
    Fetch --> CheckOk{"response.ok ?"}
    CheckOk -->|No| ThrowHTTP["throw Error('Weather service responded with HTTP <status>')"]
    CheckOk -->|Yes| Parse["return await response.json()"]
    Parse --> Done(["resolved with T"])
    ThrowHTTP --> CatchErr["catch block"]
    Fetch --> CatchErr
    CatchErr --> WasTimeout{"timedOut ?"}
    WasTimeout -->|Yes| ThrowTO["throw Error('Request timed out')"]
    WasTimeout -->|No| Rethrow["rethrow original error"]
    ThrowTO --> FinallyBlock["finally: clearTimeout(timer); removeEventListener"]
    Rethrow --> FinallyBlock
    Done --> FinallyBlock
    FinallyBlock --> End(["settled"])
```

**Diagram sources**
- [weather.ts:24-57](file://services/weather.ts#L24-L57)

**Section sources**
- [weather.ts:24-57](file://services/weather.ts#L24-L57)

### `fetchWeather` and `searchLocations`
Both are thin parameter builders that delegate body work to `getJson`:

- `fetchWeather` builds the Open-Meteo forecast query string (`latitude`, `longitude`, field sets, timezone, `forecast_days`) and returns `Promise<WeatherData>`.
- `searchLocations` builds the geocoding query string (`name`, `count`, `language`, `format`), awaits `getJson`, and returns `data.results ?? []` so callers never see an unexpected undefined.

Neither function touches React or `AbortController` directly; that ownership stays at the caller site, keeping `services/weather.ts` framework-agnostic and testable.

**Section sources**
- [weather.ts:59-88](file://services/weather.ts#L59-L88)

### AbortSignal Propagation Model in `App.tsx`
`App.tsx` demonstrates the canonical ownership pattern for cancellation in React:

- Each `useEffect` that performs a side effect creates `const controller = new AbortController()` and immediately registers cleanup: `return () => { clearTimeout(timer); controller.abort(); }`.
- For debounced search, the `useEffect` watches `query`; inside a `SEARCH_DEBOUNCE_MS`-gated `setTimeout`, it calls `searchLocations(term, controller.signal)`. The `.then` path sets state unconditionally (because the promise already completed successfully), the `.catch` path checks `controller.signal.aborted` before logging and bailing out, and the cleanup aborts the in-flight request on every keystroke.
- For weather loading, the `useEffect` watches `selectedLocation`, `forecastDays`, `settings.units`, and `refreshKey`. It starts loading, clears any prior error, calls `fetchWeather(selectedLocation.latitude, selectedLocation.longitude, forecastDays, controller.signal)`, and:
  - In `.then((data))` it sets `setWeatherData(data)`; because the resolved value came from this specific controller's lifetime, no abort-guard is needed here, but the same pattern is applied consistently elsewhere.
  - In `.catch((err))` it checks `controller.signal.aborted`, logs via `console.error`, and formats a user-visible message by wrapping the inner error message using the helper `errorMessage(error, fallback)`, resulting in a message such as the built-in `"Connection failed."` appended with explanatory text.
  - In `.finally()` it calls `setLoading(false)` only if `controller.signal.aborted` is false, avoiding a useless re-render after unmount.

This model is what prevents stale search results and skipped state updates when the user navigates away or types a new term mid-flight.

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Fetching : "useEffect deps change"
    Fetching --> Loaded : "request resolves"
    Fetching --> Errored : "request rejects"
    Fetching --> Cancelled : "component unmounts / new term typed"
    Loaded --> Fetching : "location or settings change"
    Errored --> Fetching : "retry / change inputs"
    Cancelled --> Fetching : "new effective input"
    Cancelled --> Idle : "no-op"
    Loaded --> Idle : "unmounted"
    Errored --> Idle : "unmounted"
```

[No sources needed since this diagram shows conceptual request-state workflow, not actual code structure]

**Section sources**
- [App.tsx:88-142](file://App.tsx#L88-L142)

### Graceful Degradation of Invalid `localStorage` Content
Two load helpers guard against corrupted or partial persisted values:

- `loadSettings()` wraps `localStorage.getItem`/`JSON.parse` in try/catch. On parse failure or when the parsed value is not a plain object, it falls back to `DEFAULT_SETTINGS`. The catch branch logs via `console.error` and returns defaults, so a malformed settings blob never crashes startup.
- `loadLastLocation()` similarly parses the last-location key, validates that `name`, `latitude`, and `longitude` are present with correct types, and returns `null` otherwise. It also catches parse errors silently and returns `null`, allowing the UI to render without a pinned location.
- `saveJson(key, value)` wraps `localStorage.setItem` in try/catch, logging `Could not persist ${key}.` with the thrown error so quota or container errors are visible but non-fatal.

Together these form a defensive persistence layer: the app degrades into sensible defaults even when stored data was edited outside the app or the environment blocked storage.

**Section sources**
- [App.tsx:20-62](file://App.tsx#L20-L62)

### Network Failure Presentation to the User
The app surfaces network failures through the `error` state. `errorMessage(error, fallback)` normalizes any thrown value into its `message`, defaulting to a friendly fallback. The weather fetch `.catch` composes a message prefixed by the inner error (for example the timeout or HTTP status string from `getJson`) with an additional explanation inviting the user to check connectivity. This means the user sees a human-readable error derived from the actual cause rather than a raw `TypeError` or `AbortError`.

**Section sources**
- [App.tsx:116-142](file://App.tsx#L116-L142)

## Dependency Analysis
The networking dependency graph is intentionally shallow. Services know about types, components know about services. There are no cycles between these layers, and the services module has zero React imports, making it trivially unit-testable.

```mermaid
graph LR
    AppTs["App.tsx"] --> WeatherTs["services/weather.ts"]
    WeatherTs --> TypesTs["types.ts"]
    AppTs --> ConstantsTsx["constants.tsx"]
    WeatherTs -->|"uses"| API["Open-Meteo REST API"]
    AppTs -->|"reads/writes"| LocalStorage["localStorage"]
```

**Diagram sources**
- [weather.ts:1-3](file://services/weather.ts#L1-L3)
- [App.tsx:1-12](file://App.tsx#L1-L12)

**Section sources**
- [weather.ts:1-88](file://services/weather.ts#L1-L88)
- [App.tsx:1-200](file://App.tsx#L1-L200)

## Performance Considerations
- **Single shared helper.** All HTTP traffic funnels through `getJson<T>`, so timeout logic, signal wiring, and cleanup happen in one place. Adding retries, headers, or caching should be implemented here rather than duplicated across callers.
- **Leak prevention.** The `finally` block guarantees `clearTimeout` and `removeEventListener`, so rapid typing in the search box does not accumulate orphaned timers or listeners across renders.
- **Stale-result avoidance.** Checking `controller.signal.aborted` before calling any `setState` avoids unnecessary re-renders and keeps the UI consistent after navigation.
- **Debounce threshold.** The `SEARCH_DEBOUNCE_MS` constant (300 ms) limits request churn during fast typing; adjusting it trades responsiveness for server load.
- **Timeout margin.** `REQUEST_TIMEOUT_MS` is 15 s. If remote latency regularly exceeds this under real conditions, tune the constant and consider surfacing a distinct "slow connection" path.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common symptoms and their likely causes:

- **"Request timed out"** appears in the error message. The server did not respond within `REQUEST_TIMEOUT_MS` (15 s). Inspect network capacity, proxy/firewall rules, and whether the endpoint requires authentication absent in production deployments.
- **"Weather service responded with HTTP ..."** indicates the HTTP status was outside `2xx`. Check server logs for rate limiting (often 429) or misconfigured routes (404, 500).
- **Missing or incorrect fields in dashboard.** The Open-Meteo response schema must match `types.ts`. A schema drift will propagate as parsing issues; add defensive fallbacks around individual fields if upstream changes occur.
- **Persistent errors after refresh.** Corrupted `localStorage` values trigger `console.error` and fall back to defaults. Clear the app storage for the origin if defaults behave unexpectedly.
- **State still changing after navigating away.** Ensure the `useEffect` cleanup always calls `controller.abort()` and that every `.then`/`.catch`/`.finally` branch respects `controller.signal.aborted` before mutating state.
- **Excessive network traffic.** Verify the debounced search path is correctly gating on `term.length < 2` and that the `timer` inside the debounce `setTimeout` is cleared in the `useEffect` cleanup.

**Section sources**
- [weather.ts:24-88](file://services/weather.ts#L24-L88)
- [App.tsx:20-142](file://App.tsx#L20-L142)

## Conclusion
The Meteo networking layer is small, focused, and resilient by design. A single generic `getJson<T>` centralizes cancellation, timeout enforcement, error translation, and resource cleanup. React components in `App.tsx` own their request lifecycles by creating an `AbortController` per `useEffect`, passing the signal downstream, and guarding every state update with an abort-check. Combined with defensively wrapped `localStorage` accessors and composed user-facing error messages, this architecture ensures the app remains responsive, cancels stale operations promptly, and fails loudly but harmlessly to the user instead of crashing.

[No sources needed since this section summarizes without analyzing specific files]