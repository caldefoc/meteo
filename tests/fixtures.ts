import type { AppSettings, WeatherData } from '../types';
import { DEFAULT_SETTINGS } from '../constants';

const pad = (n: number) => String(n).padStart(2, '0');

const isoDay = (offset: number) => {
  const d = new Date(2026, 11, 30 + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const CURRENT_TIME = `${isoDay(0)}T13:00`;

const HOURLY_TIMES = Array.from({ length: 72 }, (_, i) => `${isoDay(Math.floor(i / 24))}T${pad(i % 24)}:00`);
const DAYS = Array.from({ length: 7 }, (_, i) => isoDay(i));

const series = (value: number) => HOURLY_TIMES.map(() => value);

export function makeWeather(overrides: Partial<WeatherData['current']> = {}): WeatherData {
  return {
    latitude: 52.1,
    longitude: -7.6,
    current: {
      time: CURRENT_TIME,
      is_day: 0,
      temperature_2m: 7.6,
      relative_humidity_2m: 78,
      apparent_temperature: 4.6,
      precipitation: 0,
      rain: 0,
      showers: 0,
      snowfall: 0,
      weather_code: 0,
      cloud_cover: 0,
      cloud_cover_low: 0,
      cloud_cover_mid: 0,
      cloud_cover_high: 0,
      pressure_msl: 1009.2,
      surface_pressure: 1005.4,
      wind_speed_10m: 15.1,
      wind_direction_10m: 200,
      wind_gusts_10m: 31,
      ...overrides,
    },
    hourly: {
      time: HOURLY_TIMES,
      is_day: HOURLY_TIMES.map((t) => {
        const hour = Number(t.slice(11, 13));
        return hour >= 8 && hour <= 16 ? 1 : 0;
      }),
      temperature_2m: HOURLY_TIMES.map((t) => 5 + Number(t.slice(11, 13)) / 4),
      dew_point_2m: series(4.2),
      precipitation_probability: series(10),
      weather_code: series(0),
      wind_speed_80m: series(22.4),
      wind_speed_120m: series(28.9),
      wind_speed_180m: series(33.7),
      shortwave_radiation: series(0),
      direct_radiation: series(0),
      direct_normal_irradiance: series(0),
      vapour_pressure_deficit: series(0.27),
      evapotranspiration: series(0.1),
      soil_temperature_0cm: series(6.3),
      soil_temperature_6cm: series(7.1),
      soil_temperature_18cm: series(8.4),
      soil_moisture_0_to_1cm: series(0.21),
      soil_moisture_3_to_9cm: series(0.24),
      soil_moisture_27_to_81cm: series(0.28),
      freezing_level_height: series(1520),
      snow_depth: series(0),
    },
    daily: {
      time: DAYS,
      weather_code: [0, 3, 61, 2, 0, 71, 80],
      temperature_2m_max: [11, 12, 11, 10, 9, 8, 10],
      temperature_2m_min: [7, 4, 6, 5, 4, 3, 4],
      sunrise: DAYS.map((d) => `${d}T08:06`),
      sunset: DAYS.map((d) => `${d}T15:58`),
      daylight_duration: DAYS.map(() => 7 * 3600 + 51 * 60),
      sunshine_duration: DAYS.map(() => 3.2 * 3600),
      precipitation_sum: [0, 0, 2.5, 0, 0, 0.4, 1.1],
    },
  };
}

export function makeSettings(overrides: Partial<AppSettings> = {}): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...overrides,
    visibleMetrics: { ...DEFAULT_SETTINGS.visibleMetrics, ...overrides.visibleMetrics },
  };
}
