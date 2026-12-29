
import React, { useState } from 'react';

interface Props {
  lat: number;
  lon: number;
}

const MapView: React.FC<Props> = ({ lat, lon }) => {
  // A transparent shield sits over the iframe until the user taps it. Without this the
  // cross-origin map document eats every touch drag, so the page can't be scrolled past it.
  const [interactive, setInteractive] = useState(false);
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lon - 0.1},${lat - 0.1},${lon + 0.1},${lat + 0.1}&layer=mapnik&marker=${lat},${lon}`;

  return (
    <div className="w-full h-full relative group" onMouseLeave={() => setInteractive(false)}>
      <iframe
        title="Location map"
        width="100%"
        height="100%"
        frameBorder="0"
        scrolling="no"
        marginHeight={0}
        marginWidth={0}
        src={mapUrl}
        className={`transition-all duration-1000 dark:grayscale dark:invert-[0.85] dark:hue-rotate-180 dark:brightness-[0.9] group-hover:scale-105 ${
          interactive ? '' : 'pointer-events-none'
        }`}
      ></iframe>
      {/* Glossy overlay */}
      <div className="absolute inset-0 pointer-events-none ring-1 ring-inset ring-black/5 rounded-2xl bg-gradient-to-t from-black/10 to-transparent"></div>
      {!interactive && (
        <button
          type="button"
          aria-label="Interact with map"
          onClick={() => setInteractive(true)}
          className="absolute inset-0 w-full h-full bg-transparent cursor-pointer"
        >
          <span className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/60 text-white text-xs font-bold whitespace-nowrap pointer-events-none">
            Tap to interact
          </span>
        </button>
      )}
      {interactive && (
        <button
          type="button"
          onClick={() => setInteractive(false)}
          className="absolute top-3 left-3 z-10 px-3 py-1.5 rounded-full bg-black/60 text-white text-xs font-bold"
        >
          Done
        </button>
      )}
    </div>
  );
};

export default MapView;
