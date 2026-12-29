# Feature: Current Conditions

<cite>
**Referenced Files in This Document**
- [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [units.ts](file://units.ts)
- [constants.tsx](file://constants.tsx)
- [types.ts](file://types.ts)
- [services/weather.ts](file://services/weather.ts)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Feature Overview](#feature-overview)
3. [Data Flow and Architecture](#data-flow-and-architecture)
4. [The Large Temperature Card](#the-large-temperature-card)
   - [Temperature Formatting with formatTemp](#temperature-formatting-with-formattemp)
   - [Apparent Temperature Feels-Like Line](#apparent-temperature-feels-like-line)
   - [Day/Night Gradient via is_day](#daynight-gradient-via-is_day)
5. [WMO Code Interpretation](#wmo-code-interpretation)
   - [getInterpretation Lookup](#getinterpretation-lookup)
   - [UNKNOWN Fallback Behavior](#unknown-fallback-behavior)
6. [Active-Hour Highlighting Logic](#active-hour-highlighting-logic)
7. [Metric Boxes and Unit Formatters](#metric-boxes-and-unit-formatters)
8. [Timezone Quirk Handling](#timezone-quirk-handling)
9. [Precision Rounding Differences](#precision-rounding-differences)
10. [Rendered Card State Examples](#rendered-card-state-examples)
11. [Troubleshooting Guide](#troubleshooting-guide)
12. [Conclusion](#conclusion)

## Introduction

The "Current Conditions" feature is the primary visual anchor of the Meteo weather dashboard. It renders a large, eye-catching temperature card that summarizes the present state of the weather at a selected location. The feature combines several collaborating modules: the `WeatherDashboard` component owns the layout and rendering logic, `units.ts` centralizes unit conversion and label formatting, `constants.tsx` maps raw WMO (World Meteorological Organization) weather codes to human-readable labels and Lucide icon components, and `types.ts` defines the shape of the API payload consumed by the card. Together these files transform raw numeric forecast data into an intuitive, visually rich "now" experience.

This document explains how each part works end to end: how the main temperature is formatted, how the feels-like line is derived, how the day/night background gradient is driven by the `is_day` flag, how WMO codes become icons and labels, how the active hour is located within the hourly strip, how metric boxes pull and format values, and how timezone and precision edge cases are handled. Rendered examples for clear, rainy, snowy, and night scenarios are provided at the end.

## Feature Overview

The Current Conditions card is built inside `WeatherDashboard` as section "2. Current Status". Its responsibilities include:

- Displaying the rounded current temperature prominently.
- Showing a human-readable condition label and matching icon.
- Optionally displaying an apparent ("feels like") temperature line.
- Rendering a day/night themed background gradient.
- Locating and highlighting the current hour within the hourly timeline beneath it.
- Exposing key metrics (humidity, wind, cloud cover, precipitation, etc.) through configurable boxes.

The card consumes the `current`, `hourly`, and `daily` sections of the `WeatherData` object described in `types.ts`. All user-facing unit conversions flow through helpers exported from `units.ts`, while all condition labeling flows through `getInterpretation` exported from `constants.tsx`.

```mermaid
graph TB
    subgraph "Source Data"
        T["types.ts<br/>WeatherData"]
        S["services/weather.ts<br/>fetchWeather()"]
    end

    subgraph "Current Conditions Card"
        WD["WeatherDashboard.tsx<br/>Section 2. Current Status"]
    end

    subgraph "Formatting & Labeling"
        U["units.ts<br/>formatTemp / formatWind / formatPrecip / formatSnowDepth"]
        C["constants.tsx<br/>getInterpretation + WMO record"]
    end

    S --> T
    T --> WD
    WD --> U
    WD --> C
    U --> WD
    C --> WD
```

**Diagram sources**
- [components/WeatherDashboard.tsx:100-145](file://components/WeatherDashboard.tsx#L100-L145)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:56-79](file://constants.tsx#L56-L79)
- [types.ts:10-46](file://types.ts#L10-L46)

**Section sources**
- [components/WeatherDashboard.tsx:100-145](file://components/WeatherDashboard.tsx#L100-L145)
- [types.ts:10-46](file://types.ts#L10-L46)

## Data Flow and Architecture

The rendering pipeline for Current Conditions follows a consistent sequence. First, `WeatherData` arrives from the network layer and is passed down as the `data` prop. Within `WeatherDashboard`, the `current` block is destructured for immediate use. Derived values such as the active-hour index and the day/night flag are computed once per render and reused throughout the component. Formatting functions from `units.ts` are applied at render time so that changing the settings (`units`) re-renders every displayed number consistently.

```mermaid
sequenceDiagram
    participant API as "Open-Meteo API"
    participant Service as "fetchWeather() in services/weather.ts"
    participant Dashboard as "WeatherDashboard.tsx"
    participant Units as "units.ts formatters"
    participant Constants as "constants.tsx getInterpretation()"
    participant UI as "Current Status Card"

    API->>Service: JSON forecast payload
    Service->>Dashboard: WeatherData
    Dashboard->>Dashboard: destructure current, hourly
    Dashboard->>Dashboard: nowIndex = currentHourIndex(hourly.time, current.time)
    Dashboard->>Dashboard: isDay = current.is_day === 1
    Dashboard->>Units: formatTemp(temperature_2m, units)
    Dashboard->>Constants: getInterpretation(weather_code, isDay)
    Units-->>Dashboard: formatted numbers
    Constants-->>Dashboard: { label, icon }
    Dashboard->>UI: render card with values
```

**Diagram sources**
- [services/weather.ts:71-87](file://services/weather.ts#L71-L87)
- [components/WeatherDashboard.tsx:118-135](file://components/WeatherDashboard.tsx#L118-L135)
- [units.ts:18-27](file://units.ts#L18-L27)
- [constants.tsx:75-79](file://constants.tsx#L75-L79)

## The Large Temperature Card

The large temperature card is the first content section after the optional map. It is a single `<div>` whose classes switch between two Tailwind gradients depending on whether it is daytime or nighttime. Inside it, three pieces of information are laid out vertically on one side and a large scaled icon is placed on the other side.

### Temperature Formatting with formatTemp

The headline number comes from `current.temperature_2m`. Before rendering, this value is passed through `formatTemp(current.temperature_2m, units)` defined in `units.ts`, and then wrapped in `Math.round(...)` because the big display intentionally shows only whole degrees. `formatTemp` performs two jobs:

- For the metric system it applies `round1(value)`, i.e., rounds to one decimal place using `Math.round(value * 10) / 10`.
- For the imperial system it converts Celsius to Fahrenheit with the factor `9 / 5` and offset `32`, then rounds to one decimal.

This means the underlying numeric value retains its single-decimal precision when used elsewhere, but the hero number is presented as an integer. The degree symbol (`°`) is appended literally in JSX rather than being supplied by `unitLabels`.

**Section sources**
- [components/WeatherDashboard.tsx:168-176](file://components/WeatherDashboard.tsx#L168-L176)
- [units.ts:16-22](file://units.ts#L16-L22)

### Apparent Temperature Feels-Like Line

Directly below the headline temperature is an optional feels-like line. It is rendered only when `settings.visibleMetrics.apparentTemp` is true, guarding it behind the user preference so that the line can be hidden. When visible, it displays the literal text "Feels like" followed by `formatTemp(current.apparent_temperature, units)` plus a degree symbol. Like the headline, `apparent_temperature` originates from the API `current` block typed in `types.ts`.

This design keeps the feels-like value subject to the same unit conversion and rounding rules as the primary temperature, guaranteeing visual consistency across systems.

**Section sources**
- [components/WeatherDashboard.tsx:171-174](file://components/WeatherDashboard.tsx#L171-L174)
- [types.ts:14-32](file://types.ts#L14-L32)

### Day/Night Gradient via is_day

The background theme of the entire card is controlled by the boolean `isDay`, which is computed as `current.is_day === 1`. The Open-Meteo API expresses day/night as a numeric flag (`1` for day, `0` for night), so the comparison normalizes it to a React-friendly boolean before deciding which Tailwind gradient classes to apply.

When `isDay` is true, the container uses a blue-to-indigo gradient. When false, it falls back to a darker indigo/slate gradient that also includes additional dark-mode variants. This single flag therefore drives the whole ambient mood of the card without any other logic.

**Section sources**
- [components/WeatherDashboard.tsx:160-166](file://components/WeatherDashboard.tsx#L160-L166)
- [components/WeatherDashboard.tsx:120-121](file://components/WeatherDashboard.tsx#L120-L121)

## WMO Code Interpretation

Every weather condition shown—on the hero card, in the hourly strip, and in the daily cards—derives its label and icon from a numeric `weather_code`. This mapping lives entirely in `constants.tsx`.

### getInterpretation Lookup

`getInterpretation(code, isDay)` accepts a numeric WMO code and a day/night boolean, returning an object `{ label, icon }`. Internally it looks up the code in the `WMO` record, which is a `Record<number, WmoEntry>`. Each entry supplies a `label` string and an `icon` factory function `(isDay: boolean) => React.ReactNode`. The returned `icon` is produced by calling `entry.icon(isDay)`, so a single entry can render a sun during the day and a moon at night, as done for `clearSky` and `mainlyClear`.

The `WMO` record covers the standard ranges: clear/majorly-clear/partly-cloudy/overcast (`0`–`3`), fog and rime fog (`45`, `48`), drizzle families (`51`–`57`), rain and freezing rain (`61`–`67`), snow families (`71`–`77`), showers (`80`–`86`), and thunderstorms (`95`, `96`, `99`). Several entries are generated by small helper factories (`snow`, `rain`, `drizzle`, `freezing`, `thunderstorm`) that bind a label and a tone class, keeping the record compact and DRY.

```mermaid
flowchart TD
    Start(["getInterpretation(code, isDay)"]) --> Lookup["entry = WMO[code]"]
    Lookup --> Found{"entry exists?"}
    Found -->|Yes| ReturnKnown["return { label: entry.label,<br/>icon: entry.icon(isDay) }"]
    Found -->|No| UseUnknown["use UNKNOWN fallback"]
    UseUnknown --> ReturnUnknown["return { label: 'Unknown',<br/>icon: gray Cloud }"]
    ReturnKnown --> End(["Icon + label"])
    ReturnUnknown --> End
```

**Diagram sources**
- [constants.tsx:75-79](file://constants.tsx#L75-L79)
- [constants.tsx:47-72](file://constants.tsx#L47-L72)

### UNKNOWN Fallback Behavior

If `WMO[code]` is `undefined`—which happens whenever the API returns a code not present in the record—the expression `WMO[code] ?? UNKNOWN` evaluates to the `UNKNOWN` constant. That constant provides the label `"Unknown"` and a plain gray `Cloud` icon. This ensures the card never crashes or renders an empty slot when encountering an unhandled weather code; instead it degrades gracefully to a neutral representation. The fallback is also exercised implicitly when future WMO revisions add codes the application has not yet mapped.

**Section sources**
- [constants.tsx:73-79](file://constants.tsx#L73-L79)

## Active-Hour Highlighting Logic

Although the hero card does not itself highlight an hour, it depends on the same index that marks the "now" slot in the hourly timeline directly beneath it. The indexing logic is implemented by `currentHourIndex(times, currentTime)` in `WeatherDashboard`.

Open-Meteo hourly times are ISO strings of the form `"YYYY-MM-DDTHH:MM"` expressed in the location's local timezone with no offset suffix. Because they are fixed-length and lexicographically sortable, plain string comparison against `current.time` is safe and avoids expensive `Date` parsing. The function iterates over `times`, advancing an index while `times[i] <= currentTime` and stopping at the first element greater than the current time. The result is the index of the most recent hourly slot at or before now.

That index, stored as `nowIndex`, is used in two ways:

- `const now = (series) => series[nowIndex]` gives quick access to the current-slot value for any hourly series (used heavily in the technical details section).
- The hourly strip builds `hourlyData` starting from `slice(nowIndex, nowIndex + 48)`, so the first tile corresponds exactly to the active hour.

In the current implementation the active hour is marked visually because it is always the leftmost tile of the scrolled strip; there is no separate highlighted class applied per-tile. The concept remains valid and extensible: any styling keyed on position zero of `hourlyData` maps to the "now" slot. The comment above the function documents the deliberate choice of string slicing over `new Date()` to avoid timezone drift.

```mermaid
flowchart TD
    A["currentHourIndex(times, currentTime)"] --> B["index = 0"]
    B --> C["for i in 0..times.length-1"]
    C --> D{"times[i] <= currentTime ?"}
    D -->|Yes| E["index = i"]
    E --> C
    D -->|No| F["break loop"]
    C -->|exhausted| F
    F --> G["return index"]
    G --> H["nowIndex drives hourlyData slice"]
```

**Diagram sources**
- [components/WeatherDashboard.tsx:92-106](file://components/WeatherDashboard.tsx#L92-L106)
- [components/WeatherDashboard.tsx:121-135](file://components/WeatherDashboard.tsx#L121-L135)

**Section sources**
- [components/WeatherDashboard.tsx:92-135](file://components/WeatherDashboard.tsx#L92-L135)

## Metric Boxes and Unit Formatters

Below the hero card and hourly timeline, a grid of metric boxes presents secondary readings. Each box is a `SmallMetricBox` receiving an icon, label, value, and unit string. The values themselves come straight from the `current` block (relative humidity, surface pressure, wind speed, gusts, cloud cover, precipitation), while any unit conversion or label is resolved through the formatters in `units.ts` and the labels object produced by `unitLabels(units)`.

Key mappings used in the metric grid include:

| Metric | Source Field (from `current`) | Formatter | Unit Label Source |
| --- | --- | --- | --- |
| Humidity | `relative_humidity_2m` | none (raw %) | literal `%` |
| Pressure | `surface_pressure` | none | literal ` hPa` |
| Wind Speed | `wind_speed_10m` | `formatWind(value, units)` | `u.wind` |
| Wind Gusts | `wind_gusts_10m` | `formatWind(value, units)` | `u.wind` |
| Cloud Cover | `cloud_cover` | none (raw %) | literal `%` |
| Precipitation | `precipitation` | `formatPrecip(value, units)` | `u.precip` |

`unitLabels(units)` returns a `LABELS[units]` object providing `temp`, `wind`, `precip`, and `snow` strings. For metric these are `°C`, `km/h`, `mm`, `cm`; for imperial they are `°F`, `mph`, `in`, `in`. The `u` alias is created once per render via `const u = unitLabels(units)`.

Note that some boxes (Humidity, Pressure, Cloud Cover) bypass the formatter functions and pass raw numbers with literal units, while others route through `formatWind`/`formatPrecip`. Visibility of each conditional box is gated by flags in `settings.visibleMetrics` (`humidity`, `windSpeed`, `cloudCover`, `precipitation`), so users can tailor which boxes appear. The `apparentTemp` toggle, discussed earlier, similarly controls the feels-like line on the hero card rather than a metric box.

**Section sources**
- [components/WeatherDashboard.tsx:122-127](file://components/WeatherDashboard.tsx#L122-L127)
- [components/WeatherDashboard.tsx:240-252](file://components/WeatherDashboard.tsx#L240-L252)
- [units.ts:5-10](file://units.ts#L5-L10)
- [types.ts:62-75](file://types.ts#L62-L75)

## Timezone Quirk Handling

Because the API request explicitly passes `timezone: 'auto'` in `fetchWeather` (services/weather.ts), Open-Meteo returns all timestamps—including `current.time`, hourly `time`, and `daily.sunrise`/`daily.sunset`—already normalized to the device/location timezone as naive ISO strings. The code relies on this behavior in three important places:

1. **String-based hour lookup**: `currentHourIndex` compares `hourly.time` values against `current.time` directly as strings, which is only correct if both share the same timezone basis. With `timezone=auto`, they do, so the comparison is reliable.
2. **Clock formatting for sunrise/sunset**: The `formatClock` helper slices characters `11..16` off the ISO string (`"YYYY-MM-DDTHH:MM"` → `"HH:MM"`) rather than constructing a `Date` and calling a locale formatter. This deliberately avoids parsing, which would shift the wall-clock reading to device time under certain conditions. An explanatory comment above the helper records this rationale.
3. **Local date construction**: For daily labels, `parseDay` splits the `"YYYY-MM-DD"` string and constructs `new Date(year, month - 1, day)` in local time, avoiding the UTC-midnight interpretation that would otherwise push western-hemisphere dates back a day.

These choices collectively ensure that the displayed "now" hour, the sunrise/sunset window, and the daily weekday labels all reflect the user's actual local wall clock rather than a UTC-derived approximation.

**Section sources**
- [services/weather.ts:71-87](file://services/weather.ts#L71-L87)
- [components/WeatherDashboard.tsx:92-106](file://components/WeatherDashboard.tsx#L92-L106)
- [components/WeatherDashboard.tsx:108-112](file://components/WeatherDashboard.tsx#L108-L112)
- [components/WeatherDashboard.tsx:137-138](file://components/WeatherDashboard.tsx#L137-L138)

## Precision Rounding Differences

Not every field goes through the same rounding routine, and understanding these differences prevents surprise mismatches when comparing values across the UI.

- **Temperature**: `formatTemp` always rounds to one decimal via `round1` (×10, round, ÷10). However, the hero card wraps its output in `Math.round(...)` to show an integer, so the big number appears coarser than the one-decimal values shown in technical rows.
- **Precipitation**: `formatPrecip` behaves differently per system. In metric it returns `round1(mm)` (one decimal). In imperial it converts mm→inches and explicitly rounds to **two decimals** (`Math.round(mm / 25.4 * 100) / 100`), reflecting the smaller magnitude of inch measurements where one decimal would be too coarse.
- **Snow depth**: `formatSnowDepth` converts meters to cm (metric ×100) or inches (imperial ×39.3701) and applies `round1` in both cases—one decimal.
- **Wind**: `formatWind` converts km/h→mph with `convert(..., 0.621371)` and rounds to one decimal, unlike precipitation's two-decimal imperial path.

A practical consequence is that precipitation values may look slightly less precise in imperial mode (two decimals) than wind or temperature (one decimal), and that the hero temperature appears as an integer even though its source carries one-decimal precision. These are intentional presentation choices, not bugs.

**Section sources**
- [units.ts:16-27](file://units.ts#L16-L27)
- [components/WeatherDashboard.tsx:168-172](file://components/WeatherDashboard.tsx#L168-L172)

## Rendered Card State Examples

The following illustrative scenarios describe what the Current Conditions card looks like under common WMO codes. They are grounded in the mappings and gradients defined in `constants.tsx` and `WeatherDashboard.tsx`.

### Clear Sky (Day)

With `weather_code = 0` and `is_day = 1`, `getInterpretation` returns the `clearSky` entry: label `"Clear sky"` and a yellow `Sun` icon. The card background uses the daytime blue-to-indigo gradient. The headline shows the rounded integer temperature (e.g., a whole-degree `°C` in metric or `°F` in imperial), and—if `apparentTemp` is enabled—an "Feels like …°" line beneath it.

### Rainy Condition

For codes such as `61` (slight rain), `63` (moderate rain), or `65` (heavy rain), the `rain` factory produces a `CloudRain` icon tinted progressively bluer by intensity, paired with labels like `"Moderate rain"`. The card keeps the same day/night gradient logic; only the icon and label change. The precipitation metric box (when enabled) shows the value through `formatPrecip`.

### Snowy Condition

For codes `71`/`73`/`75` (slight/moderate/heavy snow) or `85`/`86` (snow showers), the `snow` factory yields a `CloudSnow` icon with labels such as `"Heavy snow"`. If the current slot has measurable accumulation, the snow depth appears in the technical details via `formatSnowDepth`, converting meters to cm or inches.

### Night Scenario

When `current.is_day === 0`, `isDay` becomes false regardless of the weather code, so the card switches to the darker indigo/slate gradient. Clear-sky conditions (`0`, `1`) swap the sun icon for a `Moon` icon, while precipitation and snow icons remain their respective glyphs since their factories ignore `isDay`. The overall mood stays consistently nocturnal.

```mermaid
stateDiagram-v2
    [*] --> Day
    Day --> Night : "is_day = 0"
    Night --> Day : "is_day = 1"
    Day --> ClearSky : "code 0/1"
    Day --> Rainy : "code 61-82"
    Day --> Snowy : "code 71-86"
    Night --> ClearSky : "code 0/1 (Moon)"
    Night --> Rainy : "code 61-82"
    Night --> Snowy : "code 71-86"
```

**Diagram sources**
- [constants.tsx:47-72](file://constants.tsx#L47-L72)
- [constants.tsx:75-79](file://constants.tsx#L75-L79)
- [components/WeatherDashboard.tsx:160-176](file://components/WeatherDashboard.tsx#L160-L176)

## Troubleshooting Guide

Common issues and their likely causes within this feature area:

- **"Unknown" label displayed unexpectedly**: The returned `weather_code` is not present in the `WMO` record, so `getInterpretation` fell back to `UNKNOWN`. Verify the code range against `constants.tsx` and extend the record if a new code must be supported.
- **Feels-like line missing**: Check `settings.visibleMetrics.apparentTemp`; the line is conditionally rendered only when that flag is true.
- **Hero temperature looks rounded differently than detail rows**: Expected. The hero uses `Math.round` for a clean integer, while detail rows keep one-decimal precision from `formatTemp`.
- **Hourly "now" slot seems off by one hour**: Ensure `current.time` and `hourly.time` share the same timezone basis. This holds only because `timezone=auto` is requested in `fetchWeather`; altering that parameter can desynchronize the string comparison in `currentHourIndex`.
- **Sunrise/sunset shifted to the wrong time**: The `formatClock` helper intentionally slices the ISO string rather than parsing it. Introducing a `Date`-based formatter here would reintroduce the drift the code deliberately avoids.
- **Precipitation values appear coarse in imperial mode**: Expected; `formatPrecip` rounds to two decimals for inches, whereas metric uses one decimal.

**Section sources**
- [constants.tsx:73-79](file://constants.tsx#L73-L79)
- [components/WeatherDashboard.tsx:171-174](file://components/WeatherDashboard.tsx#L171-L174)
- [components/WeatherDashboard.tsx:92-106](file://components/WeatherDashboard.tsx#L92-L106)
- [units.ts:22-26](file://units.ts#L22-L26)
- [services/weather.ts:71-87](file://services/weather.ts#L71-L87)

## Conclusion

The Current Conditions feature demonstrates a clean separation of concerns: `types.ts` defines the contract, `services/weather.ts` fetches correctly timezoned data, `units.ts` isolates all unit math and labeling, `constants.tsx` owns the weather semantics (labels, icons, and graceful fallback), and `WeatherDashboard.tsx` orchestrates rendering. The large temperature card showcases these pieces working together—the hero temperature routed through `formatTemp`, the optional feels-like line pulled from `apparent_temperature`, the day/night gradient driven by `is_day`, and the WMO interpretation produced by `getInterpretation` with an `UNKNOWN` safety net. Beneath the card, the active-hour index computed via ISO string slicing aligns the hourly strip with the present moment, while metric boxes expose humidity, wind, cloud cover, and precipitation through the shared `unitLabels(units)` formatters. Awareness of the `timezone=auto` convention and the deliberate per-field rounding differences ensures the card remains accurate and predictable across metric and imperial settings and across day/night transitions.