# Feature: Map

<cite>
**Referenced Files in This Document**
- [MapView.tsx](file://components/MapView.tsx)
- [WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
- [App.tsx](file://App.tsx)
- [types.ts](file://types.ts)
- [index.css](file://index.css)
- [AndroidManifest.xml](file://android/app/src/main/AndroidManifest.xml)
- [capacitor.config.ts](file://capacitor.config.ts)
- [package.json](file://package.json)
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
The Map feature embeds an OpenStreetMap view centred on the currently selected coordinates. Rather than pulling in a mapping library, it renders a carefully styled `<iframe>` targeting OSM's public embed endpoint. The implementation deliberately balances three requirements:

- A compact, roughly 20 km wide viewport built from `lat ± 0.1` degrees.
- Cross-platform compatibility where swiping across the map scrolls the surrounding page until the user opts into map interaction.
- Minimal additional dependencies, keeping the React + Capacitor bundle small for the Android build.

This document explains how the URL is constructed, how pointer events are mediated, how the dark theme is applied, and what cross-origin considerations apply when running inside a browser or an Android WebView.

## Project Structure
The map feature sits inside the weather dashboard and consumes only one dependency: `MapView`, which owns all map-specific state and markup.

```mermaid
graph TB
  App["App.tsx<br/>Theme toggle"] --> Dashboard["WeatherDashboard.tsx<br/>Conditional render"]
  Dashboard --> MapView["MapView.tsx<br/>OSM iframe"]
  Dashboard --> Types["types.ts<br/>AppSettings.showMap"]
  Types --> Settings["constants.tsx / Settings.tsx<br/>Persisted default"]
  Manifest["AndroidManifest.xml<br/>INTERNET + ACCESS_FINE_LOCATION"] --> Dashboard
  CapConfig["capacitor.config.ts<br/>Capacitor wrapper config"] --> Manifest
```

**Diagram sources**
- [App.tsx:144-323](file://App.tsx#L144-L323)
- [WeatherDashboard.tsx:12-120](file://components/WeatherDashboard.tsx#L12-L120)
- [MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)
- [types.ts:67-84](file://types.ts#L67-L84)
- [AndroidManifest.xml:27-44](file://android/app/src/main/AndroidManifest.xml#L27-L44)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)

**Section sources**
- [WeatherDashboard.tsx:118-135](file://components/WeatherDashboard.tsx#L118-L135)
- [types.ts:67-84](file://types.ts#L67-L84)
- [AndroidManifest.xml:37-44](file://android/app/src/main/AndroidManifest.xml#L37-L44)

## Core Components
`MapView` is the sole component responsible for map presentation. Its responsibilities include:

| Responsibility | Detail |
|---|---|
| Viewport construction | Builds the OpenStreetMap embed URL from `lat ± 0.1` longitude/latitude with `layer=mapnik`. |
| Pointer mediation | Uses an interactive flag so that, by default, touches do not activate the cross-origin document. |
| State management | `useState` tracks whether the iframe should be active. |
| Styling | Inherits the parent `dark` class through Tailwind and applies grayscale/inversion filters. |
| Accessibility | Provides an ARIA label for the tap-to-interact button. |

**Section sources**
- [MapView.tsx:1-57](file://components/MapView.tsx#L1-L57)

## Architecture Overview
At runtime the dashboard decides whether to show the map based on `settings.showMap`. When visible, it mounts `MapView` with latitude and longitude from the loaded weather payload.

```mermaid
sequenceDiagram
  participant User as "User"
  participant App as "App.tsx"
  participant Dash as "WeatherDashboard.tsx"
  participant Map as "MapView.tsx"
  participant OSM as "OpenStreetMap embed server"

  App->>Dash: Toggle "dark" class on document root
  Dash->>Map: Render if settings.showMap
  Map->>Map: Construct embed URL from lat/lon ± 0.1°
  Map->>OSM: Load iframe src (cross-origin)
  User->>Map: Swipe while overlay present
  Map-->>User: Page scrolls; map stays inert
  User->>Map: Tap transparent hit-box
  Map->>Map: Set interactive = true
  User->>Map: Use pointer gestures
  User->>Map: Tap "Done"
  Map->>Map: Set interactive = false
```

**Diagram sources**
- [App.tsx:73-74](file://App.tsx#L73-L74)
- [WeatherDashboard.tsx:118-135](file://components/WeatherDashboard.tsx#L118-L135)
- [MapView.tsx:12-57](file://components/MapView.tsx#L12-L57)

## Detailed Component Analysis

### Embed URL Construction and Viewport Radius
The map URL is created by concatenating four parameters around the supplied latitude and longitude:

- `bbox=${lon - 0.1},${lat - 0.1},${lon + 0.1},${lat + 0.1}` produces a bounding box of approximately 0.2 × 0.2 degrees.
- `marker=${lat},${lon}` places the standard pin at the centre.
- `layer=mapnik` selects the default OpenStreetMap tiles.

Because one degree of latitude is close to 111 km, half a degree is about 55 km. A 0.2° vertical span is therefore roughly 22 km, and the horizontal span varies slightly with latitude but remains near 20 km near the equator. Changing `± 0.1` directly scales this radius.

```mermaid
flowchart TD
  Input["Selected lat and lon"] --> ComputeMin["Compute min lat/lon<br/>minus 0.1°"]
  Input --> ComputeMax["Compute max lat/lon<br/>plus 0.1°"]
  ComputeMin --> JoinBBox["Join BBOX query parameter"]
  ComputeMax --> JoinBBox
  JoinBBox --> Layer["Append layer=mapnik"]
  Layer --> Marker["Append marker=lat,lon"]
  Marker --> URL["Final OSM embed URL"]
  URL --> Frame["Load inside <iframe>"]
```

**Diagram sources**
- [MapView.tsx:12-22](file://components/MapView.tsx#L12-L22)

**Section sources**
- [MapView.tsx:12-22](file://components/MapView.tsx#L12-L22)

### Why an `<iframe>` Instead of a Mapping Library
The README explicitly describes the map as intentionally embedded rather than implemented with a mapping library, and no mapping SDK appears among the production dependencies. This approach trades customisation for simplicity:

- **Zero mapping libraries** — only `react`, `recharts`, and UI utilities are shipped.
- **No API keys** — the embed endpoint works without authentication tokens.
- **Consistent rendering** — OSM delivers its own tiles, labels, attribution, and zoom controls.
- **Predictable Android behaviour** — a static URL avoids native bridge usage for map rendering.

The trade-off is that the application cannot drive the map programmatically or replace it inline with a library instance without refactoring the mount point.

**Section sources**
- [README.md:12-15](file://README.md#L12-L15)
- [package.json:14-21](file://package.json#L14-L21)

### Cross-Origin Scrolling Workaround
A cross-origin document cannot freely consume pointer events from the host page. To keep scrolling predictable, the component implements a two-state interaction model:

1. **Inactive (`interactive = false`).** The iframe has `pointer-events-none`, so drag gestures bypass it and scroll the page. A full-size transparent hit-box button covers the container so the whole area can be tapped.
2. **Active (`interactive = true`).** Pointer events reach the iframe, allowing pinch-zoom and dragging. The "Tap to interact" badge disappears and a "Done" button returns control to page scrolling.

The hover state also disables interactivity when the pointer leaves the component container.

```mermaid
stateDiagram-v2
  [*] --> Inactive
  Inactive --> Active : "Tap transparent hit-box"
  Active --> Inactive : "Hover out or tap Done"
  Active --> Active : "Use map gestures"
  Inactive --> Inactive : "Page scrolls over map"
```

**Diagram sources**
- [MapView.tsx:12-57](file://components/MapView.tsx#L12-L57)

**Section sources**
- [MapView.tsx:14-57](file://components/MapView.tsx#L14-L57)

### Shadow, Grayscale, and Dark Styling
The component container uses `relative group` so sibling hover classes remain scoped. The iframe inherits these styles and gains:

- `transition-all duration-1000` for smooth visual changes when switching modes.
- `dark:grayscale`, `dark:invert-[0.85]`, `dark:hue-rotate-180`, and `dark:brightness-[0.9]` to fit a dark surface without duplicating tile styling logic.
- `group-hover:scale-105` for subtle zoom when hovering over the container.
- `ring-1 ring-inset ring-black/5` on the glossy overlay, plus a top gradient that keeps the "Tap to interact" badge legible.

The shadow and border styling come from the dashboard's rounded card, while the map frame itself has no internal margins and occupies the full container.

| Property group | Effect |
|---|---|
| Container | Full-width relative stack with hover handling. |
| Overlay | Transparent hit-box and decorative gradient; never consumes pointers. |
| Default iframe mode | Non-responsive to gestures; page scrolls past it. |
| Active mode | Receives pointer input; shows "Done". |
| Dark mode | Desaturates, inverts, tints, and dims tiles. |

**Section sources**
- [MapView.tsx:22-57](file://components/MapView.tsx#L22-L57)
- [WeatherDashboard.tsx:118-135](file://components/WeatherDashboard.tsx#L118-L135)

### CSP, CORS, and Framing Behavior
The iframe is cross-origin. Two security layers influence whether it loads:

1. **Content Security Policy.** If the app applies a restrictive `Content-Security-Policy`, frames must allow the OSM origin. An absent or strict `frame-src` policy can produce a blank container or console errors.
2. **Server framing policy.** OpenStreetMap must agree to be framed. If it refuses or serves blocking headers, the embedded viewport will appear blank even when network access succeeds.

Because the request originates from the web content rendered by Capacitor's Android shell, enabling `INTERNET` is required at the manifest level, but it does not relax the remote server's framing decision.

```mermaid
flowchart LR
  Host["Host document"] --> Policy["CSP frame-source rules"]
  Policy --> Server{"OSM allows framing?"}
  Server -->|Yes| Loaded["Tiles and markers load"]
  Server -->|No| Blank["Blank or blocked frame"]
  Host --> Network["Android internet permission"]
  Network --> Server
```

**Diagram sources**
- [MapView.tsx:22-28](file://components/MapView.tsx#L22-L28)
- [AndroidManifest.xml:37-44](file://android/app/src/main/AndroidManifest.xml#L37-L44)

**Section sources**
- [MapView.tsx:22-28](file://components/MapView.tsx#L22-L28)
- [AndroidManifest.xml:37-44](file://android/app/src/main/AndroidManifest.xml#L37-L44)

### Customization Options
Several behaviours can be tuned without importing extra packages.

| Option | Current implementation location | Effect |
|---|---|---|
| Viewport radius | Longitude and latitude offsets in the embed URL | Increases or shrinks the displayed geographic area. |
| Interaction model | Pointer events state and overlay buttons | Keeps page scroll dominant until explicitly handed to the map. |
| Dark appearance | Tailwind filters on the iframe | Matches the application's dark palette without replacing tile images. |
| Attribution placement | Left to OSM's embed footer; application-level credits belong elsewhere | No inline attribution element is created by the component. |
| Alternative provider | Replacing the `src` template | Supports swapping to Leaflet or Google Maps by changing the mount point and data flow. |
| Visibility control | `settings.showMap` passed down by `WeatherDashboard` | Hides the entire module without unmounting underlying fetch calls. |

For a Leaflet replacement, the container structure would change to a fixed DOM node, and `MapView` would manage initial view state, markers, and disposal instead of building an HTML string. For Google Maps, authentication and platform-specific key configuration would also become part of the contract.

**Section sources**
- [MapView.tsx:12-57](file://components/MapView.tsx#L12-L57)
- [WeatherDashboard.tsx:118-135](file://components/WeatherDashboard.tsx#L118-L135)
- [types.ts:67-84](file://types.ts#L67-L84)

## Dependency Analysis
The map feature depends on the dashboard for mounting and on TypeScript types for settings. It has no direct import of navigation or weather-fetching code.

```mermaid
graph LR
  WeatherDashboard["WeatherDashboard.tsx"] --> MapView["MapView.tsx"]
  WeatherDashboard --> Types["types.ts"]
  App["App.tsx"] --> WeatherDashboard
  Package["package.json"] -.-> WeatherDashboard
  Manifest["AndroidManifest.xml"] -.-> WeatherDashboard
```

**Diagram sources**
- [WeatherDashboard.tsx:1-120](file://components/WeatherDashboard.tsx#L1-L120)
- [package.json:1-37](file://package.json#L1-L37)
- [AndroidManifest.xml:27-44](file://android/app/src/main/AndroidManifest.xml#L27-L44)

**Section sources**
- [package.json:14-21](file://package.json#L14-L21)

## Performance Considerations
- **Single external frame.** Only one network request per mount targets the mapping server, reducing asset duplication.
- **Inert by default.** Skips expensive gesture handlers unless the user activates the map.
- **CSS-only dark adaptation.** Filters reuse OSM tiles instead of requesting themed assets.
- **Container sizing.** Fixed-height card limits the number of simultaneously interactive maps.
- **Lifecycle impact.** Because the iframe reloads whenever the `src` changes, moving search results quickly causes frequent frame recreation. Debouncing before updating `lat`/`lon` would reduce reload frequency.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

**Symptom: The map region is completely blank.**

| Likely cause | What to check |
|---|---|
| Missing internet permission | Verify the Android manifest declares `android.permission.INTERNET`. |
| Remote site denies framing | Inspect developer tools for framing errors; confirm the origin responds under `https`. |
| Restrictive CSP | Check that `frame-src` includes the embedding source or is permissive enough during development. |
| Invalid coordinates | Out-of-range values can produce empty results or invalid bounds. |
| Hidden by visibility setting | Confirm `settings.showMap` is enabled so the dashboard mounts the component. |
| Incorrect container height | Ensure the parent card has non-zero dimensions; a zero-height container hides everything. |

**Symptom: Swiping past the map does nothing.**

- The invisible hit-box is covering the region while `interactive` is false. Confirm the overlay's `bg-transparent` class is present and the component is within the visible viewport.
- If the component is destroyed and remounted frequently, the flag resets each time. Stabilize the coordinate source so the component preserves state across updates.
- Touch translation issues sometimes appear in older Android WebViews; testing in Chrome DevTools device emulation helps distinguish OS behaviour from WebView differences.

**Symptom: The map looks washed out in light mode or too bright in dark mode.**

- The `dark:` filter chain is intended to harmonise with a dark surface. If the outer container does not carry the `dark` class, those filters will not apply. The root document receives `dark` from the application theme toggle, not from the map component itself.

**Symptom: Tapping the map enables panning but scrolling still fails.**

- Verify that "Done" returns `interactive` to its inactive state and that `onMouseLeave` clears it when the pointer exits the container. These are both necessary after manual activation.

**Section sources**
- [MapView.tsx:14-57](file://components/MapView.tsx#L14-L57)
- [App.tsx:73-74](file://App.tsx#L73-L74)
- [AndroidManifest.xml:37-44](file://android/app/src/main/AndroidManifest.xml#L37-L44)

## Conclusion
The Map feature delivers usable context without adding a mapping SDK. It composes a precise embed URL, protects page-scrolling with a deliberate pointer-event barrier, and adapts visually to dark themes through inherited Tailwind filters. Extending the feature toward Leaflet or another provider requires replacing the iframe strategy with an actual map instance at the same mount point, along with updated lifecycle and configuration handling. Most operational issues relate to framing permissions, content-security settings, or the touch-interaction state managed by `MapView`.

[No sources needed since this section summarizes without analyzing specific files]