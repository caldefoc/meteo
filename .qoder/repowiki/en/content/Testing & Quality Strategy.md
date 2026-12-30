# Testing & Quality Strategy

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [tsconfig.json](file://tsconfig.json)
- [units.ts](file://units.ts)
- [constants.tsx](file://constants.tsx)
- [storage.ts](file://storage.ts)
- [types.ts](file://types.ts)
- [services/weather.ts](file://services/weather.ts)
- [App.tsx](file://App.tsx)
- [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [components/Settings.tsx](file://components/Settings.tsx)
- [components/MapView.tsx](file://components/MapView.tsx)
- [vite.config.ts](file://vite.config.ts)
- [tests/setup.ts](file://tests/setup.ts)
- [tests/fixtures.ts](file://tests/fixtures.ts)
- [tests/storage.test.ts](file://tests/storage.test.ts)
- [tests/constants.test.tsx](file://tests/constants.test.tsx)
- [tests/units.test.ts](file://tests/units.test.ts)
- [tests/weather-service.test.ts](file://tests/weather-service.test.ts)
- [tests/components/MapView.test.tsx](file://tests/components/MapView.test.tsx)
- [tests/components/Settings.test.tsx](file://tests/components/Settings.test.tsx)
- [tests/components/WeatherDashboard.test.tsx](file://tests/components/WeatherDashboard.test.tsx)
- [tests/app.test.tsx](file://tests/app.test.tsx)
</cite>

## Table of Contents
1. Introduction
2. Project Structure
3. Current Automated Quality Gate
4. Vitest Suite and Test Harness
5. Storage Tests
6. Constant and Unit Tests
7. Service Layer Tests
8. Component Integration Tests
9. Architecture Overview
10. Dependency Analysis
11. Performance Considerations
12. Troubleshooting Guide
13. Conclusion

## Introduction
This document describes the testing and quality strategy for the Meteo project as it stands, and explains how the Vitest suite is organized. The project currently has TypeScript checking enforced through `tsc --noEmit`, an ESLint step, and a 51-test Vitest suite that covers storage persistence, formatting functions, deterministic constant mappings, network service behavior, UI components, and full application flows. The automated gate runs on top of Vite and React tooling.

The recommended approach beyond the existing baseline is to keep TypeScript as the foundation, add ESLint for unused-variable enforcement beyond TypeScript's own rules, grow the Vitest suite toward branch-level coverage, wire `npm run typecheck` into a pull request check, and continue isolating side effects behind services. The codebase already makes much of this possible: a pure formatting layer, service-only networking, predictable localStorage keys, a shared test fixture factory, and a vitest setup file that configures globals and cleanup.

## Project Structure
The application separates concerns into a small set of modules rather than one large component tree:

- Types are centralized.
- A service module owns all external network requests.
- A formatting layer converts raw numeric weather values into units and rounded labels.
- Constants hold deterministic WMO weather descriptions, help text, and default settings.
- UI components depend on types, constants, and the formatting layer; only `App.tsx` and service callers invoke networking.
- All tests live under `tests/`, with a common setup file, reusable fixtures, storage and logic tests at the root, and per-component tests grouped inside `tests/components/`.

```mermaid
graph TB
  App["App.tsx"]
  Dashboard["components/WeatherDashboard.tsx"]
  Settings["components/Settings.tsx"]
  MapView["components/MapView.tsx"]
  Services["services/weather.ts"]
  Units["units.ts"]
  Constants["constants.tsx"]
  Storage["storage.ts"]
  Types["types.ts"]

  App --> Services
  App --> Storage
  App --> Constants
  Dashboard --> Units
  Dashboard --> Constants
  Dashboard --> Types
  Settings --> Types
  Settings --> Constants
  MapView --> Constants
  Services --> Types
  Services -.->|"HTTP"| OpenMeteo["Open-Meteo API"]
```

**Diagram sources**
- [App.tsx](file://App.tsx)
- [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [components/Settings.tsx](file://components/Settings.tsx)
- [components/MapView.tsx](file://components/MapView.tsx)
- [services/weather.ts](file://services/weather.ts)
- [units.ts](file://units.ts)
- [constants.tsx](file://constants.tsx)
- [storage.ts](file://storage.ts)
- [types.ts](file://types.ts)

**Section sources**
- [package.json:1-45](file://package.json#L1-L45)
- [types.ts:1-84](file://types.ts#L1-L84)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [storage.ts](file://storage.ts)

## Current Automated Quality Gate
Automated checks come from the scripts declared in `package.json`:

| Script | Command | Purpose |
|---|---|---|
| `typecheck` | `tsc --noEmit` | Type-checks without emitting output files. |
| `build` | `tsc --noEmit && vite build` | Runs type checking first, then builds the Vite bundle. |
| `test` | `vitest run` | Executes the full Vitest suite once. |
| `test:watch` | `vitest` | Runs Vitest in watch mode during development. |
| `dev` | `vite` | Starts the development server. |
| `preview` | `vite preview` | Serves the built output locally. |
| `android:sync` | `npm run build && cap sync android` | Rebuilds JavaScript assets and synchronizes with Capacitor. |
| `android:open` | `cap open android` | Opens the Android project. |

Two aspects make the current gate strong relative to its original simplicity:

- `tsconfig.json` enables strict mode, isolated modules, forced module detection, unused local variables, and unused parameters. This prevents accidental runtime errors caused by null references, implicit any assumptions, and loose type handling.
- The `build` script fails fast if `tsc --noEmit` fails. Any developer who runs `npm run build`, `npm run test`, or a similar automation pipeline will see type errors before assets reach production.

The gate now also executes a substantial behavioral test suite:

| Area | Primary source | Coverage focus |
|---|---|---|
| Test harness | `tests/setup.ts` | Jest-dom matchers, React Testing Library setup, DOM cleanup. |
| Fixtures | `tests/fixtures.ts` | Shared weather model and app-settings builders. |
| Persistence | `tests/storage.test.ts` | `loadSettings`, `loadLastLocation`, `saveJson`, and key names. |
| Constants | `tests/constants.test.tsx` | Every documented WMO code, fallback label, icon day/night swap, and `HELP_TEXTS` shape. |
| Formatting | `tests/units.test.ts` | Both unit systems and rounding behavior for every formatter. |
| Network service | `tests/weather-service.test.ts` | URL construction, error surfaces, timeout, and abort signals. |
| Components | `tests/components/*.tsx` | Rendering, user interaction, display toggles, and dialog behavior. |
| Application | `tests/app.test.tsx` | Launch restoration, search, retry, debounce, settings dialog. |

Deliberate gaps remain, but they are now measurable rather than invisible:

- There may still be no formal CI entry point unless one is added outside this repository.
- No mocking utilities exist beyond direct use of `vi.fn`, `vi.stubGlobal`, `vi.mock`, and manual factories.
- Error-surface assertions are present only where specific code paths were explicitly exercised, so remaining branches deserve future tests.

The practical consequence is that correctness now depends on human discipline plus TypeScript, behavioral tests, and the explicit gate commands defined in `package.json`.

**Section sources**
- [package.json:1-45](file://package.json#L1-L45)
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)

## Vitest Suite and Test Harness
The suite uses Vitest as the runner and `@testing-library/react` together with `@testing-library/jest-dom` for DOM assertions. The runtime dependencies for testing come from `devDependencies`: `vitest`, `jsdom`, `@testing-library/dom`, `@testing-library/jest-dom`, `@testing-library/react`, and `@testing-library/user-event`.

### Global setup
`tests/setup.ts` is executed once per test environment because Vitest picks it up through its configuration context:

- It imports `@testing-library/jest-dom/vitest`, which registers extended matchers such as `toBeInTheDocument`.
- It imports `cleanup` from `@testing-library/react`.
- It registers an `afterEach` hook that calls `cleanup`, ensuring detached elements and handlers created by rendered components do not leak between tests.

### Shared fixtures
`tests/fixtures.ts` provides deterministic data used by most higher-level tests:

| Export | Purpose |
|---|---|
| `CURRENT_TIME` | A fixed timestamp representing the "current" hour used by dashboard calculations. |
| `makeWeather(overrides?)` | Builds a complete `WeatherData` object with realistic hourly series, daily summaries, and a configurable `current` block. |
| `makeSettings(overrides?)` | Deep-merges a partial `AppSettings` over `DEFAULT_SETTINGS`, including the nested `visibleMetrics` object. |

The factory derives 72 hourly time slots around a known date and generates a seven-day forecast range. Because these values do not read configuration, the clock, or the network, they produce identical results under repeated runs. `makeSettings` deliberately spreads both the root defaults and the `visibleMetrics` map so that nested toggles can be replaced incrementally.

### Test organization
Tests are grouped by concern:

- Root-level tests cover modules with no UI surface: `storage.test.ts`, `constants.test.tsx`, `units.test.ts`, and `weather-service.test.ts`.
- Component tests live under `tests/components/` and render React trees using the Testing Library.
- `app.test.tsx` composes the top-level `App` component and exercises cross-cutting behavior including geolocation, search debouncing, persistent storage, fetch coordination, and dialog visibility.

### Running and growing the suite
Use `npm run test` for a single clean run, or `npm run test:watch` while writing tests. Add new suites next to their target module and reuse `makeWeather` and `makeSettings` rather than duplicating objects. Keep fixture data close to the behavior it supports instead of creating unrelated global fixtures.

**Section sources**
- [tests/setup.ts:1-7](file://tests/setup.ts#L1-L7)
- [tests/fixtures.ts:1-91](file://tests/fixtures.ts#L1-L91)
- [package.json:1-45](file://package.json#L1-L45)

## Storage Tests
`tests/storage.test.ts` verifies the persistence helpers exported from `storage.ts` and confirms that stable keys survive unchanged across refactors.

| Test group | Behavior verified |
|---|---|
| `loadSettings` | Returns `DEFAULT_SETTINGS` when nothing is saved, falls back to defaults when JSON is invalid, and merges partial saved data over defaults. |
| `loadLastLocation` | Restores a fully structured location, returns `null` when nothing is saved, returns `null` on corrupt JSON, and rejects entries missing required fields or containing wrong field types. |
| `saveJson` | Writes serializable data under the expected key so that a later parse produces the same value. |

The fixture uses `beforeEach` to clear `localStorage` before each test. This keeps the suite deterministic while allowing separate scenarios to pre-load different stored entries. `loadSettings` is tested against the exact `DEFAULT_SETTINGS` object imported from `constants.tsx`, which means changes to defaults automatically become part of the assertion contract.

Recommended future additions include branch-level assertions for every `catch` path in `saveJson`, and snapshot-style checks for merged `visibleMetrics` shapes if the metric toggle structure grows. Because the module reads `SETTINGS_KEY` and `LAST_LOCATION_KEY`, adding those constants to the test import list preserves the stability contract directly.

**Section sources**
- [tests/storage.test.ts:1-59](file://tests/storage.test.ts#L1-L59)

## Constant and Unit Tests
These two files form the smallest and fastest part of the suite and exercise the pure parts of the application.

### `tests/constants.test.tsx`
The test enumerates every documented WMO weather code and asserts that `getInterpretation(code, true)` maps to the documented label sequence. It also verifies three additional behaviors:

- An unmapped code such as `1234` returns the `"Unknown"` label.
- Day versus night affects the chosen Lucide icon, confirmed by asserting `lucide-sun` versus `lucide-moon` class presence on rendered icons.
- Every expected help key exists in `HELP_TEXTS`, has a string value, and exceeds 20 characters.

Because `render` from React Testing Library is used, the icon assertions exercise actual element creation rather than assuming mapping outcomes. This makes the test more expensive than a plain function call but stronger in practice.

### `tests/units.test.ts`
The formatting module is covered by focused assertions for each formatter:

| Formatter | Metrics asserted |
|---|---|
| `unitLabels` | Correct Celsius/km/h/mm/cm versus Fahrenheit/mph/in/ch symbols. |
| `formatTemp` | Rounding to one decimal for metric inputs, and conversion through the freezing and boiling points for imperial. |
| `formatWind` | Pass-through for km/h, and conversion to mph with boundary zeros. |
| `formatPrecip` | Metric rounding, and inch conversions at 25.4 mm and 12.7 mm. |
| `formatSnowDepth` | Meters to centimeters and meters to inches. |

These tests should remain free of randomness, timers, I/O, and DOM rendering. If a formatter gains additional logic, extend the nearest describe block with a case describing the new rule rather than introducing ad hoc assertions elsewhere.

**Section sources**
- [tests/constants.test.tsx:1-46](file://tests/constants.test.tsx#L1-L46)
- [tests/units.test.ts:1-61](file://tests/units.test.ts#L1-L61)

## Service Layer Tests
`tests/weather-service.test.ts` validates the HTTP-facing contracts implemented by `fetchWeather` and `searchLocations` while avoiding real network access.

| Scenario | Technique |
|---|---|
| Valid forecast request | Stub `fetch` globally and assert the composed URL origin, pathname, query parameters, timezone, and `AbortSignal` instance. |
| HTTP error response | Resolve `ok: false` with a status and assert the rejected message contains the status. |
| Request timeout | Use fake timers to advance 15 seconds and assert the `"Request timed out"` rejection. |
| Caller cancellation | Attach an `AbortController` signal and assert that aborting cancels the pending request. |
| Location search | Confirm English-language, count-limited queries and empty-result normalization. |
| Cleanup | `afterEach` clears globals via `vi.unstubAllGlobals`; timer tests use `useFakeTimers`/`useRealTimers`. |

The internal `neverCompletes` mock simulates a promise that only resolves after receiving the abort event, giving the timeout and cancellation paths reliable control. `SearchLocations` is verified both for normal results and for responses lacking a `results` array.

Future improvements should add assertions for malformed response bodies thrown or normalized by the service, and for partially populated coordinate pairs. The existing `ok` helper can be extended with body-shape validation rather than adding fragile inline mocks to each scenario.

**Section sources**
- [tests/weather-service.test.ts:1-87](file://tests/weather-service.test.ts#L1-L87)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)

## Component Integration Tests
Component tests verify user-facing contracts while avoiding Tailwind class assertions or fragile markup traversal.

### `tests/components/WeatherDashboard.test.tsx`
The suite renders a dashboard with a generated weather model and a default settings fixture, then asserts:

- Current conditions, description, and feels-like temperature appear in the hero section.
- The hourly timeline starts at the current hour and includes day labels.
- Forecast cards begin with "Today".
- Always-on metrics are visible, optional metrics respect toggle state, and imperial selection re-renders converted units.
- Help panels appear on click and disappear on a second click.
- Display-module toggles show or hide chart, map, and raw-data sections.
- Full meteorological breakdown categories and derived values render correctly.

The `metricValue` helper selects adjacent sibling text nodes by heading label, keeping assertions semantic rather than structural.

### `tests/components/Settings.test.tsx`
A small wrapper supplies settings state and exposes selected properties through `data-testid` outputs. Scenarios verify dark-mode switching, unit radio selection, individual metric toggling, and the presence of expected switches and checkboxes. This pattern isolates the Settings component from `App.tsx` while still validating composite behavior.

### `tests/components/MapView.test.tsx`
The MapView suite asserts the embedded OpenStreetMap URL bounds and marker coordinates, the scroll shield lifecycle, pointer-based interaction handover, and restoration of the shield when the pointer leaves the container. `userEvent` drives primary interactions, while `fireEvent` handles low-level mouse-leave cases that simulate native browser events.

### `tests/app.test.tsx`
`App` integration tests compose multiple subsystems:

| Flow | Assertion |
|---|---|
| Restore last location | A stored location triggers a forecast request using its coordinates. |
| Empty launch | No stored location shows the worldwide visibility prompt. |
| Error and recovery | A failed fetch shows an alert and "Try Again"; resuming succeeds. |
| Typing search | Autocomplete suggestions appear, selection saves a location, and a forecast request follows. |
| Debounce | Rapid input does not immediately call the geocoder; one call occurs after the pause. |
| Settings dialog | The dialog opens on button press and closes on the close action. |

`@capacitor/geolocation` is mocked with `vi.mock`, and a single `mockApi` helper intercepts the expected Open-Meteo endpoints without touching production URLs. `beforeEach` restores deterministic storage state, while `afterEach` releases stubbed globals.

**Section sources**
- [tests/components/WeatherDashboard.test.tsx:1-102](file://tests/components/WeatherDashboard.test.tsx#L1-L102)
- [tests/components/Settings.test.tsx:1-56](file://tests/components/Settings.test.tsx#L1-L56)
- [tests/components/MapView.test.tsx:1-45](file://tests/components/MapView.test.tsx#L1-L45)
- [tests/app.test.tsx:1-122](file://tests/app.test.tsx#L1-L122)

## Architecture Overview
The testing strategy aligns with the existing architecture. Logic stays pure where possible, side effects remain confined to services and persistence, and tests verify public contracts rather than internal machinery.

```mermaid
flowchart TD
  Start(["Change introduced"]) --> Typecheck["Run npm run typecheck"]
  Typecheck --> Lint{"ESLint configured?"}
  Lint -->|Yes| LintCheck["Run ESLint"]
  LintCheck --> Build["Run npm run build"]
  Build --> UnitTests{"Unit tests present?"}
  UnitTests -->|Yes| RunTests["Run npm run test"]
  UnitTests -->|No| Artifact["Artifact produced"]
  RunTests --> Artifact
  Lint -->|No| Build
  Typecheck -->|Fail| Block["Merge blocked until fixed"]
  UnitTests -->|Fail| Block
  Build -->|Fail| Block
```

**Diagram sources**
- [package.json:1-45](file://package.json#L1-L45)
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)

## Dependency Analysis
The project's dependencies are intentionally lightweight, and most runtime dependencies are unrelated to testing infrastructure. Testing tools were added deliberately and can be expanded without affecting production runtime code.

```mermaid
graph LR
  TsNode["TypeScript"]
  ViteNode["Vite"]
  ReactNode["React"]
  Capacitor["Capacitor packages"]
  Charts["Recharts"]
  Icons["Lucide icons"]
  Tailwind["Tailwind + Vite plugin"]
  VitestNode["Vitest"]
  TestingLib["Testing Library"]
  JSDOM["jsdom"]

  App["App.tsx"]
  Dashboard["components/WeatherDashboard.tsx"]
  Settings["components/Settings.tsx"]
  MapView["components/MapView.tsx"]
  Services["services/weather.ts"]
  Units["units.ts"]
  Constants["constants.tsx"]

  TsNode --> App
  TsNode --> Dashboard
  TsNode --> Settings
  TsNode --> MapView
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
  VitestNode --> Tests["tests/*"]
  TestingLib --> Tests
  JSDOM --> Tests
```

**Diagram sources**
- [package.json:1-45](file://package.json#L1-L45)
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)
- [App.tsx](file://App.tsx)
- [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [components/Settings.tsx](file://components/Settings.tsx)
- [components/MapView.tsx](file://components/MapView.tsx)
- [services/weather.ts](file://services/weather.ts)
- [units.ts](file://units.ts)
- [constants.tsx](file://constants.tsx)
- [tests/*](file://tests/)

The dependency direction remains favorable for testing. Formatting and constants depend only on types and React. Networking is isolated in one service. Components compose smaller pieces rather than performing I/O themselves. The main coupling worth monitoring is `App.tsx`, which touches `localStorage`, the geolocation API, and multiple services. Future refactoring should consider extracting those into interfaces or adapters when integration complexity grows.

**Section sources**
- [package.json:1-45](file://package.json#L1-L45)

## Performance Considerations
Testing overhead grows with test count and with slow browser-side fixtures. To keep feedback quick:

- Keep the initial suite small and deterministic.
- Prefer unit tests over full-page render tests.
- Avoid real API calls; the current suite already stubs `fetch` and mocks Capacitor.
- Freeze the clock or pass fixed timestamps for time-dependent logic.
- Cache snapshots of heavy chart configurations if component snapshots are used.
- Keep DOM-heavy tests grouped near the components they verify.

The formatting layer and constant mappings execute instantly, so expanding formatter and mapping tests will not noticeably affect total run time. The larger cost comes from React rendering and simulated user interaction, which is why `tests/app.test.tsx` deliberately scopes its scenarios instead of rendering unnecessary subgraphs.

## Troubleshooting Guide

### `npm run typecheck` fails after adding code
Start by inspecting the reported unused variable or unused parameter errors. Determine whether the symbol is genuinely dead code or legitimately required at runtime. If it is required, remove the false positive by keeping the reference explicitly or narrowing the typing.

Common remediation patterns observed in the codebase style:

- Preserve intentionally referenced globals or utility symbols.
- Mark parameters as consumed while preparing a proper fix.
- Replace implicit `any` usages with explicit type annotations.

### `npm run build` succeeds but runtime UI breaks
The TypeScript gate does not validate runtime HTML generation, user navigation, or third-party component behavior. Check whether:

- A formatting function received an unexpected unit value.
- A WMO code was removed from the mapping without updating callers.
- A persisted setting schema changed without migration.
- A missing `HelpTexts` key returned a fallback string.

Add a failing Vitest case rather than relying on manual verification.

### Missing unused-variable warnings
If ESLint is added, review compiler options carefully. TypeScript already enables unused local variables and unused parameters, so redundant ESLint rules can duplicate effort. Start with unused import and general style rules before enabling stricter analysis that might conflict with build tooling.

### Adding tests breaks because of DOM or fetch usage
Provide a minimal DOM shim if React testing is used in Node. Mock or wrap `fetch` for service tests, and wrap `localStorage` and `JSON` for persistence-related tests. The current suite relies on jsdom and global stubbing, so avoid importing components that mount the application root when only a pure function needs to be tested.

### Stale globals leak between tests
Use `afterEach` hooks for cleanup. The existing suite already calls `cleanup` from React Testing Library and `vi.unstubAllGlobals` after each test. New tests interacting with timers, global `fetch`, or window properties should follow the same pattern rather than relying on test isolation alone.

### `getLocation` or `getCurrentPosition` behaves inconsistently in tests
`tests/app.test.tsx` mocks `@capacitor/geolocation` once at module scope. Additional tests that require different position behavior should supply separate mocks through `vi.doMock` or replace the module within a `describe` block, then restore the original after the group finishes.

**Section sources**
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)
- [tests/setup.ts:1-7](file://tests/setup.ts#L1-L7)
- [tests/weather-service.test.ts:1-87](file://tests/weather-service.test.ts#L1-L87)
- [tests/app.test.tsx:1-122](file://tests/app.test.tsx#L1-L122)

## Conclusion
The Meteo project no longer relies solely on TypeScript checking. Its quality gate consists of three layers:

1. **Type safety** — `tsc --noEmit` enforces strict typing and catches structural errors before compilation.
2. **Behavioral verification** — the 51-test Vitest suite covers storage persistence, unit formatting, constant mappings, service boundaries, component interactions, and application launch/search/retry flows.
3. **Build sequencing** — `npm run build` runs type checking before asset generation, and `npm run test` offers a single command for behavioral verification.

The deliberate design choices that make this possible are clear. A pure formatting layer accepts straightforward arguments and returns deterministic numbers. Deterministic constants expose mappings and defaults without reading the environment. A dedicated service owns all HTTP behavior. Stable localStorage keys persist state through named constants. Shared test fixtures eliminate duplicated weather and settings models.

The principal gaps remain targeted and actionable: there are no centralized mocking utilities beyond Vitest's own functions, some unasserted branches still rely on manual verification, and there is no repository-scoped CI gate unless one is added externally. The next priorities are therefore modest extensions to the existing suite—branch-level assertions for remaining service and storage paths, optional UI error paths, and coverage reports—plus making `npm run typecheck` a mandatory pull request check. With those steps, the current type-only foundation becomes a durable, confidence-building quality system.