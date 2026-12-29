# External Integrations

<cite>
**Referenced Files in This Document**
- [weather.ts](file://services/weather.ts)
- [types.ts](file://types.ts)
- [constants.tsx](file://constants.tsx)
- [MapView.tsx](file://components/MapView.tsx)
- [App.tsx](file://App.tsx)
- [capacitor.config.ts](file://capacitor.config.ts)
- [package.json](file://package.json)
- [README.md](file://README.md)
- [index.html](file://index.html)
</cite>

## Table of Contents

1. Introduction
2. Project Structure and Integration Boundaries
3. Open-Meteo Forecast API Integration
4. Open-Meteo Geocoding API Integration
5. OpenStreetMap Map Embed
6. Licensing, Attribution, and the Open-Meteo Free Keyless Model
7. Capacitor Geolocation Integration
8. Protocol-Specific Request and Response Examples
9. Rate Limits, Retries, and Caching Guidance
10. Debugging and Troubleshooting
11. Conclusion

## Introduction

This document describes how the Meteo app integrates with external systems: Open-Meteo's free, keyless weather endpoints, an embedded OpenStreetMap, and the device geolocation platform provided through Capacitor. It is intended for maintainers, reviewers, integrators, and Android testers who need to understand request shapes, return shapes, licensing expectations, and integration pitfalls without digging into every source file.

The app makes no authentication credentials of any kind. Both forecast and geocoding calls are plain HTTPS requests constructed from latitude/longitude coordinates or a search name. The map component loads a remote interactive document through an iframe instead of a local mapping library, so content security policy and scroll interaction matter more than HTTP headers.

## Project Structure and Integration Boundaries

External network and native capability boundaries are narrow and deliberately centralized:

| Layer | Responsibility | Representative files |
|---|---|---|
| Web entry | Loads the React shell and sets default color-scheme handling | [index.html](file://index.html) |
| App controller | Location acquisition, search flow, UI rendering, footer attribution | [App.tsx](file://App.tsx) |
| Weather service | All Open-Meteo requests, timeout handling, abort propagation | [weather.ts](file://services/weather.ts) |
| Data model | Shared TypeScript interfaces matching Open-Meteo responses | [types.ts](file://types.ts) |
| Field and help metadata | CURRENT/HOURLY/DAILY field groups and WMO interpretation text | [constants.tsx](file://constants.tsx) |
| Map embed | OpenStreetMap iframe URL, transparency overlay, and gesture gating | [MapView.tsx](file://components/MapView.tsx) |
| Native wrapper configuration | Application identity and web asset directory | [capacitor.config.ts](file://capacitor.config.ts) |
| Dependency declaration | Declares `@capacitor/geolocation` as the only native capability dependency | [package.json](file://package.json) |

```mermaid
graph TB
    Entry["Browser or WebView<br/>index.html"] --> App["App Controller<br/>App.tsx"]
    App --> Service["Weather Service<br/>services/weather.ts"]
    App --> Map["OpenStreetMap Embed<br/>MapView.tsx"]
    App --> Geolocation["Capacitor Geolocation<br/>Package Dependency"]
    Service --> Forecast["Open-Meteo Forecast API"]
    Service --> Geocoder["Open-Meteo Geocoding API"]
    Map --> OSM["OpenStreetMap Embedded Page"]
```

**Diagram sources**
- [index.html:1-14](file://index.html#L1-L14)
- [App.tsx:1-10](file://App.tsx#L1-L10)
- [weather.ts:1-88](file://services/weather.ts#L1-L88)
- [MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)
- [package.json:1-37](file://package.json#L1-L37)

**Section sources**
- [index.html:1-14](file://index.html#L1-L14)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [package.json:1-37](file://package.json#L1-L37)
- [README.md:1-30](file://README.md#L1-L30)

## Open-Meteo Forecast API Integration

### Endpoint and Base URL

The forecast endpoint is configured as a module-level constant and always uses HTTPS. Every call goes through a shared JSON transport that applies a 15-second timeout, propagates caller cancellation, converts non-success HTTP status codes into errors, and distinguishes explicit timeouts from other failures.

| Concern | Behavior |
|---|---|
| URL | `https://api.open-meteo.com/v1/forecast` |
| Transport | Browser `fetch` wrapped by a typed JSON helper |
| Timeout | 15 seconds |
| Abort handling | Accepts an optional `AbortSignal`; a separate timer aborts after 15 seconds |
| Error shape | Network and JSON parsing errors propagate; HTTP error status becomes a descriptive message; timeout becomes a dedicated error message |
| Return value | A single resolved promise containing `WeatherData` |

### Query Parameters Sent by `fetchWeather`

`fetchWeather(latitude, longitude, forecastDays)` builds a full query string using these parameters:

| Parameter | Type | Source | Purpose |
|---|---|---|---|
| `latitude` | Number as string | Function argument | Latitude of the requested location |
| `longitude` | Number as string | Function argument | Longitude of the requested location |
| `current` | Comma-separated list | `CURRENT_FIELDS` | Current observed conditions |
| `hourly` | Comma-separated list | `HOURLY_FIELDS` | Hourly series data |
| `daily` | Comma-separated list | `DAILY_FIELDS` | Daily summary values |
| `timezone` | String literal `auto` | Constant | Use the location's time zone rather than UTC |
| `forecast_days` | Number as string | Function argument | Number of forecast days, supported range 1–14 |

Every parameter becomes part of the final URL exactly once. Because the array of fields is joined before being placed into `URLSearchParams`, additional future fields should be added to those lists rather than appended inline to avoid duplication.

### Field Group Responsibilities

#### `CURRENT_FIELDS` — Present Conditions Snapshot

These fields describe the observed environment at the moment the server evaluated the request. They include temperature, humidity, wind speed/direction/gusts, precipitation types, cloud layers, pressure, and day-night lighting state. The application maps the `weather_code` field through a WMO lookup table to select a human-readable label and icon.

| Field Category | Example Fields | Contribution |
|---|---|---|
| Temperature | `temperature_2m`, `apparent_temperature` | Measured air temperature and feels-like value |
| Humidity | `relative_humidity_2m` | Relative moisture percentage |
| Precipitation | `precipitation`, `rain`, `showers`, `snowfall` | Observed rainfall equivalents for liquid and solid precipitation |
| Sky | `cloud_cover`, `cloud_cover_low`, `cloud_cover_mid`, `cloud_cover_high` | Fractional sky coverage across atmospheric layers |
| Pressure | `pressure_msl`, `surface_pressure` | Sea-level and station pressure for context |
| Wind | `wind_speed_10m`, `wind_direction_10m`, `wind_gusts_10m` | Ground-level wind vector and transient gusts |
| Lighting | `is_day` | Controls day versus night icon selection |

**Section sources**
- [weather.ts:5-22](file://services/weather.ts#L5-L22)
- [weather.ts:73-84](file://services/weather.ts#L73-L84)
- [constants.tsx:1-100](file://constants.tsx#L1-L100)

#### `HOURLY_FIELDS` — One Hour Per Row Time Series

Hourly values populate the scrolling strip chart. Each array in `WeatherData.hourly` has one element per hour, aligned with the `time` array.

| Field Category | Example Fields | Contribution |
|---|---|---|
| Temperature | `temperature_2m`, `dew_point_2m` | Air temperature and condensation threshold |
| Rain probability | `precipitation_probability` | Chance of measurable rain within the hour |
| Sky condition | `weather_code`, `is_day` | WMO code and day-state per hour |
| Wind | `wind_speed_80m`, `wind_speed_120m`, `wind_speed_180m` | Wind speed at increasing turbine-relevant altitudes |
| Solar energy | `shortwave_radiation`, `direct_radiation`, `direct_normal_irradiance` | Horizontal, direct, and perpendicular solar irradiance |
| Agricultural metrics | `vapour_pressure_deficit`, `evapotranspiration` | Plant stress and water loss indicators |
| Soil model | `soil_temperature_0cm`, `soil_temperature_6cm`, `soil_temperature_18cm` | Ground heat at shallow depths |
| Subsurface moisture | `soil_moisture_0_to_1cm`, `soil_moisture_3_to_9cm`, `soil_moisture_27_to_81cm` | Water content at three depth bands |
| Additional forecasts | `freezing_level_height`, `snow_depth` | Altitude where temperature crosses freezing level and measured snow accumulation |

**Section sources**
- [weather.ts:24-34](file://services/weather.ts#L24-L34)
- [types.ts:24-54](file://types.ts#L24-L54)
- [constants.tsx:70-120](file://constants.tsx#L70-L120)

#### `DAILY_FIELDS` — Daily Summary Values

Daily entries provide one row per requested day. These values are higher-level aggregations suitable for cards and charts.

| Field Category | Example Fields | Contribution |
|---|---|---|
| Condition | `weather_code` | Dominant WMO code for the day |
| Temperature range | `temperature_2m_max`, `temperature_2m_min` | Expected high and low air temperature |
| Sun geometry | `sunrise`, `sunset`, `daylight_duration` | Local sunrise/sunset times and length of daylight |
| Sunshine exposure | `sunshine_duration` | Actual duration the sun reached the ground |
| Precipitation volume | `precipitation_sum` | Accumulated precipitation amount over the day |

**Section sources**
- [weather.ts:36-40](file://services/weather.ts#L36-L40)
- [types.ts:55-69](file://types.ts#L55-L69)

### Forecast Request Flow

```mermaid
sequenceDiagram
    participant Caller as "Calling Component"
    participant WeatherService as "fetchWeather"
    participant Transport as "getJson"
    participant Network as "Open-Meteo Forecast API"
    participant Types as "WeatherData Schema"

    Caller->>WeatherService: Call fetchWeather(latitude, longitude, forecastDays)
    WeatherService->>WeatherService: Build latitude, longitude, current, hourly, daily, timezone, forecast_days
    WeatherService->>Transport: getJson(completeForecastUrl)
    Transport->>Transport: Attach AbortSignal and 15-second timer
    Transport->>Network: GET /v1/forecast?...
    Network-->>Transport: JSON response
    Transport->>Types: Parse response as WeatherData
    Types-->>WeatherService: Typed forecast result
    WeatherService-->>Caller: Resolved Promise
```

**Diagram sources**
- [weather.ts:42-70](file://services/weather.ts#L42-L70)
- [weather.ts:73-84](file://services/weather.ts#L73-L84)
- [types.ts:6-69](file://types.ts#L6-L69)

**Section sources**
- [weather.ts:1-88](file://services/weather.ts#L1-L88)

## Open-Meteo Geocoding API Integration

### Endpoint and Search Parameters

Location search uses a separate base URL under the Open-Meteo geocoding domain. Unlike the forecast endpoint, it does not require coordinates; it converts a user-entered place name into candidate coordinate records.

| Parameter | Value | Notes |
|---|---|---|
| `name` | User input string | The search term supplied by the caller |
| `count` | `5` | Maximum candidate results returned |
| `language` | `en` | Human-readable administrative details in English |
| `format` | `json` | JSON envelope |

### Return Shape

The geocoding endpoint returns an object whose most important member is `results`. This member may be absent, empty, or populated with up to five entries. The service therefore safely returns `data.results ?? []` so that callers receive an array rather than undefined access.

Each result carries identifiers and names suitable for display and subsequent weather queries:

| Field | Meaning |
|---|---|
| `id` | Numeric record identifier |
| `name` | Display name |
| `latitude` | Latitude used for forecast calls |
| `longitude` | Longitude used for forecast calls |
| `country` | Optional top-level country name |
| `admin1` | Optional first-level administrative region name |

Because the function returns `data.results ?? []`, the caller can render either the search results list or a fallback without special-casing a missing `results` property.

### Geocoding Request and Fallback Flow

```mermaid
flowchart TD
    Start(["searchLocations(name)"]) --> BuildParams["Build name, count=5, language=en, format=json"]
    BuildParams --> Fetch["GET geocoding-api.open-meteo.com/v1/search"]
    Fetch --> HasResults{"results array present?"}
    HasResults -->|Yes| ReturnResults["Return results array"]
    HasResults -->|No| ReturnEmpty["Return empty array"]
```

**Diagram sources**
- [weather.ts:86-88](file://services/weather.ts#L86-L88)
- [types.ts:1-7](file://types.ts#L1-L7)

**Section sources**
- [weather.ts:1-8](file://services/weather.ts#L1-L8)
- [weather.ts:86-88](file://services/weather.ts#L86-L88)
- [types.ts:1-7](file://types.ts#L1-L7)
- [README.md:9-12](file://README.md#L9-L12)

## OpenStreetMap Map Embed

### Origin and Frame URL Construction

The map is intentionally implemented as an `<iframe>` embedding OpenStreetMap's exported static-map page instead of loading Leaflet or another client-side mapping SDK. The frame origin is `www.openstreetmap.org` and the resource path is `/export/embed.html`.

The frame URL contains:

| Parameter | Description |
|---|---|
| `bbox` | Southwest and northeast bounds derived from the selected latitude and longitude with a fixed offset |
| `layer=mapnik` | Uses OpenStreetMap's default raster tile layer |
| `marker` | Places the marker at the exact latitude and longitude |

This design keeps the app lightweight while delegating all tile fetching, zooming, and panning to the remote embedded page.

### Content Security Policy and Cross-Origin Implications

Embedding a cross-origin page means the host page cannot access the iframe's document content. The following implications follow directly from that boundary:

| Concern | Impact | Recommendation |
|---|---|---|
| No direct DOM access | Script cannot manipulate the embedded map's controls or measure tile load events | Rely on the iframe API surface and the app's own buttons |
| Cross-origin navigation | Navigation inside the iframe stays inside the frame | Prevent accidental redirection by keeping the map bounded and temporary |
| Touch conflict | Default pointer behavior would intercept page scrolling | Apply a transparent interactive shield until the user taps to enable interaction |
| CSP directives | Remote content must obey browser security policies applied to the host frame | Avoid adding restrictive CSP rules that could block the trusted OpenStreetMap embed |
| Performance framing | Tile and marker traffic originates from `openstreetmap.org` | Monitor both the embedded iframe request and host-request timing independently |

The component renders the iframe as inert and overlays a clear button that sets an interactive flag. When inactive, CSS disables pointer events so dragging the page does not move the map. After the user taps, the overlay hides and a completion button lets the user revert control back to normal scrolling.

```mermaid
stateDiagram-v2
    [*] --> Inert
    Inert --> Interactive : "User taps transparent overlay"
    Interactive --> Inert : "User taps Done"
```

**Diagram sources**
- [MapView.tsx:11-54](file://components/MapView.tsx#L11-L54)

**Section sources**
- [MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)

## Licensing, Attribution, and the Open-Meteo Free Keyless Model

### API Keys

Neither the forecast endpoint nor the geocoding endpoint requires an API key, secret, bearer token, account, or registration. Requests originate from the public browser or WebView URL space and do not carry authorization headers.

The README explicitly states that both endpoints are free and keyless, and this document repeats that contract because it affects deployment: there is no secrets management step, no environment variable, and no backend proxy requirement for basic operation.

### CC BY 4.0 and Footer Attribution

Open-Meteo weather data is licensed under Creative Commons Attribution 4.0. The application complies by displaying a footer attribution linking to `open-meteo.com` and naming the CC BY 4.0 license. Consumers redistributing or publishing derivative apps should treat this attribution as a required license obligation rather than optional branding.

| Requirement | Where Applied | Why It Matters |
|---|---|---|
| No API key | Forecast and geocoding calls | Keeps the app deployable without credentials |
| CC BY 4.0 attribution | Footer link to Open-Meteo | Satisfies the attribution clause |
| External origin notice | Footnote-style attribution line | Makes users aware the data comes from a third party |
| Footer hyperlink target | New window with no referrer | Preserves privacy for the destination site |

**Section sources**
- [README.md:19-24](file://README.md#L19-L24)
- [App.tsx:320-325](file://App.tsx#L320-L325)
- [weather.ts:1-4](file://services/weather.ts#L1-L4)

## Capacitor Geolocation Integration

### Declared Dependency

The Android application depends on `@capacitor/geolocation`, version `^8.2.7`. The core Capacitor runtime is also declared alongside the Android adapter. There is no custom Java or Kotlin geolocation implementation: the app delegates to the plugin, which bridges to the underlying operating system location services.

| Package | Role |
|---|---|
| `@capacitor/core` | Host bridge and application lifecycle |
| `@capacitor/android` | Android shell and Capacitor runtime |
| `@capacitor/geolocation` | Device position retrieval |

### Capabilities Used by the Application

The application calls `getCurrentPosition` with high accuracy requested and a 10-second timeout. The documentation objective references capabilities generally supported by the Capacitor Geolocation plugin; based on the declared dependency and documented usage, the relevant integration points are:

| Capability | Status in This Application | Notes |
|---|---|---|
| Get current geographic position | Implemented | High accuracy mode enabled with timeout |
| Platform permission prompt | Expected on Android | Permission prompt occurs on first use |
| Provider selection | Delegated to plugin defaults | The application does not configure GPS versus network providers |
| Continuous watching | Not implemented | Only a single position request is made per user action |
| Watch position cleanup | Not implemented through this code path | No `removeWatchPosition` call appears in the reviewed files |

### Platform Availability

The project structure includes an Android application bundle under `android/` and the README identifies Capacitor 8 with `@capacitor/geolocation` as the native runtime. For the covered scope of this document:

| Platform | Integration Evidence |
|---|---|
| Android | Dedicated Gradle project, `capacitor.config.ts`, `android:sync` and `android:open` scripts, and a `getCurrentPosition` call gated behind the Capacitor plugin |
| Web | No explicit web-only location code path was identified in the reviewed files; availability on desktop browsers depends on the underlying browser's location API and permissions |
| iOS | The package declares Capacitor dependencies but no iOS-specific configuration was included in the scanned repository snapshot |

Because the plugin abstracts the native OS, production applications should verify permissions at install and launch time on each platform rather than assuming every platform responds identically to a location request.

**Section sources**
- [package.json:10-28](file://package.json#L10-L28)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [README.md:9-12](file://README.md#L9-L12)
- [README.md:30-34](file://README.md#L30-L34)

## Protocol-Specific Request and Response Examples

### Forecast Request Shape

A typical request follows this structural form:

```text
GET https://api.open-meteo.com/v1/forecast?
  latitude=<number>&
  longitude=<number>&
  current=temperature_2m,...&
  hourly=temperature_2m,...&
  daily=weather_code,...&
  timezone=auto&
  forecast_days=<1-14>
```

Important characteristics:

- All numeric arguments are converted to strings by the service implementation before inclusion in the query builder.
- `timezone` is always `auto`.
- The field parameters are the comma-joined arrays defined by `CURRENT_FIELDS`, `HOURLY_FIELDS`, and `DAILY_FIELDS`.
- `forecast_days` must be between 1 and 14 according to the documented API range; the app passes the number unchanged through URL encoding.
- A successful response has an HTTP success status and decodes into the `WeatherData` interface.

### Forecast Response Shape

The response conforms to the `WeatherData` interface, which contains:

| Root Property | Type | Description |
|---|---|---|
| `latitude` | `number` | Returned location latitude |
| `longitude` | `number` | Returned location longitude |
| `current` | Object | Single snapshot of current fields |
| `hourly` | Object | Arrays of hourly measurements |
| `daily` | Object | Arrays of daily summaries |

The `current` object includes the precise field names declared in `CURRENT_FIELDS`. The `hourly` and `daily` objects contain parallel arrays for each requested metric plus their `time` index arrays.

### Geocoding Request Shape

```text
GET https://geocoding-api.open-meteo.com/v1/search?
  name=<search_term>&
  count=5&
  language=en&
  format=json
```

If no match exists, the service treats a missing `results` property as an empty array. If matches exist, each item supplies `id`, `name`, `latitude`, `longitude`, and optionally `country` and `admin1`.

### Response Handling Flow

```mermaid
flowchart TD
    ReadRequest["Read Request Parameters"] --> CheckHTTP["Check HTTP Success Status"]
    CheckHTTP -->|Success| ParseJSON["Parse Response Body"]
    CheckHTTP -->|Failure| RaiseHttpError["Throw HTTP Status Message"]
    ParseJSON --> CheckType{"Matches Expected Interface"}
    CheckType -->|Yes| ResolveResult["Resolve Promise"]
    CheckType -->|No| PropagateError["Propagate Original Error"]
```

**Diagram sources**
- [weather.ts:42-70](file://services/weather.ts#L42-L70)
- [types.ts:6-69](file://types.ts#L6-L69)

**Section sources**
- [weather.ts:1-88](file://services/weather.ts#L1-L88)
- [types.ts:1-69](file://types.ts#L1-L69)

## Rate Limits, Retries, and Caching Guidance

The repository does not implement retry logic, exponential backoff, caching, or offline persistence for weather data. The README documents this explicitly: every view performs a live request, and a disconnected device shows an error rather than stale data. Any rate-limit-related work should therefore begin from scratch rather than extending existing retry code.

Current integration constraints:

| Concern | Current Behavior | Recommended Next Step |
|---|---|---|
| Network failure | Promises reject without retries | Add a small, bounded retry pass with jitter |
| Server throttling | Request is dropped immediately after timeout | Translate specific responses into retry decisions |
| Stale data | Never cached; new value always replaces the previous one | Cache successful responses by latitude/longitude pair |
| Offline mode | No fallback location or last-known weather | Persist last successful location and allow read-only reuse |
| Concurrent searches | Debouncing and stale-response discarding is claimed in the README; only one location state is remembered | Verify discard logic against rapid successive searches |
| Timeouts | Fixed 15 seconds per request | Keep the limit generous enough for slow cellular links |
| Geocoder duplicates | Returns up to five candidates | Treat identical coordinate pairs as cache keys |

A pragmatic implementation order is:

1. Record successful results keyed by request coordinates and selected fields.
2. Reject redundant requests within a short validity window.
3. Retry at most once or twice with incremental delays before surfacing the error.
4. Show the latest successful screen while a fresh request runs.
5. Preserve only recently used locations to avoid unbounded memory growth.

[No sources needed since this section provides general guidance beyond the stated gaps]

## Debugging and Troubleshooting

### Browser Network Tab

All Open-Meteo calls originate from the active document and appear as standard network requests. Useful observations include:

- Confirm `latitude`, `longitude`, `current`, `hourly`, `daily`, `timezone`, and `forecast_days` are present and correctly encoded.
- Verify that `timeout=auto` is sent exactly once.
- Inspect response bodies to distinguish a malformed server response from a JavaScript parse failure.
- Check whether the 15-second request-timeout error occurs under real mobile networks, since the timeout applies before any retry logic would run.
- Inspect iframe requests separately, since OpenStreetMap tile and page traffic appears as child-frame requests.

### Android Console Log Stream

For Capacitor builds, the recommended console investigation method is to use the Capacitor logging command rather than relying solely on DevTools. Opening the Android development toolchain through `npm run android:open` exposes the running native shell, where native logs, bridge messages, and JavaScript console output can be inspected. This complements the browser tab view when problems occur inside the WebView container rather than during Vite hot-module reloading.

### Common Integration Failure Modes

| Symptom | Likely Cause | Diagnostic Focus |
|---|---|---|
| “Request timed out” | Server slow, cellular connection poor, or 15-second ceiling reached | Compare request start and failure timestamps |
| HTTP error status | Invalid coordinates, unsupported `forecast_days`, or unavailable geocoding term | Inspect status code and request URL |
| Empty location list | Misspelled search term or missing `results` field | Verify raw response envelope |
| Map does not scroll | Pointer events consumed by embedded document | Ensure the interactive overlay remains active |
| Geolocation permission blocked | Android denied location access | Reproduce through native installation, not just dev server |
| No data after build | Missing API key assumption is incorrect, but a proxy or CSP rule may block external domains | Test release bundle networking separately from `npm run dev` |

**Section sources**
- [README.md:58-62](file://README.md#L58-L62)
- [README.md:95-105](file://README.md#L95-L105)
- [weather.ts:42-70](file://services/weather.ts#L42-L70)

## Conclusion

Meteo's external integration surface is intentionally minimal. Two Open-Meteo endpoints supply weather data and location names without keys or secrets. A single shared transport enforces a uniform timeout, cancellation, and error strategy across both endpoints. The map embed is a cross-origin iframe backed by OpenStreetMap, so interaction and content security policy must be handled at the frame boundary rather than through script access. Licensing compliance is satisfied by the footer attribution and the CC BY 4.0 notice. Device location is delivered through Capacitor's geolocation plugin on Android, with the current release limited to a single high-accuracy position request.

Before treating the app as production-ready, add deliberate retries, a bounded cache keyed by location and requested fields, graceful offline presentation of the last known weather, and platform permission verification for geolocation. Those additions preserve the current simplicity while making the same two APIs resilient under real-world connectivity and user-flow conditions.

[No sources needed since this section summarizes without analyzing specific files]