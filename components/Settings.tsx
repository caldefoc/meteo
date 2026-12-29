
import React from 'react';
import {
  Moon, Sun, Layout, Map as MapIcon, Database, Check,
} from 'lucide-react';
import { AppSettings } from '../types';

interface Props {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

type BooleanSetting = {
  [K in keyof AppSettings]: AppSettings[K] extends boolean ? K : never;
}[keyof AppSettings];

const METRIC_LABELS: Record<keyof AppSettings['visibleMetrics'], string> = {
  humidity: 'Humidity',
  windSpeed: 'Wind speed & gusts',
  apparentTemp: 'Feels-like temperature',
  cloudCover: 'Cloud cover',
  precipitation: 'Precipitation',
};

const UNIT_OPTIONS: { value: AppSettings['units']; label: string }[] = [
  { value: 'metric', label: '°C · km/h' },
  { value: 'imperial', label: '°F · mph' },
];

const Settings: React.FC<Props> = ({ settings, setSettings }) => {
  const toggle = (key: BooleanSetting) => {
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleMetric = (key: keyof AppSettings['visibleMetrics']) => {
    setSettings((prev) => ({
      ...prev,
      visibleMetrics: {
        ...prev.visibleMetrics,
        [key]: !prev.visibleMetrics[key],
      },
    }));
  };

  const setUnits = (units: AppSettings['units']) => {
    setSettings((prev) => ({ ...prev, units }));
  };

  const SettingRow = ({ label, icon, active, onClick }: { label: string, icon: React.ReactNode, active: boolean, onClick: () => void }) => (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      onClick={onClick}
      className="w-full flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700/50 rounded-2xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors mb-2"
    >
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg ${active ? 'bg-blue-500 text-white' : 'bg-gray-200 dark:bg-gray-600 text-gray-500'}`}>
          {icon}
        </div>
        <span className="font-medium">{label}</span>
      </div>
      <div className={`w-12 h-6 rounded-full transition-colors relative ${active ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'}`}>
        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${active ? 'left-7' : 'left-1'}`}></div>
      </div>
    </button>
  );

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 ml-1">Appearance</h4>
        <SettingRow
          label="Dark Mode"
          icon={settings.darkMode ? <Moon size={18} /> : <Sun size={18} />}
          active={settings.darkMode}
          onClick={() => toggle('darkMode')}
        />
      </section>

      <section>
        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 ml-1">Units</h4>
        <div className="flex bg-gray-50 dark:bg-gray-700/50 rounded-2xl p-1" role="radiogroup" aria-label="Units">
          {UNIT_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={settings.units === option.value}
              onClick={() => setUnits(option.value)}
              className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold transition-colors ${
                settings.units === option.value
                  ? 'bg-blue-500 text-white shadow'
                  : 'text-gray-500 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 ml-1">Display Modules</h4>
        <SettingRow
          label="Weather Chart"
          icon={<Layout size={18} />}
          active={settings.showChart}
          onClick={() => toggle('showChart')}
        />
        <SettingRow
          label="Map Preview"
          icon={<MapIcon size={18} />}
          active={settings.showMap}
          onClick={() => toggle('showMap')}
        />
        <SettingRow
          label="Show Raw JSON"
          icon={<Database size={18} />}
          active={settings.showRawData}
          onClick={() => toggle('showRawData')}
        />
      </section>

      <section>
        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 ml-1">Visible Metrics</h4>
        <div className="grid grid-cols-1 gap-2">
          {(Object.keys(METRIC_LABELS) as (keyof AppSettings['visibleMetrics'])[]).map((key) => {
            const active = settings.visibleMetrics[key];
            return (
              <button
                key={key}
                type="button"
                role="checkbox"
                aria-checked={active}
                onClick={() => toggleMetric(key)}
                className="flex items-center justify-between p-3 border border-gray-100 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors"
              >
                <span className="text-sm font-medium">{METRIC_LABELS[key]}</span>
                {active ? <Check className="text-blue-500" size={18} /> : <div className="w-[18px] h-[18px]"></div>}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default Settings;
