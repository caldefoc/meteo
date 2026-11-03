
import React from 'react';
import { 
  Eye, EyeOff, Moon, Sun, Monitor, 
  Layout, Map as MapIcon, Database, Check 
} from 'lucide-react';
import { AppSettings } from '../types';

interface Props {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

const Settings: React.FC<Props> = ({ settings, setSettings }) => {
  const toggle = (key: keyof AppSettings) => {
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

  const SettingRow = ({ label, icon, active, onClick }: { label: string, icon: React.ReactNode, active: boolean, onClick: () => void }) => (
    <button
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
          {Object.entries(settings.visibleMetrics).map(([key, val]) => (
            <button
              key={key}
              onClick={() => toggleMetric(key as any)}
              className="flex items-center justify-between p-3 border border-gray-100 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors"
            >
              <span className="capitalize text-sm font-medium">{key.replace(/([A-Z])/g, ' $1')}</span>
              {val ? <Check className="text-blue-500" size={18} /> : <div className="w-[18px] h-[18px]"></div>}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Settings;
