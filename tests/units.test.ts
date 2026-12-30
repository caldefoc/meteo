import { describe, it, expect } from 'vitest';
import { unitLabels, formatTemp, formatWind, formatPrecip, formatSnowDepth } from '../units';

describe('unitLabels', () => {
  it('labels metric values', () => {
    expect(unitLabels('metric')).toEqual({ temp: '°C', wind: 'km/h', precip: 'mm', snow: 'cm' });
  });

  it('labels imperial values', () => {
    expect(unitLabels('imperial')).toEqual({ temp: '°F', wind: 'mph', precip: 'in', snow: 'in' });
  });
});

describe('formatTemp', () => {
  it('passes metric values through rounded to one decimal', () => {
    expect(formatTemp(7.46, 'metric')).toBe(7.5);
    expect(formatTemp(-3, 'metric')).toBe(-3);
  });

  it('converts to Fahrenheit', () => {
    expect(formatTemp(0, 'imperial')).toBe(32);
    expect(formatTemp(100, 'imperial')).toBe(212);
    expect(formatTemp(-40, 'imperial')).toBe(-40);
  });
});

describe('formatWind', () => {
  it('passes metric values through', () => {
    expect(formatWind(15.1, 'metric')).toBe(15.1);
  });

  it('converts km/h to mph', () => {
    expect(formatWind(100, 'imperial')).toBe(62.1);
    expect(formatWind(0, 'imperial')).toBe(0);
  });
});

describe('formatPrecip', () => {
  it('rounds metric values to one decimal', () => {
    expect(formatPrecip(0.26, 'metric')).toBe(0.3);
    expect(formatPrecip(12.34, 'metric')).toBe(12.3);
  });

  it('converts mm to inches with two decimals', () => {
    expect(formatPrecip(25.4, 'imperial')).toBe(1);
    expect(formatPrecip(12.7, 'imperial')).toBe(0.5);
    expect(formatPrecip(0, 'imperial')).toBe(0);
  });
});

describe('formatSnowDepth', () => {
  it('converts metres to centimetres', () => {
    expect(formatSnowDepth(1, 'metric')).toBe(100);
    expect(formatSnowDepth(0.123, 'metric')).toBe(12.3);
  });

  it('converts metres to inches', () => {
    expect(formatSnowDepth(1, 'imperial')).toBe(39.4);
    expect(formatSnowDepth(0, 'imperial')).toBe(0);
  });
});
