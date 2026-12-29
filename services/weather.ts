import type { LocationData, WeatherData } from '../types';

const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const REQUEST_TIMEOUT_MS = 15000;

const CURRENT_FIELDS = [
  'temperature_2m', 'relative_humidity_2m', 'apparent_temperature', 'is_day',
  'precipitation', 'rain', 'showers', 'snowfall', 'weather_code',
  'cloud_cover', 'cloud_cover_low', 'cloud_cover_mid', 'cloud_cover_high',
  'pressure_msl', 'surface_pressure',
  'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m',
].join(',');

const HOURLY_FIELDS = [
  'temperature_2m', 'dew_point_2m', 'precipitation_probability', 'weather_code', 'is_day',
  'wind_speed_80m', 'wind_speed_120m', 'wind_speed_180m',
  'shortwave_radiation', 'direct_radiation', 'direct_normal_irradiance',
  'vapour_pressure_deficit', 'evapotranspiration',
  'soil_temperature_0cm', 'soil_temperature_6cm', 'soil_temperature_18cm',
  'soil_moisture_0_to_1cm', 'soil_moisture_3_to_9cm', 'soil_moisture_27_to_81cm',
  'freezing_level_height', 'snow_depth',
].join(',');

const DAILY_FIELDS = [
  'weather_code', 'temperature_2m_max', 'temperature_2m_min',
  'sunrise', 'sunset', 'daylight_duration', 'sunshine_duration', 'precipitation_sum',
].join(',');

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`Weather service responded with HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  } catch (err) {
    if (timedOut) {
      throw new Error('Request timed out');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export function fetchWeather(
  latitude: number,
  longitude: number,
  forecastDays: number,
  signal?: AbortSignal,
): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: CURRENT_FIELDS,
    hourly: HOURLY_FIELDS,
    daily: DAILY_FIELDS,
    timezone: 'auto',
    forecast_days: String(forecastDays),
  });
  return getJson<WeatherData>(`${FORECAST_URL}?${params}`, signal);
}

export async function searchLocations(
  name: string,
  signal?: AbortSignal,
): Promise<LocationData[]> {
  const params = new URLSearchParams({
    name,
    count: '5',
    language: 'en',
    format: 'json',
  });
  const data = await getJson<{ results?: LocationData[] }>(`${GEOCODING_URL}?${params}`, signal);
  return data.results ?? [];
}
