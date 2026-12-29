# Technology Stack & Dependencies

<cite>
**Referenced Files in This Document**   
- [package.json](file://package.json)
- [vite.config.ts](file://vite.config.ts)
- [tsconfig.json](file://tsconfig.json)
- [capacitor.config.ts](file://capacitor.config.ts)
- [README.md](file://README.md)
</cite>

## Table of Contents
1. Introduction
2. Project Structure
3. Runtime, Build, Mobile Bridge & Dev Toolchain Stacks
4. Build & Configuration Wiring
5. State Model Without a Backend
6. Dependency Analysis
7. Node and JDK Compatibility Notes
8. Conclusion

## Introduction

Meteo is a React weather dashboard whose output becomes both a web application inside `dist/` and an Android app through Capacitor. The project deliberately avoids server-side dependencies: no Express, Next, Prisma, or runtime backend package appears in `package.json`. All observable state is either component state (including hooks) or browser local storage under the keys documented in the README. The mobile bridge adds only a native location provider to the same React bundle; it does not introduce a backend layer.

The technology stack therefore falls into four cooperating groups:

| Group | Responsibility |
|---|---|
| Runtime UI stack | Bundled React components, chart rendering, and native-capable icon components that ship to the user. |
| Build stack | Vite plugin chain, TypeScript type checking, and Tailwind CSS compilation. |
| Mobile bridge | Capacitor packages that connect the built web bundle to Android platform features such as GPS. |
| Development toolchain | Commands invoked by the scripts section, plus types for Vite configuration and TypeScript support. |

## Project Structure

```mermaid
graph TB
  A["package.json"] --> B["React Runtime Packages"]
  A --> C["Vite + TypeScript + Tailwind Dev Packages"]
  A --> D["@capacitor/* Runtime Packages"]
  E["vite.config.ts"] --> F["react() Plugin"]
  E --> G["tailwindcss() Plugin"]
  E --> H["Dev Server on Port 3000, host 0.0.0.0"]
  I["tsconfig.json"] --> J["strict Mode Enforcement"]
  K["capacitor.config.ts"] --> L["appId = com.meteo.app"]
  K --> M["appName = Meteo"]
  K --> N["webDir = dist"]
  O["index.html"] --> P["Built Web Bundle"]
  Q["Android Project"] --> P
```

This file layout matches the structure described in the repository's own layout section: React entry files, shared constants and units, service-layer API functions, typed interfaces, and components that render current conditions, forecasting charts, a map embed, settings persistence, and error handling. Capacitor wraps whatever `npm run build` places in `dist/`, so the mobile build consumes the same production artifacts as the website preview.

No source file under `android/` contains HTTP routing or a JavaScript runtime server; its role is bundling and packaging. That keeps the dependency graph small enough to document in one table while remaining precise about which packages leave Node versus reach the Android device.

**Section sources**
- [package.json:1-37](file://package.json#L1-L37)
- [README.md:78-95](file://README.md#L78-L95)

## Runtime, Build, Mobile Bridge & Dev Toolchain Stacks

The following table lists every dependency declared in `package.json`, explains its purpose, shows the version range stored there, and states whether npm installs it during normal `npm install` (runtime dependency) or only during development and build (dev dependency).

| Package | Purpose | Version Range | Category | Reason |
|---|---|---|---|---|
| `react` | React 19 DOM library used by all components and index entry points. | `^19.2.4` | Runtime dependency | Bundled with the user-facing application. |
| `react-dom` | ReactDOM client rendering target for web builds. | `^19.2.4` | Runtime dependency | Required at load time by the Vite-built entry bundle. |
| `recharts` | Chart components used for hourly and daily forecast visualizations. | `^3.7.0` | Runtime dependency | Imported by forecast charts and shipped to consumers. |
| `lucide-react` | Icon components consumed across the dashboard, weather cards, and settings panel. | `^0.563.0` | Runtime dependency | Resolved at runtime inside React components. |
| `@capacitor/core` | Shared runtime bridge between the web bundle and Capacitor plugins. | `^8.1.0` | Runtime dependency | Required on Android whenever geolocation or other plugins execute. |
| `@capacitor/android` | Android platform adapter for the Capacitor runtime. | `^8.1.0` | Runtime dependency | Part of the Android app shell produced by `cap sync android`. |
| `@capacitor/geolocation` | Native location access requested from the GPS permission flow. | `^8.2.7` | Runtime dependency | Used by the weather dashboard when the pin button requests device coordinates. |
| `vite` | Bundler, dev server, and production optimizer. | `^6.4.1` | Dev dependency | Only consumed by configuration files and build commands. |
| `@vitejs/plugin-react` | React JSX/TSX transform and refresh support in the Vite pipeline. | `^5.1.4` | Dev dependency | Installed to let `vite.config.ts` import its `react()` function. |
| `typescript` | TypeScript compiler invoked directly by `tsc --noEmit`. | `~5.8.2` | Dev dependency | Not included in production output; used only to validate `.tsx` and `.ts`. |
| `@types/react` | Type declarations matching the installed React 19 runtime. | `^19.3.4` | Dev dependency | Types disappear from generated JavaScript. |
| `@types/react-dom` | Declarations for the ReactDOM client target. | `^19.3.0` | Dev dependency | Types-only; not loaded by the browser or Android WebView. |
| `@types/node` | Node environment globals consumed by `vite.config.ts`. | `^22.14.0` | Dev dependency | Needed only when Node executes Vite configuration code. |
| `@capacitor/cli` | Capacitor command-line tools behind `cap sync` and `cap open`. | `^8.7.2` | Dev dependency | Invoked by npm scripts and never imported by application code. |
| `tailwindcss` | Tailwind CLI entry point referenced alongside the Vite integration. | `^4.3.5` | Dev dependency | Used at build time; no runtime equivalent. |
| `@tailwindcss/vite` | Tailwind v4 plugin consumed directly from `vite.config.ts`. | `^4.3.5` | Dev dependency | Runs during Vite processing, not in the running weather app. |
| `tw-animate-css` | Animation utility class names used together with Tailwind classes. | `^1.5.0` | Dev dependency | Classes are compiled into static stylesheets; no executable behavior remains in production. |

Two rows deserve special emphasis because they are easy to mislabel:

1. `@capacitor/core`, `@capacitor/android`, and `@capacitor/geolocation` are **runtime** dependencies even though Capacitor is commonly associated with setup workflows. The reason is simple: the bundled JavaScript imports the bridge at application runtime, and the Android package must be present for the plugin methods called by the weather dashboard to resolve.
2. `@capacitor/cli`, `vite`, `typescript`, `tailwindcss`, and `@tailwindcss/vite` are **development** dependencies because they are consumed by scripts and configuration rather than by shipped module graphs.

**Section sources**
- [package.json:8-33](file://package.json#L8-L33)

## Build & Configuration Wiring

### Vite plugin wiring and development server

`vite.config.ts` performs three responsibilities:

1. Imports `defineConfig` from `vite`.
2. Imports the React transform plugin from `@vitejs/plugin-react`.
3. Imports the Tailwind v4 plugin from `@tailwindcss/vite`.
4. Exports a default configuration object containing both the dev server block and the plugins array.

The `server.port` value is `3000`, so `npm run dev` listens at port 3000 rather than Vite’s previous default. The `server.host` value is the IPv4 wildcard `0.0.0.0`, which makes the host accessible from another machine instead of being restricted to the loopback interface. This matters for devices or emulators running on the same network that need to request the weather service without tunneling traffic through the host machine.

The plugins array registers `react()` first and then `tailwindcss()`. Vite processes incoming modules through this ordered chain, so JSX is transformed before Tailwind scans emitted markup and CSS for utility class usage. The `tailwindcss()` form comes from the `@tailwindcss/vite` package rather than the older third-party Vite plugin, which is why Tailwind itself and its Vite integration appear separately under `devDependencies`.

### TypeScript strictness and emit behavior

`tsconfig.json` selects modern ECMAScript and bundler-oriented module semantics:

| Compiler Option | Value | Effect |
|---|---|---|
| `target` | `ES2022` | Tells the TypeScript transpiler the lowest language level to preserve, while Vite performs actual transformation. |
| `module` | `ESNext` | Treats source modules as native-style ES modules. |
| `lib` | `ES2022`, `DOM`, `DOM.Iterable` | Declares that DOM APIs and iterables are available at compile time. |
| `skipLibCheck` | `true` | Skips typechecking declaration files supplied by node modules. |
| `types` | `node` | Enables Node global types for configuration and tooling files. |
| `moduleResolution` | `bundler` | Resolves module specifiers using rules suitable for bundlers rather than classic Node resolution. |
| `isolatedModules` | `true` | Requires each file to be independently compilatable, encouraging safe transforms. |
| `moduleDetection` | `force` | Forces module detection without relying on extensions. |
| `allowJs` | `true` | Allows `.js` input files to participate in the check. |
| `jsx` | `react-jsx` | Uses React’s automatic JSX runtime introduced in React 17 and still active in React 19. |
| `allowImportingTsExtensions` | `true` | Permits imports ending in `.ts` or `.tsx` without explicit filenames. |
| `noEmit` | `true` | Configures `tsc` to validate only, leaving emission entirely to Vite. |
| `strict` | `true` | Turns on full strict mode. |
| `noUnusedLocals` | `true` | Rejects variables declared but never read. |
| `noUnusedParameters` | `true` | Rejects parameters named but not referenced. |

The combination of `strict` with both unused-variable flags produces stricter-than-default type checking even though those two options do not duplicate anything inside `strict`. They remain explicit so that future readers cannot mistake them for accidental defaults, and they are enforced automatically by `npm run typecheck` and by the `build` script.

Note carefully that `tsconfig.json` sets `noEmit: true`. The repository therefore does not rely on `tsc` producing output files; instead `npm run build` runs `tsc --noEmit` first and then delegates artifact creation to `vite build`. Production modules and assets end up in `dist/`, exactly where `capacitor.config.ts` tells Capacitor to look.

### Capacitor web directory and application identity

`capacitor.config.ts` exports a typed Capacitor configuration containing three fields:

| Field | Value | Meaning |
|---|---|---|
| `appId` | `com.meteo.app` | Unique reverse-DNS identifier used by the native Android application and Play Store metadata. |
| `appName` | `Meteo` | Human-readable app name shown in system menus and launchers. |
| `webDir` | `dist` | Tells Capacitor to embed the folder created by `npm run build`. |

Because `webDir` points at `dist`, developers must run the Vite build before syncing with Android. The `android:sync` npm script enforces this ordering by invoking `npm run build` before calling `cap sync android`. `android:open` delegates to `cap open android` so the synced project can be edited inside Android Studio.

### Development lifecycle commands

| Script | Command | Intended Use |
|---|---|---|
| `dev` | `vite` | Starts the interactive development server configured in `vite.config.ts`. |
| `build` | `tsc --noEmit && vite build` | Verifies TypeScript first, then generates the static bundle. |
| `typecheck` | `tsc --noEmit` | Runs pure offline type validation without touching `dist/`. |
| `preview` | `vite preview` | Serves the previously generated `dist/` locally for final inspection. |
| `android:sync` | `npm run build && cap sync android` | Produces the bundle and copies it into the Capacitor Android project. |
| `android:open` | `cap open android` | Opens the native project for IDE editing and Gradle builds. |

The absence of any server-starting script confirms the intended architecture: `vite` is purely the developer tool, `vite preview` serves a static directory, and the deployed output is inert JavaScript, CSS, and HTML consumed by a browser or an Android WebView.

```mermaid
flowchart TD
  Start(["Developer runs a script"]) --> Choice{"Which action?"}
  Choice -->|"dev"| DevServer["Vite starts<br/>port 3000<br/>host 0.0.0.0"]
  Choice -->|"build"| TypeCheck["tsc --noEmit"]
  Choice -->|"preview"| Preview["Static files served from dist/"]
  Choice -->|"android:sync"| BuildBundle["vite build writes dist/"]
  BuildBundle --> Sync["cap sync android"]
  Choice -->|"android:open"| OpenStudio["cap open android"]
  DevServer --> AppLoad["Browser or device loads the bundle"]
  AppLoad --> State{"Where does data live?"}
  State -->|"Request result"| Component["Component state"]
  State -->|"Preference or last location"| LocalStorage["localStorage"]
  Component --> WebView["React in WebView"]
  LocalStorage --> WebView
  WebView --> CapBridge["Capacitor geolocation on Android"]
```

**Diagram sources**
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [package.json:5-15](file://package.json#L5-L15)

**Section sources**
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [package.json:5-15](file://package.json#L5-L15)

## State Model Without a Backend

The technology stack contains zero backend-related runtime dependencies. The README documents the runtime model explicitly as “component state + localStorage; no state library, no backend”, and `package.json` confirms the absence of servers, databases, ORMs, authentication middleware, or cache servers.

| Source | Lifetime | Persistence | Used By |
|---|---|---|---|
| Function-component hooks | Process lifetime until unmount | No | Search results, loading errors, active screen, selected coordinates. |
| `localStorage` key holding settings | Explicitly written and read | Yes | Dark mode, metric or imperial units, visible modules, and visible metrics. |
| `localStorage` key holding last location | Explicitly written and restored | Yes | Automatic resume after relaunch. |
| Weather API responses | In-memory until replaced by a newer fetch | No | Forecast strips and chart inputs. |

Open-Meteo endpoints are called directly from the service layer. There is no proxy, token store, session cookie, or application server to install, configure, or secure. Consequently:

- Adding a password manager, feature flag service, analytics endpoint, or caching layer would usually require introducing either a new runtime dependency or an internal backend.
- Keeping the dependency tree minimal means the current app must accept missing offline capability and per-view network failure.
- Local-storage-based preferences avoid a transport contract altogether but couple persisted field names to component logic.

The only non-web dependency is the geolocation bridge, and even that communicates with the Android operating system rather than a network server. It supplies coordinates to the already-existing search-and-fetch workflow.

```mermaid
flowchart LR
  Search["User enters place or taps GPS"] --> Request["services/weather.ts fetches Open-Meteo"]
  Request --> Response["JSON response arrives"]
  Response --> SetState["useState / setter updates component memory"]
  Render["Components re-render"] --> Dashboard["WeatherDashboard"]
  Dashboard --> Charts["Recharts hourly and daily visualization"]
  Settings["Settings panel"] --> SaveStore["Write meteo_settings to localStorage"]
  Restore["App launch"] --> LoadStore["Read meteo_last_location and settings"]
  LoadStore --> SetState
```

**Diagram sources**
- [package.json:16-24](file://package.json#L16-L24)
- [README.md:13-27](file://README.md#L13-L27)

**Section sources**
- [README.md:28-27](file://README.md#L28-L27)
- [package.json:16-24](file://package.json#L16-L24)

## Dependency Analysis

The dependency graph separates cleanly by execution context.

```mermaid
graph TB
  subgraph Runtime
    R1["react"]
    R2["react-dom"]
    R3["recharts"]
    R4["lucide-react"]
    R5["@capacitor/core"]
    R6["@capacitor/android"]
    R7["@capacitor/geolocation"]
  end

  subgraph DevBuild
    D1["vite"]
    D2["@vitejs/plugin-react"]
    D3["typescript"]
    D4["tailwindcss"]
    D5["@tailwindcss/vite"]
    D6["@capacitor/cli"]
    D7["@types/*"]
    D8["tw-animate-css"]
  end

  Config["vite.config.ts + tsconfig.json + capacitor.config.ts"] --> D1
  Config --> D2
  Config --> D4
  Config --> D5
  Config --> D3
  Config --> D6

  R3 --> R1
  R4 --> R1
  R5 --> R1
  R6 --> R5
  R7 --> R5

  App["Application Bundle"] --> R1
  App --> R2
  App --> R3
  App --> R4
  App --> R5
  App --> R7
  App -.-> R6
```

Key observations:

- **Runtime coupling.** Recharts and lucide-react depend only on React. Capacitor packages form their own small vertical slice that connects the web bundle to Android. Nothing in the runtime subset depends on `vite`, `typescript`, or Tailwind.
- **Build-only surface.** `@tailwindcss/vite`, `@vitejs/plugin-react`, `typescript`, and `@capacitor/cli` are resolved only while Node executes build tooling. Their presence in the lockfile does not imply browser or Android inclusion.
- **Type packages belong outside production.** `@types/*` exist to make the source-tree editor experience and `tsc` check meaningful; they have no corresponding runtime behavior.
- **Single external runtime server.** Open-Meteo is the only remote service reached at runtime, and it is requested directly rather than through a project-owned backend.

There are no circular references across the public dependency categories, and the runtime surface is intentionally small because the application is assembled into plain JavaScript and CSS.

**Section sources**
- [package.json:16-33](file://package.json#L16-L33)

## Node and JDK Compatibility Notes

The repository stores compatible versions of toolchain dependencies, but several are pinned only loosely, so upgrading beyond the tested region can fail differently depending on which step you invoke first.

| Component | Current Behavior | Upgrade Risk | Mitigation |
|---|---|---|---|
| Node.js | Vite 6.4 and React 19 expect a modern Active LTS or Maintenance LTS release from the current major cycle. | Very old releases may reject ESM syntax or `import.meta`; extremely recent releases may introduce changes to `fs`, `child_process`, or Vite internals. | Keep the exact Node version used by the maintainer, then verify `npm ci` before attempting `npm run build`. |
| Vite 6 | Consumed by `vite.config.ts` and npm scripts. | Upgrading past `^6.4.1` can change plugin order semantics or server behavior. | Pin your working environment after a successful build if a newer minor unexpectedly alters dev-server behavior. |
| TypeScript 5.8 | Enforced by `tsconfig.json` strictness and `--noEmit`. | Upgrading without updating `@types/react` or related packages may raise false failures. | Run `npm run typecheck` immediately after any `npm ci` refresh. |
| Tailwind v4 via `@tailwindcss/vite` | Compiled exclusively at build time. | New major Tailwind often changes class normalization and plugin contracts. | Verify `npm run build` succeeds; failing tailwind output usually indicates a plugin-version mismatch. |
| Capacitor 8 | Android build lives under `android/` with its own Gradle tooling. | The `@capacitor/cli` major version should match the native Gradle configuration. | Do not bump `@capacitor/cli` independently of the `@capacitor/*` family unless Gradle also fails. |
| JDK | Gradle and the Android toolchain compile Java and Kotlin sources. | `gradle.properties` or embedded Gradle distributions frequently require a specific JDK major version. | If `./gradlew assembleDebug` reports an incompatible JVM, install the JDK version recommended by Gradle rather than guessing. |
| Android SDK | Used by Gradle when building APKs or AARs. | Missing platform targets produce SDK-level errors unrelated to Node. | Resolve SDK issues through the Android Studio SDK Manager before changing project dependencies. |

Practical guidance after cloning or switching machines:

1. Install the Node version compatible with Vite 6.
2. Run `npm ci` so `package-lock.json` locks the transitive graph.
3. Run `npm run typecheck` to catch TypeScript problems before touching native code.
4. Run `npm run build` to generate `dist/` with Tailwind and React processed correctly.
5. Run `npm run android:sync` only after step 4, since the script depends on `dist/`.
6. If the Gradle wrapper requires a different JDK, fix the JDK installation rather than bypassing the requirement.

Upgrading more than one tool at a time—Node, Vite, Tailwind, Capacitor, TypeScript, Gradle, and JDK—is the most likely cause of confusing failures. The repository has no continuous integration to validate such upgrades, so keep each upgrade isolated and confirm `npm run typecheck`, `npm run build`, and `npm run preview` before touching the Android build.

**Section sources**
- [package.json:8-33](file://package.json#L8-L33)
- [README.md:52-105](file://README.md#L52-L105)

## Conclusion

Meteo’s technology stack is deliberately small and separated by execution context:

- Runtime dependencies deliver React 19.2, ReactDOM, Recharts 3.7, Lucide icons, and the Capacitor Android bridge.
- Development dependencies provide Vite 6.4, the React and Tailwind Vite plugins, TypeScript 5.8 with strict mode, type declarations, the Capacitor CLI, and animation utilities.
- Configuration files are narrow and focused: `vite.config.ts` wires the two plugins and configures the development listener, `tsconfig.json` enforces strict type-checking without emitting artifacts, and `capacitor.config.ts` declares the native application identity plus the `dist/` web directory.
- State exists only in component memory and `localStorage`; there is no server, database, or state-management library.

The principal compatibility maintenance task is keeping Node, Vite, Tailwind, TypeScript, Capacitor, and the Android Gradle toolchain synchronized manually. Because there is no CI, each upgrade path should be validated against `npm run typecheck`, `npm run build`, `npm run preview`, and finally the Android sync and open steps.