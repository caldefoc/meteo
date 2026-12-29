import React from 'react';
import {
  Sun, Moon, Cloud, CloudRain, CloudSnow, CloudLightning, CloudFog, CloudDrizzle,
} from 'lucide-react';

interface WmoEntry {
  label: string;
  icon: (isDay: boolean) => React.ReactNode;
}

const clearSky: WmoEntry = {
  label: 'Clear sky',
  icon: (isDay) => isDay ? <Sun className="text-yellow-400" /> : <Moon className="text-blue-300" />,
};

const mainlyClear: WmoEntry = {
  label: 'Mainly clear',
  icon: (isDay) => isDay ? <Sun className="text-yellow-300" /> : <Moon className="text-blue-200" />,
};

const partlyCloudy: WmoEntry = {
  label: 'Partly cloudy',
  icon: (isDay) => <Cloud className={isDay ? 'text-gray-400' : 'text-slate-500'} />,
};

const snow = (label: string, tone: string): WmoEntry => ({
  label,
  icon: () => <CloudSnow className={tone} />,
});

const rain = (label: string, tone: string): WmoEntry => ({
  label,
  icon: () => <CloudRain className={tone} />,
});

const drizzle = (label: string, tone: string): WmoEntry => ({
  label,
  icon: () => <CloudDrizzle className={tone} />,
});

const freezing = (label: string, tone: string): WmoEntry => ({
  label,
  icon: () => <CloudRain className={tone} />,
});

const thunderstorm = (label: string, tone: string): WmoEntry => ({
  label,
  icon: () => <CloudLightning className={tone} />,
});

const WMO: Record<number, WmoEntry> = {
  0: clearSky,
  1: mainlyClear,
  2: partlyCloudy,
  3: { label: 'Overcast', icon: () => <Cloud className="text-gray-500" /> },
  45: { label: 'Fog', icon: () => <CloudFog className="text-gray-300" /> },
  48: { label: 'Depositing rime fog', icon: () => <CloudFog className="text-gray-400" /> },
  51: drizzle('Light drizzle', 'text-blue-300'),
  53: drizzle('Moderate drizzle', 'text-blue-400'),
  55: drizzle('Dense drizzle', 'text-blue-500'),
  56: drizzle('Light freezing drizzle', 'text-cyan-300'),
  57: drizzle('Dense freezing drizzle', 'text-cyan-400'),
  61: rain('Slight rain', 'text-blue-400'),
  63: rain('Moderate rain', 'text-blue-500'),
  65: rain('Heavy rain', 'text-blue-600'),
  66: freezing('Light freezing rain', 'text-cyan-400'),
  67: freezing('Heavy freezing rain', 'text-cyan-500'),
  71: snow('Slight snow', 'text-blue-300'),
  73: snow('Moderate snow', 'text-blue-400'),
  75: snow('Heavy snow', 'text-blue-500'),
  77: snow('Snow grains', 'text-blue-300'),
  80: rain('Slight rain showers', 'text-blue-400'),
  81: rain('Moderate rain showers', 'text-blue-500'),
  82: rain('Violent rain showers', 'text-blue-600'),
  85: snow('Slight snow showers', 'text-blue-400'),
  86: snow('Heavy snow showers', 'text-blue-500'),
  95: thunderstorm('Thunderstorm', 'text-purple-500'),
  96: thunderstorm('Thunderstorm with slight hail', 'text-purple-600'),
  99: thunderstorm('Thunderstorm with heavy hail', 'text-purple-700'),
};

const UNKNOWN: WmoEntry = { label: 'Unknown', icon: () => <Cloud className="text-gray-300" /> };

export const getInterpretation = (code: number, isDay: boolean) => {
  const entry = WMO[code] ?? UNKNOWN;
  return { label: entry.label, icon: entry.icon(isDay) };
};

export const HELP_TEXTS: Record<string, string> = {
  "Temp / Apparent": "The comparison between the measured air temperature and the apparent 'feels-like' temperature which accounts for wind and humidity.",
  "Relative Humidity": "The percentage of water vapor present in the air relative to the amount needed for saturation at the same temperature.",
  "Dew Point": "The temperature at which air becomes saturated with water vapor and dew begins to form.",
  "Surface Pressure": "The weight of the atmosphere above the unit area of the Earth's surface at this specific elevation.",
  "Pressure (MSL)": "Atmospheric pressure adjusted to Mean Sea Level, allowing for comparison across different altitudes.",
  "Cloud Cover": "The fraction of the sky obscured by clouds. Low clouds are below 2km, Mid 2-6km, High above 6km.",
  "Total Cloudage": "The combined sky coverage across all cloud layers (low, medium, and high).",
  "Wind Speed": "The rate of air movement, usually measured at 10 meters above ground, but here also provided for higher altitudes (80m, 120m, 180m).",
  "Wind Direction": "The compass bearing from which the wind is blowing. 0° is North, 90° is East.",
  "Wind Gusts": "Sudden, brief increases in wind speed above the average constant speed.",
  "Shortwave Radiation": "Total solar energy (visible and UV) reaching a horizontal surface from the entire sky.",
  "Direct Radiation": "Solar energy reaching the surface directly from the sun's disk without being scattered.",
  "DNI": "Direct Normal Irradiance is the amount of solar radiation received per unit area perpendicular to the rays.",
  "VPD": "Vapour Pressure Deficit is the difference between air moisture and the saturation point, critical for plant stress assessment.",
  "Evapotranspiration": "The total volume of water evaporated from soil and transpired by plants into the atmosphere.",
  "Precipitation": "Any product of the condensation of atmospheric water vapor that falls under gravitational pull (Rain, Snow, Sleet).",
  "Rain": "Liquid water droplets falling from clouds when they become too heavy.",
  "Showers": "Precipitation characterized by sudden start and stop, and rapid changes in intensity.",
  "Snowfall": "Solid precipitation in the form of ice crystals.",
  "Snow Depth": "The accumulation of snow currently sitting on the ground surface.",
  "Weather Code": "WMO code representing the specific meteorological conditions observed.",
  "Rain Probability": "The statistical likelihood of measurable precipitation occurring within the hour.",
  "Freezing Level": "The altitude in the atmosphere where the temperature is exactly 0°C.",
  "Soil Temperature": "The heat level measured in the ground at various depths (0cm, 6cm, 18cm).",
  "Soil Moisture": "The water content within soil layers, vital for plant growth and runoff prediction.",
  "Daylight": "The total time between sunrise and sunset.",
  "Exposure": "The actual duration of direct sunshine reaching the ground during the day.",
};

export const DEFAULT_SETTINGS = {
  showChart: true,
  showMap: true,
  showRawData: false,
  darkMode: true,
  units: 'metric' as const,
  visibleMetrics: {
    humidity: true,
    windSpeed: true,
    apparentTemp: true,
    cloudCover: true,
    precipitation: true,
  },
};
