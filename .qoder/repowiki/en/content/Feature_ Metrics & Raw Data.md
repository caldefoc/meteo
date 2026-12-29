# Feature: Metrics & Raw Data

<cite>
**Referenced Files in This Document**
- [WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [Settings.tsx](file://components/Settings.tsx)
- [App.tsx](file://App.tsx)
- [constants.tsx](file://constants.tsx)
- [types.ts](file://types.ts)
- [units.ts](file://units.ts)
- [weather.ts](file://services/weather.ts)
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

## Introduction

This document explains the two developer-facing presentation features inside the weather dashboard:

- The **metrics grid**: a compact row of small metric tiles whose visibility is controlled by `settings.visibleMetrics`. It renders humidity, wind speed (plus gusts), apparent temperature, cloud cover, and precipitation.
- The **raw JSON viewer**: an optional debug panel that serializes the current weather payload to a human-readable monospaced block.

Both features are implemented primarily inside `WeatherDashboard.tsx` and are configured through the settings layer in `App.tsx` and `Settings.tsx`. The metrics themselves come from the Open-Meteo API shape defined in `types.ts`, with numeric conversions handled by `units.ts`. Technical field help content lives as glossary strings in `constants.tsx`.

The goal is to make clear which state controls each visible tile, how raw numbers flow into human-friendly values, how tooltips are sourced, and how to use the raw data dump for diagnosing mismatches between network payloads and the TypeScript model.

## Project Structure

The feature spans several focused modules rather than one large file. The following diagram maps how the UI components, types, unit formatters, constants, and services interact when rendering metrics and the raw JSON pane.

```mermaid
graph TB
    App["App component<br/>State owner"]
    WeatherDashboard["WeatherDashboard component<br/>Metrics and raw data renderer"]
    SettingsComponent["Settings component<br/>Visible-metrics toggles"]
    ConstantsModule["constants.tsx<br/>HELP_TEXTS and default settings"]
    TypesModule["types.ts<br/>WeatherData, AppSettings"]
    UnitsModule["units.ts<br/>unitLabels and formatters"]
    WeatherService["services/weather.ts<br/>fetchWeather"]

    App --> WeatherDashboard
    App --> SettingsComponent
    SettingsComponent --> App
    WeatherDashboard --> ConstantsModule
    WeatherDashboard --> UnitsModule
    WeatherDashboard --> TypesModule
    App --> WeatherService
```

**Diagram sources**
- [App.tsx:1-40](file://App.tsx#L1-L40)
- [App.tsx:201-330](file://App.tsx#L201-L330)
- [WeatherDashboard.tsx:1-45](file://components/WeatherDashboard.tsx#L1-L45)
- [WeatherDashboard.tsx:265-365](file://components/WeatherDashboard.tsx#L265-L365)
- [Settings.tsx:1-30](file://components/Settings.tsx#L1-L30)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [types.ts:1-84](file://types.ts#L1-L84)
- [units.ts:1-27](file://units.ts#L1-L27)
- [weather.ts:1-88](file://services/weather.ts#L1-L88)

### Relevant Modules

| Module | Responsibility |
|---|---|
| `App.tsx` | Owns `settings`, `weatherData`, persistence, and passes props down. Also provides `showRawData` and `visibleMetrics` defaults via local storage merging. |
| `WeatherDashboard.tsx` | Renders the small metric boxes, technical rows, chart sections, and the raw JSON dump. Controls current-hour selection and tooltip state. |
| `Settings.tsx` | Exposes user-facing switches for dark mode, units, display modules, and per-metric visibility. |
| `constants.tsx` | Defines `HELP_TEXTS`, `getInterpretation`, and `DEFAULT_SETTINGS`, including the initial `visibleMetrics` flags. |
| `types.ts` | Declares `WeatherData`, `AppSettings`, and their `current`, `hourly`, and `daily` substructures. |
| `units.ts` | Provides `unitLabels`, `formatTemp`, `formatWind`, `formatPrecip`, and `formatSnowDepth`. |
| `services/weather.ts` | Requests only the fields used by the dashboard and returns typed `WeatherData`. |

**Section sources**
- [App.tsx:1-40](file://App.tsx#L1-L40)
- [App.tsx:201-330](file://App.tsx#L201-L330)
- [WeatherDashboard.tsx:1-45](file://components/WeatherDashboard.tsx#L1-L45)
- [Settings.tsx:1-30](file://components/Settings.tsx#L1-L30)
- [constants.tsx:110-132](file://constants.tsx#L110-L132)
- [types.ts:1-84](file://types.ts#L1-L84)
- [units.ts:1-27](file://units.ts#L1-L27)
- [weather.ts:1-88](file://services/weather.ts#L1-L88)

## Core Components

Two lightweight presentational components drive this feature.

### SmallMetricBox

`SmallMetricBox` is a single-purpose tile. It accepts:

- An icon element.
- A label string shown above the value.
- A value that may be a number or string.
- An optional trailing unit string, defaulting to an empty string.

It is not responsible for parsing numbers, formatting units, or reading settings. Instead, the parent grid decides both whether the box exists and what value it receives. This keeps the component small and testable while allowing the metrics section to decide how much processing each tile needs.

For example, humidity passes the raw number directly and appends its own percent symbol, wind speed formats through `formatWind` and uses the unit label from `unitLabels(settings.units)`, and precipitation formats through `formatPrecip` before displaying it with the selected unit prefix.

### TechnicalRow

`TechnicalRow` represents one technical field with four responsibilities:

1. Render the field title.
2. Render the formatted value and its unit suffix.
3. Render a Help button that opens or closes a tooltip.
4. Look up the human-readable explanation from `HELP_TEXTS` using `helpKey`.

The component does not itself load anything from the glossary. Its props already include the resolved `tooltipOpen` flag and the `onToggleTooltip` callback supplied by `WeatherDashboard`. When the tooltip is open, the component displays `HELP_TEXTS[helpKey]` with a fallback text for unknown keys. This makes `helpKey` the single source of truth for tooltip lookup while keeping the component stateless beyond its own toggle prop.

The current dashboard holds `activeTooltip` in `useState` and computes each `TechnicalRow.tooltipOpen` by comparing the stored key to the row's own key. Closing any tooltip clears that key.

**Section sources**
- [WeatherDashboard.tsx:27-75](file://components/WeatherDashboard.tsx#L27-L75)
- [WeatherDashboard.tsx:205-260](file://components/WeatherDashboard.tsx#L205-L260)
- [constants.tsx:100-132](file://constants.tsx#L100-L132)

## Architecture Overview

The metrics and raw-data feature follows a small declarative pipeline.

1. `App` loads persisted settings and weather data.
2. `WeatherDashboard` receives `data` and `settings`.
3. The metrics section reads `settings.visibleMetrics`.
4. Each enabled metric reads one field from `current` or `hourly`.
5. Numeric values are formatted by `units.ts`.
6. Unit labels come from `unitLabels(units)`.
7. The raw data section conditionally runs `JSON.stringify(data, null, 2)` on the full response object.

The following diagram shows how one metric flows from settings through the dashboard to the screen.

```mermaid
flowchart TD
    SettingsState["App settings.state<br/>visibleMetrics.humidity = true"]
    DashboardProps["WeatherDashboard props<br/>data and settings"]
    Grid["Key Metrics grid<br/>conditional blocks"]
    Formatter["units.ts<br/>format functions"]
    Labeler["units.ts<br/>unitLabels(units)"]
    Tile["SmallMetricBox"]
    Screen["UI surface"]

    SettingsState --> DashboardProps
    DashboardProps --> Grid
    Grid --> Tile
    Grid --> Formatter
    Grid --> Labeler
    Formatter --> Tile
    Labeler --> Tile
    Tile --> Screen
```

**Diagram sources**
- [WeatherDashboard.tsx:88-110](file://components/WeatherDashboard.tsx#L88-L110)
- [WeatherDashboard.tsx:246-275](file://components/WeatherDashboard.tsx#L246-L275)
- [units.ts:1-27](file://units.ts#L1-L27)

## Detailed Component Analysis

### Visible Metric Grid

The grid is built with a responsive two-column Tailwind grid and contains eight entries. Visibility depends on `settings.visibleMetrics`, but the presence of some tiles also depends solely on conditional rendering rather than the boolean flags for every field.

| Visible Metric Key | Source Field | Display Label | Formatting | Visibility Rule |
|---|---|---|---|---|
| `humidity` | `current.relative_humidity_2m` | Humidity | Raw number with `%` suffix | Conditional on `metrics.humidity` |
| Wind Speed | `current.wind_speed_10m` | Wind Speed | `formatWind`, appended with `u.wind` | Conditional on `metrics.windSpeed` |
| Wind Gusts | `current.wind_gusts_10m` | Wind Gusts | `formatWind`, appended with `u.wind` | Conditional on `metrics.windSpeed` |
| Cloud Cover | `current.cloud_cover` | Cloud Cover | Raw percentage with `%` suffix | Conditional on `metrics.cloudCover` |
| Precipitation | `current.precipitation` | Precipitation | `formatPrecip`, appended with `u.precip` | Conditional on `metrics.precipitation` |

Humidity, cloud cover, and pressure are displayed without conversion because their server units already match the chosen presentation style. Wind speed, wind gusts, and precipitation are passed through the appropriate unit formatter. The `u.wind`, `u.precip`, and other unit symbols come from `unitLabels(settings.units)`.

Although the objective highlights humidity, wind speed, apparent temperature, cloud cover, and precipitation, the implementation routes apparent temperature through the large gradient status banner rather than through `SmallMetricBox`. The banner checks `metrics.apparentTemp` and then shows a “Feels like” line rendered with `formatTemp(current.apparent_temperature, units)`. Therefore:

- The **grid** controls `humidity`, `windSpeed`, `cloudCover`, and `precipitation`.
- The **apparent temperature control** controls a secondary banner line using `formatTemp` instead of a small box.
- The same five keys appear together in `visibleMetrics`, but apparent temperature has no dedicated SmallMetricBox tile.

Other visible entries such as Pressure, Day Cycle, and Exposure are always rendered. They do not consume the five keys documented in the objective.

**Section sources**
- [WeatherDashboard.tsx:88-110](file://components/WeatherDashboard.tsx#L88-L110)
- [WeatherDashboard.tsx:150-185](file://components/WeatherDashboard.tsx#L150-L185)
- [WeatherDashboard.tsx:246-275](file://components/WeatherDashboard.tsx#L246-L275)
- [units.ts:1-27](file://units.ts#L1-L27)
- [types.ts:1-84](file://types.ts#L1-L84)

#### Grid Rendering Flow

```mermaid
flowchart TD
    Start(["Render Key Metrics grid"])
    CheckHumidity{"metrics.humidity?"}
    HumidityBox["SmallMetricBox:<br/>relative_humidity_2m, %, Humidity"]
    CheckWind{"metrics.windSpeed?"}
    WindBox["SmallMetricBox:<br/>wind_speed_10m, unitLabels, Wind Speed"]
    GustBox["SmallMetricBox:<br/>wind_gusts_10m, unitLabels, Wind Gusts"]
    CheckCloud{"metrics.cloudCover?"}
    CloudBox["SmallMetricBox:<br/>cloud_cover, %, Cloud Cover"]
    CheckPrecip{"metrics.precipitation?"}
    PrecipBox["SmallMetricBox:<br/>formatPrecip(current.precipitation), u.precip, Precipitation"]
    AlwaysPressure["SmallMetricBox:<br/>surface_pressure, hPa, Pressure"]
    AlwaysDay["SmallMetricBox:<br/>sunrise/sunset pair"]
    AlwaysExposure["SmallMetricBox:<br/>sunshine_duration converted to hours"]

    Start --> CheckHumidity
    CheckHumidity -->|Yes| HumidityBox
    CheckHumidity -->|No| CheckWind
    HumidityBox --> CheckWind
    CheckWind -->|Yes| WindBox
    CheckWind -->|No| CheckCloud
    WindBox --> GustBox
    GustBox --> CheckCloud
    CheckCloud -->|Yes| CloudBox
    CheckCloud -->|No| CheckPrecip
    CloudBox --> CheckPrecip
    CheckPrecip -->|Yes| PrecipBox
    CheckPrecip -->|No| AlwaysPressure
    PrecipBox --> AlwaysPressure
    AlwaysPressure --> AlwaysDay
    AlwaysDay --> AlwaysExposure
    AlwaysExposure --> End(["Grid complete"])
```

**Diagram sources**
- [WeatherDashboard.tsx:246-275](file://components/WeatherDashboard.tsx#L246-L275)
- [units.ts:1-27](file://units.ts#L1-L27)

### Apparent Temperature Routing

Apparent temperature is not part of the SmallMetricBox list. Instead, `WeatherDashboard` computes the current time index and calls `formatTemp(current.apparent_temperature, units)` inside a conditional block guarded by `metrics.apparentTemp`.

This separation matters for maintainability. Adding an apparent-temperature tile would require either introducing another flag or refactoring the banner. Because the key already exists in `visibleMetrics`, developers should treat the flag as intentional rather than unused. Removing the banner guard would hide the “Feels like” line even if the grid remains unchanged.

**Section sources**
- [WeatherDashboard.tsx:88-110](file://components/WeatherDashboard.tsx#L88-L110)
- [WeatherDashboard.tsx:150-185](file://components/WeatherDashboard.tsx#L150-L185)
- [types.ts:74-84](file://types.ts#L74-L84)

### TechnicalRow and HELP_TEXTS Lookup

Each technical row receives a `helpKey`. On click, the handler sets `activeTooltip` to that key. On render, the component compares `activeTooltip` to its own `helpKey`. If they match, an absolutely positioned tooltip appears under the row; otherwise nothing is shown. Clicking the help button again flips the key back to `null`, closing all tooltips.

This design avoids maintaining per-row tooltip state. There is exactly one tooltip owner, and multiple rows can share the same `helpKey`. For example, wind-related rows and pressure rows reuse existing glossary keys where the meaning is similar.

The displayed help text comes from `HELP_TEXTS[helpKey]`. Missing keys fall back to a generic meteorological explanation rather than rendering `undefined`. This makes `TechnicalRow` safe to reuse after adding new rows without immediately breaking tooltip rendering.

The glossary itself is a flat dictionary keyed by human-facing labels such as `"Relative Humidity"`, `"Wind Speed"`, `"Precipitation"`, `"Soil Moisture"`, and `"Weather Code"`. The dashboard constructs most titles to match those keys. Some titles differ slightly, so matching title and glossary key is important when adding rows.

**Section sources**
- [WeatherDashboard.tsx:55-75](file://components/WeatherDashboard.tsx#L55-L75)
- [WeatherDashboard.tsx:205-260](file://components/WeatherDashboard.tsx#L205-L260)
- [constants.tsx:100-125](file://constants.tsx#L100-L125)

### Raw JSON Dump Toggle

The raw JSON pane is hidden by default. Its visibility is controlled entirely by `settings.showRawData`, whose default value is `false` in `constants.tsx`. The `Settings` module exposes a “Show Raw JSON” toggle backed by the same setting object.

When enabled, `WeatherDashboard` renders a scrollable code block containing:

```
JSON.stringify(data, null, 2)
```

This produces an indented, monospaced representation of the whole `weatherData` value currently held in the dashboard's props. It is therefore useful for verifying:

- Whether the remote API returned an unexpected top-level shape.
- Whether `current`, `hourly`, or `daily` arrays contain more or fewer items than expected.
- Whether a new field name arrived from the server but is missing from `WeatherData`.
- Whether values were unexpectedly `null`, `undefined`, a string, or a different number type.

Because `data` is the full Open-Meteo response, enabling the panel increases layout size and creates a long string during re-render whenever the weather object changes.

The settings loader also merges partial saved settings over the defaults. If old localStorage contains only a subset of `visibleMetrics`, the loader spreads the defaults first and then the parsed subset second. This preserves undefined visibility keys rather than wiping them to `false`.

**Section sources**
- [constants.tsx:110-132](file://constants.tsx#L110-L132)
- [App.tsx:12-35](file://App.tsx#L12-L35)
- [Settings.tsx:120-150](file://components/Settings.tsx#L120-L150)
- [WeatherDashboard.tsx:356-364](file://components/WeatherDashboard.tsx#L356-L364)

#### Raw Data Rendering Flow

```mermaid
sequenceDiagram
    participant User as "User"
    participant SettingsModal as "Settings modal"
    participant App as "App component"
    participant Dashboard as "WeatherDashboard"
    participant Renderer as "pre renderer"

    User->>SettingsModal: Toggle Show Raw JSON
    SettingsModal->>App: Update settings.showRawData
    App->>Dashboard: Pass updated settings
    Dashboard->>Dashboard: Read settings.showRawData
    alt Setting enabled
        Dashboard->>Renderer: Render pre block
        Renderer->>Renderer: JSON.stringify(weatherData, null, 2)
        Renderer-->>User: Indented JSON tree
    else Setting disabled
        Dashboard-->>User: Do not render raw data section
    end
```

**Diagram sources**
- [App.tsx:201-260](file://App.tsx#L201-L260)
- [Settings.tsx:120-150](file://components/Settings.tsx#L120-L150)
- [WeatherDashboard.tsx:356-364](file://components/WeatherDashboard.tsx#L356-L364)

## Dependency Analysis

The feature’s direct dependencies are intentionally shallow.

```mermaid
graph LR
    WeatherDashboard["WeatherDashboard.tsx"]
    Types["types.ts"]
    Units["units.ts"]
    Constants["constants.tsx"]
    Settings["Settings.tsx"]
    AppMain["App.tsx"]
    WeatherSvc["services/weather.ts"]

    WeatherDashboard --> Types
    WeatherDashboard --> Units
    WeatherDashboard --> Constants
    Settings --> Types
    AppMain --> Types
    AppMain --> Constants
    AppMain --> WeatherDashboard
    AppMain --> Settings
    AppMain --> WeatherSvc
```

**Diagram sources**
- [WeatherDashboard.tsx:1-12](file://components/WeatherDashboard.tsx#L1-L12)
- [WeatherDashboard.tsx:246-364](file://components/WeatherDashboard.tsx#L246-L364)
- [Settings.tsx:1-30](file://components/Settings.tsx#L1-L30)
- [App.tsx:1-18](file://App.tsx#L1-L18)
- [constants.tsx:1-15](file://constants.tsx#L1-L15)
- [units.ts:1-3](file://units.ts#L1-L3)

| Dependency | Direction | Reason |
|---|---|---|
| `types.ts` | Dashboard → Types | `WeatherData`, `AppSettings`, and `hourly`/`current` structures define allowed property access. |
| `units.ts` | Dashboard → Units | Formatting and unit-label resolution keep metric values consistent across the grid and technical rows. |
| `constants.tsx` | Dashboard → Constants | Glossary lookup and default settings origin. |
| `Settings.tsx` | App ↔ Settings | Settings component mutates `setSettings`; it never touches raw weather data. |
| `App.tsx` | App → All | State ownership, persistence, and props distribution. |
| `services/weather.ts` | App → Service | Request construction defines which fields the network actually returns. |

There are no circular imports among these modules. The service layer only returns data. Components import configuration and formatters but do not pass setters back into the service. Settings components only dispatch `setSettings`, which `App` persists and forwards downstream.

**Section sources**
- [WeatherDashboard.tsx:1-12](file://components/WeatherDashboard.tsx#L1-L12)
- [WeatherDashboard.tsx:246-364](file://components/WeatherDashboard.tsx#L246-L364)
- [App.tsx:1-40](file://App.tsx#L1-L40)
- [types.ts:1-84](file://types.ts#L1-L84)
- [weather.ts:1-88](file://services/weather.ts#L1-L88)

## Performance Considerations

### SmallMetricBox

Rendering a small metric box is cheap. It presents a label, an icon, a value, and a unit. Any formatting happens at the caller site. Passing already-formatted values to the box keeps memoization simple and avoids duplicating formatter logic.

Recomputing `u = unitLabels(settings.units)` on every render is negligible because it is a fast lookup. However, calling `formatTemp`, `formatWind`, or `formatPrecip` for every metric still performs rounding and optional conversion on every dashboard update. These costs are small compared to network I/O and chart rendering, so they are acceptable for the current dataset.

If many additional metrics are added, wrapping the metric array in `useMemo` could avoid repeated formatter invocations when only unrelated props change. That optimization is optional today because each call processes one scalar value.

### TechnicalRow

Each technical row stores no local tooltip state. The shared `activeTooltip` string causes only one React update when clicked. Rendering all rows is linear in the number of rows, and tooltip lookup is an object read by key. Neither operation scales with the size of the weather payload.

One minor cost is that several rows share the same `helpKey`. Reusing keys is convenient, but it means clicking one row closes another row that was showing identical or overlapping help text. Keep unique behavior in mind if future rows need independent tooltips.

### Raw JSON Stringification

`JSON.stringify(weatherData, null, 2)` runs synchronously during render whenever `settings.showRawData` is `true`. Its cost depends on the total size of `current`, `hourly`, and `daily` arrays.

- **Small benefit:** producing a diagnostic view is cheap relative to network transfer, error recovery, and chart rendering.
- **Risk:** when debugging a very large response, running stringify on every render can create unnecessary string allocations and increase main-thread work, especially if the weather data refreshes frequently.
- **Production guidance:** keep `showRawData` off unless actively diagnosing a payload shape mismatch. Avoid enabling it globally in release builds unless there is a specific support workflow.

A production-safe alternative, if needed later, would compute the serialized string once with `useMemo` and attach it to a `ref` or a separate cached state variable. It could also defer stringification until a user action or debounced interval. The current simplest rule is to leave the feature disabled in normal operation.

**Section sources**
- [WeatherDashboard.tsx:27-75](file://components/WeatherDashboard.tsx#L27-L75)
- [WeatherDashboard.tsx:246-364](file://components/WeatherDashboard.tsx#L246-L364)
- [constants.tsx:110-132](file://constants.tsx#L110-L132)
- [units.ts:1-27](file://units.ts#L1-L27)

## Troubleshooting Guide

### Humidity Appears but Looks Incorrect

Check three things in order:

1. Confirm `settings.visibleMetrics.humidity` is enabled.
2. Inspect the raw JSON panel to verify that `current.relative_humidity_2m` exists and is a number.
3. Confirm the server returns values in percent range. The dashboard renders the raw value directly without converting it, so an out-of-range value likely originates from the API response.

**Section sources**
- [WeatherDashboard.tsx:246-260](file://components/WeatherDashboard.tsx#L246-L260)
- [WeatherDashboard.tsx:356-364](file://components/WeatherDashboard.tsx#L356-L364)
- [types.ts:9-31](file://types.ts#L9-L31)

### Wind Speed Shows Wrong Units

Wind values use `formatWind`, which converts kilometers per hour to miles per hour when the selected unit is imperial. Verify `settings.units`:

- Metric renders kilometers per hour.
- Imperial renders miles per hour.

Also confirm that the request included `wind_speed_10m` and `wind_gusts_10m`, since both small grid tiles depend on those fields.

**Section sources**
- [units.ts:1-27](file://units.ts#L1-L27)
- [weather.ts:6-23](file://services/weather.ts#L6-L23)
- [WeatherDashboard.tsx:246-260](file://components/WeatherDashboard.tsx#L246-L260)

### Apparent Temperature Is Not Visible

The apparent temperature control uses `metrics.apparentTemp`. If the banner does not show, verify the setting is enabled. Remember that the flag hides the banner line, not a small metric tile. Adding an explicit apparent-temperature box would require an additional rendering statement beside the current banner check.

**Section sources**
- [WeatherDashboard.tsx:150-185](file://components/WeatherDashboard.tsx#L150-L185)
- [types.ts:74-84](file://types.ts#L74-L84)

### Raw JSON Panel Is Empty or Throws

The raw panel renders only when `settings.showRawData` is enabled. If `weatherData` is still `null`, the dashboard branch that receives props will not execute yet. Validate that:

- A location has been selected.
- The weather fetch succeeded.
- `showRawData` is checked in the settings modal.
- The `data` prop is not being replaced with another object identity without real payload changes.

If the browser reports memory pressure from the panel, disable the setting temporarily and inspect network traffic separately.

**Section sources**
- [constants.tsx:110-132](file://constants.tsx#L110-L132)
- [App.tsx:201-260](file://App.tsx#L201-L260)
- [WeatherDashboard.tsx:356-364](file://components/WeatherDashboard.tsx#L356-L364)

### Tooltip Does Not Match Row Title

Tooltips resolve through `HELP_TEXTS[helpKey]`. A tooltip showing the generic fallback indicates that the passed `helpKey` does not exist in the glossary. Compare the row's `helpKey` with the exact strings exported from `constants.tsx`, including spaces and punctuation. Adding new rows requires either extending `HELP_TEXTS` or adjusting the title to reuse an existing key.

**Section sources**
- [WeatherDashboard.tsx:55-75](file://components/WeatherDashboard.tsx#L55-L75)
- [constants.tsx:100-125](file://constants.tsx#L100-L125)

### Settings Reset After Reload

The settings loader falls back to `DEFAULT_SETTINGS` when local storage cannot be read or parsed. Partially saved objects are spread over the defaults, so undefined metric keys remain at their default values rather than becoming `false`. If visibility settings disappear completely, inspect local storage under the settings key for invalid JSON.

**Section sources**
- [App.tsx:12-35](file://App.tsx#L12-L35)
- [constants.tsx:110-132](file://constants.tsx#L110-L132)

## Conclusion

The metrics and raw data feature is deliberately split across small, purpose-specific files:

- `SmallMetricBox` owns only tile styling.
- `WeatherDashboard` owns data routing, visibility decisions, tooltip coordination, and the raw JSON serialization decision.
- `units.ts` centralizes value conversion and unit symbols.
- `constants.tsx` centralizes default settings and technical field glossary strings.
- `types.ts` constrains accepted payload structure.
- `Settings.tsx` exposes the toggles that drive those choices.

For users, the feature answers two questions: what meteorological quantities should be visible now, and what did the actual network payload look like. For developers, the important maintenance contracts are:

- Add grid visibility by updating `visibleMetrics` and the corresponding conditional render.
- Route raw values through `units.ts` formatters rather than embedding conversion in a tile.
- Use exact `HELP_TEXTS` keys to keep tooltips predictable.
- Leave `showRawData` disabled outside diagnosis to avoid expensive JSON serialization on every render.

These constraints keep the dashboard readable while preserving enough information to diagnose payload and unit-shape problems quickly.