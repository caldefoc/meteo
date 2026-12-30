import { describe, it, expect, vi, beforeEach } from 'vitest';
import { loadSettings, loadLastLocation, saveJson, SETTINGS_KEY, LAST_LOCATION_KEY } from '../storage';
import { DEFAULT_SETTINGS } from '../constants';

beforeEach(() => {
  localStorage.clear();
});

describe('loadSettings', () => {
  it('returns the defaults when nothing was saved', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('returns the defaults when the saved value is not valid JSON', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem(SETTINGS_KEY, '{not json');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('merges a partial save over the defaults', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ units: 'imperial', visibleMetrics: { humidity: false } }));
    const settings = loadSettings();
    expect(settings.units).toBe('imperial');
    expect(settings.darkMode).toBe(true);
    expect(settings.visibleMetrics.humidity).toBe(false);
    expect(settings.visibleMetrics.windSpeed).toBe(true);
  });
});

describe('loadLastLocation', () => {
  it('restores a saved location', () => {
    const location = { id: 1, name: 'Waterford', latitude: 52.1, longitude: -7.6, country: 'Ireland', admin1: 'Munster' };
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(location));
    expect(loadLastLocation()).toEqual(location);
  });

  it('returns null when nothing is saved', () => {
    expect(loadLastLocation()).toBeNull();
  });

  it('returns null when the entry is corrupt', () => {
    localStorage.setItem(LAST_LOCATION_KEY, 'nope');
    expect(loadLastLocation()).toBeNull();
  });

  it('returns null when required fields are missing or of the wrong type', () => {
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify({ name: 'Waterford' }));
    expect(loadLastLocation()).toBeNull();
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify({ name: 'Waterford', latitude: '52.1', longitude: -7.6 }));
    expect(loadLastLocation()).toBeNull();
  });
});

describe('saveJson', () => {
  it('writes JSON under the given key', () => {
    saveJson(LAST_LOCATION_KEY, { name: 'Cork' });
    expect(JSON.parse(localStorage.getItem(LAST_LOCATION_KEY) ?? '')).toEqual({ name: 'Cork' });
  });
});
