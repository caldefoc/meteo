# Feature: Settings & Persisted Preferences

<cite>
**Referenced Files in This Document**
- [App.tsx](file://App.tsx)
- [components/Settings.tsx](file://components/Settings.tsx)
- [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [constants.tsx](file://constants.tsx)
- [types.ts](file://types.ts)
- [units.ts](file://units.ts)
- [services/weather.ts](file://services/weather.ts)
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
10. [Appendices](#appendices)

## Introduction

The Settings panel provides the user-facing control surface for application-wide appearance, measurement system, dashboard module visibility, and per-metric toggles. All settings are owned by `App.tsx` and persisted into `localStorage` under the key `meteo_settings`. When the user opens the modal, `App` passes the current `settings` object plus a `setSettings` updater to `components/Settings.tsx`; every toggle handler returns a new state object through React state, which causes both persistence and downstream effects to run.

This document describes each controlled setting, how the parent component stores and loads values, how persistence works, and exactly how the unit switch propagates to the weather data fetch and the chart recomputation. It also explains why extending `visibleMetrics` with new metric keys is opt-in safe because the loader merges the saved partial object over the default baseline rather than replacing it wholesale.

## Project Structure

The settings feature spans five files. The type shape and defaults live near the top level, while the runtime storage logic lives in `App.tsx` and the interactive form lives in `components/Settings.tsx`. The consumer that respects most of these flags is `components/WeatherDashboard.tsx`; `App.tsx` additionally uses `settings.darkMode` and `settings.units` to control the dark class and to participate in the data-fetch dependency chain.

```mermaid
graph TB
    Types["types.ts<br/>AppSettings interface"]
    Defaults["constants.tsx<br/>DEFAULT_SETTINGS"]
    App["App.tsx<br/>state, loadSettings, saveJson,<br/>dark-mode effect, settings persistence effect"]
    SettingsPanel["components/Settings.tsx<br/>toggle, setUnits, toggleMetric"]
    Dashboard["components/WeatherDashboard.tsx<br/>module visibility + visibleMetrics consumption"]
    Units["units.ts<br/>unitLabels + format functions"]
    WeatherService["services/weather.ts<br/>fetchWeather (no unit field selector)"]

    Types --> App
    Defaults --> App
    Defaults --> Types
    SettingsPanel --> App
    App --> Dashboard
    Dashboard --> Units
    App --> WeatherService
```

**Diagram sources**
- [types.ts:66-84](file://types.ts#L66-L84)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)
- [App.tsx:1-60](file://App.tsx#L1-L60)
- [components/Settings.tsx:1-40](file://components/Settings.tsx#L1-L40)
- [components/WeatherDashboard.tsx:1-20](file://components/WeatherDashboard.tsx#L1-L20)
- [units.ts:1-27](file://units.ts#L1-L27)
- [services/weather.ts:70-85](file://services/weather.ts#L70-L85)

**Section sources**
- [types.ts:66-84](file://types.ts#L66-L84)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)
- [App.tsx:1-220](file://App.tsx#L1-L220)
- [components/Settings.tsx:1-150](file://components/Settings.tsx#L1-L150)
- [components/WeatherDashboard.tsx:1-130](file://components/WeatherDashboard.tsx#L1-L130)

## Core Components

### `AppSettings` type

The `AppSettings` interface in `types.ts` declares six properties that drive the whole settings subsystem: three boolean display flags (`showChart`, `showMap`, `showRawData`), one boolean theme flag (`darkMode`), one enum string (`units` constrained to `'metric' | 'imperial'`), and one `visibleMetrics` map whose keys match exactly the metric labels declared in `components/Settings.tsx`. Any new entry added to `visibleMetrics` must therefore be present in `DEFAULT_SETTINGS`, or the UI will render it with the wrong initial value.

### `DEFAULT_SETTINGS` baseline

`constants.tsx` exports `DEFAULT_SETTINGS`, which initializes all display modules except raw JSON data as enabled, sets `darkMode` to `true`, selects `'metric'` units, and enables every metric in `visibleMetrics`. Because the loader spreads defaults first and then overlays the parsed stored object, previously unseen fields remain `undefined` instead of being coerced to any default; however, `visibleMetrics` is explicitly deep-merged so adding new metrics keeps existing ones intact.

### Settings props and handlers

`components/Settings.tsx` receives two props: `settings` of type `AppSettings` and `setSettings` as `React.Dispatch<React.SetStateAction<AppSettings>>`. Its internal helpers are:

| Handler | Effect on state | Downstream consequence |
|---|---|---|
| `toggle(key)` | Replaces `prev[key]` with its negated boolean | Triggers persistence effect and, if `key` is `darkMode`, the dark-class effect |
| `toggleMetric(key)` | Replaces `prev.visibleMetrics[key]` with its negation | No immediate side effect other than persistence |
| `setUnits(units)` | Replaces `prev.units` with the selected value | Re-runs the `fetchWeather` effect due to the dependency array containing `settings.units` |

All handlers use functional state updates, which makes them safe under concurrent events such as rapid clicks or nested re-renders.

### Default metric labels

`METRIC_LABELS` maps each `visibleMetrics` key to human-readable text used inside the form grid. Adding a new metric key requires registering a label here; otherwise the key will exist in state but no toggle button will render for it.

**Section sources**
- [types.ts:66-84](file://types.ts#L66-L84)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)
- [components/Settings.tsx:1-55](file://components/Settings.tsx#L1-L55)
- [components/Settings.tsx:80-150](file://components/Settings.tsx#L80-L150)

## Architecture Overview

The subsystem follows a unidirectional data flow pattern typical of React applications: the root component owns the source of truth, the settings panel renders from it, mutations go back through the parent, and side effects react to changed state.

```mermaid
sequenceDiagram
    participant User as "User"
    participant App as "App.tsx"
    participant Settings as "components/Settings.tsx"
    participant Storage as "localStorage"
    participant Doc as "document.documentElement"
    participant Fetch as "services/weather.ts"
    participant Dashboard as "components/WeatherDashboard.tsx"

    User->>App: Open settings modal
    App->>Settings: pass settings, setSettings
    Settings->>Settings: toggle / toggleMetric / setUnits
    Settings->>App: setSettings(new State)
    App->>Storage: saveJson("meteo_settings", state)
    alt Setting is darkMode
        App->>Doc: toggleClass("dark")
    else Setting is units
        App->>Fetch: effect depends on settings.units<br/>refetch(selectedLocation)
        Fetch-->>App: new WeatherData
        App->>Dashboard: new props + key change
        Dashboard->>Dashboard: useMemo recomputes charts using new units
    end
```

**Diagram sources**
- [App.tsx:18-22](file://App.tsx#L18-L22)
- [App.tsx:68-78](file://App.tsx#L68-L78)
- [App.tsx:125-148](file://App.tsx#L125-L148)
- [components/Settings.tsx:40-75](file://components/Settings.tsx#L40-L75)
- [components/WeatherDashboard.tsx:110-155](file://components/WeatherDashboard.tsx#L110-L155)
- [services/weather.ts:70-85](file://services/weather.ts#L70-L85)

## Detailed Component Analysis

### Settings panel control flow

The panel is rendered conditionally by `App.tsx` when `showSettings` is true, receiving `settings` and `setSettings` from the component’s own state. Each row inside the panel calls one of the handlers defined locally within `Settings`, which immediately delegates to the parent’s setter rather than managing local copies of the settings. This keeps configuration single-source-of-truth and avoids accidental drift between the form and the rest of the app.

```mermaid
flowchart TD
    Start([Panel Mount]) --> RenderRow["Render Appearance / Units / Modules / Metrics sections"]
    RenderRow --> ClickHandler{"Which control was clicked?"}
    ClickHandler -->|Dark Mode| ToggleDark["toggle('darkMode')"]
    ClickHandler -->|Units Choice| SetUnit["setUnits(new units)"]
    ClickHandler -->|Chart / Map / Raw Data| ToggleBool["toggle(showChart/showMap/showRawData)"]
    ClickHandler -->|Metric Checkbox| ToggleMetric["toggleMetric(metricKey)"]

    ToggleDark --> ParentSet["parent setSettings(prev => updated object)"]
    SetUnit --> ParentSet
    ToggleBool --> ParentSet
    ToggleMetric --> ParentSet

    ParentSet --> Persist["useEffect persists to localStorage"]
    ParentSet --> DarkEffect["useEffect toggles dark CSS class"]
    ParentSet --> UnitEffect["useEffect refetches weather<br/>because units changed"]
    UnitEffect --> Recompute["Dashboard useMemo recalculates charts"]
```

**Diagram sources**
- [App.tsx:260-310](file://App.tsx#L260-L310)
- [components/Settings.tsx:40-75](file://components/Settings.tsx#L40-L75)
- [components/Settings.tsx:80-150](file://components/Settings.tsx#L80-L150)

**Section sources**
- [App.tsx:260-310](file://App.tsx#L260-L310)
- [components/Settings.tsx:1-150](file://components/Settings.tsx#L1-L150)

### Persistence and loading pipeline

Loading happens during component initialization via the `loadSettings` helper passed to `useState`. The sequence is: attempt to read `meteo_settings`; return `DEFAULT_SETTINGS` when nothing is stored or when parsing fails or yields a non-object; parse and validate the stored value as a `Partial<AppSettings>`; merge defaults underneath the stored fields; then perform an explicit deep merge of `visibleMetrics` so older shapes without that field still produce a complete object. On failure, the error is logged through `console.error` and defaults are returned, which keeps the app usable even when `localStorage` is corrupted.

Saving occurs through a second `useEffect` keyed on the entire `settings` object. Every mutation produces a new object reference, so the effect always runs after the update. `saveJson` wraps `localStorage.setItem` in `try/catch` and logs failures without throwing, preventing a storage quota exception from crashing the page.

```mermaid
flowchart TD
    Init(["App mount"]) --> TryRead["read localStorage['meteo_settings']"]
    TryRead --> HasSaved{"Value exists?"}
    HasSaved -->|No| ReturnDefault["return DEFAULT_SETTINGS"]
    HasSaved -->|Yes| Parse["JSON.parse(value)"]
    Parse --> ValidType{"Valid object?"}
    ValidType -->|No| ReturnDefault
    ValidType -->|Yes| PartialMerge["{ ...DEFAULT_SETTINGS, ...partial }"]
    PartialMerge --> VisibleMerge["{ ...DEFAULT.visibleMetrics, ...partial.visibleMetrics }"]
    VisibleMerge --> StoreInState["useState holds merged AppSettings"]

    Save["settings mutation"] --> Persist["useEffect writes 'meteo_settings'"]
    Persist --> Stored["localStorage['meteo_settings'] = JSON.stringify(settings)"]
```

**Diagram sources**
- [App.tsx:14-35](file://App.tsx#L14-L35)
- [App.tsx:60-67](file://App.tsx#L60-L67)

**Section sources**
- [App.tsx:14-35](file://App.tsx#L14-L35)
- [App.tsx:60-67](file://App.tsx#L60-L67)

### Dark mode propagation

A dedicated `useEffect` watches only `settings.darkMode`. When it changes, `document.documentElement.classList.toggle('dark', value)` applies or removes the Tailwind `dark:` modifier scope from the root element. Because the class lives on `html`, every component that already uses Tailwind’s `dark:` utilities — including the page background, cards, inputs, map overlay, and dashboard gradients — switches automatically without passing props down. The mapping relies on the CSS classes embedded throughout `App.tsx`, `components/Settings.tsx`, and `components/WeatherDashboard.tsx`.

Because this effect has no cleanup dependencies beyond `darkMode`, running it during server-side rendering or before layout is stable is safe; it merely mutates a DOM class synchronously. If the dark class remains absent after toggling, inspect whether the custom CSS rule targeting the document root is loaded before the effect runs, and confirm that the Tailwind `darkMode` strategy is configured.

**Section sources**
- [App.tsx:68-72](file://App.tsx#L68-L72)

### Unit switch effect chain

Changing `settings.units` flows through several stages:

1. `setUnits(option.value)` builds a shallow copy of the previous state with only `units` replaced.
2. React schedules the `useEffect({ saveJson(SETTINGS_KEY, settings) }, [settings])` update, rewriting `meteo_settings`.
3. A second effect in `App.tsx` depends on `[selectedLocation, forecastDays, settings.units, refreshKey]`. Changing `units` makes that effect re-execute and call `fetchWeather(...)` again.
4. `fetchWeather` ignores the new units entirely and requests the same field set encoded in `CURRENT_FIELDS`, `HOURLY_FIELDS`, and `DAILY_FIELDS` from `services/weather.ts`.
5. Because the component is keyed by `${latitude}-${longitude}-${forecastDays}-${settings.units}`, the prop change also replaces the child instance, forcing `WeatherDashboard` to remount and recompute its derived values.
6. Inside `WeatherDashboard`, `dailyData` and `hourlyData` are wrapped in `useMemo` and declare `[data, units]` and `[hourly, nowIndex, units]` as dependencies respectively. The memoized results therefore rebuild with the new temperature, wind, precipitation, and snow units.

The important architectural nuance is that units do **not** influence the remote field selection. The service composes constant field lists rather than constructing them from `settings.units`. Consequently, swapping units performs an additional network round trip even though the query payload is unchanged. The practical benefit is consistency — the next view reflects both the new units and the latest fetched timestamp — but it can be optimized by removing `settings.units` from the `fetchWeather` dependency and letting the `useMemo` chains handle presentation-only recomputation.

```mermaid
stateDiagram-v2
    [*] --> MetricUnits : "default"
    MetricUnits --> ImperialUnits : "setUnits('imperial')"
    ImperialUnits --> MetricUnits : "setUnits('metric')"

    MetricUnits --> RefetchPending : "persistence effect saves meteo_settings"
    ImperialUnits --> RefetchPending : "persistence effect saves meteo_settings"
    RefetchPending --> WeatherUpdated : "fetchWeather effect re-runs"
    WeatherUpdated --> ChartsRecomputed : "Dashboard useMemo invalidates"
    ChartsRecomputed --> MetricUnits : "re-render complete"
    ChartsRecomputed --> ImperialUnits : "re-render complete"
```

**Diagram sources**
- [components/Settings.tsx:64-70](file://components/Settings.tsx#L64-L70)
- [App.tsx:74-78](file://App.tsx#L74-L78)
- [App.tsx:125-148](file://App.tsx#L125-L148)
- [components/WeatherDashboard.tsx:110-155](file://components/WeatherDashboard.tsx#L110-L155)
- [services/weather.ts:7-38](file://services/weather.ts#L7-L38)

**Section sources**
- [App.tsx:74-78](file://App.tsx#L74-L78)
- [App.tsx:125-148](file://App.tsx#L125-L148)
- [components/WeatherDashboard.tsx:110-155](file://components/WeatherDashboard.tsx#L110-L155)
- [units.ts:1-27](file://units.ts#L1-L27)
- [services/weather.ts:7-85](file://services/weather.ts#L7-L85)

### Module visibility controls

The `showChart`, `showMap`, and `showRawData` booleans gate rendering blocks inside `components/WeatherDashboard.tsx`. The dashboard checks `settings.showMap` before mounting `MapView`, and similar guards apply to chart and raw data regions. `showChart` controls the hourly and daily chart rendering blocks, while `showRawData` controls the exposed JSON viewer.

Because these are plain booleans in the shared `settings` object, changing any of them triggers both persistence and a full re-render. They are intentionally independent so users can reduce visual density without losing temperature or current conditions.

**Section sources**
- [types.ts:66-84](file://types.ts#L66-L84)
- [components/WeatherDashboard.tsx:130-160](file://components/WeatherDashboard.tsx#L130-L160)

### Per-metric checkboxes

Each checkbox toggles a single boolean inside `visibleMetrics`. The list is driven by iterating `Object.keys(METRIC_LABELS)`, so the rendered buttons are guaranteed to match the label registry. Toggling a metric does not affect fetching; it only removes or adds rendering rows inside the dashboard, such as `metrics.apparentTemp` guarding the feels-like line in the status card.

Adding a new metric requires coordinated changes in three places: the `visibleMetrics` union in `types.ts`, the default boolean in `DEFAULT_SETTINGS`, and the corresponding label entry in `METRIC_LABELS`. Missing any of these causes TypeScript errors or incorrect runtime behavior rather than silently falling back.

**Section sources**
- [components/Settings.tsx:40-55](file://components/Settings.tsx#L40-L55)
- [components/Settings.tsx:110-140](file://components/Settings.tsx#L110-L140)
- [types.ts:66-84](file://types.ts#L66-L84)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

## Dependency Analysis

The settings subsystem has a narrow but important dependency graph. Only three external types are referenced across the feature: `LocationData` for persisted location recovery, `WeatherData` for the fetched payload, and `AppSettings` as the configuration contract. `constants.tsx` does not depend on components but imports icon components, which are pure declarations used later by weather interpretation helpers rather than by the settings loader itself.

```mermaid
graph LR
    Settings["components/Settings.tsx"] --> Types["types.ts<br/>AppSettings"]
    App["App.tsx"] --> Types
    App --> Constants["constants.tsx<br/>DEFAULT_SETTINGS"]
    App --> WeatherSvc["services/weather.ts<br/>fetchWeather"]
    Dashboard["components/WeatherDashboard.tsx"] --> Types
    Dashboard --> Constants
    Dashboard --> UnitsMod["units.ts"]
    WeatherSvc --> Types
```

**Diagram sources**
- [components/Settings.tsx:1-8](file://components/Settings.tsx#L1-L8)
- [App.tsx:1-10](file://App.tsx#L1-L10)
- [components/WeatherDashboard.tsx:1-15](file://components/WeatherDashboard.tsx#L1-L15)
- [services/weather.ts:1](file://services/weather.ts#L1)

There are no circular imports within the settings path. `constants.tsx` imports icons but is never imported by `components/Settings.tsx` directly; the settings panel obtains its metric labels through its own `METRIC_LABELS` object. `App.tsx` imports `DEFAULT_SETTINGS` for loading, merging, and initial state. `WeatherDashboard` consumes both `DEFAULT_SETTINGS` (through HELP_TEXT reuse elsewhere) and `units.ts`, but not `constants.tsx` settings export.

**Section sources**
- [App.tsx:1-10](file://App.tsx#L1-L10)
- [components/Settings.tsx:1-8](file://components/Settings.tsx#L1-L8)
- [components/WeatherDashboard.tsx:1-15](file://components/WeatherDashboard.tsx#L1-L15)

## Performance Considerations

| Concern | Current behavior | Recommended approach |
|---|---|---|
| Unit change side effect | `settings.units` forces `fetchWeather` to run even though field queries do not change | Remove `settings.units` from the fetch dependency if presentation units should stay local; keep it only if fresh timestamps are required on unit change |
| Settings write frequency | Saving `meteo_settings` runs on every re-render where any property is new | Acceptable for this small config object; avoid wrapping it in a heavier reducer unless future growth introduces expensive mutations |
| Chart recomputation | `dailyData` and `hourlyData` memoize on `[data, units]` and `[hourly, nowIndex, units]` | Keep as-is; unnecessary recomputation is bounded by 48 hourly rows plus seven days |
| Dark mode cost | One synchronous `classList.toggle` per dark-mode change | Negligible and correct as implemented |
| Modal open/close cost | Settings panel mounts lazily when `showSettings` is true | No optimization needed until the modal contains heavy computations |
| Location persistence validation | `loadLastLocation` rejects malformed objects before restoring | Good defensive design; keep type narrowing consistent with `LocationData` |

Because the stored settings object is compact and written to disk on every change, the dominant performance factor is the additional network call triggered by unit changes, not storage latency. If analytics or telemetry were added to settings usage, debouncing the persistence effect would become relevant.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Settings reset after browser refresh

If preferences disappear, verify that the browser permits `localStorage` and that no extension blocks storage access. The loader catches `JSON.parse` exceptions and falls back to `DEFAULT_SETTINGS`, so a partially written file may be discarded. Clearing site data resets everything to defaults intentionally.

**Section sources**
- [App.tsx:14-35](file://App.tsx#L14-L35)

### Dark mode does not apply

Confirm the effect is registered and that `settings.darkMode` is the actual stored value rather than `undefined`. If a saved object omits `darkMode`, the spread assigns `undefined`, and `toggleClass('dark', undefined)` removes the class. Adding `darkMode: true` to every migrated snapshot fixes the regression. Also check whether a custom stylesheet overrides `.dark` selectors higher in specificity.

**Section sources**
- [App.tsx:68-72](file://App.tsx#L68-L72)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

### Unit switch does not refresh data

Remember that `fetchWeather` does not accept `units`; the dependency array inclusion is what causes the refetch. If you refactor the function signature, remove `settings.units` from the effect array and rely solely on the `useMemo` recomputation in `WeatherDashboard`. Otherwise, changing units will silently appear to do nothing if the effect is removed and no alternative invalidation exists.

**Section sources**
- [App.tsx:125-148](file://App.tsx#L125-L148)
- [services/weather.ts:70-85](file://services/weather.ts#L70-L85)

### New metric toggle is missing

Add the key to `METRIC_LABELS` in the settings component, expose it in `visibleMetrics` on `AppSettings`, and include it in `DEFAULT_SETTINGS`. The iteration uses `Object.keys(METRIC_LABELS)`, so the label map is the single source of rendered checkbox names.

**Section sources**
- [components/Settings.tsx:40-55](file://components/Settings.tsx#L40-L55)
- [types.ts:66-84](file://types.ts#L66-L84)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

### Persisted object becomes unusable after manual edit

Because the loader accepts any `object` that is not `null`, a truncated JSON array or a string value will fail validation and fall back to defaults. Log the caught error message when diagnosing manually edited storage entries. The partial merge only helps shape correctness; it cannot repair invalid primitive or null payloads.

**Section sources**
- [App.tsx:18-35](file://App.tsx#L18-L35)

## Conclusion

The Settings panel is deliberately minimal: it receives its configuration as props, delegates every mutation to the parent state dispatcher, and lets React’s effect system coordinate persistence, theme application, and data refetching. The `DEFAULT_SETTINGS` object acts as a resilient baseline, and the explicit `visibleMetrics` deep merge makes adding new chart metrics backward-compatible for existing snapshots. The only cross-cutting behavior worth highlighting is the unit switch path, which currently refetches weather data even though formatting happens purely client-side; treating units as presentation-only and relying on the dashboard’s memoization would eliminate the redundant request while preserving correct chart computation.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Generated `localStorage` snapshots

The persistence key for configuration is `meteo_settings`. A freshly initialized installation with all display modules enabled looks like a flattened JSON object with a nested `visibleMetrics` map. Example values produced by the current code paths include:

| Key | Type | Purpose |
|---|---|---|
| `showChart` | boolean | Show hourly and daily charts |
| `showMap` | boolean | Mount the embedded OSM map |
| `showRawData` | boolean | Expose the raw JSON region |
| `darkMode` | boolean | Apply the `dark` class to `html` |
| `units` | `'metric' \| 'imperial'` | Control temperature, wind, precipitation, and snow formatting |
| `visibleMetrics.humidity` | boolean | Toggle humidity reporting rows |
| `visibleMetrics.windSpeed` | boolean | Toggle wind speed and gusts |
| `visibleMetrics.apparentTemp` | boolean | Toggle feels-like line in the current-status card |
| `visibleMetrics.cloudCover` | boolean | Toggle cloud coverage blocks |
| `visibleMetrics.precipitation` | boolean | Toggle precipitation panels |

A migration-friendly snapshot contains only changed fields because the loader spreads `DEFAULT_SETTINGS` first. For example, storing `{ darkMode: false, units: 'imperial' }` still produces a fully populated `visibleMetrics` object after load. An old snapshot lacking `visibleMetrics` is normalized by merging `{ ...DEFAULT.visibleMetrics, ...undefined }`, which safely resolves to `DEFAULT.visibleMetrics`.

**Section sources**
- [App.tsx:14-35](file://App.tsx#L14-L35)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)
- [App.tsx:60-67](file://App.tsx#L60-L67)

### Migration notes for evolving `visibleMetrics`

When introducing a new metric, the safest rollout order is: add the type, add the default, add the label, then add the renderer guard. Existing installations retain their previous toggles because the partial `visibleMetrics` object is merged beneath the new defaults. Any pre-existing `false` values continue to override the newly inserted default, keeping hidden metrics hidden. Applications that clear storage explicitly should not treat a missing `visibleMetrics` field as a bug — it is a supported legacy state that normalizes to all enabled.

**Section sources**
- [App.tsx:18-35](file://App.tsx#L18-L35)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)