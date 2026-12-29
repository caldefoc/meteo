# Build, Release & Deployment

<cite>
**Referenced Files in This Document**   
- [package.json](file://package.json)
- [vite.config.ts](file://vite.config.ts)
- [capacitor.config.ts](file://capacitor.config.ts)
- [tsconfig.json](file://tsconfig.json)
- [android/app/build.gradle](file://android/app/build.gradle)
- [android/variables.gradle](file://android/variables.gradle)
- [android/gradle.properties](file://android/gradle.properties)
- [android/app/src/main/AndroidManifest.xml](file://android/app/src/main/AndroidManifest.xml)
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
This document describes the Meteo build pipeline: development with Vite, TypeScript checking, production bundle creation, local previewing, Android integration, and release signing. It explains how npm scripts orchestrate Vite and Capacitor, where output artifacts appear, and which configuration controls Android signing and Play Store publication.

Meteo is a React application packaged for Android through Capacitor. The frontend is built by Vite into `dist/`, then synchronized into the Android project so Gradle can produce APK or AAB outputs. Only Android platform native behavior required by this app is provided by Capacitor itself; there is no additional backend service dependency inside the repository.

## Project Structure
The build pipeline spans two layers:

- Web layer: TypeScript, Vite, Tailwind, and React. `vite.config.ts` configures the dev server and plugins; `capacitor.config.ts` maps the web output directory to the Capacitor Android web assets.
- Android layer: Gradle compiles the app, copies `dist/` into `android/app/src/main/assets/www`, and signs releases when a keystore configuration file exists.

```mermaid
flowchart LR
  Dev["npm run dev"] --> ViteDev["Vite Dev Server<br/>vite.config.ts"]
  Type["npm run typecheck"] --> TSC["TypeScript<br/>noEmit types check"]
  Build["npm run build"] --> TSC
  Build --> ViteBuild["vite build -> dist/"]
  Preview["npm run preview"] --> Static["Serve dist/ locally"]
  Sync["npm run android:sync"] --> Build
  Sync --> CapSync["cap sync android<br/>copy dist/ → assets/www"]
  Open["npm run android:open"] --> Studio["cap open android"]
  Gradle["cd android && ./gradlew assembleDebug"] --> DebugAPK["Debug APK"]
  GradleRel["./gradlew assembleRelease<br/>bundleRelease"] --> SignCheck{"keystore.properties present?"}
  SignCheck -->|Yes| Signed["Signed release bundle/APK"]
  SignCheck -->|No| Unsigned["Unsigned release artifacts"]
  ViteBuild --> CapSync
  CapSync --> Gradle
  CapSync --> GradleRel
```

**Diagram sources**
- [package.json:1-37](file://package.json#L1-L37)
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)

**Section sources**
- [package.json:1-37](file://package.json#L1-L37)
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)
- [android/variables.gradle:1-16](file://android/variables.gradle#L1-L16)
- [android/gradle.properties:1-22](file://android/gradle.properties#L1-L22)
- [android/app/src/main/AndroidManifest.xml:1-44](file://android/app/src/main/AndroidManifest.xml#L1-L44)

## Core Components
- Development server: `dev` runs Vite directly at port 3000 over all hosts.
- Type checking: `typecheck` executes `tsc --noEmit` using strict settings from `tsconfig.json`.
- Production build: `build` first runs type checking and then `vite build`. Output lands in `dist/`, which Capacitor reads next.
- Local preview: `preview` serves the compiled `dist/` bundle as static files.
- Android sync: `android:sync` builds the web app and invokes `cap sync android`. Capacitor copies `dist/` into the Android assets and regenerates plugin code for Capacitor packages such as `@capacitor/geolocation`.
- Android IDE opening: `android:open` delegates to `cap open android`.
- Direct Gradle builds: `cd android && ./gradlew assembleDebug` builds an installable debug APK; release targets require signing.

Key behavior comes from `capacitor.config.ts`, which sets `webDir` to `dist`, and from `android/app/build.gradle`, which optionally applies release signing from `android/keystore.properties`.

**Section sources**
- [package.json:1-37](file://package.json#L1-L37)
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)

## Architecture Overview
The following diagram shows the flow from source code to installable Android outputs.

```mermaid
graph TB
  Source["Source Code<br/>React, TypeScript, Tailwind"] --> TypeCheck["Type Check<br/>tsc --noEmit"]
  TypeCheck --> Vite["Vite Bundling"]
  Vite --> Dist["Production Bundle<br/>dist/"]
  Dist --> Capacitor["Capacitor Sync<br/>cap sync android"]
  Capacitor --> Assets["Web Assets<br/>assets/www"]
  Capacitor --> Plugins["Native Plugin Stubs<br/>e.g., @capacitor/geolocation"]
  Assets --> Gradle["Gradle Build"]
  Plugins --> Gradle
  Gradle --> Debug["Debug Build<br/>assembleDebug"]
  Gradle --> ReleaseConfig{"Release Configured?"}
  ReleaseConfig -->|"Keystore present"| Release["Release Bundle/APK<br/>signed"]
  ReleaseConfig -->|"No keystore"| Unsigned["Release artifacts<br/>unsigned"]
```

**Diagram sources**
- [package.json:1-37](file://package.json#L1-L37)
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)

## Detailed Component Analysis

### Development Cycle
Run `npm run dev` to start the Vite development server configured at port 3000 with host `0.0.0.0`. Vite applies React and Tailwind plugins. No bundling occurs for deployment yet.

Use `npm run typecheck` to validate types without emitting JavaScript. The compiler options in `tsconfig.json` use strict mode, isolated modules, ESNext modules, and a bundler resolution strategy. Failures stop the build pipeline whenever later steps depend on successful type checking.

Use `npm run build` to enforce type safety and create the production bundle under `dist/`. Because the script chains type checking before Vite, any type error prevents the artifact from being generated.

The production bundle is suitable for static hosting because it contains prebuilt assets only; no runtime Node dependencies are required beyond what Android provides.

**Section sources**
- [package.json:1-37](file://package.json#L1-L37)
- [tsconfig.json:1-25](file://tsconfig.json#L1-L25)
- [vite.config.ts:1-11](file://vite.config.ts#L1-L11)

### Android Synchronization
`npm run android:sync` performs a full type-checked build first and then synchronizes the result into the Android project. During synchronization, Capacitor:

- Copies the `dist/` contents into `android/app/src/main/assets/www`.
- Regenerates native plugin integrations for installed Capacitor packages, including geolocation.
- Reads `appId`, `appName`, and `webDir` from `capacitor.config.ts`.

After synchronization, open the generated Android project with `npm run android:open`, which delegates to `cap open android`. Alternatively, build directly from the Gradle wrapper:

- `cd android && ./gradlew assembleDebug` builds a debug APK suitable for installation on a device or emulator.
- Release commands require signing configuration; otherwise, Gradle produces unsigned artifacts.

```mermaid
sequenceDiagram
    participant Dev as "Developer"
    participant NPM as "npm scripts"
    participant Vite as "Vite"
    participant TS as "TypeScript Checker"
    participant Cap as "Capacitor CLI"
    participant FS as "Filesystem"
    participant Gradle as "Gradle"

    Dev->>NPM: Run "npm run android:sync"
    NPM->>TS: tsc --noEmit
    TS-->>NPM: Types OK
    NPM->>Vite: vite build
    Vite-->>FS: Write dist/
    NPM->>Cap: cap sync android
    Cap->>FS: Copy dist/ → android/app/src/main/assets/www
    Cap->>FS: Generate plugin code for geolocation
    Cap-->>NPM: Sync complete
    Dev->>Gradle: Build debug or release
    Gradle-->>Dev: Artifact paths
```

**Diagram sources**
- [package.json:1-37](file://package.json#L1-L37)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)

**Section sources**
- [package.json:1-37](file://package.json#L1-L37)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)

### Production Preview
`npm run preview` serves the existing `dist/` directory locally. This is useful for verifying the exact production bundle without starting the development server. Do not confuse preview with build; preview never rebuilds the bundle.

**Section sources**
- [package.json:1-37](file://package.json#L1-L37)

### Android Build Pipeline
Gradle defines namespace, minimum SDK 24, and current compile/target SDK values from `android/variables.gradle`. Application metadata includes package name `com.meteo.app`, version `1.0`, and version code `1`. Manifest declares launcher activity, internet access, and coarse/fine location permissions.

The release signing block is conditional: if `android/keystore.properties` exists, Gradle loads `storeFile`, `storePassword`, `keyAlias`, and `keyPassword`, and assigns the resulting signing configuration to the release build type. When the file is absent, `signingConfig` becomes `null`, so Gradle still emits release outputs but leaves them unsigned.

```mermaid
flowchart TD
  StartGradle["Start Gradle Release Tasks"] --> ReadKeystore{"Read keystore.properties?"}
  ReadKeystore -->|Found| Load["Load storePassword, keyPassword,<br/>keyAlias, storeFile"]
  ReadKeystore -->|Missing| SkipSign["Signing config left null"]
  Load --> Pack["Package Release Bundle/APK"]
  SkipSign --> Pack
  Pack --> SignApply{"Has release signing config?"}
  SignApply -->|Yes| Signed["Outputs signed"]
  SignApply -->|No| Unsigned["Outputs unsigned"]
```

**Diagram sources**
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)
- [android/variables.gradle:1-16](file://android/variables.gradle#L1-L16)

**Section sources**
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)
- [android/variables.gradle:1-16](file://android/variables.gradle#L1-L16)
- [android/gradle.properties:1-22](file://android/gradle.properties#L1-L22)
- [android/app/src/main/AndroidManifest.xml:1-44](file://android/app/src/main/AndroidManifest.xml#L1-L44)

### Signing Configuration and Keystore Management
Create a keystore file outside the repository and keep it in secure long-term storage. Then add a corresponding `android/keystore.properties` file beside the Gradle root so that `android/app/build.gradle` can resolve `storeFile`.

Required properties:
- `storePassword`: password protecting the keystore file.
- `keyPassword`: password protecting the key inside the keystore.
- `keyAlias`: alias identifying the key used to sign releases.
- `storeFile`: path to the keystore relative to the Gradle root.

Generate a new keystore with a command similar to `keytool -genkeypair`, then place both files securely. After adding the properties, Gradle will sign release builds instead of producing unsigned artifacts.

Retention warnings:
- Back up the keystore file and its passwords permanently.
- Losing the keystore or changing `keyAlias`, passwords, or keystore contents breaks the ability to publish updates to the same app identity on Google Play Store.
- Never commit the keystore or its secrets into version control.

```mermaid
flowchart LR
  SecureKS["Secure Keystore File"] --> Props["android/keystore.properties"]
  Props --> Build["Gradle Release Build"]
  Build --> Signed["Signed Release Artifacts"]
  MissingProps["Missing keystore.properties"] --> Unsigned["Unsigned Release Artifacts"]
```

**Diagram sources**
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)

**Section sources**
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)

### Publishing Outputs and Play Store Considerations
The relevant Gradle targets produce these artifacts:

| Target | Primary Output Path(s) | Purpose |
|---|---:|---|
| `assembleDebug` | `android/app/build/outputs/apk/debug/...apk` | Installable debug build for testing and ad-hoc distribution. |
| `assembleRelease` | `android/app/build/outputs/apk/release/app-release.apk` when configured; otherwise unsigned release APK | Sideloading or private distribution. Without `keystore.properties`, the release build cannot be signed and will produce unsigned output. |
| `bundleRelease` | `android/app/build/outputs/bundle/release/app-release.aab` | Uploadable Android App Bundle for Google Play Store when properly signed. |

Application identifiers currently use:

- Package ID: `com.meteo.app`
- Android namespace: `com.meteo.app`
- Android label and resource placeholders exist, but app icon resources live under `android/app/src/main/res/`, with launchers referencing mipmap resources.

Publishing checklist:
- Confirm release artifacts are signed with the retained keystore before uploading.
- Decide whether to upload the signed AAB to Play Store and/or distribute the signed APK directly.
- Add Play Store listing metadata, screenshots, description, privacy policy link, and content rating.
- Keep `applicationId`, version codes, and signing identity consistent across updates. A change to `applicationId` creates a different app identity.

Note about deployment flexibility: the web app itself is static after `vite build`, so the produced bundle can be hosted on any static site host. The only Android-side requirement visible here is Capacitor providing the bridge to Android APIs. Geolocation permissions are declared, but actual location behavior depends on runtime permission handling.

**Section sources**
- [package.json:1-37](file://package.json#L1-L37)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)
- [android/app/src/main/AndroidManifest.xml:1-44](file://android/app/src/main/AndroidManifest.xml#L1-L44)

## Dependency Analysis
Build orchestration flows from npm into TypeScript, Vite, Capacitor, and Gradle.

```mermaid
graph TB
  Scripts["package.json scripts"] --> TSC["tsc --noEmit"]
  Scripts --> ViteCmd["vite"]
  Scripts --> ViteBuildCmd["vite build"]
  Scripts --> CapCmd["cap sync android / cap open android"]
  CapCmd --> CapConf["capacitor.config.ts"]
  CapCmd --> AndroidAssets["android/app/src/main/assets/www"]
  AndroidAssets --> GradleApp["android/app/build.gradle"]
  GradleApp --> Variables["android/variables.gradle"]
  GradleApp --> Manifest["AndroidManifest.xml"]
```

**Diagram sources**
- [package.json:1-37](file://package.json#L1-L37)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)
- [android/variables.gradle:1-16](file://android/variables.gradle#L1-L16)
- [android/app/src/main/AndroidManifest.xml:1-44](file://android/app/src/main/AndroidManifest.xml#L1-L44)

## Performance Considerations
- Prefer incremental type checking and Vite caching during development rather than repeated full clean builds.
- Disable minification carefully. The current release type disables minification, which increases artifact size compared to a fully optimized release profile.
- Enable ProGuard or R8 rules intentionally. A global rule file is referenced, but the release type currently does not enable minification.
- Avoid rebuilding `dist/` repeatedly; rely on `npm run preview` to inspect the existing production bundle.
- For larger apps, configure Gradle daemon options explicitly. The project already sets a JVM heap size in `android/gradle.properties`.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

| Symptom | Likely Cause | Resolution |
|---|---|---|
| Type errors stop every build | `build` runs `tsc --noEmit` first. | Fix failing TypeScript files before building. |
| `cap sync android` fails | Invalid or missing Capacitor configuration. | Verify `capacitor.config.ts` points at `dist`. |
| Assets missing on device | Capacitor did not copy `dist/` before Android build. | Run `npm run android:sync` again, then build. |
| Geolocation code missing in Android project | Native stubs not regenerated. | Re-run `cap sync android` after installing `@capacitor/geolocation`. |
| Release artifact cannot be installed on device | Release was built without `keystore.properties`. | Add correctly configured `android/keystore.properties` and rebuild. |
| Cannot update app on Play Store | New signing key or changed `applicationId`. | Use the original keystore and maintain a constant package ID. |
| Preview shows outdated UI | Preview serves a cached `dist/`. | Rebuild with `npm run build`, then re-run preview. |
| Gradle slow or out of memory | JVM arguments too small for your machine. | Adjust `org.gradle.jvmargs` in `android/gradle.properties`. |

Important release warning: without `keystore.properties`, `assembleRelease` and `bundleRelease` succeed but produce unsigned artifacts. Google Play Store requires signed bundles with stable credentials, and sideloaded APks must remain signed with the same identity to be upgraded.

**Section sources**
- [package.json:1-37](file://package.json#L1-L37)
- [capacitor.config.ts:1-9](file://capacitor.config.ts#L1-L9)
- [android/app/build.gradle:1-74](file://android/app/build.gradle#L1-L74)
- [android/gradle.properties:1-22](file://android/gradle.properties#L1-L22)

## Conclusion
Meteo’s pipeline cleanly separates type checking, Vite bundling, Capacitor synchronization, and Android compilation. For development, prefer `npm run dev` and `npm run typecheck`. For deployment, run `npm run build`, synchronize into Android with `npm run android:sync`, and use Gradle to produce debug or release artifacts. Always generate and retain a keystore, provide `android/keystore.properties` with the four required values, and sign release builds before shipping to users or the Play Store. Treat the keystore as the most valuable credential: lose it, and you cannot publish future updates to the same package identity.

[No sources needed since this section summarizes without analyzing specific files]