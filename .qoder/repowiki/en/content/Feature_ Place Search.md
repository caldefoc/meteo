# Feature: Place Search

<cite>
**Referenced Files in This Document**
- [App.tsx](file://App.tsx)
- [services/weather.ts](file://services/weather.ts)
- [types.ts](file://types.ts)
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
This document explains the place search sub-feature. When the user types into the search input, the application debounces network requests, shows up to five geocoding results, and lets the user select a location that persists across sessions. The feature combines React state management, an `AbortController` cleanup contract, a bounded debounce, and a structured API service layer.

The implementation lives primarily in the main application file, with geocoding logic encapsulated in a dedicated service module. Types define the result shape, and dependency metadata is declared in the package manifest.

## Project Structure
Place search spans three primary files:
- Application UI, local storage helpers, and effect-based search lifecycle live in the main application component.
- A weather service module defines both geocoding and forecasting HTTP helpers.
- Shared TypeScript interfaces describe location data returned from the geocoding endpoint.

```mermaid
graph TB
  App["App.tsx<br/>Search Input, Debounce Effect,<br/>Select Handler"] --> Service["services/weather.ts<br/>searchLocations(), getJson()"]
  App --> Types["types.ts<br/>LocationData"]
  Service --> Types
  Manifest["package.json<br/>React, Capacitor, Lucide"] --> App
```

**Diagram sources**
- [App.tsx:1-10](file://App.tsx#L1-L10)
- [services/weather.ts:1-5](file://services/weather.ts#L1-L5)
- [types.ts:1-10](file://types.ts#L1-L10)
- [package.json:1-10](file://package.json#L1-L10)

**Section sources**
- [App.tsx:1-10](file://App.tsx#L1-L10)
- [services/weather.ts:1-5](file://services/weather.ts#L1-L5)
- [types.ts:1-10](file://types.ts#L1-L10)
- [package.json:1-10](file://package.json#L1-L10)

## Core Components
The search feature is implemented by four collaborating behaviors:
- A controlled text input bound to `query`.
- An effect watching `[query]`, debouncing requests, aborting previous work, and clearing stale results for short inputs.
- A dropdown rendering up to five locations from the geocoding response.
- A selection handler updating state and persisting the chosen location.

Key responsibilities and contracts are documented below.

**Section sources**
- [App.tsx:1-10](file://App.tsx#L1-L10)
- [App.tsx:49-71](file://App.tsx#L49-L71)
- [App.tsx:119-145](file://App.tsx#L119-L145)
- [services/weather.ts:71-88](file://services/weather.ts#L71-L88)
- [types.ts:1-9](file://types.ts#L1-L9)

## Architecture Overview
The end-to-end flow is reactive. State changes from typing schedule a delayed request; older tasks cancel automatically when new keystrokes arrive.

```mermaid
sequenceDiagram
  participant User as "User"
  participant Input as "Input (query)"
  participant Effect as "Search Effect"
  participant Controller as "AbortController"
  participant Service as "services/weather.searchLocations()"
  participant API as "geocoding-api.open-meteo.com/v1/search"
  participant Dropdown as "Dropdown"

  User->>Input: "Types characters"
  Input-->>Effect: "query changed"
  Effect->>Effect: "trim term, length < 2?"
  alt "Too short"
    Effect->>Dropdown: "clear results"
  else "Length ≥ 2"
    Effect->>Controller: "create AbortController"
    Effect->>Effect: "setTimeout(300 ms)"
    Effect->>Service: "searchLocations(term, signal)"
    Service->>API: "GET ?name&count=5&language=en&format=json"
    API-->>Service: "data.results"
    Service-->>Effect: "LocationData[]"
    Effect->>Dropdown: "set searchResults"
  end
  Note over Effect,Controller: "Cleanup clears timeout and aborts signal"
```

**Diagram sources**
- [App.tsx:49-71](file://App.tsx#L49-L71)
- [services/weather.ts:71-88](file://services/weather.ts#L71-L88)

## Detailed Component Analysis

### Search Input
The input displays placeholder text, binds its value to `query`, and updates the state through its change handler. The icon shown beside it is purely decorative and uses the imported map pin or search icons depending on context elsewhere in the interface.

Behavior summary:
- Binds `value` to `query`.
- Updates `query` on every keystroke.
- Triggers the effect dependency array containing `query`.

**Section sources**
- [App.tsx:160-178](file://App.tsx#L160-L178)

### Debounced Search Effect
The effect watches `query`:
- Trims the input.
- Clears the dropdown when fewer than two visible characters remain.
- Creates a fresh `AbortController` per activation.
- Schedules a `setTimeout` using `SEARCH_DEBOUNCE_MS`, which is defined as `300`.
- Calls `searchLocations(term, controller.signal)`.
- On resolution, stores the returned array directly into `searchResults`.
- On rejection, skips state updates when the signal has been aborted and logs otherwise.

Teardown contract:
- `clearTimeout(timer)` cancels the pending scheduler.
- `controller.abort()` marks the current request's signal as cancelled.

Why this matters:
- Users typing quickly receive no intermediate dropdowns because only the latest scheduled timer runs.
- Stale responses do not update UI because their associated controller was already aborted.
- Short inputs produce no requests and immediately clear any leftover results.

```mermaid
flowchart TD
  Start(["Effect runs"]) --> Trim["Trim query term"]
  Trim --> Short{"term.length < 2"}
  Short -->|Yes| Clear["Set searchResults to empty"]
  Short -->|No| Create["Create AbortController"]
  Create --> Schedule["setTimeout 300 ms"]
  Schedule --> Call["Call searchLocations(term, signal)"]
  Call --> Resolve{"Promise resolved?"}
  Resolve -->|Yes| Set["Set searchResults to data"]
  Resolve -->|No| Aborted{"Signal aborted?"}
  Aborted -->|Yes| Ignore["Ignore error"]
  Aborted -->|No| Log["Log error"]
  Schedule --> Teardown["Cleanup: clearTimeout + controller.abort()"]
  Teardown --> End(["Effect dispose"])
```

**Diagram sources**
- [App.tsx:49-71](file://App.tsx#L49-L71)

**Section sources**
- [App.tsx:49-71](file://App.tsx#L49-L71)

### Dropdown Rendering
The dropdown appears only when `searchResults` has entries and `query` is truthy. For each location:
- Render `loc.name` as bold title text.
- Render `loc.country`, followed by `• loc.admin1` when present.
- Append a blue `MapPin` icon to the right side.
- Add hover background transitions via the list button styles.
- Bind click actions to `selectLocation(location)`.
- Use `key={loc.id}` so React can track list items.

There are no explicit upper-bound filters before mapping because the service returns a fixed number of results. Adjustments can be made either at the service call level or by slicing after retrieval if future behavior should cap results differently.

**Section sources**
- [App.tsx:179-209](file://App.tsx#L179-L209)
- [types.ts:1-9](file://types.ts#L1-L9)

### Selection Handler
`selectLocation` performs the following side effects:
- Sets `selectedLocation` to the chosen location.
- Persists the object under `LAST_LOCATION_KEY` via `saveJson`.
- Resets `query` to an empty string.
- Clears `searchResults`.

On first render, `selectedLocation` initializes from persisted data using `loadLastLocation()`, which returns null when nothing is found or when stored fields are invalid. That safe initializer prevents mismatched keys between `null` and an object during initial tree construction.

```mermaid
flowchart TD
  Click(["User clicks dropdown item"]) --> Select["selectLocation(location)"]
  Select --> Persist["saveJson(LAST_LOCATION_KEY, location)"]
  Persist --> ClearQuery["setQuery('')"]
  ClearQuery --> ClearResults["setSearchResults([])"]
  ClearResults --> UpdateWeather["selectedLocation change triggers fetch"]
```

**Diagram sources**
- [App.tsx:119-126](file://App.tsx#L119-L126)
- [App.tsx:28-57](file://App.tsx#L28-L57)

**Section sources**
- [App.tsx:119-126](file://App.tsx#L119-L126)
- [App.tsx:28-57](file://App.tsx#L28-L57)

### Search Locations Service
`searchLocations` builds a parameter set including:
- `name` from the query term.
- `count=5`.
- `language=en`.
- `format=json`.

It then calls the Open-Meteo geocoding URL with those parameters through a shared JSON helper. On success, it returns `data.results ?? []`. Any non-OK status from the inner transport becomes an error, and a configured timeout also throws a descriptive message.

```mermaid
flowchart TD
  Enter(["searchLocations(name, signal)"]) --> Build["Build URLSearchParams:<br/>name, count=5, language=en, format=json"]
  Build --> Fetch["getJson(GEOCODING_URL + params, signal)"]
  Fetch --> OK{"Response ok?"}
  OK -->|No| ThrowStatus["Throw HTTP status error"]
  OK -->|Yes| Parse["Parse JSON body"]
  Parse --> Results{"Has results array?"}
  Results -->|Yes| Return["Return data.results"]
  Results -->|No| Empty["Return empty array"]
```

**Diagram sources**
- [services/weather.ts:71-88](file://services/weather.ts#L71-L88)

**Section sources**
- [services/weather.ts:71-88](file://services/weather.ts#L71-L88)

### Request Transport and Timeout
The internal transport wraps `fetch` with:
- An internal `AbortController` forwarded to `fetch`.
- Propagation from the caller’s passed-in signal.
- A hard timeout using `setTimeout` that raises a timeout error.
- Proper removal of the abort listener and timer cleanup in a `finally` block.

Geocoding calls inherit these behaviors through the shared function.

**Section sources**
- [services/weather.ts:26-50](file://services/weather.ts#L26-L50)
- [services/weather.ts:51-69](file://services/weather.ts#L51-L69)

## Dependency Analysis
Place search depends on:
- React state and effects for input and async lifecycle management.
- Capacitor Geolocation for current-location access (used separately from text search).
- `lucide-react` for icons.
- `URLSearchParams` and `fetch` for network requests.
- `localStorage` via local persistence helpers for last selected location.
- Type definitions guaranteeing location shape.

```mermaid
graph LR
  App["App.tsx"] --> ReactState["useState & useEffect"]
  App --> Icons["lucide-react"]
  App --> CapGeo["@capacitor/geolocation"]
  App --> Service["services/weather.ts"]
  Service --> Network["URLSearchParams + fetch"]
  App --> Storage["localStorage helpers"]
  Service --> Types["types.ts"]
```

**Diagram sources**
- [App.tsx:1-8](file://App.tsx#L1-L8)
- [services/weather.ts:1-3](file://services/weather.ts#L1-L3)
- [package.json:17-25](file://package.json#L17-L25)

**Section sources**
- [App.tsx:1-8](file://App.tsx#L1-L8)
- [services/weather.ts:1-3](file://services/weather.ts#L1-L3)
- [package.json:17-25](file://package.json#L17-L25)

## Performance Considerations
- The 300 ms debounce reduces request bursts during rapid typing.
- `AbortController.abort()` stops earlier fetches, avoiding stale dropdowns and preventing later setState calls triggered by completed but outdated responses.
- `clearTimeout` ensures only one timer survives between renders.
- The geocoding endpoint caps returned rows at five, limiting DOM work for large match sets.
- Network timeout protection surfaces a consistent “Request timed out” error rather than hanging indefinitely.

To adjust behavior:
- Change `SEARCH_DEBOUNCE_MS` in the application file to increase or decrease debounce delay.
- Change `count=5` in the geocoding builder if you want more or fewer suggestions from the server. Keep in mind that more items increase list size and re-render cost.
- Increase or decrease `REQUEST_TIMEOUT_MS` in the service module when latency varies across environments.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common symptoms and their causes:

- Dropdown never appears while typing quickly
  - Likely cause: term shorter than two characters. The effect clears results early and schedules no request.
  - Confirm by typing at least two letters or temporarily lowering the short-term threshold in the effect.
- Stale dropdown shows an old city
  - Likely cause: a late response arrived after a newer request. The current code rejects updates when the signal is aborted.
  - Check the rejection branch inside the search effect and confirm `controller.signal.aborted` is checked before writing results.
- No results after typing a long query
  - Check network connectivity and verify `geocoding-api.open-meteo.com/v1/search` responds successfully.
  - Look for thrown errors from non-OK responses or from the built-in timeout.

Error handling paths:
- Aborted signal: the search effect ignores errors produced by cancellation and does not log or mutate state.
- Non-OK HTTP response: the transport throws with the HTTP status information.
- Request timeout: the transport throws a timeout error regardless of whether the underlying fetch had already started.

Adjustment tips:
- Increase `REQUEST_TIMEOUT_MS` when networks are slow.
- If users report intermittent failures, add a retry wrapper outside the effect. Do not remove the abort check; otherwise stale results will still appear.

**Section sources**
- [App.tsx:49-71](file://App.tsx#L49-L71)
- [services/weather.ts:26-50](file://services/weather.ts#L26-L50)

## Conclusion
The place search sub-feature balances responsiveness, correctness, and persistence:
- Input typing drives a predictable, debounced search pipeline.
- The teardown contract prevents stale responses from corrupting the dropdown.
- Geocoding requests return a bounded, typed result set.
- Selection persists the final choice for faster next-session startup.

Tuning points are localized: debounce delay, result count, timeout, and the dropdown visibility predicate. Keeping the abort-check intact whenever changing search behavior preserves the intended user experience.

[No sources needed since this section summarizes without analyzing specific files]