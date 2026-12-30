import { LocationData, AppSettings } from './types';
import { DEFAULT_SETTINGS } from './constants';

export const SETTINGS_KEY = 'meteo_settings';
export const LAST_LOCATION_KEY = 'meteo_last_location';

function readJson(key: string): unknown {
  const saved = localStorage.getItem(key);
  if (!saved) return null;
  const parsed: unknown = JSON.parse(saved);
  if (typeof parsed !== 'object' || parsed === null) return null;
  return parsed;
}

export function loadSettings(): AppSettings {
  try {
    const parsed = readJson(SETTINGS_KEY);
    if (!parsed) return DEFAULT_SETTINGS;
    const partial = parsed as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...partial,
      visibleMetrics: { ...DEFAULT_SETTINGS.visibleMetrics, ...partial.visibleMetrics },
    };
  } catch (error) {
    console.error('Could not read saved settings; using defaults.', error);
    return DEFAULT_SETTINGS;
  }
}

export function loadLastLocation(): LocationData | null {
  try {
    const parsed = readJson(LAST_LOCATION_KEY);
    if (!parsed) return null;
    const loc = parsed as Partial<LocationData>;
    if (typeof loc.name !== 'string' || typeof loc.latitude !== 'number' || typeof loc.longitude !== 'number') {
      return null;
    }
    return { id: loc.id ?? 0, name: loc.name, latitude: loc.latitude, longitude: loc.longitude, country: loc.country, admin1: loc.admin1 };
  } catch {
    return null;
  }
}

export function saveJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Could not persist ${key}.`, error);
  }
}
