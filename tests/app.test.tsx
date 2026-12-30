import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { LAST_LOCATION_KEY, SETTINGS_KEY } from '../storage';
import { makeWeather } from './fixtures';

vi.mock('@capacitor/geolocation', () => ({
  Geolocation: { getCurrentPosition: vi.fn() },
}));

const ok = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: async () => body });

const waterford = { id: 1, name: 'Waterford', latitude: 52.1, longitude: -7.6, country: 'Ireland', admin1: 'Munster' };

const mockApi = (fetchMock: ReturnType<typeof vi.fn>, geocoding: unknown[] | undefined = undefined) => {
  fetchMock.mockImplementation((url: string) => {
    if (url.startsWith('https://geocoding-api.open-meteo.com')) {
      return ok(geocoding ? { results: geocoding } : {});
    }
    return ok(makeWeather());
  });
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ showChart: false, showMap: false }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('restores the last location on launch and loads its weather', async () => {
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(waterford));
    const fetchMock = vi.fn();
    mockApi(fetchMock);
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    expect(await screen.findByRole('heading', { name: /Waterford/ })).toBeInTheDocument();
    expect(await screen.findByText('Clear sky')).toBeInTheDocument();
    const url = new URL(fetchMock.mock.calls[0][0] as string);
    expect(url.searchParams.get('latitude')).toBe('52.1');
  });

  it('shows an empty state when there is no saved location', () => {
    vi.stubGlobal('fetch', vi.fn());
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Worldwide visibility.' })).toBeInTheDocument();
  });

  it('shows the error screen when the request fails and recovers on retry', async () => {
    const user = userEvent.setup();
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(waterford));
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Retrieval Failed');
    expect(screen.getByRole('button', { name: /Try Again/ })).toBeInTheDocument();

    mockApi(fetchMock);
    await user.click(screen.getByRole('button', { name: /Try Again/ }));
    expect(await screen.findByText('Clear sky')).toBeInTheDocument();
  });

  it('searches as you type and saves the chosen location', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    mockApi(fetchMock, [waterford]);
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    await user.type(screen.getByRole('textbox', { name: 'Search for a city' }), 'Water');

    const result = await screen.findByRole('button', { name: /Waterford/ });
    expect(result).toHaveTextContent('Ireland • Munster');
    await user.click(result);

    expect(await screen.findByText('Clear sky')).toBeInTheDocument();
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem(LAST_LOCATION_KEY) ?? '{}')).toMatchObject({ name: 'Waterford', latitude: 52.1 });
    });
    const forecastCall = fetchMock.mock.calls.map((call) => String(call[0])).find((url) => url.startsWith('https://api.open-meteo.com'));
    expect(forecastCall).toContain('latitude=52.1');
  });

  it('waits for typing to pause before calling the geocoder', async () => {
    const fetchMock = vi.fn();
    mockApi(fetchMock, []);
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    const input = screen.getByRole('textbox', { name: 'Search for a city' });
    fireEvent.change(input, { target: { value: 'W' } });
    fireEvent.change(input, { target: { value: 'Wa' } });
    fireEvent.change(input, { target: { value: 'Wat' } });
    await sleep(50);
    expect(fetchMock).not.toHaveBeenCalled();

    await sleep(400);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('name=Wat');
  });

  it('opens and closes the settings dialog', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn());

    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Open settings' }));
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close settings' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
