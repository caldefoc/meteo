
import React, { useMemo, useState } from 'react';
import {
  Droplets, Wind, Cloud, Umbrella,
  Sunrise, Map as MapIcon, BarChart3, Database,
  CalendarDays, Clock, HelpCircle,
  SunMedium, Zap, Gauge, Microscope,
} from 'lucide-react';
import {
  XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, AreaChart, Area,
} from 'recharts';
import { WeatherData, AppSettings } from '../types';
import { getInterpretation, HELP_TEXTS } from '../constants';
import { unitLabels, formatTemp, formatWind, formatPrecip, formatSnowDepth } from '../units';
import MapView from './MapView';

interface Props {
  data: WeatherData;
  settings: AppSettings;
}

interface MetricBoxProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  unit?: string;
}

const SmallMetricBox: React.FC<MetricBoxProps> = ({ icon, label, value, unit = '' }) => (
  <div className="min-w-0 bg-white dark:bg-slate-900 p-5 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-800 flex flex-col items-start gap-3">
    <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-blue-600 dark:text-blue-400">
      {icon}
    </div>
    <div className="flex flex-col w-full">
      <span className="text-[10px] text-slate-400 dark:text-slate-500 font-black uppercase tracking-wider">{label}</span>
      <span className="text-base sm:text-lg font-black dark:text-white break-words">{value}{unit}</span>
    </div>
  </div>
);

interface TechnicalRowProps {
  title: string;
  value: string | number;
  unit?: string;
  helpKey: string;
  tooltipOpen: boolean;
  onToggleTooltip: (key: string) => void;
}

const TechnicalRow: React.FC<TechnicalRowProps> = ({ title, value, unit = '', helpKey, tooltipOpen, onToggleTooltip }) => (
  <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-transparent hover:border-blue-500/20 transition-all group relative">
    <div className="flex items-center gap-2">
      <span className="text-sm font-bold text-slate-500 dark:text-slate-400">{title}</span>
      <button
        type="button"
        aria-label={`What does ${title} mean?`}
        aria-expanded={tooltipOpen}
        onClick={() => onToggleTooltip(helpKey)}
        className="text-slate-300 dark:text-slate-600 hover:text-blue-500 dark:hover:text-blue-400 transition-colors"
      >
        <HelpCircle size={14} />
      </button>
      {tooltipOpen && (
        <div className="absolute bottom-full left-0 mb-3 w-56 p-4 bg-slate-950 text-white text-[11px] rounded-2xl shadow-2xl z-50 animate-in fade-in zoom-in slide-in-from-bottom-2 border border-slate-700 font-medium leading-relaxed">
          {HELP_TEXTS[helpKey] || "Meteorological data point."}
          <div className="absolute top-full left-4 border-8 border-transparent border-t-slate-950"></div>
        </div>
      )}
    </div>
    <span className="text-sm font-black dark:text-white">{value}{unit}</span>
  </div>
);

const ColumnHeading: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest ml-4 mb-2 flex items-center gap-2">
    {children} <div className="h-px flex-1 bg-blue-100 dark:bg-blue-900/30"></div>
  </h4>
);

// Open-Meteo hourly times are "YYYY-MM-DDTHH:MM" in the location's timezone with no
// offset, so plain string comparison against current.time is safe.
const currentHourIndex = (times: string[], currentTime: string): number => {
  let index = 0;
  for (let i = 0; i < times.length; i++) {
    if (times[i] <= currentTime) {
      index = i;
    } else {
      break;
    }
  }
  return index;
};

// daily.time entries are "YYYY-MM-DD"; new Date() would parse them as UTC midnight and
// shift to the previous day in western timezones, so build the date in local time.
const parseDay = (isoDay: string): Date => {
  const [year, month, day] = isoDay.split('-').map(Number);
  return new Date(year, month - 1, day);
};

const WeatherDashboard: React.FC<Props> = ({ data, settings }) => {
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);
  const toggleTooltip = (key: string) => setActiveTooltip((prev) => (prev === key ? null : key));

  const current = data.current;
  const hourly = data.hourly;
  const units = settings.units;
  const u = unitLabels(units);
  const nowIndex = currentHourIndex(hourly.time, current.time);
  const now = (series: number[]) => series[nowIndex];
  const isDay = current.is_day === 1;

  const currentInterpretation = getInterpretation(current.weather_code, isDay);

  const dailyData = useMemo(() => {
    return data.daily.time.map((time, i) => ({
      time,
      date: parseDay(time).toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' }),
      max: formatTemp(data.daily.temperature_2m_max[i], units),
      min: formatTemp(data.daily.temperature_2m_min[i], units),
      code: data.daily.weather_code[i],
    }));
  }, [data, units]);

  const hourlyData = useMemo(() => {
    return hourly.time.slice(nowIndex, nowIndex + 48).map((time, i) => {
      const index = nowIndex + i;
      const previous = index > 0 ? hourly.time[index - 1] : time;
      return {
        time,
        hour: time.slice(11, 16),
        day: time.slice(0, 10) !== previous.slice(0, 10) || i === 0
          ? parseDay(time.slice(0, 10)).toLocaleDateString('en-US', { weekday: 'short' })
          : null,
        temp: formatTemp(hourly.temperature_2m[index], units),
        code: hourly.weather_code[index],
        isDay: hourly.is_day[index] === 1,
      };
    });
  }, [hourly, nowIndex, units]);

  // sunrise/sunset are ISO strings in the location's timezone, so the wall-clock
  // time can be shown directly without Date parsing (which would shift it to device time).
  const formatClock = (iso: string) => iso.slice(11, 16);

  const metrics = settings.visibleMetrics;

  return (
    <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-8 duration-700">

      {/* 1. Map View */}
      {settings.showMap && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-[2.5rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden">
          <div className="flex items-center gap-3 mb-4 px-3 text-slate-800 dark:text-slate-200">
            <MapIcon size={24} className="text-blue-600" />
            <h3 className="font-black uppercase text-sm tracking-[0.2em]">Atmospheric Scan</h3>
          </div>
          <div className="h-80 w-full rounded-[1.5rem] overflow-hidden border border-slate-100 dark:border-slate-800">
            <MapView lat={data.latitude} lon={data.longitude} />
          </div>
        </div>
      )}

      {/* 2. Current Status */}
      <div className={`relative overflow-hidden rounded-[3rem] p-12 text-white shadow-2xl transition-all duration-1000 ${isDay ? 'bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-900' : 'bg-gradient-to-br from-indigo-600 via-indigo-800 to-slate-800 dark:from-slate-900 dark:via-indigo-950 dark:to-slate-900'}`}>
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-10">
          <div className="flex flex-col gap-3 text-center md:text-left">
            <span className="bg-white/20 backdrop-blur-md px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest w-fit mx-auto md:mx-0">
              Station Data
            </span>
            <div className="text-[clamp(5rem,25vw,10rem)] font-black tracking-tighter leading-none">{Math.round(formatTemp(current.temperature_2m, units))}°</div>
            <div className="text-4xl font-black tracking-tight">{currentInterpretation.label}</div>
            {metrics.apparentTemp && (
              <div className="text-xl font-bold opacity-80">Feels like {formatTemp(current.apparent_temperature, units)}°</div>
            )}
          </div>
          <div className="flex flex-col items-center">
            <div className="text-white drop-shadow-[0_20px_20px_rgba(0,0,0,0.3)] scale-[5] md:scale-[6] origin-center mb-12">
              {currentInterpretation.icon}
            </div>
          </div>
        </div>
        <div className="absolute -top-20 -left-20 w-96 h-96 bg-white/10 rounded-full blur-[100px] animate-pulse"></div>
        <div className="absolute -bottom-20 -right-20 w-[30rem] h-[30rem] bg-indigo-400/20 rounded-full blur-[120px]"></div>
      </div>

      {/* 3. Hourly Timeline */}
      <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] shadow-2xl border border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3 mb-8 text-slate-900 dark:text-slate-100">
          <Clock size={28} className="text-blue-600" />
          <h3 className="text-2xl font-black tracking-tighter">Hourly Timeline</h3>
        </div>
        <div className="flex overflow-x-auto gap-4 pb-4 custom-scrollbar">
          {hourlyData.map((h) => {
            const hInterp = getInterpretation(h.code, h.isDay);
            return (
              <div key={h.time} className="min-w-[100px] flex flex-col items-center p-4 bg-slate-50 dark:bg-slate-800/30 rounded-2xl gap-2 border border-transparent hover:border-blue-500/20">
                <span className="text-xs font-black text-blue-600 dark:text-blue-400 h-4">{h.day ?? ''}</span>
                <span className="text-xs font-bold text-slate-400">{h.hour}</span>
                <span className="text-blue-500 scale-110">{hInterp.icon}</span>
                <span className="font-black dark:text-white">{Math.round(h.temp)}°</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Daily Breakdown */}
      <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] shadow-2xl border border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3 mb-8 text-slate-900 dark:text-slate-100">
          <CalendarDays size={28} className="text-blue-600" />
          <h3 className="text-2xl font-black tracking-tighter">{dailyData.length}-Day Outlook</h3>
        </div>
        <div className="flex overflow-x-auto gap-4 pb-6 custom-scrollbar">
          {dailyData.map((day, i) => {
            const dayInterp = getInterpretation(day.code, true);
            return (
              <div key={day.time} className="min-w-[140px] bg-slate-50 dark:bg-slate-800/50 p-6 rounded-[2rem] flex flex-col items-center text-center gap-4 border border-transparent hover:border-blue-500/50 transition-all cursor-default group">
                <div className="text-sm font-black text-slate-500">{i === 0 ? 'Today' : day.date.split(',')[0]}</div>
                <div className="scale-150 py-4 drop-shadow-md">{dayInterp.icon}</div>
                <div className="flex flex-col">
                  <span className="text-xl font-black dark:text-white">{Math.round(day.max)}°</span>
                  <span className="text-sm font-bold text-slate-400">{Math.round(day.min)}°</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. Key Metrics Grid */}
      <div className="grid grid-cols-2 gap-4">
        {metrics.humidity && <SmallMetricBox icon={<Droplets size={24} />} label="Humidity" value={current.relative_humidity_2m} unit="%" />}
        <SmallMetricBox icon={<Gauge size={24} />} label="Pressure" value={current.surface_pressure} unit=" hPa" />

        {metrics.windSpeed && <SmallMetricBox icon={<Wind size={24} />} label="Wind Speed" value={formatWind(current.wind_speed_10m, units)} unit={` ${u.wind}`} />}
        {metrics.windSpeed && <SmallMetricBox icon={<Zap size={24} />} label="Wind Gusts" value={formatWind(current.wind_gusts_10m, units)} unit={` ${u.wind}`} />}

        {metrics.cloudCover && <SmallMetricBox icon={<Cloud size={24} />} label="Cloud Cover" value={current.cloud_cover} unit="%" />}
        {metrics.precipitation && <SmallMetricBox icon={<Umbrella size={24} />} label="Precipitation" value={formatPrecip(current.precipitation, units)} unit={` ${u.precip}`} />}

        <SmallMetricBox icon={<Sunrise size={24} />} label="Day Cycle" value={`${formatClock(data.daily.sunrise[0])} – ${formatClock(data.daily.sunset[0])}`} />
        <SmallMetricBox icon={<SunMedium size={24} />} label="Exposure" value={(data.daily.sunshine_duration[0] / 3600).toFixed(1)} unit="h" />
      </div>

      {/* 6. Technical Data Summary */}
      <div className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] shadow-2xl border border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3 mb-10">
          <Microscope size={28} className="text-blue-600" />
          <h3 className="text-2xl font-black tracking-tighter">Meteorological Details</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <div className="flex flex-col gap-4">
            <ColumnHeading>Thermodynamics</ColumnHeading>
            <TechnicalRow title="Temp / Apparent" value={`${formatTemp(current.temperature_2m, units)}/${formatTemp(current.apparent_temperature, units)}`} unit={u.temp} helpKey="Temp / Apparent" tooltipOpen={activeTooltip === 'Temp / Apparent'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Relative Humidity" value={current.relative_humidity_2m} unit="%" helpKey="Relative Humidity" tooltipOpen={activeTooltip === 'Relative Humidity'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Dew Point" value={formatTemp(now(hourly.dew_point_2m), units)} unit={u.temp} helpKey="Dew Point" tooltipOpen={activeTooltip === 'Dew Point'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Surface Pressure" value={current.surface_pressure} unit=" hPa" helpKey="Surface Pressure" tooltipOpen={activeTooltip === 'Surface Pressure'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Freezing Level" value={now(hourly.freezing_level_height)} unit=" m" helpKey="Freezing Level" tooltipOpen={activeTooltip === 'Freezing Level'} onToggleTooltip={toggleTooltip} />
          </div>

          <div className="flex flex-col gap-4">
            <ColumnHeading>Aerodynamics</ColumnHeading>
            <TechnicalRow title="Wind (10m/80m)" value={`${formatWind(current.wind_speed_10m, units)}/${formatWind(now(hourly.wind_speed_80m), units)}`} unit={` ${u.wind}`} helpKey="Wind Speed" tooltipOpen={activeTooltip === 'Wind Speed'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Wind (120m/180m)" value={`${formatWind(now(hourly.wind_speed_120m), units)}/${formatWind(now(hourly.wind_speed_180m), units)}`} unit={` ${u.wind}`} helpKey="Wind Speed" tooltipOpen={activeTooltip === 'Wind Speed'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Direction (10m)" value={current.wind_direction_10m} unit="°" helpKey="Wind Direction" tooltipOpen={activeTooltip === 'Wind Direction'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Wind Gusts (10m)" value={formatWind(current.wind_gusts_10m, units)} unit={` ${u.wind}`} helpKey="Wind Gusts" tooltipOpen={activeTooltip === 'Wind Gusts'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Pressure (MSL)" value={current.pressure_msl} unit=" hPa" helpKey="Pressure (MSL)" tooltipOpen={activeTooltip === 'Pressure (MSL)'} onToggleTooltip={toggleTooltip} />
          </div>

          <div className="flex flex-col gap-4">
            <ColumnHeading>Cloud Layers</ColumnHeading>
            <TechnicalRow title="Cloud Cover (Low)" value={current.cloud_cover_low} unit="%" helpKey="Cloud Cover" tooltipOpen={activeTooltip === 'Cloud Cover'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Cloud Cover (Mid)" value={current.cloud_cover_mid} unit="%" helpKey="Cloud Cover" tooltipOpen={activeTooltip === 'Cloud Cover'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Cloud Cover (High)" value={current.cloud_cover_high} unit="%" helpKey="Cloud Cover" tooltipOpen={activeTooltip === 'Cloud Cover'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Total Cloudage" value={current.cloud_cover} unit="%" helpKey="Total Cloudage" tooltipOpen={activeTooltip === 'Total Cloudage'} onToggleTooltip={toggleTooltip} />
          </div>

          <div className="flex flex-col gap-4">
            <ColumnHeading>Solar / Bio</ColumnHeading>
            <TechnicalRow title="Shortwave Radiation" value={now(hourly.shortwave_radiation)} unit=" W/m²" helpKey="Shortwave Radiation" tooltipOpen={activeTooltip === 'Shortwave Radiation'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Direct Radiation" value={now(hourly.direct_radiation)} unit=" W/m²" helpKey="Direct Radiation" tooltipOpen={activeTooltip === 'Direct Radiation'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Normal Irradiance" value={now(hourly.direct_normal_irradiance)} unit=" W/m²" helpKey="DNI" tooltipOpen={activeTooltip === 'DNI'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="VPD" value={now(hourly.vapour_pressure_deficit)} unit=" kPa" helpKey="VPD" tooltipOpen={activeTooltip === 'VPD'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Evapotranspiration" value={formatPrecip(now(hourly.evapotranspiration), units)} unit={` ${u.precip}`} helpKey="Evapotranspiration" tooltipOpen={activeTooltip === 'Evapotranspiration'} onToggleTooltip={toggleTooltip} />
          </div>

          <div className="flex flex-col gap-4">
            <ColumnHeading>Hydrology</ColumnHeading>
            <TechnicalRow title="Precip / Rain" value={`${formatPrecip(current.precipitation, units)}/${formatPrecip(current.rain, units)}`} unit={` ${u.precip}`} helpKey="Precipitation" tooltipOpen={activeTooltip === 'Precipitation'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Showers / Snow" value={`${formatPrecip(current.showers, units)}/${formatPrecip(current.snowfall, units)}`} unit={` ${u.precip}`} helpKey="Rain" tooltipOpen={activeTooltip === 'Rain'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Snow Depth" value={formatSnowDepth(now(hourly.snow_depth), units)} unit={` ${u.snow}`} helpKey="Snow Depth" tooltipOpen={activeTooltip === 'Snow Depth'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Weather Code" value={current.weather_code} helpKey="Weather Code" tooltipOpen={activeTooltip === 'Weather Code'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Rain Probability" value={now(hourly.precipitation_probability)} unit="%" helpKey="Rain Probability" tooltipOpen={activeTooltip === 'Rain Probability'} onToggleTooltip={toggleTooltip} />
          </div>

          <div className="flex flex-col gap-4">
            <ColumnHeading>Soil Analysis</ColumnHeading>
            <TechnicalRow title="Soil Temp (0/6/18)" value={`${formatTemp(now(hourly.soil_temperature_0cm), units)}/${formatTemp(now(hourly.soil_temperature_6cm), units)}/${formatTemp(now(hourly.soil_temperature_18cm), units)}`} unit={u.temp} helpKey="Soil Temperature" tooltipOpen={activeTooltip === 'Soil Temperature'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Soil Moisture (Top)" value={now(hourly.soil_moisture_0_to_1cm)} unit=" m³/m³" helpKey="Soil Moisture" tooltipOpen={activeTooltip === 'Soil Moisture'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Moisture (Mid)" value={now(hourly.soil_moisture_3_to_9cm)} unit=" m³/m³" helpKey="Soil Moisture" tooltipOpen={activeTooltip === 'Soil Moisture'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Soil Moisture (Deep)" value={now(hourly.soil_moisture_27_to_81cm)} unit=" m³/m³" helpKey="Soil Moisture" tooltipOpen={activeTooltip === 'Soil Moisture'} onToggleTooltip={toggleTooltip} />
            <TechnicalRow title="Daylight" value={(data.daily.daylight_duration[0] / 3600).toFixed(1)} unit="h" helpKey="Daylight" tooltipOpen={activeTooltip === 'Daylight'} onToggleTooltip={toggleTooltip} />
          </div>
        </div>
      </div>

      {/* 7. Surface Trends Chart */}
      {settings.showChart && (
        <div className="bg-white dark:bg-slate-900 p-10 rounded-[3rem] shadow-2xl border border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3 mb-10 text-slate-900 dark:text-slate-100">
            <BarChart3 size={28} className="text-blue-600" />
            <h3 className="text-2xl font-black tracking-tighter">Surface Trends</h3>
          </div>
          <div className="h-96 w-full min-h-[400px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyData}>
                <defs>
                  <linearGradient id="tempGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={settings.darkMode ? "#1e293b" : "#f1f5f9"} />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: settings.darkMode ? '#64748b' : '#94a3b8', fontWeight: 900 }} dy={20} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: settings.darkMode ? '#64748b' : '#94a3b8', fontWeight: 900 }} unit={u.temp} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '24px', border: 'none',
                    backgroundColor: settings.darkMode ? '#0f172a' : '#ffffff',
                    color: settings.darkMode ? '#f8fafc' : '#1e293b',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', padding: '16px',
                  }}
                  itemStyle={{ fontWeight: 'bold' }}
                  labelStyle={{ fontWeight: '900', marginBottom: '8px', fontSize: '1.1rem' }}
                />
                <Area name="High" type="monotone" dataKey="max" stroke="#2563eb" fillOpacity={1} fill="url(#tempGradient)" strokeWidth={6} animationDuration={1500} />
                <Area name="Low" type="monotone" dataKey="min" stroke="#60a5fa" fillOpacity={0} strokeWidth={3} strokeDasharray="8 6" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 8. Raw Data */}
      {settings.showRawData && (
        <div className="bg-white dark:bg-slate-900 p-10 rounded-[3rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden">
          <div className="flex items-center gap-3 mb-8 text-slate-900 dark:text-slate-100">
            <Database size={28} className="text-blue-600" />
            <h3 className="text-2xl font-black tracking-tighter">Raw Data Stream</h3>
          </div>
          <div className="bg-slate-50 dark:bg-black/40 rounded-3xl p-6 border border-slate-100 dark:border-slate-800">
            <pre className="text-[10px] sm:text-xs overflow-auto max-h-[30rem] text-blue-700 dark:text-blue-400 font-mono leading-loose">
              {JSON.stringify(data, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};

export default WeatherDashboard;
