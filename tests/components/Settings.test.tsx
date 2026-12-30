import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React, { useState } from 'react';
import Settings from '../../components/Settings';
import { AppSettings } from '../../types';
import { makeSettings } from '../fixtures';

const Harness: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(makeSettings());
  return (
    <>
      <Settings settings={settings} setSettings={setSettings} />
      <output data-testid="units">{settings.units}</output>
      <output data-testid="dark">{String(settings.darkMode)}</output>
      <output data-testid="humidity">{String(settings.visibleMetrics.humidity)}</output>
    </>
  );
};

describe('Settings', () => {
  it('toggles dark mode', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByTestId('dark')).toHaveTextContent('true');
    await user.click(screen.getByRole('switch', { name: 'Dark Mode' }));
    expect(screen.getByTestId('dark')).toHaveTextContent('false');
  });

  it('switches units', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByRole('radio', { name: '°C · km/h' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: '°F · mph' }));
    expect(screen.getByRole('radio', { name: '°F · mph' })).toBeChecked();
    expect(screen.getByTestId('units')).toHaveTextContent('imperial');
  });

  it('toggles an individual metric without touching the others', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('checkbox', { name: 'Humidity' }));
    expect(screen.getByTestId('humidity')).toHaveTextContent('false');
    expect(screen.getByRole('checkbox', { name: 'Wind speed & gusts' })).toBeChecked();
  });

  it('lists the display modules and metrics', () => {
    render(<Harness />);
    ['Weather Chart', 'Map Preview', 'Show Raw JSON'].forEach((label) => {
      expect(screen.getByRole('switch', { name: label })).toBeInTheDocument();
    });
    ['Humidity', 'Wind speed & gusts', 'Feels-like temperature', 'Cloud cover', 'Precipitation'].forEach((label) => {
      expect(screen.getByRole('checkbox', { name: label })).toBeInTheDocument();
    });
  });
});
