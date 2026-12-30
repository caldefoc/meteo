import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchWeather, searchLocations } from '../services/weather';
import { makeWeather } from './fixtures';

const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: async () => body });

const neverCompletes = (_url: string, init: RequestInit) =>
  new Promise<Response>((_, reject) => {
    init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchWeather', () => {
  it('requests the forecast fields for the given coordinates and horizon', async () => {
    const fetchMock = vi.fn().mockImplementation(() => ok(makeWeather()));
    vi.stubGlobal('fetch', fetchMock);

    const data = await fetchWeather(52.1, -7.6, 7);

    expect(data.current.temperature_2m).toBe(7.6);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsed = new URL(url);
    expect(parsed.origin).toBe('https://api.open-meteo.com');
    expect(parsed.pathname).toBe('/v1/forecast');
    expect(parsed.searchParams.get('latitude')).toBe('52.1');
    expect(parsed.searchParams.get('longitude')).toBe('-7.6');
    expect(parsed.searchParams.get('forecast_days')).toBe('7');
    expect(parsed.searchParams.get('timezone')).toBe('auto');
    expect(parsed.searchParams.get('current')?.split(',')).toContain('temperature_2m');
    expect(parsed.searchParams.get('hourly')?.split(',')).toContain('snow_depth');
    expect(parsed.searchParams.get('daily')?.split(',')).toContain('sunrise');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('surfaces HTTP errors with the status code', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) }));

    await expect(fetchWeather(1, 1, 1)).rejects.toThrow('HTTP 503');
  });

  it('gives up after 15 seconds', async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal('fetch', vi.fn().mockImplementation(neverCompletes));
      const pending = expect(fetchWeather(1, 1, 1)).rejects.toThrow('Request timed out');
      await vi.advanceTimersByTimeAsync(15_000);
      await pending;
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops waiting when the caller aborts', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(neverCompletes));
    const controller = new AbortController();
    const pending = fetchWeather(1, 1, 1, controller.signal);
    controller.abort();
    await expect(pending).rejects.toThrow();
  });
});

describe('searchLocations', () => {
  it('asks the geocoder for up to five English matches', async () => {
    const fetchMock = vi.fn().mockImplementation(() => ok({ results: [{ id: 1, name: 'Waterford', latitude: 52.1, longitude: -7.6 }] }));
    vi.stubGlobal('fetch', fetchMock);

    const results = await searchLocations('Waterford');

    expect(results).toHaveLength(1);
    const parsed = new URL(fetchMock.mock.calls[0][0] as string);
    expect(parsed.origin).toBe('https://geocoding-api.open-meteo.com');
    expect(parsed.searchParams.get('name')).toBe('Waterford');
    expect(parsed.searchParams.get('count')).toBe('5');
    expect(parsed.searchParams.get('language')).toBe('en');
    expect(parsed.searchParams.get('format')).toBe('json');
  });

  it('returns an empty list when nothing matches', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => ok({})));
    expect(await searchLocations('Zzzzz')).toEqual([]);
  });
});
