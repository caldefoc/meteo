# Meteo

A minimal weather app: search for a place, see current conditions, an hourly and multi-day forecast, a map of where you're looking, and a few unit preferences. Built in a few hours as a proof of concept and left untouched since February 2026.

The web UI is React; the Android build is a Capacitor wrapper around the same bundle.

## What it does

- **Geocoding search** — type a place name, up to five matches from Open-Meteo's geocoder.
- **Current conditions** and **forecast** for 1–7 days, with hourly temperature/precipitation series drawn with Recharts.
- **Map** — an OpenStreetMap embed centred on the selected coordinates (an iframe rather than Leaflet, deliberately, to avoid a mapping library in a throwaway app).
- **Settings** — persisted to `localStorage` under `meteo_settings`; unit and display preferences.
- **Weather descriptions** — a lookup table in `constants.tsx` explaining each WMO condition in plain English.

No API key is needed: both endpoints are Open-Meteo's free, keyless ones.

| Endpoint | Used for |
|---|---|
| `api.open-meteo.com/v1/forecast` | Forecast data |
| `geocoding-api.open-meteo.com/v1/search` | Turning a place name into coordinates |

## Stack

| | |
|---|---|
| Build | Vite 6, TypeScript 5.8 |
| UI | React 19.2, Recharts 3.7, Lucide icons |
| Android | Capacitor 8 (project in `android/`) |
| State | Component state + `localStorage`; no state library, no backend |

## Running it

```bash
npm ci
npm run dev        # Vite dev server
npm run build      # → dist/
```

Android:

```bash
npm run build
npx cap sync android
npx cap open android      # or: cd android && ./gradlew assembleDebug
```

## Layout

```
App.tsx                    search, fetch, state, screen switching
components/WeatherDashboard.tsx   current conditions, charts, forecast cards
components/MapView.tsx            OpenStreetMap iframe
components/Settings.tsx           preferences panel
constants.tsx                     WMO weather-code descriptions and defaults
capacitor.config.ts               Android wrapper config
android/                          Capacitor Android project
```

## Known gaps

Being honest about what this is: a proof of concept, not an app.

- **No saved locations.** Each search replaces the last; nothing is stored but the settings blob.
- **No geolocation.** It never asks where you are — you type a place name every time.
- **No caching or offline behaviour.** Every view is a live request; with no connection the app is empty.
- **No tests, no lint config, no CI.** `package.json` is unchanged from the template in places — `version` is still `0.0.0`, `license` is `ISC`, and there's no `description`.
- **The `.env.local` Gemini key is vestigial.** It came from the AI Studio project template. Nothing in `App.tsx` or `components/` reads it — `vite.config.ts` defines `process.env.GEMINI_API_KEY` for compatibility, but no code uses that identifier, so no key is embedded in the bundle. Delete the file or leave it; either way, don't wire it up without moving the call server-side first, because anything Vite defines ends up in plaintext in the APK.
- **Release signing isn't set up** — same as the other Android projects, a keystore and proper `applicationId` are still needed.
