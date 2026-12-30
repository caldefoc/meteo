import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { getInterpretation, HELP_TEXTS } from '../constants';

const KNOWN_CODES = [0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99];

describe('getInterpretation', () => {
  it('labels every WMO weather code', () => {
    expect(KNOWN_CODES.map((code) => getInterpretation(code, true).label)).toEqual([
      'Clear sky', 'Mainly clear', 'Partly cloudy', 'Overcast', 'Fog', 'Depositing rime fog',
      'Light drizzle', 'Moderate drizzle', 'Dense drizzle', 'Light freezing drizzle', 'Dense freezing drizzle',
      'Slight rain', 'Moderate rain', 'Heavy rain', 'Light freezing rain', 'Heavy freezing rain',
      'Slight snow', 'Moderate snow', 'Heavy snow', 'Snow grains',
      'Slight rain showers', 'Moderate rain showers', 'Violent rain showers', 'Slight snow showers', 'Heavy snow showers',
      'Thunderstorm', 'Thunderstorm with slight hail', 'Thunderstorm with heavy hail',
    ]);
  });

  it('falls back to Unknown for unlisted codes', () => {
    expect(getInterpretation(1234, true).label).toBe('Unknown');
  });

  it('swaps the clear-sky icon between day and night', () => {
    const day = render(getInterpretation(0, true).icon).container.querySelector('svg');
    const night = render(getInterpretation(0, false).icon).container.querySelector('svg');
    expect(day).toHaveClass('lucide-sun');
    expect(night).toHaveClass('lucide-moon');
  });
});

describe('HELP_TEXTS', () => {
  it('explains every metric the dashboard offers help for', () => {
    const helpKeys = [
      'Temp / Apparent', 'Relative Humidity', 'Dew Point', 'Surface Pressure', 'Freezing Level',
      'Wind Speed', 'Wind Direction', 'Wind Gusts', 'Pressure (MSL)',
      'Cloud Cover', 'Total Cloudage',
      'Shortwave Radiation', 'Direct Radiation', 'DNI', 'VPD', 'Evapotranspiration',
      'Precipitation', 'Rain', 'Snow Depth', 'Weather Code', 'Rain Probability',
      'Soil Temperature', 'Soil Moisture', 'Daylight',
    ];
    for (const key of helpKeys) {
      expect(HELP_TEXTS[key], key).toEqual(expect.any(String));
      expect(HELP_TEXTS[key].length, key).toBeGreaterThan(20);
    }
  });
});
