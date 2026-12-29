# Feature: Daily High/Low Chart

<cite>
**Referenced Files in This Document**
- [WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [types.ts](file://types.ts)
- [units.ts](file://units.ts)
- [App.tsx](file://App.tsx)
- [constants.tsx](file://constants.tsx)
- [Settings.tsx](file://components/Settings.tsx)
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
This document explains the daily high/low area chart rendered inside the Weather Dashboard. The chart is composed from Recharts primitives, derives its series from the incoming weather dataset and the user's unit system, and is conditionally rendered only when the `showChart` setting is enabled. It also documents how sunrise and sunset markers are planned for timeline overlay and how daylight duration can be expressed as a proportional segment, plus guidance on swapping to another charting library.

The chart is not a standalone component — it lives as a section inside `WeatherDashboard`, which owns the data preparation logic (via `useMemo`) and renders the `ResponsiveContainer` + `AreaChart` tree when allowed by settings.

## Project Structure
The feature touches five files in total:

```mermaid
graph TB
  subgraph "Application"
    APP["App.tsx"]
    CONST["constants.tsx"]
  end
  subgraph "Components"
    DASH["components/WeatherDashboard.tsx"]
    SETS["components/Settings.tsx"]
  end
  subgraph "Domain"
    TYPES["types.ts"]
    UNITS["units.ts"]
  end

  APP --> DASH
  APP --> CONST
  APP --> SETS
  DASH --> TYPES
  DASH --> UNITS
  DASH --> CONST
```

**Diagram sources**
- [App.tsx:1-15](file://App.tsx#L1-L15)
- [WeatherDashboard.tsx:1-16](file://components/WeatherDashboard.tsx#L1-L16)
- [types.ts:1-84](file://types.ts#L1-L84)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:1-10](file://constants.tsx#L1-L10)
- [Settings.tsx:1-10](file://components/Settings.tsx#L1-L10)

**Section sources**
- [App.tsx:1-15](file://App.tsx#L1-L15)
- [WeatherDashboard.tsx:1-16](file://components/WeatherDashboard.tsx#L1-L16)

## Core Components
The daily high/low chart is built from these cooperating pieces:

- `WeatherDashboard`: Owns props (`data`, `settings`), computes memoized series (`dailyData`), and renders the chart conditional on `settings.showChart`.
- `type WeatherData`: Declares `daily.time`, `daily.temperature_2m_max/min`, `daily.sunrise/sunset`, and `daily.daylight_duration` used by the chart.
- `units.ts`: Provides `unitLabels` and `formatTemp` that translate raw Celsius values into display units and supply the Y-axis unit label.
- `constants.tsx`: Provides `DEFAULT_SETTINGS`, including `showChart: true`, so the chart is visible out of the box.
- `Settings.tsx`: Renders a toggle row labeled `Weather Chart` bound to `settings.showChart`, enabling or hiding the chart at runtime.

**Section sources**
- [types.ts:40-60](file://types.ts#L40-L60)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)
- [Settings.tsx:88-103](file://components/Settings.tsx#L88-L103)

## Architecture Overview
The flow starts with persisted settings and weather data, flows through a memoization layer, and ends in a Recharts surface. The crucial contract is that `dailyData` depends only on `data` and `units`; changing anything else (e.g., dark mode, tooltip state) does **not** recalculate the series.

```mermaid
sequenceDiagram
  participant App as "App.tsx"
  participant Dash as "WeatherDashboard.tsx"
  participant Units as "units.ts"
  participant Types as "types.ts"

  App->>Dash: render(data, settings)
  Dash->>Types: read WeatherData shape
  Dash->>Units: unitLabels(settings.units)
  Dash->>Dash: useMemo(() => daily.map(...), [data, units])
  Note over Dash: series recalculated only when<br/>data reference or units change
  Dash-->>App: ResponsiveContainer + AreaChart<br/>conditioned on settings.showChart
```

**Diagram sources**
- [WeatherDashboard.tsx:120-148](file://components/WeatherDashboard.tsx#L120-L148)
- [WeatherDashboard.tsx:290-350](file://components/WeatherDashboard.tsx#L290-L350)
- [types.ts:40-60](file://types.ts#L40-L60)
- [units.ts:1-27](file://units.ts#L1-L27)

## Detailed Component Analysis

### AreaChart Composition Inside `WeatherDashboard`
The chart is wrapped in a responsive container and guarded by `settings.showChart`. Because the entire block is omitted when false, no Recharts internals (state, DOM nodes, animation frames) are created until the user enables it.

```mermaid
flowchart TD
  Start(["Render WeatherDashboard"]) --> CheckShow["Check settings.showChart"]
  CheckShow -->|false| Skip["Skip chart subtree<br/>no Allocation"]
  CheckShow -->|true| Container["ResponsiveContainer wrapper"]
  Container --> Chart["AreaChart with data=dailyData"]
  Chart --> XAxis["XAxis dataKey=date"]
  Chart --> YAxis["YAxis axisLine=false,<br/>tickLine=false,<br/>unit=tempLabel"]
  Chart --> Grid["CartesianGrid vertical=false"]
  Chart --> Tooltip["Tooltip styled by darkMode"]
  Chart --> HighArea["Area name=High<br/>dataKey=max<br/>stroke, gradient fill"]
  Chart --> LowArea["Area name=Low<br/>dataKey=min<br/>dashed stroke"]
```

**Diagram sources**
- [WeatherDashboard.tsx:290-350](file://components/WeatherDashboard.tsx#L290-L350)

#### Responsive Container
The outer `ResponsiveContainer` takes `width="100%"` and `height="100%"` on a fixed-height ancestor (`h-96 w-full min-h-[400px]`). This lets Recharts compute axes and area bounds based on available pixel space rather than hard-coded dimensions.

- Parent element provides bounded height so the chart has something to adapt to.
- No explicit `width`/`height` is passed to `AreaChart`, deferring sizing entirely to the container.

#### X Axis Driven by `daily.time`
The X axis uses `dataKey="date"`. Note that `date` is derived from each day's ISO date string through `parseDay(...).toLocaleDateString('en-US', {...})`. Time strings themselves are not displayed; instead human-friendly labels are shown.

Important notes:
- The memo key includes `data`, so re-parsing happens whenever new data arrives.
- Because `date` values differ per day, tick density is inherently one tick per day (appropriate for a multi-day overview).

#### Y Axis and Temperature Ranges
The Y axis declares `unit={u.temp}` from `unitLabels(units)` and leaves domain computation to Recharts. The two areas span the full temperature range present across `max` and `min`, so the axis scales automatically to fit all days.

Customization points already present:
- `axisLine={false}`, `tickLine={false}` for a clean look.
- Tick color adapts to `settings.darkMode`.

#### Tooltip Formatting
The `Tooltip` uses inline styles driven by `settings.darkMode` and controls both `contentStyle` (card background, border-radius, shadow, padding) and `labelStyle` (weight and size). Series labels come from each `Area.name` (`"High"` / `"Low"`).

To customize formatting further, inject an explicit `formatter` prop into `Tooltip` and access each item's payload via the standard Recharts callback signature.

#### Grid Lines
`CartesianGrid` uses `strokeDasharray="3 3"`, `vertical={false}`, and a theme-aware `stroke` color. Horizontal grid lines remain visible while vertical ones are suppressed to avoid visual noise against time-based ticks.

#### Area Fill for Highs and Lows
- **High**: `type="monotone"`, `stroke="#2563eb"`, `fill="url(#tempGradient)"`, `fillOpacity={1}`, `strokeWidth={6}`, `animationDuration={1500}`. The gradient is declared in `<defs>` and fades from translucent blue at the top to transparent at the bottom.
- **Low**: `type="monotone"`, `stroke="#60a5fa"`, `fillOpacity={0}`, `strokeWidth={3}`, `strokeDasharray="8 6"`. It renders as a dashed baseline without any fill.

This contrast communicates "high envelope" visually while keeping the low line legible beneath it.

#### Memoized Series from `[data, units]`
The computed series are produced by `useMemo` with dependency arrays. The relevant computations:

- `dailyData` iterates `data.daily.time` and projects `{ time, date, max, min, code }`, using `formatTemp` for both `max` and `min`. Its dependency list is `[data, units]`.
- `hourlyData` slices 48 hourly samples starting at the current hour and adds `{ time, hour, day, temp, code, isDay }`. Its dependency list is `[hourly, nowIndex, units]`.

Consequences:
- Changing `settings.units` recomputes temperatures and updates the Y-axis unit label without extra work.
- Changing `settings.darkMode`, toggling tooltips, or switching pages does **not** trigger series recalculation because neither appears in the dependency arrays.
- Passing a brand-new `data` object (e.g., after a fresh fetch) correctly triggers a new series build.

**Section sources**
- [WeatherDashboard.tsx:120-148](file://components/WeatherDashboard.tsx#L120-L148)
- [WeatherDashboard.tsx:149-174](file://components/WeatherDashboard.tsx#L149-L174)
- [WeatherDashboard.tsx:290-350](file://components/WeatherDashboard.tsx#L290-L350)
- [units.ts:12-27](file://units.ts#L12-L27)

### Sunrise and Sunset Overlay Strategy
Sunrise/sunset are exposed by `WeatherData` as `daily.sunrise` and `daily.sunset` — plain ISO strings localized to the API location timezone. The dashboard reuses the same local-time slicing helper (`iso.slice(11, 16)`) for display elsewhere, avoiding Date parsing pitfalls described in the source comment.

Two practical overlays are supported without restructuring:

1. **Vertical marker bands on the X axis.** Convert each ISO start to a `new Date(year, month - 1, day)` offset representing the wall-clock time within the day, then map it to a point along the timeline axis. Use Recharts' `reference-line` capability layered inside the same `AreaChart` to draw a semi-transparent band between the two markers.
2. **Point annotations for events.** Emit `ReferenceDot` entries keyed by `sunrise`/`sunset` with an icon label. Because the X axis uses the formatted `date` label, pair annotations with the same `time` index used to plot the series so alignment stays exact even when dates wrap months.

Both strategies share the invariant that they must be indexed into the same order as `dailyData`, so keep them derived alongside `dailyData` inside the existing `useMemo` and guard against missing arrays before indexing.

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

### Daylight Length Bar as a Proportional Segment
Daily daylight duration is provided as seconds in `data.daily.daylight_duration`. To express it as a proportional segment on the timeline:

- Compute `dayLengthFraction = daylight_duration[dayIndex] / 86400`.
- Place a horizontal bar (a very short rectangle or Recharts `shape` rendering) whose width equals the fraction of the X axis assigned to that day.
- Cap the result at 1 so that polar-day regions do not overflow the axis bounds.

Integrate this into the same `useMemo` that builds `dailyData`, so the fraction travels with the series without extra allocations during interaction.

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

### Conditional Rendering Based on `AppSettings.showChart`
The chart subtree is hidden behind a single boolean check:

- When `settings.showChart === false`, the React tree rooted at `AreaChart` is never constructed.
- Consequently, `ResponsiveContainer` does not measure layout, Recharts does not allocate axes/state, and no animation or resize listeners are registered.
- Enabling the switch in `Settings` reconstructs the subtree, which causes a first-pass render of the charts but not repeated unnecessary recomputation of the series once stable.

Persistence path:
- `App` reads/writes `meteo_settings` through `saveJson` and exposes `loadSettings` returning a normalized `AppSettings` object merged against `DEFAULT_SETTINGS`.
- `constants.tsx` defaults `showChart: true`.
- `Settings.tsx` toggles it via `toggle('showChart')`.

**Section sources**
- [constants.tsx:120-132](file://constants.tsx#L120-L132)
- [Settings.tsx:88-103](file://components/Settings.tsx#L88-L103)
- [WeatherDashboard.tsx:286-290](file://components/WeatherDashboard.tsx#L286-L290)
- [types.ts:70-84](file://types.ts#L70-L84)

### Usage Examples of the Chart Props
These are the props actually passed by `WeatherDashboard` and the meaningful customization hooks for consumers. All examples are illustrative and refer to their definitions in the source rather than quoting implementation text.

- **Root:** `<AreaChart data={dailyData}>` — feeds the memoized daily rows.
- **XAxis:** `dataKey="date"`, `axisLine={false}`, `tickLine={false}`, `tick={{ fontSize, fontWeight }}`, `dy={20}`. Add `tickFormatter` if you prefer custom label content instead of the preformatted `date`.
- **YAxis:** `axisLine={false}`, `tickLine={false}`, `unit={u.temp}`. Override `domain={['auto','auto']}` explicitly if you want asymmetric padding above/below extremes.
- **Tooltip:** Pass a custom `content={<CustomTooltip />}` to replace the style-only approach, or add `formatter`, `labelFormatter`, and `isAnimationActive`.
- **Area (High):** `name="High"`, `dataKey="max"`, `stroke`, `fill="url(#tempGradient)"`, `fillOpacity`, `strokeWidth`. Swap `fill="none"` to remove the filled envelope entirely.
- **Area (Low):** `name="Low"`, `dataKey="min"`, `fillOpacity={0}`, `strokeDasharray="8 6"`. Add `dot={false}` to hide endpoints if desired.
- **Defs:** Move the gradient into a shared stylesheet/module to reduce per-render object churn if you need thousands of charts.
- **Conditional root:** Wrap the whole chart with `{settings.showChart && (<div>...</div>)}` so downstream children still observe the gate.

For a different chart library, swap:
- `ResponsiveContainer` → that library's responsive wrapper (or let CSS handle it).
- `AreaChart` → the corresponding root element.
- `XAxis`/`YAxis` → category and value axes mapping to the same `date`/`temp` keys.
- `Area` (series) → the library's area/line renderer.
- `Tooltip` → the library's hover overlay, fed by each series point.
- `defs` + gradient → SVG `<linearGradient>` under the library's coordinate system, or an equivalent styling mechanism.

Because `dailyData` is independent of the visualization layer, replacing Recharts requires only changes where the series are consumed — the `useMemo` and `units.ts` helpers stay untouched.

**Section sources**
- [WeatherDashboard.tsx:290-350](file://components/WeatherDashboard.tsx#L290-L350)
- [WeatherDashboard.tsx:120-148](file://components/WeatherDashboard.tsx#L120-L148)

## Dependency Analysis

```mermaid
classDiagram
  class WeatherDashboard {
    +data : WeatherData
    +settings : AppSettings
    -currentHourIndex(times, currentTime) number
    -parseDay(isoDay) Date
  }
  class WeatherData {
    +latitude : number
    +longitude : number
    +current
    +hourly
    +daily
  }
  class AppSettings {
    +showChart : boolean
    +darkMode : boolean
    +units : 'metric'|'imperial'
    +visibleMetrics
  }
  class UnitsHelpers {
    +unitLabels(units)
    +formatTemp(celsius, units)
    +formatWind(kmh, units)
    +formatPrecip(mm, units)
    +formatSnowDepth(meters, units)
  }

  WeatherDashboard --> WeatherData : "reads arrays"
  WeatherDashboard --> AppSettings : "reads showChart / units / darkMode"
  WeatherDashboard --> UnitsHelpers : "formatTemp & unit labels"
```

**Diagram sources**
- [WeatherDashboard.tsx:1-16](file://components/WeatherDashboard.tsx#L1-L16)
- [WeatherDashboard.tsx:120-148](file://components/WeatherDashboard.tsx#L120-L148)
- [types.ts:40-84](file://types.ts#L40-L84)
- [units.ts:1-27](file://units.ts#L1-L27)

Coupling summary:
- `WeatherDashboard` depends on `types.ts` for shapes and `units.ts` for conversions — there is no circular import chain.
- `Constants.tsx` provides settings defaults only, and `App.tsx` hydrates them from storage.
- Settings live at the app root; the chart consumes them purely as props. Hiding the chart is therefore a zero-cost conditional branch from the chart's perspective.

**Section sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)
- [App.tsx:18-45](file://App.tsx#L18-L45)

## Performance Considerations
- **Series memoization.** `dailyData` is recomputed only when `data` or `units` changes. Avoid adding `settings.darkMode` or `showChart` to those dependency lists; otherwise every theme/toggle would rebuild the series.
- **Conditionally unmounting.** Checking `settings.showChart` before the `ResponsiveContainer` guarantees no chart instance exists while hidden. Do not instead set `display: none` on a mounted chart.
- **Stable refs.** If you extract the chart into its own component, memoize it with `React.memo` and pass `key={settings.showChart}` to force a fresh mount on toggle — this reinitializes chart state cleanly and avoids stale measurements after being unmounted.
- **Gradient reuse.** The `<linearGradient id="tempGradient">` is defined inside the render tree. For many repeated charts, hoist it to a shared `<style>` or `useRef` pool to avoid duplicate definitions.
- **Date allocation.** `parseDay` creates a `Date` per day. This is cheap for ~7–10 days; scale down calls by caching `parseDay` results keyed on `time` if charting larger horizons.
- **Formatting throughput.** `formatTemp` runs twice per day (`max` and `min`). Consider computing a single cached record once inside `useMemo` if you expand to more fields.
- **Resize cost.** `ResponsiveContainer` subscribes to window/ancestor resizers. Keep the chart's depth shallow (fewer areas, smaller payloads) to minimize paint time during resize.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- **Chart never appears.** Verify `AppSettings.showChart` is `true`. Inspect `localStorage` key `meteo_settings` — corrupted JSON will revert to defaults, so confirm `showChart` persists correctly.
- **Axes show unexpected ranges.** Recharts auto-scales from data. If some days have identical highs/lows, the range collapses. Inject an explicit `YAxis.domain` to reserve padding.
- **Tick overlap on wide screens.** Ticks are generated per unique `date` label. If labels collide, increase the parent width or add `tick={{ dx, angle }}` on `XAxis` to rotate/offset them.
- **Tooltip shows raw keys.** Ensure each `Area` still carries `name` so labels render. Replace `Tooltip` with a custom component when you need rounded decimals or localized units beyond `unit`.
- **Sunrise/sunset markers misaligned.** Markers must be keyed by the same position as the plotted series. Always derive them from `data.daily.sunrise`/`sunset` at the same `index` used to plot `dailyData[i]`.
- **Wrong time shift near midnight.** `daily.time` values are local-time ISO date strings; never convert them through `new Date()` directly, which parses as UTC. Reuse the documented `parseDay` approach.

**Section sources**
- [constants.tsx:120-132](file://constants.tsx#L120-L132)
- [App.tsx:18-45](file://App.tsx#L18-L45)
- [WeatherDashboard.tsx:72-84](file://components/WeatherDashboard.tsx#L72-L84)
- [WeatherDashboard.tsx:149-162](file://components/WeatherDashboard.tsx#L149-L162)
- [WeatherDashboard.tsx:290-350](file://components/WeatherDashboard.tsx#L290-L350)

## Conclusion
The daily high/low chart is a compact, fully memoized Recharts composition inside `WeatherDashboard`. Its performance budget centers on three decisions: deriving series through `useMemo` keyed on `[data, units]`, guarding the entire chart tree with `settings.showChart`, and keeping axis/grid/tooltip configuration close to the primitives they style. Sunrise/sunset overlay and daylight-length bars can be added without disturbing the series pipeline, simply by extending the memoized projection. Swapping libraries is straightforward because `dailyData` owns the shape of what is visualized — only the presentation layer changes.