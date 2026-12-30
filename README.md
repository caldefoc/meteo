# Meteo

A weather app for Android built with React and Capacitor. Search for any place in the world, or use your device's location, and get current conditions, an hourly timeline, a multi-day outlook and a detailed meteorological breakdown — all sourced from the free Open-Meteo API, with no API key and no account required.

## Features

- **Place search** — start typing a place name and Meteo queries Open-Meteo's geocoder for up to five matches, showing country and region for each. Input is debounced and stale responses are discarded, so fast typing never produces mismatched results.
- **Device location** — a single tap on the location pin asks the device for its coordinates via `@capacitor/geolocation`, with the standard Android permission prompt on first use.
- **Current conditions** — a large hero card with temperature, a plain-language description and the "feels like" temperature, with a day/night aware icon for the conditions.
- **1–14 day forecast** — choose how far ahead to look; the hourly timeline and daily outlook update to match.
- **Hourly timeline** — a horizontally scrolling strip of conditions for every hour, with the day name marked at each midnight boundary.
- **Daily outlook** — one card per forecast day with the weather icon, high and low temperatures.
- **Key metrics at a glance** — humidity, pressure, wind speed, wind gusts, cloud cover, precipitation, sunrise/sunset and sunshine duration in a responsive grid.
- **Meteorological details** — a deeper breakdown grouped into Thermodynamics, Aerodynamics, Cloud Layers, Solar / Bio, Hydrology and Soil Analysis: dew point, freezing level, vapour pressure deficit, cloud cover at three altitudes, solar radiation, daylight and evapotranspiration, rain probability, snow depth, soil temperature and moisture, and more. Every reading has a **help tooltip** that explains what it measures in plain language.
- **Surface Trends chart** — an interactive Recharts chart of each day's high and low temperatures across the selected forecast range, with hover tooltips.
- **Atmospheric Scan map** — an OpenStreetMap embed centred on the selected place with a marker. The map sits behind a "Tap to interact" shield so that swiping over it scrolls the page; tap to pan and zoom the map, then tap **Done** to hand scrolling back.
- **Raw data stream** — an optional view of the raw JSON returned by the API, useful for checking exactly what the app is displaying.
- **Settings** — dark mode, metric or imperial units, which display modules are shown and which individual metrics are visible. Everything is saved automatically and restored on the next launch.
- **Remembers your last place** — the app opens straight to the weather for the last location you viewed.
- **Dark and light themes** — a full dark theme with a light theme alongside it, switchable at any time from Settings.

## Screenshots

Click any screenshot to open it at full size.

<table>
  <tr>
    <td align="center"><a href="docs/screenshots/light-top.png"><img src="docs/screenshots/light-top.png" width="180" alt="Home screen, light theme"></a><br><sub>Home screen · light</sub></td>
    <td align="center"><a href="docs/screenshots/dark-hero.png"><img src="docs/screenshots/dark-hero.png" width="180" alt="Current conditions, dark theme"></a><br><sub>Current conditions · dark</sub></td>
    <td align="center"><a href="docs/screenshots/light-outlook.png"><img src="docs/screenshots/light-outlook.png" width="180" alt="Hourly timeline and daily outlook, light theme"></a><br><sub>Hourly timeline &amp; outlook · light</sub></td>
  </tr>
  <tr>
    <td align="center"><a href="docs/screenshots/dark-outlook.png"><img src="docs/screenshots/dark-outlook.png" width="180" alt="Hourly timeline and daily outlook, dark theme"></a><br><sub>Hourly timeline &amp; outlook · dark</sub></td>
    <td align="center"><a href="docs/screenshots/dark-metrics.png"><img src="docs/screenshots/dark-metrics.png" width="180" alt="Key metrics grid"></a><br><sub>Key metrics</sub></td>
    <td align="center"><a href="docs/screenshots/settings.png"><img src="docs/screenshots/settings.png" width="180" alt="Settings panel"></a><br><sub>Settings</sub></td>
  </tr>
</table>

## Tech stack

| | |
|---|---|
| **UI** | React 19.2 with TypeScript 5.8 in strict mode |
| **Styling** | Tailwind CSS 4 (via `@tailwindcss/vite`, compiled at build time) with `tw-animate-css` animations |
| **Charts** | Recharts 3.7 |
| **Icons** | Lucide |
| **Android** | Capacitor 8 with `@capacitor/geolocation` for native location access |
| **Build** | Vite 6.4 |
| **Testing** | Vitest 5 with jsdom, React Testing Library and user-event |
| **State** | Component state and `localStorage` — no state library, no backend |

The app is a single React codebase. The web build runs in any browser, and the Android app is the same bundle wrapped by Capacitor, which also provides the bridge to native device features such as GPS.

### Architecture

The codebase is small and layered, with a strict separation between orchestration, data access and presentation:

- `App.tsx` is the orchestrator: it owns the selected location, settings, loading and error state, drives the debounced search and fetches weather.
- `services/weather.ts` is the only place HTTP happens. It builds the request URLs, enforces a request timeout, propagates `AbortSignal`s so cancelled requests never update state, and returns typed responses.
- `components/` holds the presentational components — the dashboard, map, settings panel and an error boundary — which receive data through props and never call the network themselves.
- `units.ts`, `constants.tsx` and `types.ts` are the shared foundation: pure unit-conversion and formatting functions, the WMO weather-code table with help texts, and the TypeScript interfaces for the API and settings.

Requests are cancelled and replaced whenever the location or forecast range changes, so a slow response can never overwrite a newer one. Persisted settings and the last location are validated when loaded and fall back to defaults if storage is missing or malformed.

## Data source and attribution

Meteo uses the free Open-Meteo APIs. No API key or account is required.

| Endpoint | Used for |
|---|---|
| `api.open-meteo.com/v1/forecast` | Forecast data |
| `geocoding-api.open-meteo.com/v1/search` | Turning a place name into coordinates |

Open-Meteo data is licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); the app shows the required attribution in its footer. Map tiles and data are © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

## Getting started

### Prerequisites

- Node.js (an Active LTS or Maintenance LTS release)
- For Android builds: Android Studio with the Android SDK, and a JDK matching the Gradle version in `android/` (JDK 17 or newer)

### Web

```bash
npm ci
npm run dev        # Vite dev server on http://localhost:3000
```

### Android

```bash
npm run android:sync   # builds the web bundle and syncs it into the Android project
npm run android:open   # opens the project in Android Studio
```

Or from the command line:

```bash
npm run android:sync
cd android && ./gradlew assembleDebug
```

The debug APK is written to `android/app/build/outputs/apk/debug/`.

### Other scripts

| Script | Command |
|---|---|
| `npm run build` | Type-check, then build the production bundle to `dist/` |
| `npm run typecheck` | Type-check only (`tsc --noEmit`) |
| `npm run preview` | Serve the built bundle locally |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Run the test suite in watch mode |

## Testing

The test suite uses [Vitest](https://vitest.dev/) with jsdom and React Testing Library, and runs entirely offline — the Open-Meteo API and the Capacitor geolocation plugin are mocked, so no network access or device is needed.

```bash
npm test              # run everything once
npm run test:watch    # re-run on change
```

The suite is organised into three layers:

| Layer | Files | What it covers |
|---|---|---|
| **Unit** | `tests/units.test.ts`, `tests/constants.test.tsx`, `tests/storage.test.ts` | Metric ↔ imperial conversions and labels, the WMO weather-code table and icons, that every dashboard metric has help text, and that stored settings and last location load with defaults and reject malformed data |
| **Service** | `tests/weather-service.test.ts` | Request URL construction, HTTP error messages, request timeouts, cancellation and the geocoder query |
| **Component and integration** | `tests/components/*.test.tsx`, `tests/app.test.tsx` | The map scroll shield, the settings panel controls, the dashboard's rendered values, unit switching, help tooltips and display modules, and the end-to-end app flows: restoring the last location, searching and selecting a place, error and retry, search debouncing and opening settings |

Test fixtures live in `tests/fixtures.ts`, which builds a complete weather payload and settings object that individual tests override as needed.

Tests run in an isolated jsdom environment per file, so React components are unmounted automatically between tests. The suite is configured in `vite.config.ts` and uses the `@testing-library/jest-dom` matchers loaded by `tests/setup.ts`.

## Project layout

```
App.tsx                          search, fetch, state, screen switching
components/WeatherDashboard.tsx current conditions, hourly strip, forecast cards, charts
components/MapView.tsx           OpenStreetMap iframe with tap-to-interact shield
components/Settings.tsx         preferences panel
components/ErrorBoundary.tsx    last-resort error screen with a reload button
constants.tsx                    WMO weather-code table, help texts, default settings
units.ts                         metric/imperial conversion and labels
services/weather.ts             Open-Meteo API calls (timeouts, abort signals)
storage.ts                       localStorage read/write with validation
types.ts                         shared TypeScript interfaces
tests/                           Vitest suite and fixtures
docs/screenshots/                screenshots used in this README
index.css                        Tailwind entry point and global styles
capacitor.config.ts              Android wrapper config
android/                         Capacitor Android project
```

## Limitations

- **One location at a time.** Each search replaces the last; only the most recent one is remembered.
- **No caching or offline behaviour.** Every view is a live request; with no connection the app shows an error rather than stale data.
- **The map is a locator, not a weather layer.** It shows where you are looking, not radar or cloud cover.

## Licence

Meteo is released under the [GNU General Public License v3.0](LICENSE). You are free to use, study, share and modify it under the terms of that licence.
