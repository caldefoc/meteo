# Unit Conversion & Formatting

<cite>
**Referenced Files in This Document **
- [units.ts](file://units.ts)
- [types.ts](file://types.ts)
- [WeatherDashboard.tsx](file://components/WeatherDashboard.tsx)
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

This document explains the unit conversion and formatting layer responsible for presenting temperature, wind, precipitation, and snow depth values to end users. The core logic lives in `units.ts`, which provides:

- A shared conversion helper that performs multiplication-factor conversions with an optional additive offset.
- Four exported formatters for temperatures, winds, rainfall/precipitation, and snow depth.
- A symbol resolver that returns metric units such as degrees Celsius and kilometers per hour, or imperial units such as degrees Fahrenheit and miles per hour.

The consumer is a React dashboard component that calls these functions repeatedly inside reactive computations. Because each formatter has no side effects, it can be called freely during render and memoization without unexpected mutations or network access.

**Section sources**
- [units.ts:1-27](file://units.ts#L1-L27)
- [types.ts:70-84](file://types.ts#L70-L84)
- [WeatherDashboard.tsx:1-15](file://components/WeatherDashboard.tsx#L1-L15)

## Project Structure

The documentation concern is small but central to the user-facing output:

| File | Responsibility |
|---|---|
| `units.ts` | Defines unit symbols, applies conversion factors and offsets, rounds numeric values, and exports the four formatters. |
| `types.ts` | Declares `AppSettings`, including the constrained `'metric' | 'imperial'` units type used by every formatter. |
| `WeatherDashboard.tsx` | Imports the format functions and labels, computes display values, renders numbers, and attaches unit labels from `unitLabels`. |

```mermaid
graph TB
  Units["units.ts<br/>formatters + unitLabels"]
  Types["types.ts<br/>UnitSystem type"]
  Dashboard["WeatherDashboard.tsx<br/>reactive computations"]
  Chart["Recharts AreaChart<br/>uses formatted temperature values"]

  Dashboard --> Units
  Units --> Types
  Dashboard --> Chart
  Units -.-> "returns plain number"
```

**Diagram sources **
- [units.ts:1-27](file://units.ts#L1-L27)
- [types.ts:70-84](file://types.ts#L70-L84)
- [WeatherDashboard.tsx:1-15](file://components/WeatherDashboard.tsx#L1-L15)

**Section sources**
- [units.ts:1-27](file://units.ts#L1-L27)
- [types.ts:70-84](file://types.ts#L70-L84)
- [WeatherDashboard.tsx:1-15](file://components/WeatherDashboard.tsx#L1-L15)

## Core Components

### Shared conversion behavior

The module contains an internal conversion helper that combines three behaviors:

1. Unit-system selection.
2. Multiplicative scaling.
3. Optional additive offset followed by rounding to one decimal place.

For metric input, the helper multiplies the input by the factor and adds the offset before rounding. For imperial input, it treats the incoming value as already imperial and returns it rounded to one decimal place instead of converting again. This design keeps `formatWind(kmh, 'metric')` as the natural entry point for kilometer-per-hour values, while metric consumers do not apply an unintended second conversion.

| Aspect | Metric system | Imperial system |
|---|---|---|
| Temperature entry value | Degrees Celsius | Degrees Celsius |
| Wind entry value | Kilometers per hour | Kilometers per hour |
| Precipitation entry value | Millimeters | Millimeters |
| Snow depth entry value | Meters | Meters |
| Rounding strategy | One decimal place for converted outputs | Rounded directly when no explicit conversion is applied |

The shared rounding helper rounds to one tenth using a multiply-and-divide approach rather than string truncation. This avoids floating-point concatenation artifacts before final presentation.

**Section sources**
- [units.ts:1-27](file://units.ts#L1-L27)

### Unit label resolution

The `unitLabels` function receives a validated `UnitSystem` value and returns a symbol object with `temp`, `wind`, `precip`, and `snow` properties. The mapping distinguishes:

| Unit field | Metric symbol | Imperial symbol |
|---|---:|---:|
| Temperature | °C | °F |
| Wind | km/h | mph |
| Precipitation | mm | in |
| Snow depth | cm | in |

Because `UnitSystem` is derived directly from `AppSettings['units']`, widening the accepted type forces TypeScript to require a complete label table. Any new unit option must be added to both branches; otherwise, code referencing `LABELS[units]` fails at compile time instead of producing a `undefined` runtime lookup.

**Section sources**
- [units.ts:1-15](file://units.ts#L1-L15)
- [types.ts:70-84](file://types.ts#L70-L84)

## Architecture Overview

Formatters are pure functions. The dashboard supplies:

- A raw meteorological value.
- The current unit setting.
- A separate label object created once per settings scope.

The formatters return a rounded number. Consumers typically concatenate that number with a symbol from `unitLabels`. In chart configurations, formatted numeric values become data keys, while the same unit labels drive axis and tooltip appearance.

```mermaid
sequenceDiagram
  participant Settings as "AppSettings"
  participant Dashboard as "WeatherDashboard.tsx"
  participant Labels as "unitLabels(units)"
  participant Formatter as "formatTemp / formatWind / formatPrecip / formatSnowDepth"
  participant Helper as "convert helper + round1"
  participant View as "React JSX / Recharts"

  Settings-->>Dashboard: "units = 'metric' | 'imperial'"
  Dashboard->>Labels: "resolve symbols"
  Labels-->>Dashboard: "{ temp, wind, precip, snow }"
  Dashboard->>Formatter: "raw value, units"
  Formatter->>Helper: "apply factor and optional offset"
  Helper-->>Formatter: "rounded number"
  Formatter-->>Dashboard: "formatted number"
  Dashboard-->>View: "value + u.unit"
```

**Diagram sources **
- [units.ts:1-27](file://units.ts#L1-L27)
- [WeatherDashboard.tsx:1-15](file://components/WeatherDashboard.tsx#L1-L15)

## Detailed Component Analysis

### `convert(value, units, factor, offset)`

Although not exported, this helper is the arithmetic center of the temperature and wind formatters. Its responsibilities are:

- Choose whether to perform conversion based on `units`.
- Apply `factor` multiplicatively.
- Apply `offset` additively only when present.
- Round the result to one decimal place.

Temperature conversion uses the standard Celsius-to-Fahrenheit scale with a factor of 9 divided by 5 and an offset of 32. Wind conversion uses a kilometers-per-hour-to-miles-per-hour factor.

```mermaid
flowchart TD
  Start(["convert(value, units, factor, offset)"]) --> CheckUnits{"Is units equal<br/>to 'imperial'?"}
  CheckUnits -->|"Yes"| RoundImperial["Return round1(value)"]
  CheckUnits -->|"No"| Scale["Compute value * factor + offset"]
  Scale --> RoundMetric["Round to one decimal place"]
  RoundMetric --> Result(["Formatted number"])
  RoundImperial --> Result
```

**Diagram sources **
- [units.ts:11-20](file://units.ts#L11-L20)

| Parameter | Type | Meaning | Typical value |
|---|---|---|---|
| `value` | number | Original measurement in the documented entry units | Celsius, km/h, or meters |
| `units` | `'metric' \| 'imperial'` | Selected unit system from `AppSettings.units` | `'metric'` or `'imperial'` |
| `factor` | number | Multiplication ratio between source and target scales | Example: `9/5` for temperature |
| `offset` | number | Optional additive adjustment | Example: `32` for Fahrenheit |

**Section sources**
- [units.ts:11-20](file://units.ts#L11-L20)

### `formatTemp(celsius, units)`

**Parameters**

| Name | Description |
|---|---|
| `celsius` | Current temperature value in degrees Celsius. |
| `units` | Unit system selector carried from `AppSettings.units`. |

**Returns**

A rounded number expressed in the selected unit. Metric remains numerically unchanged apart from rounding; imperial converts through the Celsius-to-Fahrenheit formula.

**Rounding strategy**

The converter rounds to one decimal place. The caller may then round further before display. For example, the dashboard rounds temperature values to whole degrees for prominent headings while retaining one-decimal precision elsewhere.

**Section sources**
- [units.ts:22-24](file://units.ts#L22-L24)
- [WeatherDashboard.tsx:130-140](file://components/WeatherDashboard.tsx#L130-L140)
- [WeatherDashboard.tsx:210-230](file://components/WeatherDashboard.tsx#L210-L230)

### `formatWind(kmh, units)`

**Parameters**

| Name | Description |
|---|---|
| `kmh` | Wind speed in kilometers per hour. |
| `units` | Unit system selector from `AppSettings.units`. |

**Returns**

A rounded number in kilometers per hour under metric settings or miles per hour under imperial settings.

**Rounding strategy**

The shared helper applies the kilometers-per-hour factor and rounds to one decimal place.

**Usage pattern**

Wind appears in current-speed cards and technical rows for multiple heights and gusts. All wind values share the `u.wind` label returned by `unitLabels`.

**Section sources**
- [units.ts:26-28](file://units.ts#L26-L28)
- [WeatherDashboard.tsx:250-265](file://components/WeatherDashboard.tsx#L250-L265)
- [WeatherDashboard.tsx:300-315](file://components/WeatherDashboard.tsx#L300-L315)

### `formatPrecip(mm, units)`

**Parameters**

| Name | Description |
|---|---|
| `mm` | Precipitation amount in millimeters. |
| `units` | Unit system selector from `AppSettings.units`. |

**Returns**

A rounded number in millimeters or inches.

**Precision difference**

Precipitation and related fields use finer numeric precision because rainfall measurements are typically small and visually meaningful below one millimeter. Under imperial settings, the code multiplies by 100 after dividing by 25.4 and divides by 100 before returning. This produces two-decimal-place inches rather than a single-tenth value. Under metric settings, the value is rounded to one tenth of a millimeter.

The reason for higher precision is perceptual: a change from 0.4 mm to 0.6 mm is more visible to a reader than a coarse tenth of an inch could represent for tiny amounts. Conversely, other numerical fields in this layer default to a single decimal place, balancing readability against false precision.

**Related fields**

This formatter also supports evapotranspiration, where a length-equivalent unit is displayed alongside the precipitation label.

**Section sources**
- [units.ts:30-32](file://units.ts#L30-L32)
- [WeatherDashboard.tsx:325-340](file://components/WeatherDashboard.tsx#L325-L340)

### `formatSnowDepth(meters, units)`

**Parameters**

| Name | Description |
|---|---|
| `meters` | Snow depth in meters. |
| `units` | Unit system selector from `AppSettings.units`. |

**Returns**

A rounded number in centimeters or inches. Unlike most formatters, its metric path multiplies meters by 100 and rounds to one decimal place, so callers should not pass centimeters. The imperial path converts meters to inches through the meter-to-inch factor.

**Rounding strategy**

Both paths round to one decimal place. The caller composes the value with `u.snow`, which resolves to centimeters or inches.

**Section sources**
- [units.ts:34-36](file://units.ts#L34-L36)
- [WeatherDashboard.tsx:335-345](file://components/WeatherDashboard.tsx#L335-L345)

### Symbol resolution through `unitLabels(units)`

| Input | Returned shape | Example usage |
|---|---|---|
| `'metric'` | `{ temp: '°C', wind: 'km/h', precip: 'mm', snow: 'cm' }` | Display °C next to temperature rows. |
| `'imperial'` | `{ temp: '°F', wind: 'mph', precip: 'in', snow: 'in' }` | Display mph and inches next to their rows. |

The dashboard obtains the label object once per render scope and passes individual unit strings into each metric box. This separates data formatting from text composition and reduces repetitive label logic.

**Section sources**
- [units.ts:6-13](file://units.ts#L6-L13)
- [WeatherDashboard.tsx:115-125](file://components/WeatherDashboard.tsx#L115-L125)
- [WeatherDashboard.tsx:240-265](file://components/WeatherDashboard.tsx#L240-L265)

## Dependency Analysis

```mermaid
graph LR
  AppSettings["AppSettings.units<br/>types.ts"]
  LabelTable["LABELS object<br/>units.ts"]
  UnitLabels["unitLabels()<br/>units.ts"]
  Convert["convert()<br/>units.ts"]
  FormatTemp["formatTemp()<br/>units.ts"]
  FormatWind["formatWind()<br/>units.ts"]
  FormatPrecip["formatPrecip()<br/>units.ts"]
  FormatSnow["formatSnowDepth()<br/>units.ts"]
  Dashboard["WeatherDashboard.tsx"]

  AppSettings --> UnitLabels
  LabelTable --> UnitLabels
  Convert --> FormatTemp
  Convert --> FormatWind
  UnitLabels --> Dashboard
  FormatTemp --> Dashboard
  FormatWind --> Dashboard
  FormatPrecip --> Dashboard
  FormatSnow --> Dashboard
```

**Diagram sources **
- [units.ts:1-27](file://units.ts#L1-L27)
- [types.ts:70-84](file://types.ts#L70-L84)
- [WeatherDashboard.tsx:1-15](file://components/WeatherDashboard.tsx#L1-L15)

The dependency chain is intentionally shallow. Formatters depend only on `UnitSystem` and arithmetic. The dashboard depends on all formatters and on label resolution. There is no circular import between the formatting module and the React component.

**Section sources**
- [units.ts:1-27](file://units.ts#L1-L27)
- [WeatherDashboard.tsx:1-15](file://components/WeatherDashboard.tsx#L1-L15)

## Performance Considerations

Each formatter is a simple numeric transformation:

- Constant-time arithmetic operations.
- Local rounding.
- No I/O.
- No state mutation.
- No allocation beyond primitive numbers.

Because functions are pure, they can be safely invoked many times during rendering, including inside mapped charts and detailed rows. Memoized selections in the dashboard keep repeated computations predictable. Calling a formatter twice with identical inputs produces the same output and does not accumulate state.

For large hourly arrays, the most efficient pattern is to compute converted values once per series segment, then reuse them across UI components. The existing dashboard already computes daily and hourly objects through memoization and maps transformed values within those scopes.

| Concern | Current behavior | Recommended practice |
|---|---|---|
| Recalculation during render | Safe because functions are pure | Keep formatters free of side effects |
| Floating-point display | Rounds before return | Avoid intermediate rounding unless required by UX |
| String generation | Performed outside pure functions | Keep label construction near JSX |
| Chart recomputation | Uses memoized inputs | Preserve stable references when possible |

## Troubleshooting Guide

| Symptom | Likely cause | Resolution |
|---|---|---|
| Wrong temperature unit label | Mismatch between `formatTemp` result and `u.temp` | Keep labels separate from numeric results and obtain them from `unitLabels(units)`. |
| Double conversion | Passing an already-imperial value into a formatter expecting metric input | Supply `formatWind` with kilometers per hour and let the formatter select the conversion. |
| Precision too coarse for rain | Using the shared one-decimal helper directly | Use `formatPrecip`, which applies two-decimal precision for inches. |
| Snow depth unexpectedly doubled | Interpreting meter values as centimeters | Pass raw meters to `formatSnowDepth`; the function multiplies by 100 for metric output. |
| Compile-time error about unit label map | Added a unit type without extending the label record | Add matching entries for the new unit system. |
 | Unexpected number of decimals | Confusion between formatter rounding and display rounding | Remember that formatters return numbers; further rounding occurs in the consumer. |

**Section sources**
- [units.ts:11-36](file://units.ts#L11-L36)
- [WeatherDashboard.tsx:115-125](file://components/WeatherDashboard.tsx#L115-L125)
- [WeatherDashboard.tsx:240-265](file://components/WeatherDashboard.tsx#L240-L265)
- [WeatherDashboard.tsx:325-345](file://components/WeatherDashboard.tsx#L325-L345)

## Worked Examples

The following examples assume metric input values and illustrate how each formatter changes the numeric representation and associated label.

| Scenario | Raw input | Unit system | Conversion performed | Resulting number | Unit label |
|---|---|---|---|---:|---|
| Temperature | 18 °C | Imperial | `(18 × 9 ÷ 5) + 32` | 64.4 | °F |
| Wind | 15 km/h | Imperial | `15 × 0.621371` | 9.3 | mph |
| Precipitation | 5 mm | Imperial | `5 ÷ 25.4`, then scaled to hundredths | 0.20 | in |
| Snow depth | 0.02 m | Imperial | `0.02 × 39.3701` | 0.8 | in |
| Snow depth | 0.02 m | Metric | `0.02 × 100` | 2.0 | cm |

These examples match the arithmetic expressed by the export definitions.

**Section sources**
- [units.ts:11-36](file://units.ts#L11-L36)

## Conclusion

The `units.ts` module isolates unit conversion behind four small, pure functions and a compact label resolver. Temperature and wind conversions reuse a shared helper that supports multiplicative scaling and additive offsets such as the Fahrenheit 32-degree shift. Precipitation and snow depth use independent rounding strategies because millimeter and meter values benefit from different precision characteristics.

Type safety comes from deriving `UnitSystem` from `AppSettings.units`. This makes the label table exhaustive: adding a new unit system requires completing the symbol map, which prevents mismatched labels from compiling. The resulting functions are cheap, deterministic, and safe to call repeatedly inside React computations and charts.

**Section sources**
- [units.ts:1-27](file://units.ts#L1-L27)
- [types.ts:70-84](file://types.ts#L70-L84)
- [WeatherDashboard.tsx:1-15](file://components/WeatherDashboard.tsx#L1-L15)