# Constants & Domain Reference

<cite>
**Referenced Files in This Document**
- [constants.tsx](file://constants.tsx)
- [WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [App.tsx](file://App.tsx)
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

The `constants.tsx` module is the central domain vocabulary for this weather dashboard application. It exports three primary artifacts:

- The **WMO weather-code catalog**, which maps numeric WMO codes to a human-readable label and an icon component factory that can adapt to day or night conditions.
- The **`getInterpretation` factory function**, which converts a raw code into an interpretation object consumable by components.
- The **`HELP_TEXTS` glossary**, which provides accessible tooltip descriptions for every technical metric row.
- The **`DEFAULT_SETTINGS` baseline object**, which seeds user preferences persisted through `localStorage`.

This document explains how each artifact works, enumerates its keys, and shows where the dashboard and settings layer consume them.

## Project Structure

The constants file is intentionally small but highly reused. Consumers live under `components/` and the root application shell.

```mermaid
graph TB
  Constants["constants.tsx"]
  AppShell["App.tsx"]
  Dashboard["components/WeatherDashboard.tsx"]
  Lucide["lucide-react icons"]
  SettingsPersistence["localStorage settings"]

  Constants --> Lucide
  Constants --> Dashboard
  Constants --> AppShell
  AppShell --> SettingsPersistence
  Dashboard --> Lucide
```

**Diagram sources**
- [constants.tsx:1-8](file://constants.tsx#L1-L8)
- [WeatherDashboard.tsx:14-14](file://components/WeatherDashboard.tsx#L14-L14)
- [App.tsx:6-6](file://App.tsx#L6-L6)

**Section sources**
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [WeatherDashboard.tsx:1-14](file://components/WeatherDashboard.tsx#L1-L14)
- [App.tsx:1-30](file://App.tsx#L1-L30)

## Core Components

### WMO Weather Catalog

The catalog is a plain object keyed by WMO numeric code. Each entry has two properties:

| Property | Type | Meaning |
|---|---|---|
| `label` | `string` | Human-readable condition name rendered beneath temperature values and as part of the current-condition header. |
| `icon` | `(isDay: boolean) => React.ReactNode` | Icon component factory. The `isDay` argument selects daytime versus nighttime styling. |

Internally the module composes several helpers so similar weather types share styling logic:

| Helper | Purpose |
|---|---|
| `clearSky` | Separate day-night icons using sun and moon with distinct color variants. |
| `mainlyClear` | Muted clear-sky variant used for code 1. |
| `partlyCloudy` | Cloud icon tinted differently depending on daylight state. |
| `snow` | Returns `{ label, icon }` using `CloudSnow`, ignoring `isDay`. |
| `rain` | Rainy precipitation using `CloudRain`. |
| `drizzle` | Light liquid precipitation using `CloudDrizzle`. |
| `freezing` | Freezing liquid precipitation using `CloudRain`. |
| `thunderstorm` | Storm activity using `CloudLightning`. |

Every supported code from 0–99 present in the file is listed below. Only explicitly defined codes are recognized; missing codes fall back to `UNKNOWN`.

| Code | Label | Icon Factory | Visual Tone | Daylight Sensitivity |
|---|---|---|---|---|
| 0 | Clear sky | `Sun` / `Moon` | Yellow (day), blue (night) | Yes |
| 1 | Mainly clear | `Sun` / `Moon` | Slightly lighter yellow/blue | Yes |
| 2 | Partly cloudy | `Cloud` | Gray (day), slate (night) | Yes |
| 3 | Overcast | `Cloud` | Neutral gray | No |
| 45 | Fog | `CloudFog` | Light gray | No |
| 48 | Depositing rime fog | `CloudFog` | Slightly darker gray | No |
| 51 | Light drizzle | `CloudDrizzle` | Blue | No |
| 53 | Moderate drizzle | `CloudDrizzle` | Medium blue | No |
| 55 | Dense drizzle | `CloudDrizzle` | Stronger blue | No |
| 56 | Light freezing drizzle | `CloudRain` | Cyan | No |
| 57 | Dense freezing drizzle | `CloudRain` | Deeper cyan | No |
| 61 | Slight rain | `CloudRain` | Light blue | No |
| 63 | Moderate rain | `CloudRain` | Medium blue | No |
| 65 | Heavy rain | `CloudRain` | Dark blue | No |
| 66 | Light freezing rain | `CloudRain` | Cyan | No |
| 67 | Heavy freezing rain | `CloudRain` | Deep cyan | No |
| 71 | Slight snow | `CloudSnow` | Light blue | No |
| 73 | Moderate snow | `CloudSnow` | Medium blue | No |
| 75 | Heavy snow | `CloudSnow` | Dark blue | No |
| 77 | Snow grains | `CloudSnow` | Light blue | No |
| 80 | Slight rain showers | `CloudRain` | Medium blue | No |
| 81 | Moderate rain showers | `CloudRain` | Stronger blue | No |
| 82 | Violent rain showers | `CloudRain` | Darkest blue | No |
| 85 | Slight snow showers | `CloudSnow` | Medium blue | No |
| 86 | Heavy snow showers | `CloudSnow` | Dark blue | No |
| 95 | Thunderstorm | `CloudLightning` | Purple | No |
| 96 | Thunderstorm with slight hail | `CloudLightning` | Mid purple | No |
| 99 | Thunderstorm with heavy hail | `CloudLightning` | Dark purple | No |

No other integer codes exist in this module. Any unsupported or future code is routed to `UNKNOWN`.

### Unknown Fallback

The `UNKNOWN` value represents weather information the dashboard cannot classify:

| Property | Value |
|---|---|
| `label` | `"Unknown"` |
| `icon` | `() => <Cloud className="text-gray-300" />` |

It exists so unknown data never produces a render error. When the dashboard displays an unrecognized weather code, it still shows a cloud symbol and the neutral text instead of breaking the interface.

**Section sources**
- [constants.tsx:3-8](file://constants.tsx#L3-L8)
- [constants.tsx:10-83](file://constants.tsx#L10-L83)
- [constants.tsx:85-85](file://constants.tsx#L85-L85)

### getInterpretation Factory

#### Signature

```
getInterpretation(code: number, isDay: boolean)
```

| Parameter | Type | Meaning |
|---|---|---|
| `code` | `number` | Numeric WMO weather code received from weather data. |
| `isDay` | `boolean` | Whether the displayed moment is daytime. Used only by daylight-sensitive entries. |

#### Return Value Shape

The returned object always contains exactly two fields:

| Field | Type | Description |
|---|---|---|
| `label` | `string` | The human-readable condition name from the matching WMO entry. |
| `icon` | `React.ReactNode` | The already-invoked icon node ready for immediate rendering. |

#### Implementation Behavior

The function performs one lookup against the WMO catalog. If no exact key exists, it substitutes `UNKNOWN`. It then immediately invokes the selected entry's `icon` factory with `isDay`, producing a concrete React element rather than a factory.

```mermaid
flowchart TD
  Start(["getInterpretation(code, isDay)"]) --> Lookup["Look up WMO[code]"]
  Lookup --> Exists{"Entry found?"}
  Exists -->|Yes| UseEntry["Use matched WMO entry"]
  Exists -->|No| UseUnknown["Use UNKNOWN fallback"]
  UseEntry --> InvokeIcon["Call entry.icon(isDay)"]
  UseUnknown --> InvokeUnknown["Call UNKNOWN.icon()"]
  InvokeIcon --> Result(["Return { label, icon }"])
  InvokeUnknown --> Result
```

**Diagram sources**
- [constants.tsx:84-87](file://constants.tsx#L84-L87)

#### Usage Sites

| Location | How It Is Used |
|---|---|
| Current status panel | Computes `currentInterpretation` once per render using `current.weather_code` and the current daylight flag. Both `label` and `icon` are placed directly into the large temperature region. |
| Hourly strip | Computes `hInterp` for every hourly card, passing that hour's `code` and `isDay`. Only `hInterp.icon` is rendered alongside the hour label and temperature. |
| Daily forecast strip | Computes `dayInterp` per row using a fixed `true` daylight value, since daily summaries represent a full-day perspective. Only `dayInterp.icon` is rendered inside each daily card. |

These three call sites demonstrate a consistent pattern: convert the raw code into an interpretation object, read its stable shape, and pass either the label or the pre-rendered icon downstream.

```mermaid
sequenceDiagram
  participant App as "App Settings Layer"
  participant Dashboard as "WeatherDashboard"
  participant Constants as "constants.tsx"
  participant Row as "TechnicalRow"

  Dashboard->>Constants: getInterpretation(current.weather_code, isDay)
  Constants-->>Dashboard: { label, icon }
  Dashboard->>Dashboard: Render current status
  Dashboard->>Constants: getInterpretation(hour.code, hour.isDay)
  Constants-->>Dashboard: Hourly interpretation
  Dashboard->>Dashboard: Render hourly strip
  Dashboard->>Constants: getInterpretation(daily.code, true)
  Constants-->>Dashboard: Daily interpretation
  Dashboard->>Dashboard: Render daily strip
  Row->>Constants: HELP_TEXTS[helpKey]
  Constants-->>Row: Glossary string or fallback message
```

**Diagram sources**
- [WeatherDashboard.tsx:14-14](file://components/WeatherDashboard.tsx#L14-L14)
- [WeatherDashboard.tsx:114-114](file://components/WeatherDashboard.tsx#L114-L114)
- [WeatherDashboard.tsx:196-196](file://components/WeatherDashboard.tsx#L196-L196)
- [WeatherDashboard.tsx:217-217](file://components/WeatherDashboard.tsx#L217-L217)

**Section sources**
- [constants.tsx:84-87](file://constants.tsx#L84-L87)
- [WeatherDashboard.tsx:114-114](file://components/WeatherDashboard.tsx#L114-L114)
- [WeatherDashboard.tsx:196-224](file://components/WeatherDashboard.tsx#L196-L224)

### HELP_TEXTS Glossary

`HELP_TEXTS` is a plain key-to-string map used exclusively for accessibility tooltips. Every row in the Technical Data Summary section passes a `helpKey`; the row looks up that key and renders the corresponding explanation when open.

| Key | Explanatory String Focus |
|---|---|
| `Temp / Apparent` | Difference between measured temperature and apparent temperature, accounting for wind and humidity. |
| `Relative Humidity` | Water vapor percentage relative to saturation at the same temperature. |
| `Dew Point` | Temperature at which air reaches dew formation saturation. |
| `Surface Pressure` | Local atmospheric weight over the site's elevation. |
| `Pressure (MSL)` | Altitude-adjusted pressure enabling cross-elevation comparisons. |
| `Cloud Cover` | Sky coverage fraction, noting low, mid, and high cloud height bands. |
| `Total Cloudage` | Combined sky coverage across all cloud layers. |
| `Wind Speed` | Air movement rate at ground level plus higher-altitude measurements. |
| `Wind Direction` | Compass bearing where wind originates, with North at zero degrees. |
| `Wind Gusts` | Brief speed increases above average wind speed. |
| `Shortwave Radiation` | Total solar energy reaching a horizontal plane from the full sky. |
| `Direct Radiation` | Solar energy arriving directly from the sun without scattering. |
| `DNI` | Direct Normal Irradiance perpendicular to incoming rays. |
| `VPD` | Vapor pressure deficit used for plant stress assessment. |
| `Evapotranspiration` | Combined soil evaporation and plant transpiration volume. |
| `Precipitation` | Broad category including rain, snow, and sleet products. |
| `Rain` | Liquid precipitation droplets falling from clouds. |
| `Showers` | Precipitation beginning and ending abruptly. |
| `Snowfall` | Solid ice-crystal precipitation. |
| `Snow Depth` | Accumulated snow currently resting on the ground surface. |
| `Weather Code` | Numeric WMO identifier for observed meteorological conditions. |
| `Rain Probability` | Hourly statistical chance of measurable precipitation. |
| `Freezing Level` | Atmospheric altitude where temperature equals zero degrees Celsius. |
| `Soil Temperature` | Ground heat measured at multiple depths. |
| `Soil Moisture` | Water content within soil layers relevant to growth and runoff prediction. |
| `Daylight` | Interval between sunrise and sunset. |
| `Exposure` | Measured duration of direct sunshine reaching the ground. |

Technical rows treat missing keys defensively. A row receives its `helpKey` prop, and the lookup expression resolves to `HELP_TEXTS[helpKey] || "Meteorological data point."`. This means any new `TechnicalRow` added without a glossary entry will display the generic fallback instead of an empty tooltip.

```mermaid
flowchart LR
  RowProps["TechnicalRow helpKey"] --> Lookup["HELP_TEXTS[helpKey]"]
  Lookup --> Found{"Glossary key exists?"}
  Found -->|Yes| TooltipText["Render descriptive explanation"]
  Found -->|No| Fallback["Render default fallback message"]
```

**Diagram sources**
- [WeatherDashboard.tsx:49-76](file://components/WeatherDashboard.tsx#L49-L76)
- [constants.tsx:89-117](file://constants.tsx#L89-L117)

**Section sources**
- [constants.tsx:89-117](file://constants.tsx#L89-L117)
- [WeatherDashboard.tsx:58-76](file://components/WeatherDashboard.tsx#L58-L76)
- [WeatherDashboard.tsx:282-365](file://components/WeatherDashboard.tsx#L282-L365)

### DEFAULT_SETTINGS Baseline Object

`DEFAULT_SETTINGS` is the immutable starting configuration before any user choice is loaded from storage. Its fields include booleans, strings, and a nested metrics record.

| Field | Type | Default Value | Purpose |
|---|---|---|---|
| `showChart` | `boolean` | `true` | Renders the surface trends chart. |
| `showMap` | `boolean` | `true` | Renders the atmospheric map view. |
| `showRawData` | `boolean` | `false` | Hides the raw JSON stream until enabled. |
| `darkMode` | `boolean` | `true` | Controls dark-mode class toggling on the document root. |
| `units` | `string` | `"metric"` | Selects unit formatting behavior. |
| `visibleMetrics` | `Record<string, boolean>` | Humidity, wind speed, apparent temperature, cloud cover, and precipitation enabled | Enables individual metric tiles in the dashboard grid. |

The `visibleMetrics` record is deliberately partial. Its keys correspond to dashboard feature flags rather than to every available dataset field. Adding a new metric tile should involve adding both a property to `DEFAULT_SETTINGS.visibleMetrics` and matching access throughout `WeatherDashboard`.

The settings loader merges saved JSON onto this baseline. Existing persisted values override defaults, while missing fields keep their default. Crucially, `visibleMetrics` is merged separately so earlier partial preferences do not discard later default visibility flags.

```mermaid
flowchart TD
  Load["loadSettings()"] --> ReadStorage["Read localStorage"]
  ReadStorage --> Saved{"Valid stored object?"}
  Saved -->|No| Base["Return DEFAULT_SETTINGS"]
  Saved -->|Yes| Merge["Merge base and partial settings"]
  Merge --> Metrics["Deep merge visibleMetrics"]
  Metrics --> Result["Return resolved AppSettings"]
  ReadStorage --> Error{"Parse failed?"}
  Error -->|Yes| Log["Log warning and return base"]
  Error -->|No| ReadNext["Continue loading"]
```

**Diagram sources**
- [App.tsx:12-29](file://App.tsx#L12-L29)
- [constants.tsx:119-131](file://constants.tsx#L119-L131)

**Section sources**
- [constants.tsx:119-131](file://constants.tsx#L119-L131)
- [App.tsx:12-29](file://App.tsx#L12-L29)

## Architecture Overview

The dashboard treats `constants.tsx` as a pure domain mapping layer. Components receive raw Open-Meteo-like data and ask the module for human-facing descriptions and icons.

```mermaid
graph TB
  subgraph Interface
    CurrentPanel["Current Status Panel"]
    HourlyStrip["Hourly Timeline Strip"]
    DailyStrip["Daily Forecast Strip"]
    TechRows["Technical Rows"]
    SettingsView["Settings View"]
  end

  subgraph DomainLayer
    Interpretation["getInterpretation"]
    HelpLookup["HELP_TEXTS"]
    Defaults["DEFAULT_SETTINGS"]
  end

  subgraph RawCatalog
    WmoTable["WMO Code Table"]
    Unknown["UNKNOWN Fallback"]
  end

  CurrentPanel --> Interpretation
  HourlyStrip --> Interpretation
  DailyStrip --> Interpretation
  Interpretation --> WmoTable
  Interpretation --> Unknown
  TechRows --> HelpLookup
  SettingsView --> Defaults
```

**Diagram sources**
- [constants.tsx:1-8](file://constants.tsx#L1-L8)
- [constants.tsx:84-131](file://constants.tsx#L84-L131)
- [WeatherDashboard.tsx:114-114](file://components/WeatherDashboard.tsx#L114-L114)
- [WeatherDashboard.tsx:196-217](file://components/WeatherDashboard.tsx#L196-L217)
- [WeatherDashboard.tsx:49-76](file://components/WeatherDashboard.tsx#L49-L76)
- [App.tsx:12-29](file://App.tsx#L12-L29)

## Detailed Component Analysis

### WMO Table Design

The table separates data from presentation in a deliberate way. Labels stay close to their numeric key, while icons live inside reusable factories. This makes the WMO catalog readable and keeps duplicate color classes near their source.

Adding a new code requires only appending one line to the catalog and supplying a descriptive label and icon tone. No consumer component needs editing unless the icon or label itself must change at the call site.

```mermaid
classDiagram
  class WmoEntry {
    +string label
    +function icon(isDay) ReactNode
  }

  class WmoCatalog {
    +Record~number, WmoEntry~ WMO
  }

  class Interpretation {
    +string label
    +ReactNode icon
  }

  class UnknownFallback {
    +string label
    +function icon() ReactNode
  }

  class HelpGlossary {
    +Record~string, string~ HELP_TEXTS
  }

  class SettingsBaseline {
    +boolean showChart
    +boolean showMap
    +boolean showRawData
    +boolean darkMode
    +string units
    +Record~string, boolean~ visibleMetrics
  }

  WmoCatalog --> WmoEntry : "contains"
  Interpretation --> WmoEntry : "derived from"
  WmoCatalog --> UnknownFallback : "falls back to"
```

**Diagram sources**
- [constants.tsx:3-8](file://constants.tsx#L3-L8)
- [constants.tsx:64-83](file://constants.tsx#L64-L83)
- [constants.tsx:84-87](file://constants.tsx#L84-L87)
- [constants.tsx:85-85](file://constants.tsx#L85-L85)
- [constants.tsx:89-117](file://constants.tsx#L89-L117)
- [constants.tsx:119-131](file://constants.tsx#L119-L131)

### Interpretation Flow in the Dashboard

The current status panel computes its interpretation once per render. The hour strip recomputes it once per item during memory-mapped iteration. The daily strip computes it once per row.

None of these call sites cache interpretations locally, because computation is essentially a single dictionary lookup followed by optional icon construction. Caching would add complexity without measurable benefit.

```mermaid
sequenceDiagram
  participant Render as "Dashboard Render"
  participant Current as "Current State"
  participant Factory as "getInterpretation"
  participant Catalog as "WMO Record"
  participant View as "React Tree"

  Render->>Current: Read weather_code and is_day
  Render->>Factory: Call getInterpretation with weather code and daylight flag
  Factory->>Catalog: Access numeric key
  Catalog-->>Factory: Entry or undefined
  Factory->>Factory: Select UNKNOWN when absent
  Factory->>Catalog: Invoke icon(isDay)
  Catalog-->>Factory: Concrete icon node
  Factory-->>Render: Stable label and icon object
  Render->>View: Insert label beneath large temperature value
  Render->>View: Insert icon in center graphic area
```

**Diagram sources**
- [WeatherDashboard.tsx:114-114](file://components/WeatherDashboard.tsx#L114-L114)
- [constants.tsx:84-87](file://constants.tsx#L84-L87)

### Tooltip Resolution Chain

The `TechnicalRow` component encapsulates the entire tooltip interaction flow.

1. The parent supplies `title`, `value`, `unit`, and `helpKey`.
2. A small help button toggles `tooltipOpen` by invoking `onToggleTooltip(helpKey)`.
3. The active tooltip is tracked globally in the dashboard via `activeTooltip`.
4. The component compares its own `helpKey` with the active key.
5. When open, the glossary resolves `HELP_TEXTS[helpKey]`.
6. A fallback message appears if the key does not exist.

This design ensures tooltip content is centralized while rendering remains fully reactive.

**Section sources**
- [WeatherDashboard.tsx:49-76](file://components/WeatherDashboard.tsx#L49-L76)
- [WeatherDashboard.tsx:104-108](file://components/WeatherDashboard.tsx#L104-L108)
- [WeatherDashboard.tsx:282-365](file://components/WeatherDashboard.tsx#L282-L365)

### Settings Loading and Persistence

The application loads `DEFAULT_SETTINGS` when no valid local storage entry exists. On load failure, corrupted content, or non-object parsing, it also returns the defaults safely.

When settings update, the application persists them back to `localStorage` through a dedicated save routine. Chart, map, raw data, dark mode, units, and visible metrics together define the complete runtime view.

| Aspect | Behavior |
|---|---|
| Initial load | Reads `meteo_settings` from `localStorage`. |
| Invalid payload | Logs an error and uses `DEFAULT_SETTINGS`. |
| Partial payload | Overrides only provided fields. |
| Visible metrics | Deep merged so existing user selection is preserved. |
| Update effect | Persisted synchronously whenever the settings object changes. |

**Section sources**
- [App.tsx:12-29](file://App.tsx#L12-L29)
- [App.tsx:50-58](file://App.tsx#L50-L58)
- [App.tsx:81-89](file://App.tsx#L81-L89)
- [constants.tsx:119-131](file://constants.tsx#L119-L131)

## Dependency Analysis

`constants.tsx` introduces minimal external dependencies.

| Dependency | Category | Consumed By |
|---|---|---|
| `react` | UI library | Icon factories returning nodes. |
| `lucide-react` | Icon library | All weather-related icon components. |
| `constants.tsx` → `components/WeatherDashboard.tsx` | Internal import | `getInterpretation` and `HELP_TEXTS`. |
| `constants.tsx` → `App.tsx` | Internal import | `DEFAULT_SETTINGS`. |

There are no circular imports. The constants file depends only on third-party libraries and exposes pure exported values.

```mermaid
graph LR
  Lucide["lucide-react"]
  ReactCore["react"]
  ConstantsModule["constants.tsx"]
  DashboardComponent["WeatherDashboard"]
  AppShell["App"]

  Lucide --> ConstantsModule
  ReactCore --> ConstantsModule
  ConstantsModule --> DashboardComponent
  ConstantsModule --> AppShell
```

**Diagram sources**
- [constants.tsx:1-8](file://constants.tsx#L1-L8)
- [WeatherDashboard.tsx:14-14](file://components/WeatherDashboard.tsx#L14-L14)
- [App.tsx:6-6](file://App.tsx#L6-L6)

**Section sources**
- [constants.tsx:1-8](file://constants.tsx#L1-L8)
- [WeatherDashboard.tsx:1-14](file://components/WeatherDashboard.tsx#L1-L14)
- [App.tsx:1-6](file://App.tsx#L1-L6)

## Performance Considerations

- **Lookup cost:** Dictionary lookups by numeric code and string key are constant time.
- **Icon construction:** Icons are constructed lazily by `getInterpretation`, but they are invoked every render. Because the icon trees are lightweight, this is not a bottleneck.
- **Memory footprint:** The catalog is static and created once during module initialization.
- **Repeated computation:** The dashboard recalculates interpretations on each render, trading minimal CPU for simpler code and guaranteed freshness.
- **Parsing safety:** The settings loader isolates `JSON.parse` in try-catch blocks to avoid startup crashes when storage contains stale data.

For applications that scale to hundreds of weather rows or frequent re-renders, memoizing individual icon nodes per interpretation would reduce repeated tree allocation. This optimization is unnecessary for the current component count.

## Troubleshooting Guide

### An Unrecognized Weather Code Shows “Unknown”

If weather data contains a code not present in the WMO catalog, the dashboard falls back to the `UNKNOWN` entry. To resolve this:

1. Confirm the exact numeric code.
2. Add it to the WMO record in `constants.tsx`.
3. Choose the appropriate icon helper based on whether the phenomenon involves rain, snow, drizzle, freezing rain, or thunderstorms.
4. Provide a short label consistent with the existing style.

The new code automatically becomes usable in the current panel, hourly strip, and daily strip without additional edits.

### Missing Tooltip Text

A tooltip showing the generic fallback message usually means `helpKey` was misspelled, newly added, or removed. Ensure the row’s `helpKey` string matches an exact key in `HELP_TEXTS`.

### Saved Preferences Not Applied

If persisted settings appear ignored:

1. Inspect the stored `meteo_settings` object.
2. Confirm it parses as a plain object rather than an array, number, or null value.
3. Check that `visibleMetrics` includes expected keys; the loader deep-merges it with the default baseline.
4. Clear browser storage for the project and reload so the defaults take effect.

### Nighttime Icons Still Show Day Colors

Day/night behavior is controlled by the `isDay` parameter passed to `getInterpretation`. Hourly cards derive it from `hourly.is_day[index] === 1`, whereas the daily forecast calls the factory with `true` consistently. If a new strip ignores this parameter, its icons will always use daytime colors.

**Section sources**
- [constants.tsx:84-87](file://constants.tsx#L84-L87)
- [constants.tsx:85-85](file://constants.tsx#L85-L85)
- [WeatherDashboard.tsx:58-76](file://components/WeatherDashboard.tsx#L58-L76)
- [WeatherDashboard.tsx:196-196](file://components/WeatherDashboard.tsx#L196-L196)
- [App.tsx:12-29](file://App.tsx#L12-L29)

## Conclusion

`constants.tsx` defines the dashboard's weather vocabulary with a clear separation of concerns:

- Numeric WMO codes map to labeled, icon-producing entries.
- `getInterpretation` translates raw domain data into a predictable rendering contract.
- `HELP_TEXTS` centralizes explanatory metadata for every technical row.
- `DEFAULT_SETTINGS` provides a defensive, structured baseline for persisted user preferences.

Extending the system is straightforward. Adding a new WMO code propagates improved interpretation text and icons everywhere they are consumed. Adding a new metric requires updating both `HELP_TEXTS` and, if it is visually toggleable, `DEFAULT_SETTINGS.visibleMetrics`. This structure makes weather-domain changes localized while keeping every consumer unaffected.