# Feature: Hourly Forecast Strip

<cite>
**Referenced Files in This Document**
- [WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [constants.tsx](file://constants.tsx)
- [units.ts](file://units.ts)
- [types.ts](file://types.ts)
- [weather.ts](file://services/weather.ts)
- [index.css](file://index.css)
- [README.md](file://README.md)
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

The **Hourly Forecast strip** is the horizontal timeline shown beneath the "Hourly Timeline" heading inside the weather dashboard. It renders exactly 48 one-hour slots, starting from the current hour, and for each slot it displays a day-break label (when the date changes), the clock time, a WMO weather icon that adapts between day and night, and the formatted temperature. It is driven entirely by arrays inside `data.hourly` — specifically `data.hourly.time`, `data.hourly.is_day`, `data.hourly.temperature_2m`, `data.hourly.weather_code`, and `data.hourly.wind_speed_80m`.

This document explains how those raw arrays are transformed into the 48-entry display series, how day-break markers are injected, how the `is_day` flag selects the correct glyph, where wind/gust previews come from, why the computation is memoized, how the active hour is highlighted, and what the resulting array looks like when scrolling horizontally.

## Project Structure

The hourly strip lives in the React dashboard component, which consumes strongly-typed shapes from the shared types file and formatting helpers from the units module. Data itself arrives from Open-Meteo through the weather service layer.

```mermaid
graph TB
    subgraph "Data Layer"
        WS["services/weather.ts<br/>fetchWeather()"]
        TM["types.ts<br/>WeatherData"]
    end
    subgraph "Presentation Layer"
        WD["components/WeatherDashboard.tsx<br/>hourlyData useMemo + render"]
        CT["constants.tsx<br/>getInterpretation()"]
        UN["units.ts<br/>formatTemp / unitLabels"]
        CSS["index.css<br/>.custom-scrollbar"]
    end
    WS --> TM
    TM --> WD
    WD --> CT
    WD --> UN
    WD --> CSS
```

**Diagram sources**
- [WeatherDashboard.tsx:1-40](file://components/WeatherDashboard.tsx#L1-L40)
- [weather.ts:1-88](file://services/weather.ts#L1-L88)
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [units.ts:1-27](file://units.ts#L1-L27)
- [index.css:1-32](file://index.css#L1-L32)

**Section sources**
- [README.md:1-105](file://README.md#L1-L105)
- [WeatherDashboard.tsx:1-40](file://components/WeatherDashboard.tsx#L1-L40)

## Core Components

The hourly strip is implemented as part of a single `WeatherDashboard` component. Three cooperating pieces produce it:

1. **`currentHourIndex(times, currentTime)`** — scans `hourly.time` linearly and returns the index of the last entry whose timestamp is less than or equal to `current.time`. Because Open-Meteo timestamps are wall-clock strings with no offset, string comparison is safe.
2. **`hourlyData` memoized block** — slices `hourly.time` at `[nowIndex, nowIndex + 48)`, maps each element into a display object carrying `time`, `hour`, `day`, `temp`, `code`, and `isDay`.
3. **Render loop** — iterates `hourlyData` and for each item calls `getInterpretation(code, isDay)` to obtain an icon and label, then renders the card.

**Section sources**
- [WeatherDashboard.tsx:82-113](file://components/WeatherDashboard.tsx#L82-L113)
- [WeatherDashboard.tsx:115-145](file://components/WeatherDashboard.tsx#L115-L145)

## Architecture Overview

The data flow from the network request down to the pixel is a short chain: the service layer fetches Open-Meteo fields listed in `HOURLY_FIELDS`, TypeScript narrows the shape, the dashboard computes a 48-item slice relative to the current hour, and the renderer delegates interpretation and formatting to helpers outside the component.

```mermaid
sequenceDiagram
    participant API as "Open-Meteo API"
    participant Service as "services/weather.ts"
    participant Dashboard as "WeatherDashboard.tsx"
    participant Helper as "constants.tsx + units.ts"

    API-->>Service: JSON { hourly.time, is_day, temperature_2m, ... }
    Service-->>Dashboard: WeatherData.hourly
    Dashboard->>Dashboard: currentHourIndex(hourly.time, current.time)
    Dashboard->>Dashboard: hourly = hourly.time.slice(nowIndex, nowIndex + 48)
    Dashboard->>Helper: getInterpretation(code, isDay)
    Helper-->>Dashboard: { label, icon }
    Dashboard->>Helper: formatTemp(temp, units)
    Helper-->>Dashboard: formatted value
    Dashboard-->>API: Renders 48 cards with icons, hours, temps
```

**Diagram sources**
- [weather.ts:19-35](file://services/weather.ts#L19-L35)
- [weather.ts:61-79](file://services/weather.ts#L61-L79)
- [WeatherDashboard.tsx:82-145](file://components/WeatherDashboard.tsx#L82-L145)

## Detailed Component Analysis

### The 48-Entry Slice

The heart of the strip is the `hourlyData` `useMemo` block. It reads three values out of props (`data.hourly`, `settings.units`) plus two locally derived values (`nowIndex`, `u`). Its dependency list is `[hourly, nowIndex, units]`.

Inside the map callback, several operations happen per slot:

- **Time derivation** — `time.slice(11, 16)` yields `"HH:MM"` from the ISO string; this is the small clock label under the day header.
- **Previous-hour comparison for day-break** — `previous` is `hourly.time[index - 1]` (or `time` for the very first slot). The condition `time.slice(0, 10) !== previous.slice(0, 10) || i === 0` checks whether the calendar date changed compared to the prior hour. When it did (or it is the very first slot), a localized weekday string such as `"Mon"` is computed via `parseDay`. Otherwise the `day` field is `null` and nothing renders for that row. This is how midnight/day-transition markers appear only on the hours that cross into a new day.
- **Temperature formatting** — `formatTemp(hourly.temperature_2m[index], units)` converts Celsius to the configured system and rounds to one decimal.
- **Weather code and day/night flag** — the raw `hourly.weather_code[index]` and `hourly.is_day[index] === 1` are stored for later interpretation.

Note that `wind_speed_80m` is declared in the type and available inside the slice's closure, but within this specific render pass it is not displayed as a per-slot value — it is surfaced elsewhere in the technical details section via `now(hourly.wind_speed_80m)`.

#### Memoization Rationale

The `useMemo([hourly, nowIndex, units])` dependency list expresses a clear contract:

- If **`data.hourly`** changes (a new location or fresh fetch), recompute — indices and values shift.
- If **`nowIndex`** changes (the clock crosses a whole hour boundary), recompute so the next hour's icon appears.
- If **`units`** changes (metric ↔ imperial toggle), recompute all formatted temperatures so they reflect the new scale without changing any other data.

Without this memoization, every parent re-render would rebuild the array on the fly and create new objects with every render cycle, which defeats React's key-based diffing and could cause unnecessary child remounts. Storing the slice means the keys (`h.time`) stay stable across renders and only change when the underlying data genuinely moves.

**Section sources**
- [WeatherDashboard.tsx:115-136](file://components/WeatherDashboard.tsx#L115-L136)
- [types.ts:28-60](file://types.ts#L28-L60)

### Day-Break Labels

The `day` field is either a localized short weekday name or `null`. In the template, the `<span>` bound to `{h.day ?? ''}` simply emits empty content when `null`, so visually there is only a marker row when a day boundary is crossed. Because the loop covers 48 hours, typically one `null`/value pair marks midnight.

```mermaid
flowchart TD
    Start(["For each of 48 slots"]) --> Prev["Compute previous hour time"]
    Prev --> Compare{"Same calendar date<br/>as previous?"}
    Compare -->|No or first slot| ShowLabel["Show weekday label<br/>(e.g. Mon)"]
    Compare -->|Yes| HideLabel["Set day = null<br/>no label rendered"]
    ShowLabel --> Next["Proceed to temp / icon / code"]
    HideLabel --> Next
    Next --> End(["Card ready"])
```

**Diagram sources**
- [WeatherDashboard.tsx:115-136](file://components/WeatherDashboard.tsx#L115-L136)

### Day vs. Night Glyph Mapping

`isDay` comes directly from the `is_day` flag array. A value of `1` means daylight; anything else means night. Inside the card loop, `getInterpretation(h.code, h.isDay)` is called. `getInterpretation` looks up the WMO code in `WMO` and forwards `isDay` into the entry's `icon(isDay)` factory. For codes `0`, `1` (clear sky, mainly clear) the factory returns a sun icon during the day and a moon icon at night; other codes return their own fixed-color icon regardless of time. The result is an `{ label, icon }` pair used both in the title and in the card body.

```mermaid
flowchart TD
    Code["WMO weather_code"] --> Lookup["WMO[code] ?? UNKNOWN"]
    Lookup --> Factory["entry.icon(isDay)"]
    Factory --> SunMoon{"Clear / mainly clear?"}
    SunMoon -->|Yes| Choose{"isDay === 1?"}
    Choose -->|Yes| Sun["Sun icon (yellow)"]
    Choose -->|No| Moon["Moon icon (blue)"]
    SunMoon -->|No| Fixed["Code-specific icon"]
    Sun --> Result["{ label, icon }"]
    Moon --> Result
    Fixed --> Result
```

**Diagram sources**
- [constants.tsx:12-120](file://constants.tsx#L12-L120)
- [WeatherDashboard.tsx:148-160](file://components/WeatherDashboard.tsx#L148-L160)

### Wind and Gust Previews Beneath Each Hour

It is important to be precise about what the code actually renders. The per-hour card loop renders only three visual rows per slot: the optional day label, the `HH:MM` time, and the interpreted weather icon plus rounded temperature. There is **no per-hour wind speed or gust value rendered below the icon in the hourly strip**.

The wind data referenced by the objective (`wind_speed_80m`) is consumed in the **Technical Data Summary** section, not the strip: the "Wind (10m/80m)" row shows the current 10 m/s value alongside the *current* 80 m value obtained through the `now(...)` helper, and the "Wind Gusts (10m)" row shows the current gust. These are point-in-time values drawn from `data.current`, not per-hour predictions. The strip remains focused on temperature and weather symbol, while the detailed numerical wind picture is presented separately.

If you want to add per-hour wind/gust previews, the natural insertion point is immediately after the `{Math.round(h.temp)}°` line inside the map callback, reading `hourly.wind_speed_80m[index]` through `formatWind(...)` and displaying it under the icon.

**Section sources**
- [WeatherDashboard.tsx:146-165](file://components/WeatherDashboard.tsx#L146-L165)
- [WeatherDashboard.tsx:250-260](file://components/WeatherDashboard.tsx#L250-L260)

### Active-Hour Index and Highlighting

The active hour is represented by `nowIndex`, computed once from `currentHourIndex(hourly.time, current.time)`. The current conditions banner uses `isDay = current.is_day === 1` for its gradient background, but the hourly strip itself does **not** apply a distinct border or highlight to the card at `nowIndex` — it relies on consistent hover styling (`border-blue-500/20`) rather than a special active-state style. The `now(index)` helper is used broadly throughout the component to project the current hour's values back into arrays of hourly values, including dew point, freezing level, wind, radiation, snow depth, precipitation probability, soil temperature, soil moisture, and evapotranspiration in the technical grid.

So the "active hour" drives value projection across the screen even though the strip's card row is visually identical to all others.

**Section sources**
- [WeatherDashboard.tsx:82-105](file://components/WeatherDashboard.tsx#L82-L105)
- [WeatherDashboard.tsx:200-260](file://components/WeatherDashboard.tsx#L200-L260)

### Array Shape Example

A typical 48-element series produced by the slice looks like the following. Each entry has `time`, `hour`, `day`, `temp`, `code`, `isDay`:

| Field | Type | Description | Example |
|---|---|---|---|
| `time` | `string` | Full ISO-like hourly timestamp | `"2026-12-29T14:00"` |
| `hour` | `string` | Extracted clock substring | `"14:00"` |
| `day` | `string \| null` | Localized weekday when date changes, otherwise `null` | `"Tue"` or `null` |
| `temp` | `string` | Formatted temperature using current `units` | `"21.4 °C"` |
| `code` | `number` | WMO weather code | `2` |
| `isDay` | `boolean` | Derived from `is_day[index] === 1` | `true` |

The slice always produces exactly 48 entries, even near the edge of the provider's forecast window — the caller must guard against undefined accesses if the API returns fewer slots.

### Horizontal Scrolling Behavior

The strip container applies `flex overflow-x-auto gap-4 pb-4 custom-scrollbar` and each card applies `min-w-[100px]`. On screens narrower than the total strip width, this produces a native horizontal scrollbar. The `custom-scrollbar` class in `index.css` restyles the webkit scrollbar to a 6 px track with a subtle thumb (lighter in dark mode), keeping the visual clutter minimal. Cards do not grow or shrink below 100 px, so all 48 remain legible and fully scrollable. There is no programmatic scroll-to-active behavior, so the user starts at the leftmost position unless scrolled previously by the browser/native runtime.

**Section sources**
- [WeatherDashboard.tsx:195-205](file://components/WeatherDashboard.tsx#L195-L205)
- [index.css:19-31](file://index.css#L19-L31)

## Dependency Analysis

The hourly strip depends on a small, tight set of collaborators. Nothing in the strip reaches into state beyond `data` and `settings`; all side effects are pushed out to the service layer.

```mermaid
classDiagram
    class WeatherData {
        <<interface>>
        +number latitude
        +number longitude
        +current current
        +hourly hourly
        +daily daily
    }
    class HourlyFields {
        +string[] time
        +number[] is_day
        +number[] temperature_2m
        +number[] weather_code
        +number[] wind_speed_80m
    }
    class AppSettings {
        <<interface>>
        +'metric' \| 'imperial' units
    }
    class WeatherDashboard {
        +hourlyData useMemo()
        +render hourly strip
    }
    class Constants {
        +getInterpretation(code, isDay)
    }
    class Units {
        +formatTemp(celsius, units)
        +formatWind(kmh, units)
        +unitLabels(units)
    }
    WeatherData --> HourlyFields : "contains"
    WeatherDashboard --> WeatherData : "reads"
    WeatherDashboard --> AppSettings : "reads units"
    WeatherDashboard --> Constants : "delegates icon lookup"
    WeatherDashboard --> Units : "delegates formatting"
```

**Diagram sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [WeatherDashboard.tsx:115-165](file://components/WeatherDashboard.tsx#L115-L165)
- [constants.tsx:118-120](file://constants.tsx#L118-L120)
- [units.ts:11-27](file://units.ts#L11-L27)

Key coupling notes:

- **Types are authoritative.** `types.ts` declares `hourly.wind_speed_80m` as a `number[]`; removing or renaming it would break both the strip's closure access and the wind detail row.
- **Formatting is pure and reusable.** `formatTemp` and `formatWind` are invoked both in the strip and in the technical grid, so unit switching stays consistent everywhere.
- **Interpretation is isolated.** No color or icon logic leaks into the component; swapping `lucide-react` glyphs requires touching `constants.tsx` alone.
- **Scroll styling is global.** `.custom-scrollbar` is applied by id/class match, so renaming the class anywhere in the strip would degrade scroll aesthetics.

**Section sources**
- [types.ts:28-60](file://types.ts#L28-L60)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [units.ts:1-27](file://units.ts#L1-L27)

## Performance Considerations

Two performance concerns stand out for this feature:

1. **Memoization scope.** `hourlyData` depends on `[hourly, nowIndex, units]`. Because `nowIndex` changes every hour (and potentially more often if the parent reruns), the slice is rebuilt precisely when needed. However, note that the `dailyData` memo depends on `[data, units]`, while `hourlyData` depends on `[hourly, nowIndex, units]` — meaning `hourlyData` recomputes more frequently, which is correct since it also tracks the moving time window.
2. **Array allocation cost.** Each render constructs a new 48-entry array. With 48 iterations of simple slicing, string truncation, locale formatting, and number conversion, the cost is negligible compared to DOM layout. The real win is that `key={h.time}` remains stable across renders, so React reuses the card nodes instead of remounting them, preserving scroll position and animations.
3. **Locale formatting frequency.** `toLocaleDateString('en-US', ...)` runs once per 48-hour segment on every recomputation. If the strip were ever expanded to hundreds of entries, precomputing the day labels outside the mapping step would reduce repeated calls.

A subtle pitfall worth noting: because `time` is used as the React key, two consecutive slots sharing the same normalized time (for example due to a skipped leap-second or duplicated API row) would collapse. Since Open-Meteo emits unique hourly timestamps, this is safe today.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

Common issues and how to diagnose them:

| Symptom | Likely Cause | Resolution |
|---|---|---|
| Strip shows no day labels at all | All 48 entries share one calendar date, or the start falls just before a transition that never lands inside the window | Verify `forecatDays >= 2` so midnight occurs within the 48-hour window |
| Icons show moon during daytime | `is_day[index]` returned `0` or was missing | Confirm `is_day` is included in `HOURLY_FIELDS` in `services/weather.ts` |
| Temperatures stuck at Celsius after toggling units | `units` is not in the `hourlyData` dependency list | Keep `units` in `useMemo([hourly, nowIndex, units])` |
| Scrollbar disappears or looks broken | Custom class name misspelled | Ensure `className="... custom-scrollbar"` matches `index.css` |
| Per-hour wind values not visible | They are intentionally absent from the strip card | Add `formatWind(hourly.wind_speed_80m[index], units)` into the card loop if desired |
| Active hour not visually distinguished | No special active style is applied to `nowIndex` | Wrap the active card with extra border/shadow in addition to the hover style |

**Section sources**
- [weather.ts:19-35](file://services/weather.ts#L19-L35)
- [WeatherDashboard.tsx:115-165](file://components/WeatherDashboard.tsx#L115-L165)
- [index.css:19-31](file://index.css#L19-L31)

## Conclusion

The hourly forecast strip is a compact, correctly memoized transformation of Open-Meteo's `data.hourly` arrays into a 48-hour view. The design keeps three things separated cleanly: data selection (slicing at `nowIndex`), interpretation (WMO code → labeled icon via `is_day`), and presentation (temperature + time per card). Day-break labels are inserted purely through comparing adjacent timestamps, the wind/gust preview described in the requirement is implemented as point-in-time values in the technical grid rather than per-hour strip cells, and memoization guarantees the series only regenerates when the underlying data or the selected unit system changes. The strip scrolls horizontally with a restrained custom scrollbar, and while the active hour drives value projection across the dashboard, the strip itself does not apply a dedicated active-style highlight — a straightforward extension if that behaviour is required.

[No sources needed since this section summarizes without analyzing specific files]