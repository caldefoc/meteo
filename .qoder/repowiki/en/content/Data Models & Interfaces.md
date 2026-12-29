# Data Models & Interfaces

<cite>
**Referenced Files in This Document**
- [types.ts](file://types.ts)
- [weather.ts](file://services/weather.ts)
- [units.ts](file://units.ts)
- [constants.tsx](file://constants.tsx)
- [WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [MapView.tsx](file://components/MapView.tsx)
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
10. [Appendices](#appendices)

## Introduction

This document provides comprehensive data model documentation for the three exported interfaces that shape how MeteO consumes Open-Meteo data and persists user preferences: `LocationData`, `WeatherData`, and `AppSettings`. These definitions live in `types.ts`, while the HTTP boundary is defined in `services/weather.ts`, unit formatting is centralized in `units.ts`, labels and default settings live in `constants.tsx`, and the dashboard consumes everything through `components/WeatherDashboard.tsx` and `components/MapView.tsx`.

The central design principle is interface fidelity. Because the TypeScript models mirror Open-Meteo's actual payload structure, downstream consumers such as the dashboard get compile-time field safety, predictable numeric axes, consistent array indexing, and fewer runtime property errors when displaying temperature bands, wind layers, radiation fields, soil measurements, and daily summaries.

The most important caveat to understand before reading the field tables is that the application trusts the fetched JSON without a dedicated runtime schema validator. Instead, `services/weather.ts` casts the parsed response with `as T`, so type checking is performed at build time rather than at network request time.

## Project Structure

The data-model surface relevant to this document spans five files:

| File | Responsibility |
| --- | --- |
| `types.ts` | Declares `LocationData`, `WeatherData`, and `AppSettings`. |
| `services/weather.ts` | Builds forecast and geocoding requests; defines which Open-Meteo fields are requested; returns strongly typed results. |
| `units.ts` | Provides metric/imperial conversion helpers and unit label retrieval keyed by `AppSettings.units`. |
| `constants.tsx` | Defines WMO weather descriptions, help text keys, and the default `AppSettings` object. |
| `components/WeatherDashboard.tsx` | Consumes `WeatherData` and `AppSettings`; maps arrays to chart data. |
| `components/MapView.tsx` | Receives latitude and longitude values from `LocationData`. |
| `App.tsx` | Loads persistent location and settings and passes them into the rest of the UI. |

```mermaid
graph TB
    Types["types.ts<br/>LocationData, WeatherData, AppSettings"] --> WeatherService["services/weather.ts<br/>getJson, fetchWeather, searchLocations"]
    WeatherService --> Dashboard["components/WeatherDashboard.tsx<br/>current / hourly / daily consumption"]
    WeatherService --> App["App.tsx<br/>location selection and persistence"]
    Units["units.ts<br/>unitLabels, formatTemp, formatWind, formatPrecip, formatSnowDepth"] --> Dashboard
    Constants["constants.tsx<br/>WMO labels, HELP_TEXTS, DEFAULT_SETTINGS"] --> Dashboard
    Constants --> App
    App --> MapView["components/MapView.tsx<br/>lat / lon display"]
```

**Diagram sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [weather.ts:1-88](file://services/weather.ts#L1-L88)
- [WeatherDashboard.tsx:1-30](file://components/WeatherDashboard.tsx#L1-L30)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)
- [App.tsx:1-120](file://App.tsx#L1-L120)
- [MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)

**Section sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [weather.ts:1-88](file://services/weather.ts#L1-L88)
- [constants.tsx:1-132](file://constants.tsx#L1-L132)

## Core Components

### `LocationData`

`LocationData` represents one result returned by Open-Meteo's geocoding search endpoint. It is used throughout the app for selected-location state, search suggestion rendering, and persisted location storage.

| Field | Type | Optional | Meaning |
| --- | --- | --- | --- |
| `id` | `number` | Required | Open-Meteo identifier for the place. The app uses it as the list item key and as a fallback value when the device-current-location entry does not yet have an identifier. |
| `name` | `string` | Required | Human-readable place name shown in the search dropdown and saved location label. |
| `latitude` | `number` | Required | Latitude used to construct the forecast URL. Validation in `App.tsx` ensures this is present and numeric. |
| `longitude` | `number` | Required | Longitude used to construct the forecast URL. Validation in `App.tsx` ensures this is present and numeric. |
| `country` | `string` | Optional | Two-letter country code or full country name returned by geocoding. Rendered after the city name in the search dropdown. |
| `admin1` | `string` | Optional | First-level administrative region (province/state), rendered next to `country` when present. |

#### Mapping to Geocoder Results

`searchLocations` performs the lookup through `https://geocoding-api.open-meteo.com/v1/search` with parameters for query text, count, language, and JSON output format. Its declared return shape is `{ results?: LocationData[] }`, and the function unwraps `results ?? []`. The `weather_code`-style validation in the surrounding application layer only guarantees that `name`, `latitude`, and `longitude` exist at load time; `country` and `admin1` remain optional because some geocoder results omit them.

```mermaid
sequenceDiagram
    participant User as "User"
    participant App as "App.tsx"
    participant Service as "services/weather.ts"
    participant API as "Open-Meteo Geocoding"

    User->>App: Enter search query
    App->>App: Debounce search input
    App->>Service: searchLocations(name, signal)
    Service->>API: GET /v1/search?name&count&language&format
    API-->>Service: { results?: LocationData[] }
    Service-->>App: Unwrapped LocationData array
    App->>App: Render dropdown entries
    User->>App: Select location
    App->>App: Persist selected location
```

**Diagram sources**
- [weather.ts:70-88](file://services/weather.ts#L70-L88)
- [App.tsx:20-60](file://App.tsx#L20-L60)
- [types.ts:1-9](file://types.ts#L1-L9)

**Section sources**
- [types.ts:1-9](file://types.ts#L1-L9)
- [weather.ts:70-88](file://services/weather.ts#L70-L88)
- [App.tsx:20-60](file://App.tsx#L20-L60)

### `WeatherData`

`WeatherData` describes the complete Open-Meteo forecast response requested through `services/weather.ts`. It has three top-level sections: root coordinates, the instantaneous `current` snapshot, and two long arrays called `hourly` and `daily`.

| Root Field | Type | Meaning |
| --- | --- | --- |
| `latitude` | `number` | Coordinate returned with the forecast. Passed to `MapView.tsx` for map rendering. |
| `longitude` | `number` | Coordinate returned with the forecast. Passed to `MapView.tsx` for map rendering. |

#### `current` Object

The `current` object is a single weather snapshot rather than an array. It contains both primary metrics and derived atmospheric details requested explicitly in `CURRENT_FIELDS`.

| Field | Type | Unit Behavior | Meaning |
| --- | --- | --- | --- |
| `time` | `string` | ISO timestamp without offset | Snapshot timestamp expressed in the destination timezone; string comparison against `hourly.time` is safe. |
| `is_day` | `number` | `0` or `1` | Whether the moment occurs during daytime, used to choose weather icons. |
| `temperature_2m` | `number` | Celsius by default | 2-meter air temperature. Converted by `formatTemp`. |
| `relative_humidity_2m` | `number` | Percent | Relative humidity shown under the visible-humidity toggle. |
| `apparent_temperature` | `number` | Celsius by default | Feels-like temperature used by the `apparentTemp` toggle. |
| `precipitation` | `number` | Millimeters total | Total precipitation, including all forms, converted by `formatPrecip`. |
| `rain` | `number` | Millimeters | Liquid rain amount. |
| `showers` | `number` | Millimeters | Convective shower amount. |
| `snowfall` | `number` | Millimeters equivalent | Solid precipitation converted by `formatSnowDepth`. |
| `weather_code` | `number` | WMO numeric code | Mapped by `getInterpretation` to human labels and icons. |
| `cloud_cover` | `number` | Fraction percent | Total sky coverage across cloud levels. |
| `cloud_cover_low` | `number` | Fraction percent | Cloud cover below roughly 2 km. |
| `cloud_cover_mid` | `number` | Fraction percent | Cloud cover between roughly 2 km and 6 km. |
| `cloud_cover_high` | `number` | Fraction percent | Cloud cover above roughly 6 km. |
| `pressure_msl` | `number` | Millibars or hectopascals | Pressure reduced to mean sea level. |
| `surface_pressure` | `number` | Millibars or hectopascals | Measured surface pressure. |
| `wind_speed_10m` | `number` | Kilometers per hour by default | Ground-level wind speed. |
| `wind_direction_10m` | `number` | Degrees | Wind bearing where 0° points north. |
| `wind_gusts_10m` | `number` | Kilometers per hour by default | Peak wind gust value at 10 meters. |

The three low/mid/high cloud cover bands are separate fields rather than parts of a nested band object. Dashboard code reads them directly from `current`, so their presence in the interface directly determines whether the renderer can index into those properties without a type guard.

#### `hourly` Arrays

All `hourly` properties share a common length determined by the number of requested forecast hours. Each series must be read at the same index as its peer series.

| Field | Type | Meaning |
| --- | --- | --- |
| `time` | `string[]` | Hourly timestamps matching the requested window. The dashboard slices a forward-looking window starting at the current hour index. |
| `is_day` | `number[]` | `0`/`1` array aligned with `time`. |
| `temperature_2m` | `number[]` | Hourly temperature consumed by the timeline visualization. |
| `dew_point_2m` | `number[]` | Dew point shown behind the humidity-related metrics. |
| `precipitation_probability` | `number[]` | Probabilistic rainfall chance per hour. |
| `weather_code` | `number[]` | Per-hour WMO codes displayed in the hourly timeline. |
| `wind_speed_80m` | `number[]` | Wind speed at approximately 80 meters. |
| `wind_speed_120m` | `number[]` | Wind speed at approximately 120 meters. |
| `wind_speed_180m` | `number[]` | Wind speed at approximately 180 meters. |
| `shortwave_radiation` | `number[]` | Broadband solar irradiance on a horizontal surface. |
| `direct_radiation` | `number[]` | Direct solar component reaching the surface. |
| `direct_normal_irradiance` | `number[]` | Solar power received perpendicular to incoming rays, often labeled DNI. |
| `vapour_pressure_deficit` | `number[]` | Moisture deficit useful for evapotranspiration and plant stress assessment. |
| `evapotranspiration` | `number[]` | Combined soil evaporation and plant transpiration volume. |
| `soil_temperature_0cm` | `number[]` | Surface soil temperature. |
| `soil_temperature_6cm` | `number[]` | Shallow subsurface soil temperature. |
| `soil_temperature_18cm` | `number[]` | Deeper subsurface soil temperature. |
| `soil_moisture_0_to_1cm` | `number[]` | Topmost soil water content band. |
| `soil_moisture_3_to_9cm` | `number[]` | Mid-surface soil moisture band. |
| `soil_moisture_27_to_81cm` | `number[]` | Subsurface moisture band. |
| `freezing_level_height` | `number[]` | Altitude where the air temperature reaches 0°C. |
| `snow_depth` | `number[]` | Measured snow accumulation at each hour. |

The multiple wind-height arrays allow higher-altitude wind analysis. The six radiation-related arrays support energy and agricultural calculations. The three soil temperature arrays and three soil moisture arrays represent distinct measurement strata, so the corresponding chart or table rows should not be averaged across depths without explicit transformation.

#### `daily` Arrays

Daily arrays have one entry per requested forecast day.

| Field | Type | Meaning |
| --- | --- | --- |
| `time` | `string[]` | Calendar dates formatted as year-month-day. |
| `weather_code` | `number[]` | Daily WMO codes. |
| `temperature_2m_max` | `number[]` | Highest 2-meter temperature per day. |
| `temperature_2m_min` | `number[]` | Lowest 2-meter temperature per day. |
| `sunrise` | `string[]` | Localized sunrise ISO timestamps. |
| `sunset` | `string[]` | Localized sunset ISO timestamps. |
| `daylight_duration` | `number[]` | Seconds between sunrise and sunset. |
| `sunshine_duration` | `number[]` | Actual direct sunlight exposure seconds. |
| `precipitation_sum` | `number[]` | Cumulative daily precipitation. |

#### Typical Payload Shape

The following example shows the expected shape without asserting runtime validation. All numbers are illustrative:

```json
{
  "latitude": 40.4168,
  "longitude": -3.7038,
  "current": {
    "time": "2025-06-01T14:00",
    "is_day": 1,
    "temperature_2m": 22.6,
    "relative_humidity_2m": 48,
    "apparent_temperature": 23.1,
    "precipitation": 0,
    "rain": 0,
    "showers": 0,
    "snowfall": 0,
    "weather_code": 1,
    "cloud_cover": 25,
    "cloud_cover_low": 15,
    "cloud_cover_mid": 8,
    "cloud_cover_high": 2,
    "pressure_msl": 1016,
    "surface_pressure": 1008,
    "wind_speed_10m": 12.4,
    "wind_direction_10m": 210,
    "wind_gusts_10m": 22
  },
  "hourly": {
    "time": ["2025-06-01T14:00"],
    "is_day": [1],
    "temperature_2m": [22.6],
    "dew_point_2m": [10.3],
    "precipitation_probability": [5],
    "weather_code": [1],
    "wind_speed_80m": [18],
    "wind_speed_120m": [21],
    "wind_speed_180m": [24],
    "shortwave_radiation": [780],
    "direct_radiation": [720],
    "direct_normal_irradiance": [820],
    "vapour_pressure_deficit": [1.2],
    "evapotranspiration": [0.28],
    "soil_temperature_0cm": [24],
    "soil_temperature_6cm": [22.5],
    "soil_temperature_18cm": [20],
    "soil_moisture_0_to_1cm": [0.23],
    "soil_moisture_3_to_9cm": [0.26],
    "soil_moisture_27_to_81cm": [0.31],
    "freezing_level_height": [3800],
    "snow_depth": [0]
  },
  "daily": {
    "time": ["2025-06-01"],
    "weather_code": [1],
    "temperature_2m_max": [27],
    "temperature_2m_min": [17],
    "sunrise": ["2025-06-01T06:45"],
    "sunset": ["2025-06-01T21:50"],
    "daylight_duration": [54300],
    "sunshine_duration": [48000],
    "precipitation_sum": [0]
  }
}
```

**Section sources**
- [types.ts:11-64](file://types.ts#L11-L64)
- [weather.ts:6-33](file://services/weather.ts#L6-L33)
- [WeatherDashboard.tsx:90-175](file://components/WeatherDashboard.tsx#L90-L175)

### `AppSettings`

`AppSettings` holds UI and unit preferences. It is stored in `localStorage` and merged partially so newly added boolean flags do not break older saved configuration objects.

| Field | Type | Default | Meaning |
| --- | --- | --- | --- |
| `showChart` | `boolean` | `true` | Determines whether chart-based views are enabled. |
| `showMap` | `boolean` | `true` | Controls the `MapView.tsx` section in the dashboard. |
| `showRawData` | `boolean` | `false` | Enables raw numerical access beyond formatted cards. |
| `darkMode` | `boolean` | `true` | Applies a dark class to the root document element. |
| `units` | `'metric' \| 'imperial'` | `'metric'` | Discriminated union controlling unit conversion and axis units. |
| `visibleMetrics` | Record of five booleans | All `true` | Toggles for relative humidity, wind speed, apparent temperature, cloud cover, and precipitation. |

The `units` field is a literal discriminated union rather than a free-form string. That restriction means `unitLabels(units)` cannot receive an unknown value, and every unit formatter branches only on the two supported systems. `DEFAULT_SETTINGS` initializes `units` as the constant `'metric'`, preserving the literal type instead of widening it.

The `visibleMetrics` record controls which dashboard rows appear. Each key corresponds to a specific `WeatherData` subset:

| `visibleMetrics` Key | Related `WeatherData` Fields | Formatting Function |
| --- | --- | --- |
| `humidity` | `current.relative_humidity_2m`, `hourly.dew_point_2m` | No numeric conversion required; reported as a percentage. |
| `windSpeed` | `current.wind_speed_10m`, `hourly.wind_speed_80m/120m/180m` | `formatWind` converts kilometers per hour to miles per hour when units equal imperial. |
| `apparentTemp` | `current.apparent_temperature` | `formatTemp` converts Celsius to Fahrenheit when needed. |
| `cloudCover` | `current.cloud_cover` and the low/mid/high bands | No numeric conversion required; reported as a fraction percentage. |
| `precipitation` | `current.precipitation`, `hourly.precipitation_probability` | `formatPrecip` converts millimeters to inches when units equal imperial. |

```mermaid
flowchart TD
    Settings["AppSettings"] --> Chart["showChart"]
    Settings --> Map["showMap"]
    Settings --> Raw["showRawData"]
    Settings --> Theme["darkMode"]
    Settings --> System["units: 'metric' | 'imperial'"]
    Settings --> Metrics["visibleMetrics"]
    Metrics --> Humidity["humidity"]
    Metrics --> Wind["windSpeed"]
    Metrics --> Apparent["apparentTemp"]
    Metrics --> Cloud["cloudCover"]
    Metrics --> Precip["precipitation"]
    System --> Labels["unitLabels"]
    Labels --> Temp["formatTemp"]
    System --> WindUnits["formatWind"]
    System --> PrecipUnits["formatPrecip"]
    System --> SnowUnits["formatSnowDepth"]
```

**Diagram sources**
- [types.ts:66-84](file://types.ts#L66-L84)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

**Section sources**
- [types.ts:66-84](file://types.ts#L66-L84)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)
- [App.tsx:20-60](file://App.tsx#L20-L60)

## Architecture Overview

The data flow begins with a `LocationData` selection and ends with fully typed metric arrays entering the React components. The HTTP layer is intentionally thin: it declares field lists, builds the URL, enforces a timeout, validates the HTTP status code, parses JSON, then casts it to the exported model type.

```mermaid
flowchart LR
    SearchQuery["Search Query"] --> SearchLocations["searchLocations()"]
    CurrentPosition["Geolocation"] --> LocationObject["LocationData"]
    SearchResults["LocationData[]"] --> LocationObject
    LocationObject --> FetchWeather["fetchWeather()"]
    ForecastRequest["Forecast URL"] --> GetJson["getJson()"]
    GetJson --> ResponseCast["JSON cast as T"]
    ResponseCast --> WeatherModel["WeatherData"]
    Settings["AppSettings"] --> Dashboard["WeatherDashboard"]
    WeatherModel --> Dashboard
    Dashboard --> MetricArrays["Formatted Series"]
    LocationObject --> MapView["MapView"]
```

**Diagram sources**
- [weather.ts:1-88](file://services/weather.ts#L1-L88)
- [App.tsx:60-160](file://App.tsx#L60-L160)
- [WeatherDashboard.tsx:1-30](file://components/WeatherDashboard.tsx#L1-L30)
- [MapView.tsx:1-20](file://components/MapView.tsx#L1-L20)

### Why the Types Mirror Open-Meteo Exactly

The types match Open-Meteo closely because they serve as both documentation and compilation contract. Every metric path read by the dashboard is guaranteed by the compiler to exist on `WeatherData`, even though no runtime decoder runs between `response.json()` and `as T`. This makes several benefits concrete:

1. Field additions from Open-Meteo propagate immediately through IntelliSense and build failures.
2. Array lengths stay consistent as long as the caller indexes using the shared `time` length.
3. `units` being a closed literal prevents accidental unit strings from leaking into `formatTemp`, `formatWind`, `formatPrecip`, and `formatSnowDepth`.
4. `visibleMetrics` keys act as a typed control surface, so adding a new toggle requires updating both `AppSettings` and `constants.tsx`.

The tradeoff is deliberate trust. Any malformed Open-Meteo response can reach components as valid TypeScript. For example, if the remote service omits `cloud_cover_low`, `typeof` checks would fail at runtime even though the TypeScript signature says the property exists. Applications should therefore guard nullable fields defensively when Open-Meteo changes its field availability.

## Detailed Component Analysis

### `LocationData` Usage Flow

`LocationData` flows from geocoding search results through user selection into both persistent storage and the forecast request pipeline.

```mermaid
sequenceDiagram
    participant User as "User"
    participant App as "App.tsx"
    participant Storage as "localStorage"
    participant Service as "services/weather.ts"
    participant Dash as "WeatherDashboard"

    User->>App: Choose location
    App->>Storage: Save LocationData
    App->>Service: fetchWeather(latitude, longitude, days)
    Service-->>Dash: Typed WeatherData
    Dash->>Dash: Compute currentHourIndex
    Dash->>Dash: Build hourly slice
    Dash->>Dash: Format with AppSettings
```

**Diagram sources**
- [weather.ts:60-88](file://services/weather.ts#L60-L88)
- [App.tsx:60-160](file://App.tsx#L60-L160)
- [WeatherDashboard.tsx:90-175](file://components/WeatherDashboard.tsx#L90-L175)

### `WeatherData` Processing Flow

The dashboard derives indices once, then maps fixed-size windows of the hourly model into chart-friendly objects. Temperature, weather codes, and daylight indicators come directly from matching array positions.

```mermaid
flowchart TD
    Input["WeatherData"] --> Current["Extract current object"]
    Input --> Hourly["Extract hourly arrays"]
    Input --> Daily["Extract daily arrays"]
    Current --> Index["Find currentHourIndex"]
    Hourly --> Slice["Slice next 48 hours"]
    Slice --> Metric["Build chart objects"]
    Daily --> Row["Map daily rows"]
    Metric --> Dashboard["Render charts and tiles"]
    Row --> Dashboard
    Dashboard --> Units["Apply AppSettings units"]
```

**Diagram sources**
- [weather.ts:6-33](file://services/weather.ts#L6-L33)
- [WeatherDashboard.tsx:90-175](file://components/WeatherDashboard.tsx#L90-L175)

### `AppSettings` Persistence and Merge Logic

Because previous users may have older saved settings, `App.tsx` loads the persisted object as `Partial<AppSettings>` and merges it over `DEFAULT_SETTINGS`. The merge applies a shallow copy to `visibleMetrics`, allowing partial metric toggles without discarding defaults. If parsing fails, or the stored value is not a non-null object, the application resets to defaults and continues.

```mermaid
stateDiagram-v2
    [*] --> LoadStored
    LoadStored --> HasValidObject : "Parsed value is object"
    LoadStored --> UseDefaults : "Parse error or null"
    HasValidObject --> MergeFields : "Merge defaults"
    MergeFields --> MergeVisibleMetrics : "Spread visibleMetrics"
    MergeVisibleMetrics --> Active : "Use as AppSettings"
    UseDefaults --> Active
    Active --> SavedOnChange : "Write to localStorage"
    SavedOnChange --> Active
```

**Diagram sources**
- [App.tsx:20-60](file://App.tsx#L20-L60)
- [constants.tsx:120-132](file://constants.tsx#L120-L132)

## Dependency Analysis

The following diagram shows module-level dependencies among the data-related files.

```mermaid
graph TB
    Types["types.ts"] --> Service["services/weather.ts"]
    Types --> Dashboard["components/WeatherDashboard.tsx"]
    Types --> App["App.tsx"]
    Units["units.ts"] --> Dashboard
    Units --> Types
    Constants["constants.tsx"] --> Dashboard
    Constants --> App
    Service --> Types
    Dashboard --> Units
    Dashboard --> Constants
    Dashboard --> Types
    App --> Types
    App --> Service
    App --> Constants
    App --> Dashboard
    Dashboard --> MapView["components/MapView.tsx"]
```

**Diagram sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [weather.ts:1-10](file://services/weather.ts#L1-L10)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:1-6](file://constants.tsx#L1-L6)
- [WeatherDashboard.tsx:1-12](file://components/WeatherDashboard.tsx#L1-L12)
- [App.tsx:1-10](file://App.tsx#L1-L10)

The main dependency direction is outward from `types.ts`. No file imports `types.ts` except through TypeScript type-only relationships or runtime usage of exported values, keeping circular import risk low.

**Section sources**
- [types.ts:1-84](file://types.ts#L1-L84)
- [weather.ts:1-10](file://services/weather.ts#L1-L10)
- [units.ts:1-27](file://units.ts#L1-L27)
- [constants.tsx:1-6](file://constants.tsx#L1-L6)
- [App.tsx:1-10](file://App.tsx#L1-L10)

## Performance Considerations

Several decisions made in these files affect performance:

| Area | Decision | Effect |
| --- | --- | --- |
| Network timing | 15-second request timeout | Prevents indefinite hanging while fetching large forecast arrays. |
| Request cancellation | Abort signals pass from UI to geocoding and forecasting calls | Old searches and stale forecasts stop releasing callbacks. |
| Field selection | Only requested fields appear in responses | Smaller payloads for hourly wind heights, radiation, soil measurements, and snow depth. |
| Time handling | Strings compared and sliced instead of frequently constructing `Date` objects | Avoids timezone shifts in parsing and reduces allocation work. |
| Hourly slicing | Dashboard keeps a bounded 48-hour window | Prevents passing very large arrays to chart components when many forecast days are selected. |
| Memory layout | Parallel numeric arrays keep related series indexed by position | Indexing is simple but requires all arrays to share one length; mismatches cause silent data drift. |

The largest arrays are the hourly series. Adding more hourly variables increases payload size and memory proportional to the requested forecast window. The daily series remains comparatively small, so daily summaries are cheap to recompute.

## Troubleshooting Guide

### Unexpected Missing Properties at Runtime

If a `WeatherData` property is undefined while TypeScript reports it as valid, the most likely cause is the `as T` cast. `services/weather.ts` trusts the response body once the HTTP status is acceptable. Open-Meteo may skip optional or unused fields depending on geography, season, or API updates.

Defensive fixes include:

1. Add runtime presence checks before reading optional subfields such as high cloud cover or soil moisture.
2. Guard `weather_code` before calling `getInterpretation`.
3. Use optional chaining when accessing deeply nested structures.
4. Treat missing numeric arrays as empty rather than iterating undefined.

### Time Shifts Between Current and Hourly Entries

The dashboard treats `current.time` and `hourly.time` as normalized ISO strings representing local wall-clock times. String comparison finds the latest hour that is not newer than the current snapshot, then slices forward. Do not normalize these strings through `new Date()` without explicit timezone logic, because naive date construction can shift daily boundaries.

### Incorrect Unit Display

Unit conversions only run through the four formatting functions in `units.ts`. If a metric appears without conversion, verify that the passed value came through one of those functions and that `AppSettings.units` is one of the two permitted literals. The literal union prevents unknown values, but it does not validate incoming data from external callers.

### Dark Mode Not Applying

Dark mode toggles a class on the document root in `App.tsx`. If custom theme rules or browser extensions override the applied class, visual appearance can differ from expectations even though settings are persisted correctly.

### Settings Not Persisting

Persistence happens around save and change listeners. If `localStorage` is unavailable or blocked, the code catches the exception and logs the problem instead of crashing the app. The user experience degrades gracefully to default settings.

**Section sources**
- [weather.ts:35-58](file://services/weather.ts#L35-L58)
- [WeatherDashboard.tsx:90-175](file://components/WeatherDashboard.tsx#L90-L175)
- [App.tsx:20-60](file://App.tsx#L20-L60)
- [units.ts:13-27](file://units.ts#L13-L27)

## Conclusion

`LocationData`, `WeatherData`, and `AppSettings` form the backbone of MeteO's data contract. They deliberately reflect Open-Meteo's shape so that network responses integrate smoothly into reactive dashboards, unit conversion utilities, and persistence helpers. `WeatherData` separates instantaneous conditions from aligned hourly arrays and smaller daily summaries. `AppSettings` centralizes visibility toggles and unit behavior inside a closed `metric | imperial` system.

The architecture's strongest advantage is compile-time safety across the full chain: field names, array alignment, WMO interpretation keys, and unit constants are known before runtime execution. The primary operational risk is the absence of a dedicated schema validator between `fetch` and component rendering. Teams extending this project should preserve existing naming conventions, keep parallel arrays strictly synchronized by index, and add runtime validation whenever Open-Meteo changes or adds optional fields.

## Appendices

### Field-to-Label Reference

This table connects model fields to the labels and help-text identifiers available in the dashboard and unit formatting layers.

| Model Field | Dashboard Label | Help Text Key | Unit Formatter |
| --- | --- | --- | --- |
| `temperature_2m` | Temp | `Temp / Apparent` | `formatTemp` |
| `apparent_temperature` | Feels like | `Temp / Apparent` | `formatTemp` |
| `relative_humidity_2m` | Relative Humidity | `Relative Humidity` | None |
| `dew_point_2m` | Dew Point | `Dew Point` | None |
| `surface_pressure` | Surface Pressure | `Surface Pressure` | None |
| `pressure_msl` | Pressure MSL | `Pressure MSL` | None |
| `cloud_cover` | Cloud Cover | `Cloud Cover` | None |
| `wind_speed_10m` | Wind Speed | `Wind Speed` | `formatWind` |
| `wind_direction_10m` | Wind Direction | `Wind Direction` | None |
| `wind_gusts_10m` | Wind Gusts | `Wind Gusts` | `formatWind` |
| `shortwave_radiation` | Shortwave Radiation | `Shortwave Radiation` | None |
| `direct_radiation` | Direct Radiation | `Direct Radiation` | None |
| `direct_normal_irradiance` | DNI | `DNI` | None |
| `vapour_pressure_deficit` | VPD | `VPD` | None |
| `evapotranspiration` | Evapotranspiration | `Evapotranspiration` | None |
| `precipitation` | Precipitation | `Precipitation` | `formatPrecip` |
| `rain` | Rain | `Rain` | `formatPrecip` |
| `showers` | Showers | `Showers` | `formatPrecip` |
| `snowfall` | Snowfall | `Snowfall` | `formatSnowDepth` |
| `snow_depth` | Snow Depth | `Snow Depth` | `formatSnowDepth` |
| `freezing_level_height` | Freezing Level | `Freezing Level` | None |
| `weather_code` | Weather Code | `Weather Code` | WMO lookup |
| `precipitation_probability` | Rain Probability | `Rain Probability` | None |
| `daylight_duration` | Daylight | `Daylight` | None |
| `sunshine_duration` | Exposure | `Exposure` | None |

### WMO Weather Code Reference

`constants.tsx` maps numeric WMO codes to readable labels and SVG icons.

| WMO Code | Label |
| --- | --- |
| 0 | Clear sky |
| 1 | Mainly clear |
| 2 | Partly cloudy |
| 3 | Overcast |
| 45 | Fog |
| 48 | Depositing rime fog |
| 51 | Light drizzle |
| 53 | Moderate drizzle |
| 55 | Dense drizzle |
| 56 | Light freezing drizzle |
| 57 | Dense freezing drizzle |
| 61 | Slight rain |
| 63 | Moderate rain |
| 65 | Heavy rain |
| 66 | Light freezing rain |
| 67 | Heavy freezing rain |
| 71 | Slight snow |
| 73 | Moderate snow |
| 75 | Heavy snow |
| 77 | Snow grains |
| 80 | Slight rain showers |
| 81 | Moderate rain showers |
| 82 | Violent rain showers |
| 85 | Slight snow showers |
| 86 | Heavy snow showers |
| 95 | Thunderstorm |
| 96 | Thunderstorm with slight hail |
| 99 | Thunderstorm with heavy hail |

### Unit Label Reference

| Setting | Metric Unit | Imperial Unit |
| --- | --- | --- |
| Temperature | °C | °F |
| Wind speed | km/h | mph |
| Precipitation | mm | in |
| Snow depth | cm | in |

The `unitLabels` helper resolves these labels from the `units` discriminator, while individual formatters convert values at the call site.

**Section sources**
- [constants.tsx:14-118](file://constants.tsx#L14-L118)
- [units.ts:1-27](file://units.ts#L1-L27)