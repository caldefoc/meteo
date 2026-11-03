
import React, { useState, useEffect, useCallback } from 'react';
import { Search, MapPin, Settings as SettingsIcon, X, CloudRain, Wind, AlertCircle, RefreshCw } from 'lucide-react';
import { LocationData, WeatherData, AppSettings } from './types';
import { DEFAULT_SETTINGS } from './constants';
import WeatherDashboard from './components/WeatherDashboard';
import Settings from './components/Settings';

const App: React.FC = () => {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationData[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<LocationData | null>(null);
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [forecastDays, setForecastDays] = useState<number>(7);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = localStorage.getItem('meteo_settings');
    return saved ? JSON.parse(saved) : DEFAULT_SETTINGS;
  });

  useEffect(() => {
    localStorage.setItem('meteo_settings', JSON.stringify(settings));
    if (settings.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings.darkMode]);

  const fetchWeather = useCallback(async (lat: number, lon: number, days: number) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        latitude: lat.toString(),
        longitude: lon.toString(),
        current: 'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,snowfall,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
        hourly: 'temperature_2m,relative_humidity_2m,dew_point_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,pressure_msl,surface_pressure,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_speed_80m,wind_speed_120m,wind_speed_180m,wind_direction_10m,wind_direction_80m,wind_direction_120m,wind_direction_180m,wind_gusts_10m,shortwave_radiation,direct_radiation,diffuse_radiation,direct_normal_irradiance,vapour_pressure_deficit,evapotranspiration,soil_temperature_0cm,soil_temperature_6cm,soil_temperature_18cm,soil_moisture_0_to_1cm,soil_moisture_1_to_3cm,soil_moisture_3_to_9cm,soil_moisture_9_to_27cm,soil_moisture_27_to_81cm,freezing_level_height,snow_depth',
        daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,daylight_duration,sunshine_duration,precipitation_sum',
        timezone: 'auto',
        forecast_days: days.toString()
      });

      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
      if (!response.ok) {
        throw new Error('Failed to connect to weather services');
      }
      const data = await response.json();
      setWeatherData(data);
    } catch (err) {
      console.error('Error fetching weather:', err);
      setError('Connection failed. Could not retrieve weather data. Please check your internet connection.');
      setWeatherData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const searchLocations = async (name: string) => {
    if (name.length < 2) return;
    try {
      const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${name}&count=5&language=en&format=json`);
      const data = await response.json();
      setSearchResults(data.results || []);
    } catch (error) {
      console.error('Error searching locations:', error);
    }
  };

  const useCurrentLocation = () => {
    if (navigator.geolocation) {
      setLoading(true);
      setError(null);
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          setSelectedLocation({ id: 0, name: 'My Location', latitude, longitude });
        },
        (error) => {
          console.error(error);
          setLoading(false);
          setError('Location access denied or unavailable.');
        }
      );
    } else {
      setError('Geolocation is not supported by your browser.');
    }
  };

  useEffect(() => {
    if (selectedLocation) {
      fetchWeather(selectedLocation.latitude, selectedLocation.longitude, forecastDays);
    }
  }, [selectedLocation, forecastDays, fetchWeather]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 transition-colors flex flex-col items-center p-4 sm:p-6 lg:p-8">
      {/* Branding */}
      <div className="w-full max-w-2xl mb-4 text-center sm:text-left">
        <div className="flex items-center justify-center sm:justify-start gap-3 mb-6">
          <div className="bg-blue-600 p-2 rounded-2xl shadow-lg shadow-blue-500/20">
            <Wind className="text-white" size={32} />
          </div>
          <h1 className="text-5xl font-black tracking-tighter text-slate-900 dark:text-white">
            Meteo
          </h1>
        </div>
        
        {/* Search Box */}
        <div className="bg-white dark:bg-slate-900 rounded-[2rem] shadow-2xl p-4 border border-white dark:border-slate-800 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Find a city..."
                className="w-full bg-slate-100 dark:bg-slate-800 border-none rounded-2xl py-4 pl-12 pr-4 focus:ring-4 focus:ring-blue-500/20 text-base font-medium dark:text-white placeholder:text-slate-400"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  searchLocations(e.target.value);
                }}
              />
              <Search className="absolute left-4 top-4.5 text-slate-400" size={20} />
              
              {searchResults.length > 0 && query && (
                <div className="absolute top-full left-0 right-0 bg-white dark:bg-slate-900 shadow-2xl rounded-2xl mt-3 overflow-hidden border border-slate-100 dark:border-slate-800 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                  {searchResults.map((loc) => (
                    <button
                      key={loc.id}
                      className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors border-b border-slate-100 dark:border-slate-800 last:border-none flex items-center justify-between"
                      onClick={() => {
                        setSelectedLocation(loc);
                        setQuery('');
                        setSearchResults([]);
                      }}
                    >
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{loc.name}</div>
                        <div className="text-xs text-slate-500">{loc.country} {loc.admin1 ? `• ${loc.admin1}` : ''}</div>
                      </div>
                      <MapPin size={16} className="text-blue-500" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button 
              onClick={useCurrentLocation}
              className="p-4 bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-2xl hover:scale-105 active:scale-95 transition-all shadow-md"
              title="Current location"
            >
              <MapPin size={24} />
            </button>
            <button 
              onClick={() => setShowSettings(true)}
              className="p-4 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl hover:scale-105 active:scale-95 transition-all"
            >
              <SettingsIcon size={24} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Area */}
      <main className="w-full max-w-4xl mt-4">
        {/* Empty State */}
        {!selectedLocation && !loading && !error && (
          <div className="text-center py-24 flex flex-col items-center gap-6">
            <div className="p-10 bg-blue-50 dark:bg-slate-900 rounded-[3rem] shadow-inner">
              <CloudRain size={80} className="text-blue-500 animate-pulse" />
            </div>
            <h2 className="text-4xl font-black dark:text-white tracking-tight">Worldwide visibility.</h2>
            <p className="text-slate-500 dark:text-slate-400 max-w-sm text-lg font-medium">Search for your city or use GPS to unlock high-precision weather tracking.</p>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex flex-col justify-center items-center py-32 gap-6">
            <div className="relative">
              <div className="w-20 h-20 border-8 border-blue-600/20 border-t-blue-600 rounded-full animate-spin"></div>
            </div>
            <p className="text-blue-600 font-bold animate-pulse">Syncing with satellites...</p>
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="flex flex-col justify-center items-center py-32 gap-6 text-center px-4 animate-in fade-in slide-in-from-top-4">
            <div className="p-8 bg-red-50 dark:bg-red-900/20 rounded-[2.5rem] text-red-600 dark:text-red-400">
              <AlertCircle size={64} />
            </div>
            <h3 className="text-2xl font-black dark:text-white">Retrieval Failed</h3>
            <p className="text-slate-500 dark:text-slate-400 max-w-md font-medium leading-relaxed">
              {error}
            </p>
            {selectedLocation && (
              <button 
                onClick={() => fetchWeather(selectedLocation.latitude, selectedLocation.longitude, forecastDays)}
                className="flex items-center gap-2 px-8 py-4 bg-slate-900 dark:bg-white dark:text-slate-900 text-white rounded-2xl font-bold hover:scale-105 active:scale-95 transition-all shadow-xl"
              >
                <RefreshCw size={20} />
                Try Again
              </button>
            )}
          </div>
        )}

        {/* Data Display State */}
        {selectedLocation && weatherData && !loading && !error && (
          <div className="animate-in fade-in duration-500">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 mb-8 px-2">
              <h1 className="text-4xl font-black flex items-center gap-3 dark:text-white tracking-tighter">
                <MapPin className="text-blue-600" size={32} /> {selectedLocation.name}
              </h1>
              <div className="flex bg-white dark:bg-slate-900 rounded-2xl p-1.5 shadow-2xl border border-slate-200 dark:border-slate-800">
                {[1, 3, 7, 14].map((d) => (
                  <button
                    key={d}
                    onClick={() => setForecastDays(d)}
                    className={`px-5 py-2.5 text-sm font-black rounded-xl transition-all ${
                      forecastDays === d 
                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/40' 
                        : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>

            <WeatherDashboard 
              key={`${selectedLocation.latitude}-${selectedLocation.longitude}-${forecastDays}`}
              data={weatherData} 
              settings={settings} 
            />
          </div>
        )}
      </main>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xl z-[100] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden border border-white/20">
            <div className="p-8 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h3 className="text-3xl font-black flex items-center gap-3 dark:text-white tracking-tighter">
                <SettingsIcon size={28} className="text-blue-600" /> Settings
              </h3>
              <button onClick={() => setShowSettings(false)} className="bg-slate-100 dark:bg-slate-800 p-2 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors">
                <X size={24} />
              </button>
            </div>
            <div className="p-8 overflow-y-auto max-h-[60vh] custom-scrollbar">
              <Settings settings={settings} setSettings={setSettings} />
            </div>
            <div className="p-8 bg-slate-50 dark:bg-slate-950/50">
              <button 
                onClick={() => setShowSettings(false)}
                className="w-full py-5 bg-blue-600 text-white font-black text-lg rounded-[1.5rem] hover:bg-blue-700 transition-all shadow-xl shadow-blue-500/25 active:scale-95"
              >
                Close Settings
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="mt-auto pt-16 text-center text-sm font-bold text-slate-400 dark:text-slate-600 pb-12">
        <p>Meteo Weather Dashboard &copy; 2026</p>
      </footer>
    </div>
  );
};

export default App;
