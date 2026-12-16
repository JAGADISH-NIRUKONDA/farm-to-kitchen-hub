'use client';

import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { apiFetch } from '@/lib/api';
import { deliveryPoint } from '@/lib/deliveryPoint';
import type { Lang } from '@/lib/i18n';

type Stop = {
  destination: boolean;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  village_or_area: string;
  village_te: string | null;
};

const labels = {
  en: {
    title: 'Delivery locations', pickup: 'Farm pickup', kitchen: 'Kitchen delivery',
    loading: 'Loading locations…', unavailable: 'Locations unavailable. Close and reopen to retry.',
    missing: 'Coordinates unavailable', address: 'Address unavailable',
    error: 'Map could not load fully.', google: 'Open destination in Google Maps',
  },
  te: {
    title: 'డెలివరీ ప్రాంతాలు', pickup: 'పొలం వద్ద సేకరణ', kitchen: 'వంటశాలకు డెలివరీ',
    loading: 'ప్రాంతాలు లోడ్ అవుతున్నాయి…', unavailable: 'ప్రాంతాలు అందుబాటులో లేవు. మళ్లీ తెరవండి.',
    missing: 'అక్షాంశం, రేఖాంశం అందుబాటులో లేవు', address: 'చిరునామా అందుబాటులో లేదు',
    error: 'మ్యాప్ పూర్తిగా లోడ్ కాలేదు.', google: 'గమ్యస్థానాన్ని Google Mapsలో తెరవండి',
  },
};

export function DeliveryLocations({ id, lang }: { id: number; lang: Lang }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="min-w-0 rounded-xl border border-emerald-100 p-3 text-sm"
      onToggle={event => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-bold text-emerald-800">{labels[lang].title}</summary>
      {open && <LocationPanel id={id} lang={lang} />}
    </details>
  );
}

function LocationPanel({ id, lang }: { id: number; lang: Lang }) {
  const t = labels[lang];
  const [stops, setStops] = useState<Stop[] | null>(null);
  const [mapError, setMapError] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    apiFetch<{ locations: Stop[] }>(`/deliveries/${id}/locations`)
      .then(result => { if (active) setStops(result.locations); })
      .catch(() => { if (active) setStops([]); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    const element = container.current;
    if (!element || !stops) return;
    let active = true;
    let map: import('leaflet').Map | undefined;
    let observer: ResizeObserver | undefined;
    import('leaflet').then(L => {
      if (!active) return;
      map = L.map(element, { scrollWheelZoom: false });
      const view = map;
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        referrerPolicy: 'strict-origin-when-cross-origin',
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).on('tileerror', () => { if (active) setMapError(true); }).addTo(view);
      const bounds = L.latLngBounds([]);
      stops.forEach((stop, index) => {
        const point = deliveryPoint(stop);
        if (!point) return;
        bounds.extend(point);
        const title = stop.destination ? t.kitchen : t.pickup;
        const icon = L.divIcon({
          className: '', iconSize: [28, 28],
          html: `<span class="grid h-7 w-7 place-items-center rounded-full border-2 border-white font-bold text-white shadow ${stop.destination ? 'bg-blue-700' : 'bg-emerald-800'}">${index + 1}</span>`,
        });
        L.marker(point, { icon, title, alt: title }).bindTooltip(title).addTo(view);
      });
      const fit = () => view.invalidateSize().fitBounds(bounds, { padding: [32, 32], maxZoom: 16, animate: false });
      fit();
      observer = new ResizeObserver(fit);
      observer.observe(element);
    }).catch(() => { if (active) setMapError(true); });
    return () => {
      active = false;
      observer?.disconnect();
      map?.remove();
    };
  }, [stops, t]);

  if (!stops?.length) return <p role="status">{stops ? t.unavailable : t.loading}</p>;
  return (
    <div className="mt-3 space-y-3">
      <ol className="grid gap-3 sm:grid-cols-2">
        {stops.map((stop, index) => {
          const point = deliveryPoint(stop);
          const address = stop.address?.trim() || (lang === 'te' && stop.village_te?.trim()) || stop.village_or_area?.trim();
          const query = point?.join(',') || address;
          return (
            <li key={index} className="min-w-0 break-words">
              <strong className={stop.destination ? 'text-blue-700' : 'text-emerald-800'}>
                {index + 1}. {stop.destination ? t.kitchen : t.pickup}
              </strong>
              <p>{address || t.address}</p>
              {!point && <p className="text-xs">{t.missing}</p>}
              {stop.destination && query && (
                <a className="mt-2 inline-block rounded-lg bg-blue-700 px-3 py-2 text-white"
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`}
                  target="_blank" rel="noopener noreferrer">{t.google}</a>
              )}
            </li>
          );
        })}
      </ol>
      {stops.some(deliveryPoint) && <div ref={container} aria-label={t.title} role="region"
        className="relative isolate h-64 w-full rounded-lg md:h-80" />}
      {mapError && <p role="status">{t.error}</p>}
    </div>
  );
}
