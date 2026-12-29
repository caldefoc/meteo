# Meteo

A weather app: search for a place or use GPS, see current conditions, an hourly and multi-day forecast, a map of where you're looking, and a few unit and display preferences. Built as a proof of concept.

The web UI is React; the Android build is a Capacitor wrapper around the same bundle.

## What it does

- **Geocoding search** — type a place name, up to five matches from Open-Meteo's geocoder (debounced; stale responses are discarded).
- **GPS** — the pin button asks for the device location via `@capacitor/geolocation`. On Android this prompts for the location permission on first use.
- **Current conditions** and a **1–14 day forecast**, with an hourly strip and a daily high/low chart drawn with Recharts.
- **Map** — an OpenStreetMap embed centred on the selected coordinates (an iframe rather than Leaflet, deliberately, to avoid a mapping library). The map is inert until you tap it, so swiping over it scrolls the page; tap **Done** to hand scrolling back.
- **Settings** — persisted to `localStorage` under `meteo_settings`: dark mode, metric/imperial units, which modules and metrics are visible.
- **Last location** is restored on launch (`meteo_last_location`), so the app opens with data.
- **Weather descriptions** — a lookup table in `constants.tsx` covering every WMO weather code.

No API key is needed: both endpoints are Open-Meteo's free, keyless ones.

| Endpoint | Used for |
|---|---|
| `api.open-meteo.com/v1/forecast` | Forecast data |
| `geocoding-api.open-meteo.com/v1/search` | Turning a place name into coordinates |

Open-Meteo data is licensed CC BY 4.0; the app shows the required attribution in its footer.

## Stack

| | |
|---|---|
| Build | Vite 6, TypeScript 5.8 (`strict`), Tailwind CSS 4 (compiled at build time) |
| UI | React 19.2, Recharts 3.7, Lucide icons |
| Android | Capacitor 8 with `@capacitor/geolocation` (project in `android/`) |
| State | Component state + `localStorage`; no state library, no backend |

## Running it

```bash
npm ci
npm run dev        # Vite dev server
npm run typecheck  # tsc --noEmit (also runs as part of build)
npm run build      # → dist/
```

Android:

```bash
npm run android:sync   # build + copy web assets + sync native plugins
npm run android:open   # or: cd android && ./gradlew assembleDebug
```

### Release builds

Release signing is read from `android/keystore.properties` (git-ignored), which points at a keystore file that is also git-ignored. To set it up on a new machine, create the keystore and the properties file:

```bash
cd android
keytool -genkeypair -v -keystore meteo-release.keystore -alias meteo -keyalg RSA -keysize 2048 -validity 10000
```

Then create `android/keystore.properties` next to it:

```properties
storePassword=<password you chose>
keyPassword=<password you chose>
keyAlias=meteo
storeFile=meteo-release.keystore
```

With that in place:

```bash
npm run android:sync
cd android && ./gradlew assembleRelease bundleRelease
```

Outputs: `android/app/build/outputs/apk/release/app-release.apk` (for sideloading) and `android/app/build/outputs/bundle/release/app-release.aab` (for Play Store). Without `keystore.properties` the build still runs but the APK is unsigned.

Back up the keystore and the properties file somewhere safe: a keystore can't be recovered, and Play Store updates must be signed with the same key.

## Layout

```
App.tsx                          search, fetch, state, screen switching
components/WeatherDashboard.tsx current conditions, hourly strip, forecast cards, charts
components/MapView.tsx           OpenStreetMap iframe
components/Settings.tsx         preferences panel
components/ErrorBoundary.tsx    last-resort error screen with a reload button
constants.tsx                    WMO weather-code table, help texts, default settings
units.ts                         metric/imperial conversion and labels
services/weather.ts             Open-Meteo API calls (timeouts, abort signals)
types.ts                         Shared TypeScript interfaces
index.css                        Tailwind entry point and global styles
capacitor.config.ts              Android wrapper config
android/                         Capacitor Android project
```

## Known gaps

Being honest about what this is: a proof of concept, not a production app.

- **One location at a time.** Each search replaces the last; only the most recent one is remembered.
- **No caching or offline behaviour.** Every view is a live request; with no connection the app shows an error, not stale data.
- **No tests, no lint config, no CI.** Type-checking is enforced by the build, but there is no test runner or linter.
- **No store presence.** Release signing is configured locally (see "Release builds"), but a Play Store listing, screenshots and a privacy policy haven't been done. Distribution is via GitHub releases (installable with Obtainium).
- **The map is a pin, not a weather layer.** It shows where you are looking, not radar or cloud cover.

## Licence

GPL-3.0-only — see [LICENSE](LICENSE).
