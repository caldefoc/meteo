# Glossary & Index

<cite>
**Referenced Files in This Document**
- [types.ts](file://types.ts)
- [constants.tsx](file://constants.tsx)
- [services/weather.ts](file://services/weather.ts)
- [units.ts](file://units.ts)
- [App.tsx](file://App.tsx)
- [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [components/Settings.tsx](file://components/Settings.tsx)
- [components/MapView.tsx](file://components/MapView.tsx)
- [capacitor.config.ts](file://capacitor.config.ts)
- [package.json](file://package.json)
- [index.tsx](file://index.tsx)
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
This document is a cross-referenced glossary and alphabetical index for Meteo, a React + Capacitor weather dashboard built against the Open-Meteo API. It defines domain meteorological terms as they appear in the codebase and project-specific terms such as debounced search, active-hour index, hit-box overlay, `meteo_settings` and `meteo_last_location` localStorage contracts, and the `AppSettings` schema. An alphabetical index of exported identifiers referenced by this documentation follows.

## Project Structure
Meteo is organized into feature-oriented top-level modules plus UI components:

- Data model and schema are declared centrally in [types.ts](file://types.ts).
- Domain constants (WMO codes, help texts, default settings) live in [constants.tsx](file://constants.tsx).
- Weather fetching and geocoding are encapsulated in [services/weather.ts](file://services/weather.ts).
- Unit formatting lives in [units.ts](file://units.ts).
- App entry point and state glue are in [App.tsx](file://App.tsx), with `index.tsx` mounting it under an error boundary.
- Presentational modules: [components/WeatherDashboard.tsx](file://components/WeatherDashboard.tsx), [components/Settings.tsx](file://components/Settings.tsx), [components/MapView.tsx](file://components/MapView.tsx).
- Capacitor build wiring is defined in [capacitor.config.ts](file://capacitor.config.ts) and package metadata in [package.json](file://package.json).

```mermaid
graph TB
  App["App.tsx"]
  Types["types.ts"]
  Constants["constants.tsx"]
  Services["services/weather.ts"]
  Units["units.ts"]
  Dashboard["components/WeatherDashboard.tsx"]
  Settings["components/Settings.tsx"]
  MapView["components/MapView.tsx"]
  Config["capacitor.config.ts"]
  Package["package.json"]

  App --> Types
  App --> Constants
  App --> Services
  App --> Dashboard
  App --> Settings
  Dashboard --> Types
  Dashboard --> Constants
  Dashboard --> Units
  Dashboard --> MapView
  Settings --> Types
  Services -.uses types.-> Types
  Packages["npm dependencies<br/>recharts, lucide-react,<br/>@capacitor/geolocation"]
  Package --> Apps["Build & sync scripts"]
  Config --> Apps
```

**Diagram sources**
- [App.tsx:1-30](file://App.tsx#L1-L30)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [units.ts:1-27](file://units.ts#L1-L27)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [package.json:1-37](file://package.json#L1-L37)

**Section sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [units.ts:1-27](file://units.ts#L1-L27)
- [App.tsx:1-30](file://App.tsx#L1-L30)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [package.json:1-37](file://package.json#L1-L37)

## Core Components
The application revolves around four thin layers:

- **Data layer**: `LocationData`, `WeatherData`, `AppSettings` schemas define the shape of remote and persisted data. See [types.ts](file://types.ts).
- **Domain layer**: WMO codes, help texts, default settings, and `getInterpretation` map codes to labels/icons. See [constants.tsx](file://constants.tsx).
- **Service layer**: `fetchWeather` and `searchLocations` call Open-Meteo endpoints with typed field lists. See [services/weather.ts](file://services/weather.ts).
- **Presentation layer**: `formatTemp`, `formatWind`, `formatPrecip`, `formatSnowDepth`, `unitLabels` render values in metric or imperial units. See [units.ts](file://units.ts).

**Section sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [units.ts:1-27](file://units.ts#L1-L27)

## Architecture Overview
At runtime, `App.tsx` manages user input, debounced search, selection of a location, and persistence of settings and last location. When a location is selected, `fetchWeather` requests current, hourly, and daily fields. The dashboard reads `current`, `hourly`, and `daily` arrays, computes the "active hour" index from string comparisons, and renders metric cards using formatted values.

```mermaid
sequenceDiagram
  participant User as "User"
  participant App as "App.tsx"
  participant Service as "services/weather.ts"
  participant OM as "Open-Meteo API"
  participant Dash as "WeatherDashboard.tsx"
  participant Units as "units.ts"
  participant Const as "constants.tsx"

  User->>App: type search query
  App->>Service: searchLocations(name)
  Service->>OM: GET /v1/search?name
  OM-->>Service: LocationData[]
  Service-->>App: results
  App->>Service: fetchWeather(lat, lon, days)
  Service->>OM: GET /v1/forecast?current,hourly,daily
  OM-->>Service: WeatherData
  Service-->>App: WeatherData
  App->>Dash: {data, settings}
  Dash->>Const: getInterpretation(weather_code, is_day)
  Const-->>Dash: {label, icon}
  Dash->>Units: formatTemp/formatWind/formatPrecip/formatSnowDepth
  Units-->>Dash: formatted value + unit label
```

**Diagram sources**
- [App.tsx:1-200](file://App.tsx#L1-L200)
- [services/weather.ts:55-88](file://services/weather.ts#L55-L88)
- [constants.tsx:100-120](file://constants.tsx#L100-L120)
- [units.ts:1-27](file://units.ts#L1-L27)
- [components/WeatherDashboard.tsx:1-120](file://components/WeatherDashboard.tsx#L1-L120)

## Detailed Component Analysis

### Meteorological Domain Terms

#### WMO weather code
A numeric weather condition identifier used by Open-Meteo. In this codebase, `weather_code` arrives both in `current` and `hourly.daily`. The constant `WMO` maps known codes (0, 1, 2, 3, 45, 48, 51–99) to readable labels and icons, while `getInterpretation(code, isDay)` returns a fallback "Unknown" entry for unmapped codes.

| Code | Meaning |
| --- | --- |
| 0 | Clear sky |
| 1 | Mainly clear |
| 2 | Partly cloudy |
| 3 | Overcast |
| 45 | Fog |
| 48 | Depositing rime fog |
| 51 / 53 / 55 | Light / moderate / dense drizzle |
| 56 / 57 | Freezing drizzle |
| 61 / 63 / 65 | Slight / moderate / heavy rain |
| 66 / 67 | Freezing rain |
| 71 / 73 / 75 / 77 | Snow variants |
| 80 / 81 / 82 | Rain showers |
| 85 / 86 | Snow showers |
| 95 / 96 / 99 | Thunderstorm with hail |

**Section sources**
- [constants.tsx:1-100](file://constants.tsx#L1-L100)
- [types.ts:1-84](file://types.ts#L1-L84)

#### apparent_temperature ("apparent temperature")
Also described in the UI as "apparent temperature", "feels-like temperature", and "temp / apparent". This is the perceived temperature derived from air temperature, wind, and humidity. It is part of `current` and is optionally shown when `visibleMetrics.apparentTemp` is enabled.

**Section sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)
- [components/Settings.tsx:20-35](file://components/Settings.tsx#L20-L35)

#### pressure_msl vs surface_pressure
`pressure_msl` is atmospheric pressure reduced to Mean Sea Level so values are comparable across altitudes; `surface_pressure` is the actual pressure at the observation elevation. Both are requested in `CURRENT_FIELDS` and surfaced through help text labeled "Surface Pressure" and "Pressure (MSL)".

**Section sources**
- [services/weather.ts:12-24](file://services/weather.ts#L12-L24)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

#### direct_normal_irradiance (DNI)
Direct Normal Irradiance — solar radiation received per unit area perpendicular to the sun's rays. Included in `HOURLY_FIELDS` as `direct_normal_irradiance` and explained by help key "DNI".

**Section sources**
- [services/weather.ts:26-41](file://services/weather.ts#L26-L41)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

#### vapour_pressure_deficit (VPD)
The difference between actual vapour pressure and saturation vapour pressure; indicates plant stress potential. Requested as `vapour_pressure_deficit` in hourly fields and explained by help key "VPD".

**Section sources**
- [services/weather.ts:26-41](file://services/weather.ts#L26-L41)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

#### evapotranspiration
Total water evaporated from soil plus transpired by plants into the atmosphere. Requested as `evapotranspiration` in hourly fields and explained by help key "Evapotranspiration".

**Section sources**
- [services/weather.ts:26-41](file://services/weather.ts#L26-L41)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

#### freezing_level_height
The altitude where ambient temperature equals 0°C. Provided as `freezing_level_height` in hourly fields.

**Section sources**
- [services/weather.ts:26-41](file://services/weather.ts#L26-L41)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

#### soil moisture bands
Soil water content is reported in three depth bands as separate hourly arrays:

| Field | Depth band | Description |
| --- | --- | --- |
| `soil_moisture_0_to_1cm` | 0–1 cm | Surface layer |
| `soil_moisture_3_to_9cm` | 3–9 cm | Upper root zone |
| `soil_moisture_27_to_81cm` | 27–81 cm | Deep root zone |

Explained collectively by the help key "Soil Moisture".

**Section sources**
- [services/weather.ts:26-41](file://services/weather.ts#L26-L41)
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

#### soil temperature bands
Ground heat is measured at three depths:

| Field | Depth | Description |
| --- | --- | --- |
| `soil_temperature_0cm` | 0 cm | Surface |
| `soil_temperature_6cm` | 6 cm | Shallow |
| `soil_temperature_18cm` | 18 cm | Moderate |

Explained by the help key "Soil Temperature".

**Section sources**
- [services/weather.ts:26-41](file://services/weather.ts#L26-L41)
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

#### daylight_duration vs sunshine_duration
Daily daylight metrics use two distinct measures:

| Field | Meaning |
| --- | --- |
| `daylight_duration` | Total time between sunrise and sunset |
| `sunshine_duration` | Actual duration of direct sunlight reaching the ground |

Explained by help keys "Daylight" and "Exposure".

**Section sources**
- [services/weather.ts:43-51](file://services/weather.ts#L43-L51)
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

#### shortwave radiation
Total solar energy (visible and UV) arriving on a horizontal surface from the whole sky. Requested as `shortwave_radiation` in hourly fields and explained by help key "Shortwave Radiation".

**Section sources**
- [services/weather.ts:26-41](file://services/weather.ts#L26-L41)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

### Project Terms

#### Debounced search
On every keystroke, a 300 ms delay wraps `searchLocations`; each new keystroke aborts the previous `AbortController`. This prevents racing network requests and rapid re-renders.

```mermaid
flowchart TD
  Start(["Keystroke"]) --> Trim{"Query trimmed?"}
  Trim -->|Less than 2 chars| Clear["Clear results"]
  Trim -->|"2+ chars"| NewController["Create AbortController"]
  NewController --> Timer["Wait SEARCH_DEBOUNCE_MS"]
  Timer --> CallSearch["searchLocations(term, signal)"]
  CallSearch --> Success{"Aborted?"}
  Success -->|Yes| Ignore["Ignore result"]
  Success -->|No| SetResults["Set searchResults"]
  Clear --> End(["Exit"])
  SetResults --> End
  Ignore --> End
```

**Diagram sources**
- [App.tsx:60-120](file://App.tsx#L60-L120)
- [services/weather.ts:70-88](file://services/weather.ts#L70-L88)

**Section sources**
- [App.tsx:1-120](file://App.tsx#L1-L120)
- [services/weather.ts:70-88](file://services/weather.ts#L70-L88)

#### Active-hour index
The dashboard locates the currently relevant hourly series entry by scanning `hourly.time` up to `current.time` using plain string comparison, since timestamps are ISO strings in the location timezone without offset. Helper function `currentHourIndex(times, currentTime)` yields the index used by `now(series)` to read the current value across all hourly series.

**Section sources**
- [components/WeatherDashboard.tsx:100-125](file://components/WeatherDashboard.tsx#L100-L125)

#### Hit-box overlay
`MapView` renders a transparent full-size `<button>` overlay (`hit-box overlay`) that sits above the `<iframe>` until the user taps it. While inactive, `pointer-events-none` keeps the underlying page scrollable. Once tapped, the overlay is removed and a "Done" button dismisses it. This avoids the cross-origin map swallowing touch gestures.

**Section sources**
- [components/MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)

#### meteo_settings and meteo_last_location localStorage contracts
Two `localStorage` keys persist app state:

| Key | Contract | Behavior on corrupt data |
| --- | --- | --- |
| `meteo_settings` | Full `AppSettings` object | Falls back to `DEFAULT_SETTINGS` |
| `meteo_last_location` | Partial `LocationData` with required `name`, `latitude`, `longitude` | Ignored; returns `null` |

Read/write helpers in `App.tsx` guard parsing failures and coerce partial writes safely.

**Section sources**
- [App.tsx:15-58](file://App.tsx#L15-L58)

#### AppSettings schema
`AppSettings` controls visible modules, dark mode, unit system, and per-metric toggles:

| Field | Type | Purpose |
| --- | --- | --- |
| `showChart` | boolean | Toggle weather chart panel |
| `showMap` | boolean | Toggle map preview |
| `showRawData` | boolean | Toggle raw JSON display |
| `darkMode` | boolean | Dark theme toggle |
| `units` | `'metric' \| 'imperial'` | Unit system selector |
| `visibleMetrics` | object | Per-metric visibility flags (`humidity`, `windSpeed`, `apparentTemp`, `cloudCover`, `precipitation`) |

`DEFAULT_SETTINGS` provides the initial default values imported by `App.tsx`.

**Section sources**
- [types.ts:66-84](file://types.ts#L66-L84)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)
- [App.tsx:15-35](file://App.tsx#L15-L35)

## Dependency Analysis
High-level module relationships:

```mermaid
graph LR
  index_ts["index.tsx"] --> App_ts["App.tsx"]
  App_ts --> Types["types.ts"]
  App_ts --> Const_tsx["constants.tsx"]
  App_ts --> Services["services/weather.ts"]
  App_ts --> Dash["components/WeatherDashboard.tsx"]
  App_ts --> Sett["components/Settings.tsx"]
  Dash --> Units["units.ts"]
  Dash --> MapV["components/MapView.tsx"]
  Package_json["package.json"] --> Deps["recharts<br/>lucide-react<br/>@capacitor/geolocation"]
```

**Diagram sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)
- [App.tsx:1-30](file://App.tsx#L1-L30)
- [components/WeatherDashboard.tsx:1-20](file://components/WeatherDashboard.tsx#L1-L20)
- [package.json:15-25](file://package.json#L15-L25)

**Section sources**
- [index.tsx:1-20](file://index.tsx#L1-L20)
- [App.tsx:1-30](file://App.tsx#L1-L30)
- [package.json:1-37](file://package.json#L1-L37)

## Performance Considerations
- **Debouncing**: 300 ms debounce reduces unnecessary API calls during typing.
- **Abort signals**: Every in-flight `searchLocations` and `fetchWeather` request carries an `AbortController`; stale results are discarded.
- **Timeouts**: `getJson` enforces a fixed timeout (`REQUEST_TIMEOUT_MS`) and converts it into a user-facing error before forwarding other errors.
- **Memoization**: `useMemo` builds `dailyData` and `hourlyData` only when `data` or `units` changes.
- **String comparison**: Time indices rely on lexicographic ISO strings rather than `Date` construction, avoiding timezone shifts and repeated allocations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- **Connection failure**: `fetchWeather` catches non-ok HTTP responses and throws a descriptive error; `errorMessage` extracts the message unless it is a native `Error`.
- **Timeout**: If a response exceeds the timeout, `getJson` raises `'Request timed out'`.
- **Persisted corruption**: Any parse exception during `loadSettings` or `loadLastLocation` returns defaults rather than crashing.
- **Geolocation denial**: `Geolocation.getCurrentPosition` failure sets a user-friendly error and resets loading state.
- **Unmounted mounts**: `React.StrictMode` and the root check in `index.tsx` throw if no `#root` element exists.

**Section sources**
- [services/weather.ts:43-68](file://services/weather.ts#L43-L68)
- [App.tsx:120-200](file://App.tsx#L120-L200)
- [index.tsx:1-20](file://index.tsx#L1-L20)

## Conclusion
Meteo cleanly separates schema, domain knowledge, I/O, and presentation. Meteorological terms map directly onto Open-Meteo field names, while project concepts such as debounced search, active-hour index, hit-box overlay, and the `AppSettings` contract keep behavior predictable. The exported identifiers below provide quick lookup for contributors navigating the codebase.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Glossary (alphabetical, domain terms)
- **apparent temperature** — also called "feels-like" or "temp / apparent"; derived from temperature, wind, and humidity.
- **Daylight** — total time between sunrise and sunset (`daylight_duration`).
- **DNI** — Direct Normal Irradiance (`direct_normal_irradiance`).
- **Evapotranspiration** — combined evaporation and plant transpiration (`evapotranspiration`).
- **Exposure** — actual sunshine duration reaching the ground (`sunshine_duration`).
- **Freezing level** — altitude where temperature is 0°C (`freezing_level_height`).
- **Pressure (MSL)** — pressure adjusted to Mean Sea Level (`pressure_msl`).
- **Shortwave Radiation** — total solar energy on a horizontal surface (`shortwave_radiation`).
- **Soil Moisture** — water content in soil bands 0–1 cm, 3–9 cm, 27–81 cm.
- **Soil Temperature** — ground heat at 0 cm, 6 cm, 18 cm.
- **Surface Pressure** — atmospheric pressure at local elevation (`surface_pressure`).
- **VPD** — Vapour Pressure Deficit (`vapour_pressure_deficit`).
- **WMO code** — numeric weather-code identifier mapped by `WMO`.

### Alphabetical Index of Exported Identifiers
- `appId` — Capacitor configuration field identifying the Android package. Defined in [capacitor.config.ts](file://capacitor.config.ts).
- `appName` — Capacitor configuration field for the application name. Defined in [capacitor.config.ts](file://capacitor.config.ts).
- `AppSettings` — TypeScript interface describing persisted app preferences. Declared in [types.ts](file://types.ts); defaulted in [constants.tsx](file://constants.tsx).
- `DEFAULT_SETTINGS` — Default `AppSettings` values exported from [constants.tsx](file://constants.tsx).
- `fetchWeather` — Fetches current, hourly, and daily fields from Open-Meteo. Exported from [services/weather.ts](file://services/weather.ts).
- `formatPrecip` — Formats precipitation amounts; supports metric/mm and imperial/in conversions. Implemented in [units.ts](file://units.ts).
- `formatSnowDepth` — Formats snow depth; supports metric/cm and imperial/in conversions. Implemented in [units.ts](file://units.ts).
- `formatTemp` — Converts Celsius to Fahrenheit and rounds to one decimal place. Implemented in [units.ts](file://units.ts).
- `formatWind` — Converts km/h to mph and rounds. Implemented in [units.ts](file://units.ts).
- `getInterpretation` — Maps a WMO code plus `isDay` to a label and icon via `WMO`. Exported from [constants.tsx](file://constants.tsx).
- `HELP_TEXTS` — Dictionary of human-readable explanations keyed by metric names. Exported from [constants.tsx](file://constants.tsx).
- `LocationData` — Interface describing search-result locations with optional `country` and `admin1`. Declared in [types.ts](file://types.ts).
- `searchLocations` — Calls Open-Meteo geocoding API with name, count, language, and format. Exported from [services/weather.ts](file://services/weather.ts).
- `unitLabels` — Returns unit suffix objects for metric/imperial. Exported from [units.ts](file://units.ts).
- `WeatherData` — Interface describing returned weather payload (current, hourly, daily). Declared in [types.ts](file://types.ts).
- `webDir` — Capacitor configuration field pointing to the built web directory (`dist`). Defined in [capacitor.config.ts](file://capacitor.config.ts).
- `WMO` — Numeric-keyed map of WMO codes to `{ label, icon }` entries. Exported from [constants.tsx](file://constants.tsx).

**Section sources**
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [types.ts:1-84](file://types.ts#L1-L84)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [services/weather.ts:1-88](file://services/weather.ts#L1-L88)
- [units.ts:1-27](file://units.ts#L1-L27)