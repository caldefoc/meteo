import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WeatherDashboard from '../../components/WeatherDashboard';
import { HELP_TEXTS } from '../../constants';
import { makeWeather, makeSettings } from '../fixtures';

const renderDashboard = (settings = makeSettings(), weather = makeWeather()) =>
  render(<WeatherDashboard data={weather} settings={settings} />);

const hero = () => screen.getByText('Station Data').parentElement as HTMLElement;
const metricValue = (label: string) => screen.getByText(label).nextElementSibling?.textContent;

describe('WeatherDashboard', () => {
  it('shows the current conditions, description and feels-like temperature', () => {
    renderDashboard();
    expect(within(hero()).getByText('8°')).toBeInTheDocument();
    expect(within(hero()).getByText('Clear sky')).toBeInTheDocument();
    expect(within(hero()).getByText('Feels like 4.6°')).toBeInTheDocument();
  });

  it('shows the hourly timeline from the current hour with a label at the day change', () => {
    renderDashboard();
    const timeline = screen.getByRole('heading', { name: 'Hourly Timeline' }).parentElement?.parentElement as HTMLElement;
    const entries = within(timeline).getAllByText(/^\d{2}:\d{2}$/).map((el) => el.textContent);
    expect(entries.slice(0, 3)).toEqual(['13:00', '14:00', '15:00']);
    expect(entries).toHaveLength(48);
    expect(within(timeline).getByText('Wed')).toBeInTheDocument();
  });

  it('shows one card per forecast day starting with Today', () => {
    renderDashboard();
    expect(screen.getByRole('heading', { name: '7-Day Outlook' })).toBeInTheDocument();
    expect(screen.getByText('Today')).toBeInTheDocument();
  });

  it('shows the always-on metrics and the enabled optional ones', () => {
    renderDashboard();
    expect(metricValue('Humidity')).toBe('78%');
    expect(metricValue('Pressure')).toBe('1005.4 hPa');
    expect(metricValue('Wind Speed')).toBe('15.1 km/h');
    expect(metricValue('Wind Gusts')).toBe('31 km/h');
    expect(metricValue('Cloud Cover')).toBe('0%');
    expect(metricValue('Precipitation')).toBe('0 mm');
    expect(metricValue('Day Cycle')).toBe('08:06 – 15:58');
    expect(metricValue('Exposure')).toBe('3.2h');
  });

  it('hides the metrics that are switched off but keeps the always-on ones', () => {
    renderDashboard(makeSettings({ visibleMetrics: { humidity: false, windSpeed: false, apparentTemp: false, cloudCover: false, precipitation: false } }));
    expect(screen.queryByText('Humidity')).toBeNull();
    expect(screen.queryByText('Wind Speed')).toBeNull();
    expect(screen.queryByText('Wind Gusts')).toBeNull();
    expect(screen.queryByText('Cloud Cover')).toBeNull();
    expect(screen.queryByText('Precipitation')).toBeNull();
    expect(screen.queryByText(/Feels like/)).toBeNull();
    expect(screen.getByText('Pressure')).toBeInTheDocument();
    expect(screen.getByText('Day Cycle')).toBeInTheDocument();
  });

  it('converts values when imperial units are selected', () => {
    renderDashboard(makeSettings({ units: 'imperial' }));
    expect(within(hero()).getByText('46°')).toBeInTheDocument();
    expect(metricValue('Wind Speed')).toBe('9.4 mph');
    expect(metricValue('Wind Gusts')).toBe('19.3 mph');
    expect(metricValue('Precipitation')).toBe('0 in');
  });

  it('explains a reading when its help button is pressed and closes it on a second press', async () => {
    const user = userEvent.setup();
    renderDashboard();
    expect(screen.queryByText(HELP_TEXTS['Dew Point'])).toBeNull();
    await user.click(screen.getByRole('button', { name: 'What does Dew Point mean?' }));
    expect(screen.getByText(HELP_TEXTS['Dew Point'])).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'What does Dew Point mean?' }));
    expect(screen.queryByText(HELP_TEXTS['Dew Point'])).toBeNull();
  });

  it('follows the display module settings', () => {
    const { unmount } = renderDashboard(makeSettings({ showChart: false, showMap: false, showRawData: true }));
    expect(screen.queryByRole('heading', { name: 'Atmospheric Scan' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Surface Trends' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Raw Data Stream' })).toBeInTheDocument();
    expect(screen.getByText(/"temperature_2m": 7\.6/)).toBeInTheDocument();
    unmount();

    renderDashboard();
    expect(screen.getByRole('heading', { name: 'Atmospheric Scan' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Surface Trends' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Raw Data Stream' })).toBeNull();
  });

  it('shows the full meteorological breakdown', () => {
    renderDashboard();
    ['Thermodynamics', 'Aerodynamics', 'Cloud Layers', 'Solar / Bio', 'Hydrology', 'Soil Analysis'].forEach((heading) => {
      expect(screen.getByText(heading)).toBeInTheDocument();
    });
    expect(screen.getByText('1520 m')).toBeInTheDocument();
    expect(screen.getByText('0.27 kPa')).toBeInTheDocument();
    expect(screen.getByText('4.2°C')).toBeInTheDocument();
  });
});
