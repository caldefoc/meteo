import type { AppSettings } from './types';

type UnitSystem = AppSettings['units'];

const LABELS: Record<UnitSystem, { temp: string; wind: string; precip: string; snow: string }> = {
  metric: { temp: '°C', wind: 'km/h', precip: 'mm', snow: 'cm' },
  imperial: { temp: '°F', wind: 'mph', precip: 'in', snow: 'in' },
};

export const unitLabels = (units: UnitSystem) => LABELS[units];

const round1 = (value: number) => Math.round(value * 10) / 10;

const convert = (value: number, units: UnitSystem, factor: number, offset = 0) =>
  units === 'imperial' ? round1(value * factor + offset) : round1(value);

export const formatTemp = (celsius: number, units: UnitSystem) =>
  convert(celsius, units, 9 / 5, 32);

export const formatWind = (kmh: number, units: UnitSystem) =>
  convert(kmh, units, 0.621371);

export const formatPrecip = (mm: number, units: UnitSystem) =>
  units === 'imperial' ? Math.round(mm / 25.4 * 100) / 100 : round1(mm);

export const formatSnowDepth = (meters: number, units: UnitSystem) =>
  units === 'imperial' ? round1(meters * 39.3701) : round1(meters * 100);
