
import React, { useMemo, useState } from 'react';
import { 
  Thermometer, Droplets, Wind, Cloud, Umbrella, 
  Sunrise, Sunset, Map as MapIcon, BarChart3, Database,
  CalendarDays, Clock, HelpCircle, Activity, 
  SunMedium, Zap, Snowflake, Microscope, Gauge, CloudRain
} from 'lucide-react';
import { 
  XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, AreaChart, Area 
} from 'recharts';
import { WeatherData, AppSettings } from '../types';
import { getInterpretation, HELP_TEXTS } from '../constants';
import MapView from './MapView';

interface Props {
  data: WeatherData;
  settings: AppSettings;
}

const WeatherDashboard: React.FC<Props> = ({ data, settings }) => {
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);
  
  const current = data.current;

  // Helper to determine if a specific ISO time is during daylight hours
  const isDaylightTime = (isoTime: string) => {
    const time = new Date(isoTime).getTime();
    const sunrise = new Date(data.daily.sunrise[0]).getTime();
    const sunset = new Date(data.daily.sunset[0]).getTime();
    return time >= sunrise && time <= sunset;
  };

  const currentInterpretation = getInterpretation(current.weather_code, isDaylightTime(current.time));

  const dailyData = useMemo(() => {
    return data.daily.time.map((time, i) => ({
      date: new Date(time).toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' }),
      max: data.daily.temperature_2m_max[i],
      min: data.daily.temperature_2m_min[i],
      code: data.daily.weather_code[i],
    }));
  }, [data]);

  const hourlyData = useMemo(() => {
    return data.hourly.time.slice(0, 48).map((time, i) => ({
      timeValue: time,
      hour: new Date(time).getHours() + ':00',
      temp: data.hourly.temperature_2m[i],
      code: data.hourly.weather_code[i],
    }));
  }, [data]);

  const SmallMetricBox = ({ icon, label, value, unit }: { icon: React.ReactNode, label: string, value: any, unit: string }) => (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-800 flex items-center gap-4">
      <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl text-blue-600 dark:text-blue-400">
        {icon}
      </div>
      <div className="flex flex-col overflow-hidden">
        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-black uppercase tracking-widest truncate">{label}</span>
        <span className="text-lg font-black dark:text-white truncate">{value}{unit}</span>
      </div>
    </div>
  );

  const TechnicalRow = ({ title, value, unit, helpKey }: { title: string, value: any, unit: string, helpKey: string }) => (
    <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-transparent hover:border-blue-500/20 transition-all group relative">
      <div className="flex items-center gap-2">
        <span className="text-sm font-bold text-slate-500 dark:text-slate-400">{title}</span>
        <button 
          onClick={() => setActiveTooltip(activeTooltip === helpKey ? null : helpKey)}
          className="text-slate-300 dark:text-slate-600 hover:text-blue-500 dark:hover:text-blue-400 transition-colors"
        >
          <HelpCircle size={14} />
        </button>
        {activeTooltip === helpKey && (
          <div className="absolute bottom-full left-0 mb-3 w-56 p-4 bg-slate-950 text-white text-[11px] rounded-2xl shadow-2xl z-50 animate-in fade-in zoom-in slide-in-from-bottom-2 border border-slate-700 font-medium leading-relaxed">
            {HELP_TEXTS[helpKey] || "Meteorological data point."}
            <div className="absolute top-full left-4 border-8 border-transparent border-t-slate-950"></div>
          </div>
        )}
      </div>
      <span className="text-sm font-black dark:text-white">{value}{unit}</span>
    </div>
  );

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
      <div className={`relative overflow-hidden rounded-[3rem] p-12 text-white shadow-2xl transition-all duration-1000 ${isDaylightTime(current.time) ? 'bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-900' : 'bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900'}`}>
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-10">
          <div className="flex flex-col gap-3 text-center md:text-left">
            <span className="bg-white/20 backdrop-blur-md px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest w-fit mx-auto md:mx-0">
              Station Data
            </span>
            <div className="text-[10rem] font-black tracking-tighter leading-none">{Math.round(current.temperature_2m)}°</div>
            <div className="text-4xl font-black tracking-tight">{currentInterpretation.label}</div>
            <div className="text-xl font-bold opacity-80">Feels like {current.apparent_temperature}°</div>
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

      {/* 3. Hourly Forecast */}
      <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] shadow-2xl border border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3 mb-8 text-slate-900 dark:text-slate-100">
          <Clock size={28} className="text-blue-600" />
          <h3 className="text-2xl font-black tracking-tighter">Hourly Timeline</h3>
        </div>
        <div className="flex overflow-x-auto gap-4 pb-4 custom-scrollbar">
          {hourlyData.map((h, i) => {
            const hInterp = getInterpretation(h.code, isDaylightTime(h.timeValue));
            return (
              <div key={i} className="min-w-[100px] flex flex-col items-center p-4 bg-slate-50 dark:bg-slate-800/30 rounded-2xl gap-2 border border-transparent hover:border-blue-500/20">
                <span className="text-xs font-bold text-slate-400">{h.hour}</span>
                <span className="text-blue-500 scale-110">{hInterp.icon}</span>
                <span className="font-black dark:text-white">{Math.round(h.temp)}°</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Daily Breakdown (Moved here) */}
      <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] shadow-2xl border border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3 mb-8 text-slate-900 dark:text-slate-100">
          <CalendarDays size={28} className="text-blue-600" />
          <h3 className="text-2xl font-black tracking-tighter">{dailyData.length}-Day Outlook</h3>
        </div>
        <div className="flex overflow-x-auto gap-4 pb-6 custom-scrollbar">
          {dailyData.map((day, i) => {
            const dayInterp = getInterpretation(day.code, true);
            return (
              <div key={i} className="min-w-[140px] bg-slate-50 dark:bg-slate-800/50 p-6 rounded-[2rem] flex flex-col items-center text-center gap-4 border border-transparent hover:border-blue-500/50 transition-all cursor-default group">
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

      {/* 5. 8 Small Graphics Grid (2 per line) */}
      <div className="grid grid-cols-2 gap-4">
        <SmallMetricBox icon={<Droplets size={24} />} label="Humidity" value={current.relative_humidity_2m} unit="%" />
        <SmallMetricBox icon={<Gauge size={24} />} label="Pressure" value={current.surface_pressure} unit=" hPa" />
        
        <SmallMetricBox icon={<Wind size={24} />} label="Wind Speed" value={current.wind_speed_10m} unit=" km/h" />
        <SmallMetricBox icon={<Zap size={24} />} label="Wind Gusts" value={current.wind_gusts_10m} unit=" km/h" />
        
        <SmallMetricBox icon={<Sunrise size={24} />} label="Day Cycle" value={new Date(data.daily.sunrise[0]).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} unit="" />
        <SmallMetricBox icon={<SunMedium size={24} />} label="Exposure" value={(data.daily.sunshine_duration[0] / 3600).toFixed(1)} unit="h" />
        
        <SmallMetricBox icon={<Umbrella size={24} />} label="Precipitation" value={current.precipitation} unit=" mm" />
        <SmallMetricBox icon={<CloudRain size={24} />} label="Rain" value={current.rain} unit=" mm" />
      </div>

      {/* 6. Technical Data Summary with Full Tooltips for every item */}
      <div className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] shadow-2xl border border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3 mb-10">
          <Microscope size={28} className="text-blue-600" />
          <h3 className="text-2xl font-black tracking-tighter">Meteorological Details</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <div className="flex flex-col gap-4">
            <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest ml-4 mb-2 flex items-center gap-2">
              Thermodynamics <div className="h-px flex-1 bg-blue-100 dark:bg-blue-900/30"></div>
            </h4>
            <TechnicalRow title="Temp / Apparent" value={`${current.temperature_2m}/${current.apparent_temperature}`} unit="°C" helpKey="Temp / Apparent" />
            <TechnicalRow title="Relative Humidity" value={current.relative_humidity_2m} unit="%" helpKey="Relative Humidity" />
            <TechnicalRow title="Dew Point" value={data.hourly.dew_point_2m[0]} unit="°C" helpKey="Dew Point" />
            <TechnicalRow title="Surface Pressure" value={current.surface_pressure} unit=" hPa" helpKey="Surface Pressure" />
            <TechnicalRow title="Freezing Level" value={data.hourly.freezing_level_height[0]} unit=" m" helpKey="Freezing Level" />
          </div>

          <div className="flex flex-col gap-4">
            <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest ml-4 mb-2 flex items-center gap-2">
              Aerodynamics <div className="h-px flex-1 bg-blue-100 dark:bg-blue-900/30"></div>
            </h4>
            <TechnicalRow title="Wind (10m/80m)" value={`${current.wind_speed_10m}/${data.hourly.wind_speed_80m[0]}`} unit=" km/h" helpKey="Wind Speed" />
            <TechnicalRow title="Wind (120m/180m)" value={`${data.hourly.wind_speed_120m[0]}/${data.hourly.wind_speed_180m[0]}`} unit=" km/h" helpKey="Wind Speed" />
            <TechnicalRow title="Direction (10m)" value={current.wind_direction_10m} unit="°" helpKey="Wind Direction" />
            <TechnicalRow title="Wind Gusts (10m)" value={current.wind_gusts_10m} unit=" km/h" helpKey="Wind Gusts" />
            <TechnicalRow title="Pressure (MSL)" value={current.pressure_msl} unit=" hPa" helpKey="Pressure (MSL)" />
          </div>

          <div className="flex flex-col gap-4">
            <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest ml-4 mb-2 flex items-center gap-2">
              Cloud Layers <div className="h-px flex-1 bg-blue-100 dark:bg-blue-900/30"></div>
            </h4>
            <TechnicalRow title="Cloud Cover (Low)" value={current.cloud_cover_low} unit="%" helpKey="Cloud Cover" />
            <TechnicalRow title="Cloud Cover (Mid)" value={current.cloud_cover_mid} unit="%" helpKey="Cloud Cover" />
            <TechnicalRow title="Cloud Cover (High)" value={current.cloud_cover_high} unit="%" helpKey="Cloud Cover" />
            <TechnicalRow title="Total Cloudage" value={current.cloud_cover} unit="%" helpKey="Total Cloudage" />
            <TechnicalRow title="Freezing Height" value={data.hourly.freezing_level_height[0]} unit=" m" helpKey="Freezing Height" />
          </div>

          <div className="flex flex-col gap-4">
            <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest ml-4 mb-2 flex items-center gap-2">
              Solar / Bio <div className="h-px flex-1 bg-blue-100 dark:bg-blue-900/30"></div>
            </h4>
            <TechnicalRow title="Shortwave Radiation" value={data.hourly.shortwave_radiation[0]} unit=" W/m²" helpKey="Shortwave Radiation" />
            <TechnicalRow title="Direct Radiation" value={data.hourly.direct_radiation[0]} unit=" W/m²" helpKey="Direct Radiation" />
            <TechnicalRow title="Normal Irradiance" value={data.hourly.direct_normal_irradiance[0]} unit=" W/m²" helpKey="DNI" />
            <TechnicalRow title="VPD" value={data.hourly.vapour_pressure_deficit[0]} unit=" kPa" helpKey="VPD" />
            <TechnicalRow title="Evapotranspiration" value={data.hourly.evapotranspiration[0]} unit=" mm" helpKey="Evapotranspiration" />
          </div>

          <div className="flex flex-col gap-4">
            <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest ml-4 mb-2 flex items-center gap-2">
              Hydrology <div className="h-px flex-1 bg-blue-100 dark:bg-blue-900/30"></div>
            </h4>
            <TechnicalRow title="Precip / Rain" value={`${current.precipitation}/${current.rain}`} unit=" mm" helpKey="Precipitation" />
            <TechnicalRow title="Showers / Snow" value={`${current.showers}/${current.snowfall}`} unit=" mm" helpKey="Rain" />
            <TechnicalRow title="Snow Depth" value={data.hourly.snow_depth[0]} unit=" cm" helpKey="Snow Depth" />
            <TechnicalRow title="Weather Code" value={current.weather_code} unit="" helpKey="Weather Code" />
            <TechnicalRow title="Rain Probability" value={data.hourly.precipitation_probability[0]} unit="%" helpKey="Rain Probability" />
          </div>

          <div className="flex flex-col gap-4">
            <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest ml-4 mb-2 flex items-center gap-2">
              Soil Analysis <div className="h-px flex-1 bg-blue-100 dark:bg-blue-900/30"></div>
            </h4>
            <TechnicalRow title="Soil Temp (0/6/18)" value={`${data.hourly.soil_temperature_0cm[0]}/${data.hourly.soil_temperature_6cm[0]}/${data.hourly.soil_temperature_18cm[0]}`} unit="°C" helpKey="Soil Temperature" />
            <TechnicalRow title="Soil Moisture (Top)" value={data.hourly.soil_moisture_0_to_1cm[0]} unit=" m³/m³" helpKey="Soil Moisture" />
            <TechnicalRow title="Soil Moisture (Deep)" value={data.hourly.soil_moisture_27_to_81cm[0]} unit=" m³/m³" helpKey="Soil Moisture" />
            <TechnicalRow title="Moisture (Mid)" value={data.hourly.soil_moisture_3_to_9cm[0]} unit=" m³/m³" helpKey="Soil Moisture" />
            <TechnicalRow title="Daylight" value={(data.daily.daylight_duration[0] / 3600).toFixed(1)} unit="h" helpKey="Daylight" />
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
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={settings.darkMode ? "#1e293b" : "#f1f5f9"} />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize: 11, fill: settings.darkMode ? '#64748b' : '#94a3b8', fontWeight: 900}} dy={20} />
                <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12, fill: settings.darkMode ? '#64748b' : '#94a3b8', fontWeight: 900}} unit="°" />
                <Tooltip 
                  contentStyle={{ 
                    borderRadius: '24px', border: 'none', 
                    backgroundColor: settings.darkMode ? '#0f172a' : '#ffffff',
                    color: settings.darkMode ? '#f8fafc' : '#1e293b',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)', padding: '16px'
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
