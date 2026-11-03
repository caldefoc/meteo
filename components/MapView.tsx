
import React from 'react';

interface Props {
  lat: number;
  lon: number;
}

const MapView: React.FC<Props> = ({ lat, lon }) => {
  // We use an OpenStreetMap iframe as a simple alternative to complex Leaflet setup in dynamic environments
  const zoom = 10;
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lon-0.1},${lat-0.1},${lon+0.1},${lat+0.1}&layer=mapnik&marker=${lat},${lon}`;

  return (
    <div className="w-full h-full relative group">
      <iframe
        width="100%"
        height="100%"
        frameBorder="0"
        scrolling="no"
        marginHeight={0}
        marginWidth={0}
        src={mapUrl}
        className="transition-all duration-1000 dark:grayscale dark:invert-[0.85] dark:hue-rotate-180 dark:brightness-[0.9] group-hover:scale-105"
      ></iframe>
      {/* Glossy overlay */}
      <div className="absolute inset-0 pointer-events-none ring-1 ring-inset ring-black/5 rounded-2xl bg-gradient-to-t from-black/10 to-transparent"></div>
    </div>
  );
};

export default MapView;
