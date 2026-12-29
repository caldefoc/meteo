# Testing & Quality Strategy

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [tsconfig.json](file://tsconfig.json)
- [units.ts](file://units.ts)
- [constants.tsx](file://constants.tsx)
- [types.ts](file://types.ts)
- [services/weather.ts](file://services/weather.ts)
- [App.tsx](file://App.tsx)
- [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [components/Settings.tsx](file://components/Settings.tsx)
- [vite.config.ts](file://vite.config.ts)
</cite>

## Table of Contents
1. Introduction
2. Project Structure
3. Current Automated Quality Gate
4. Testable Surface Available Today
5. Recommended Additions
6. Architecture Overview
7. Detailed Component Analysis
8. Dependency Analysis
9. Performance Considerations
10. Troubleshooting Guide
11. Conclusion

## Introduction
This document describes the testing and quality strategy for the Meteo project as it stands, and proposes a practical expansion path. The current quality gate is TypeScript checking only: `tsc --noEmit` enforces type safety through strict mode, but there is no linter, no dedicated test runner, and no CI gate beyond the build script. Despite this, the codebase already exposes a clear testing surface through pure formatting functions and deterministic data mappings.

The recommended approach is to add ESLint for unused-variable enforcement beyond TypeScript’s own rules, add Vitest or Jest for unit tests, wire `npm run typecheck` into a pull request check, and focus initial tests on side-effect-free formatting and constant mappings while deliberately separating network calls behind services.

## Project Structure
The application separates concerns into a small set of modules rather than one large component tree:

- Types are centralized.
- A service module owns all external network requests.
- A formatting layer converts raw numeric weather values into units and rounded labels.
- Constants hold deterministic WMO weather descriptions, help text, and default settings.
- UI components depend on types, constants, and the formatting layer; only `App.tsx` and service callers invoke networking.

```mermaid
graph TB
  App["App.tsx"]
  Dashboard["components/WeatherDashboard.tsx"]
  Settings["components/Settings.tsx"]
  Services["services/weather.ts"]
  Units["units.ts"]
  Constants["constants.tsx"]
  Types["types.ts"]

  App --> Services
  App --> Constants
  Dashboard --> Units
  Dashboard --> Constants
  Dashboard --> Types
  Settings --> Types
  Services --> Types
  Services -.->|"HTTP"| OpenMeteo["Open-Meteo API"]
```

**Diagram sources**
- [App.tsx](file://App.tsx)
- [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [components/Settings.tsx](file://components/Settings.tsx)
- [services/weather.ts](file://services/weather.ts)
- [units.ts](file://units.ts)
- [constants.tsx](file://constants.tsx)
- [types.ts](file://types.ts)

**Section sources**
- [package.json:1-37](file://package.json#L1-L37)
- [types.ts:1-84](file://types.ts#L1-L84)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)

## Current Automated Quality Gate
Today, automated checks come from the scripts declared in `package.json`:

| Script | Command | Purpose |
|---|---|---|
| `typecheck` | `tsc --noEmit` | Type-checks without emitting output files. |
| `build` | `tsc --noEmit && vite build` | Runs type checking first, then builds the Vite bundle. |
| `dev` | `vite` | Starts the development server. |
| `preview` | `vite preview` | Serves the built output locally. |
| `android:sync` | `npm run build && cap sync android` | Rebuilds JavaScript assets and synchronizes with Capacitor. |
| `android:open` | `cap open android` | Opens the Android project. |

Two aspects make the current gate strong relative to its simplicity:

- `tsconfig.json` enables strict mode, isolated modules, forced module detection, unused local variables, and unused parameters. This prevents accidental runtime errors caused by null references, implicit any assumptions, and loose type handling.
- The `build` script fails fast if `tsc --noEmit` fails. Any developer who runs `npm run build`, `npm run android:sync`, or a similar automation pipeline will see type errors before assets reach production.

However, the gate has deliberate gaps:

- There is no ESLint step, so dead imports, unreachable logic, and subtle style inconsistencies will not fail the build.
- There is no unit or integration test runner.
- There is no continuous integration entry point; the scripts themselves can be run anywhere and do not automatically enforce anything in an upstream repository workflow.

The practical consequence is that correctness currently depends on human discipline plus TypeScript, not on verified behavior.

**Section sources**
- [package.json:1-37](file://package.json#L1-L37)
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)

## Testable Surface Available Today
Even without a test runner, the codebase contains several natural test targets because they avoid browser state, timers, HTTP I/O, and global mutation.

### Pure formatting functions in `units.ts`
The exported formatting helpers accept straightforward arguments and return numbers:

| Function | Role | Inputs | Determinism |
|---|---|---|---|
| `convert` | Applies unit conversion factor and optional offset with rounding | Value, unit system, multiplier, optional offset | Deterministic for given inputs |
| `formatTemp` | Converts Celsius input into formatted temperature | Celsius value, unit system | Deterministic |
| `formatWind` | Converts wind speed between km/h and mph | km/h value, unit system | Deterministic |
| `formatPrecip` | Converts millimeters toward inches with rounding | mm value, unit system | Deterministic |
| `formatSnowDepth` | Converts meters into centimeters or inches | meter value, unit system | Deterministic |

These functions are ideal first tests because:

- They have zero side effects.
- Their behavior is fully defined by their parameter list.
- They round values using simple math, so expected outputs are easy to pin down.
- They depend only on `types.ts`, not on React, DOM, or networking.

### Deterministic mappings in `constants.tsx`
Three exported values deserve test coverage once a runner exists:

| Export | Nature | Testability Notes |
|---|---|---|
| `getInterpretation` | Maps a WMO code and day flag to label and icon node | Input range and unknown-code fallback can be asserted |
| `HELP_TEXTS` | Mapping from metric label to human description | Keys and string presence can be validated |
| `DEFAULT_SETTINGS` | Application default object | Shape, booleans, unit selection, and metrics toggles can be snapshot-checked |

Because these exports return fresh objects or nodes derived from plain data, they do not read configuration or environment during import. That makes them easy to require from a Node-based test harness.

**Section sources**
- [units.ts:1-27](file://units.ts#L1-L27)
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)

## Recommended Additions
The following steps raise the barrier against regression without changing existing UI behavior.

### 1. Keep TypeScript as the foundation
Do not replace `tsc --noEmit`. Its role should remain fast, offline verification of type safety and structural correctness. Preserve the two commands:

- `npm run typecheck` — standalone type checking.
- `npm run build` — type check followed by asset build.

Adding more type-level guards later, such as narrow domain enums or stricter option records, will continue to pay off cheaply.

### 2. Add ESLint for unused-variable enforcement and static hygiene
TypeScript reports unused locals and unused function parameters when those options are enabled, but ESLint can catch additional issues earlier and consistently across contributors. Recommended additions include at least:

- Unused variable rules.
- Unused import warnings.
- Consistent import ordering.
- Disallowing deprecated APIs where needed.
- Rules enforcing explicit return types for public-facing functions that will be tested.

ESLint can either be wired into `typecheck`, into `build`, or kept as a separate precommit check. Keeping it separate initially lowers friction while developers adjust.

### 3. Add Vitest or Jest for unit tests
Vitest is a reasonable choice for a Vite project because it shares configuration and plugin ecosystems. A minimal test plan could cover:

- Each `units.ts` formatter for both `metric` and `imperial` unit systems.
- Edge cases such as negative temperatures, near-zero precipitation, and boundary rounding.
- `getInterpretation` for known codes, invalid codes, and day versus night flags.
- `HELP_TEXTS` key shape.
- `DEFAULT_SETTINGS` structure.

A good baseline is to write one assertion per documented contract, then grow the suite as features change. Avoid asserting implementation details such as internal helper names; assert inputs and outputs instead.

### 4. Wire `npm run typecheck` into a PR check
The most valuable single improvement is making type checking mandatory for merging changes. A GitHub Actions job can run:

- `npm ci`
- `npm run typecheck`
- Optionally `npm run build`

This gate blocks type regressions without slowing down purely visual changes too early. Once linting and tests are added, those steps can be introduced incrementally alongside it.

### 5. Plan service and persistence tests for the future
Networking and storage should not live inside components. `services/weather.ts` already isolates HTTP behavior behind `fetchWeather` and `searchLocations`, which makes it possible to mock fetch or rewrite service exports under test later. Similarly, `App.tsx` centralizes localStorage keys, so future tests can stub `localStorage` safely around specific scenarios.

## Architecture Overview
The testing strategy aligns with the existing architecture. The goal is to keep logic pure, isolate side effects, and verify contracts.

```mermaid
flowchart TD
  Start(["Change introduced"]) --> Typecheck["Run npm run typecheck"]
  Typecheck --> Lint{"ESLint configured?"}
  Lint -->|Yes| LintCheck["Run ESLint"]
  LintCheck --> Build["Run npm run build"]
  Build --> UnitTests{"Unit tests present?"}
  UnitTests -->|Yes| RunTests["Run Vitest or Jest"]
  UnitTests -->|No| Artifact["Artifact produced"]
  RunTests --> Artifact
  Lint -->|No| Build
  Typecheck -->|Fail| Block["Merge blocked until fixed"]
  UnitTests -->|Fail| Block
  Build -->|Fail| Block
```

**Diagram sources**
- [package.json:1-37](file://package.json#L1-L37)
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)

## Detailed Component Analysis

### Formatting layer in `units.ts`
The formatting layer is the strongest part of the current testability profile. Every exported formatter takes numeric input plus a unit system and returns rounded output. This is the lowest-risk place to begin automated verification.

```mermaid
classDiagram
  class Types {
    +string units
    +boolean visibleMetrics
  }

  class UnitsModule {
    +unitLabels(units) object
    +convert(value, units, factor, offset) number
    +formatTemp(celsius, units) number
    +formatWind(kmh, units) number
    +formatPrecip(mm, units) number
    +formatSnowDepth(meters, units) number
  }

  Types --> UnitsModule : "referenced"
```

Test recommendations:

- Cover both `metric` and `imperial` outputs for each formatter.
- Round-trip typical values such as 0°C, -10°C, and positive temperatures.
- Verify that metric results pass through unchanged for inputs that are already in target units.
- Check precision thresholds rather than exact strings when floating-point comparisons are involved.

**Diagram sources**
- [units.ts:1-27](file://units.ts#L1-L27)
- [types.ts:1-84](file://types.ts#L1-L84)

**Section sources**
- [units.ts:1-27](file://units.ts#L1-L27)
- [types.ts:1-84](file://types.ts#L1-L84)

### Deterministic mappings in `constants.tsx`
The constants module contains three important exports.

`getInterpretation` maps a numeric WMO code and a daylight flag into a label plus icon element. Unknown codes fall back to a generic “Unknown” entry. Tests should verify:

- Known codes return the correct label.
- Day versus night affects whether icon rendering functions receive the expected argument.
- An unmapped numeric code falls back to the unknown interpretation.
- Repeated calls do not mutate shared objects.

`HELP_TEXTS` is a plain record of descriptive strings. It is valuable to assert that every key used by the UI exists here, so tooltip failures cannot appear silently after a refactor.

`DEFAULT_SETTINGS` defines the application’s starting configuration. Tests should assert:

- Required boolean fields exist.
- Default unit is `metric`.
- Metrics toggles match the expected defaults.
- Modifying the returned object does not alter defaults on subsequent imports.

**Section sources**
- [constants.tsx:1-132](file://constants.tsx#L1-L132)

### Service layer in `services/weather.ts`
The service module is intentionally small and focused. It constructs URL parameters, performs time-limited `fetch` calls, normalizes response status errors, and throws descriptive messages. It should remain the only place where real HTTP happens in component tests.

```mermaid
flowchart TD
  Call(["Caller invokes service"]) --> BuildUrl["Build query parameters"]
  BuildUrl --> Fetch["Call getJson with timeout and AbortSignal"]
  Fetch --> Ok{"Response ok?"}
  Ok -->|No| ThrowHttp["Throw HTTP status error"]
  Ok -->|Yes| Parse["Parse JSON body"]
  Parse --> ReturnData["Return typed result"]
  Fetch --> Timeout{"Timed out?"}
  Timeout -->|Yes| ThrowTimeout["Throw request timeout error"]
  Timeout -->|No| ReturnData
  ThrowHttp --> CallerError["Caller handles error"]
  ThrowTimeout --> CallerError
```

Current testability characteristics:

- Public functions accept explicit latitude/longitude or name and optional abort signals.
- Network boundaries are confined to this file, which keeps tests focused.
- Errors are thrown rather than swallowed, which makes error-handling paths verifiable.
- No mocking utilities exist yet, so tests must provide their own fetch or service mocks.

Recommended future tests:

- Valid parameters produce correctly encoded URLs.
- Non-ok responses throw with the expected message format.
- Timeouts throw a descriptive timed-out message.
- Aborted signals suppress stale updates.

Because there are no current error-surface assertions in tests, adding these behaviors would fill a meaningful gap.

**Diagram sources**
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)

**Section sources**
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)

### Application controller and persistence in `App.tsx`
`App.tsx` orchestrates search, geolocation, weather fetching, loading states, errors, and localStorage persistence. It uses stable keys for settings and last-location storage, which makes it suitable for future isolation.

Key points relevant to testing:

- Settings are loaded via `loadSettings`, which parses stored JSON and merges partial updates over `DEFAULT_SETTINGS`.
- Last location is loaded via `loadLastLocation`, which validates stored fields before use.
- Persistence goes through `saveJson`, which catches serialization errors.
- Error messaging uses a small helper to distinguish real `Error` instances from other values.

Testing guidance:

- Do not test `localStorage` globally unless each test restores previous state afterward.
- Wrap `localStorage.getItem`, `setItem`, and `JSON.parse` in a small adapter once tests are introduced, so the app can behave deterministically in Node.
- Assert the merged settings object rather than implementation-specific spread order.
- Assert that invalid stored data falls back to defaults instead of propagating parse errors.
- Prefer assertions on state transitions triggered by actions, rather than on React internals.

**Section sources**
- [App.tsx:1-200](file://App.tsx#L1-L200)

### UI composition in `components/WeatherDashboard.tsx`
The dashboard consumes weather data, formats values, selects hourly indices, computes daily summaries, and renders charts and icons. Much of its work derives state from props and passes data through `units.ts` and `constants.tsx`.

For testing, treat the component as an integration point rather than trying to micro-test its rendered markup. Instead:

- Extract pure index helpers such as the current-hour lookup and date parsing into named functions with predictable inputs and outputs.
- Write small unit tests for those helpers.
- Use shallow or wrapper-level component tests to confirm that formatted values and interpretations appear for representative inputs.
- Avoid asserting Tailwind classes; rely on semantic props and formatted strings.

Note that the dashboard also creates new Date objects and manipulates strings. These operations are relatively stable and can be tested with fixed ISO-like timestamps.

**Section sources**
- [components/WeatherDashboard.tsx:1-200](file://components/WeatherDashboard.tsx#L1-L200)

### Settings screen in `components/Settings.tsx`
The settings screen derives controls from `AppSettings`. Its primary concern is updating a settings object. Because it mutates only via setter dispatch, the component itself is easier to reason about once settings state is supplied as props.

Recommended focus:

- Verify that toggle handlers construct the expected next settings object.
- Verify that unit selection updates only the `units` field.
- Avoid direct DOM assertions where prop-driven snapshots are sufficient.

**Section sources**
- [components/Settings.tsx:1-150](file://components/Settings.tsx#L1-L150)
- [types.ts:1-84](file://types.ts#L1-L84)

## Dependency Analysis
The project’s dependencies are intentionally lightweight, and most runtime dependencies are unrelated to testing infrastructure. The absence of linting or testing tools is therefore an explicit gap that can be closed incrementally.

```mermaid
graph LR
  TsNode["TypeScript"]
  ViteNode["Vite"]
  ReactNode["React"]
  Capacitor["Capacitor packages"]
  Charts["Recharts"]
  Icons["Lucide icons"]
  Tailwind["Tailwind + Vite plugin"]

  App["App.tsx"]
  Dashboard["components/WeatherDashboard.tsx"]
  Settings["components/Settings.tsx"]
  Services["services/weather.ts"]
  Units["units.ts"]
  Constants["constants.tsx"]

  TsNode --> App
  TsNode --> Dashboard
  TsNode --> Settings
  TsNode --> Services
  TsNode --> Units
  TsNode --> Constants
  ViteNode --> App
  ReactNode --> App
  Capacitor --> App
  Charts --> Dashboard
  Icons --> Dashboard
  Icons --> Settings
  Tailwind --> App
```

**Diagram sources**
- [package.json:1-37](file://package.json#L1-L37)
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)
- [App.tsx](file://App.tsx)
- [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [components/Settings.tsx](file://components/Settings.tsx)
- [services/weather.ts](file://services/weather.ts)
- [units.ts](file://units.ts)
- [constants.tsx](file://constants.tsx)

The dependency direction is favorable for testing: formatting and constants depend on almost nothing except types. Networking is isolated in one service. Components compose smaller pieces rather than performing I/O themselves. The main coupling worth monitoring is `App.tsx`, which directly touches `localStorage` and the Capacitor geolocation API. Future refactoring should consider extracting those into interfaces or adapters.

**Section sources**
- [package.json:1-37](file://package.json#L1-L37)

## Performance Considerations
Testing overhead grows with test count and with slow browser-side fixtures. To keep feedback quick:

- Keep the initial test suite small and deterministic.
- Prefer unit tests over full-page render tests.
- Avoid real API calls; mock services even though they do not currently expose a test hook.
- Freeze clock or pass fixed timestamps for time-dependent logic.
- Cache snapshots of heavy chart configurations if component snapshots are used.

The current formatting layer is extremely fast, so adding many formatter assertions will not slow the suite noticeably.

## Troubleshooting Guide

### `npm run typecheck` fails after adding code
Start by inspecting the reported unused variable or unused parameter errors. Then determine whether the symbol is genuinely dead code or legitimately required at runtime. If it is required, remove the false positive by keeping the reference explicitly or narrowing the typing.

Common remediation patterns observed in the codebase style:

- Preserve intentionally referenced globals or utility symbols.
- Mark parameters as consumed, for example by assigning or logging them temporarily, while preparing a proper fix.
- Replace implicit `any` usages with explicit type annotations.

### `npm run build` succeeds but runtime UI breaks
The TypeScript gate does not validate runtime HTML generation, user navigation, or third-party component behavior. Check whether:

- A formatting function received an unexpected unit value.
- A WMO code was removed from the mapping without updating callers.
- A persisted setting schema changed without migration.
- A missing `HelpTexts` key returned a fallback string.

Use the existing error helpers and console reporting already present in networking and storage codepaths to locate failures quickly.

### Adding tests breaks because of DOM or fetch usage
The project has no test setup today. When introducing tests:

- Provide a minimal DOM shim if React testing is used in Node.
- Mock or wrap `fetch` for service tests.
- Wrap `localStorage` and `JSON` for persistence-related tests.
- Avoid importing components that attach global styles or mount the application root when only a pure function needs to be tested.

### Missing unused-variable warnings
If ESLint is added, review compiler options carefully. TypeScript already enables unused local variables and unused parameters, so redundant ESLint rules can duplicate effort. Start with unused import and general style rules before enabling stricter analysis that might conflict with build tooling.

**Section sources**
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [App.tsx:1-200](file://App.tsx#L1-L200)

## Conclusion
The Meteo project currently relies on TypeScript’s strict mode through `tsc --noEmit` and on the `build` script as its only automated gate. This is a solid minimum: it rejects invalid types before compilation proceeds, and it requires no extra tooling to operate. However, it does not lint source files beyond TypeScript’s own rules, does not execute behavioral tests, and has no automatic CI enforcement.

The codebase is well positioned for incremental improvement. The pure formatting functions in `units.ts`, the deterministic mappings in `constants.tsx`, the isolated networking in `services/weather.ts`, and the predictable localStorage keys in `App.tsx` all form a clean surface for test authoring. The immediate priorities should be:

1. Add ESLint for unused imports and variables.
2. Add Vitest or Jest with targeted formatter, constant, and service tests.
3. Make `npm run typecheck` a mandatory pull request check.
4. Gradually expand into persistence and UI integration tests once mocking utilities are introduced.

Deliberate design choices like the pure formatting layer and service-only networking aid testing. The principal gaps remaining are the lack of mocking utilities and the absence of error-surface assertions. Addressing those two gaps will convert the current type-only gate into a durable, confidence-building quality system.