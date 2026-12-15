'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Circle, Clock3, RefreshCw, Truck, UserRound } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import type { Lang } from '@/lib/i18n';
import { nextDeliveryStatus } from '@/lib/driverDeliveryProgress';
import type { DeliveryProgressStatus } from '@/lib/driverDeliveryProgress';

type TrackingEventName =
  | 'DELIVERY_ASSIGNED'
  | 'ARRIVED_AT_FARM'
  | 'PICKUP_STARTED'
  | 'PRODUCE_PICKED_UP'
  | 'IN_TRANSIT'
  | 'ARRIVED_AT_DESTINATION'
  | 'DELIVERED';

interface TrackingEvent {
  event_name: TrackingEventName;
  status: string;
  timestamp: string;
  notes: string | null;
  actor: { user_id: number; full_name: string; role: string } | null;
}

interface DeliveryTracking {
  delivery: {
    delivery_id: number;
    order_id: number;
    order_code: string;
    current_status: string;
    assignment_status: string;
    last_updated_at: string | null;
    is_completed: boolean;
  };
  driver: {
    user_id: number;
    full_name: string;
    phone: string;
    vehicle_type: string | null;
    vehicle_registration: string | null;
  } | null;
  events: TrackingEvent[];
}

const EVENT_ORDER: TrackingEventName[] = [
  'DELIVERY_ASSIGNED',
  'ARRIVED_AT_FARM',
  'PICKUP_STARTED',
  'PRODUCE_PICKED_UP',
  'IN_TRANSIT',
  'ARRIVED_AT_DESTINATION',
  'DELIVERED',
];

const COPY = {
  en: {
    title: 'Delivery tracking', current: 'Current status', updated: 'Last updated',
    assigned: 'Delivery assigned', arrivedFarm: 'Arrived at farm', pickupStarted: 'Pickup started',
    pickedUp: 'Produce picked up', inTransit: 'In transit', destination: 'Arrived at destination',
    delivered: 'Delivered', pending: 'Pending', complete: 'Delivery complete',
    loading: 'Loading tracking…', empty: 'Tracking will begin when a driver is assigned.',
    retry: 'Retry', driver: 'Driver', actor: 'Updated by',
    advance: 'Mark next step', updating: 'Updating…',
  },
  te: {
    title: 'డెలివరీ ట్రాకింగ్', current: 'ప్రస్తుత స్థితి', updated: 'చివరిగా నవీకరించారు',
    assigned: 'డెలివరీ కేటాయించారు', arrivedFarm: 'పొలానికి చేరుకున్నారు', pickupStarted: 'పికప్ ప్రారంభమైంది',
    pickedUp: 'పంటను తీసుకున్నారు', inTransit: 'రవాణాలో ఉంది', destination: 'గమ్యస్థానానికి చేరుకుంది',
    delivered: 'డెలివరీ పూర్తయింది', pending: 'పెండింగ్', complete: 'డెలివరీ పూర్తయింది',
    loading: 'ట్రాకింగ్ లోడ్ అవుతోంది…', empty: 'డ్రైవర్‌ను కేటాయించిన తర్వాత ట్రాకింగ్ ప్రారంభమవుతుంది.',
    retry: 'మళ్లీ ప్రయత్నించండి', driver: 'డ్రైవర్', actor: 'నవీకరించినవారు',
    advance: 'తదుపరి దశను గుర్తించండి', updating: 'నవీకరిస్తోంది…',
  },
} as const;

function eventLabel(eventName: TrackingEventName, lang: Lang) {
  const copy = COPY[lang];
  switch (eventName) {
    case 'DELIVERY_ASSIGNED': return copy.assigned;
    case 'ARRIVED_AT_FARM': return copy.arrivedFarm;
    case 'PICKUP_STARTED': return copy.pickupStarted;
    case 'PRODUCE_PICKED_UP': return copy.pickedUp;
    case 'IN_TRANSIT': return copy.inTransit;
    case 'ARRIVED_AT_DESTINATION': return copy.destination;
    case 'DELIVERED': return copy.delivered;
  }
}

function deliveryStatusLabel(status: DeliveryProgressStatus, lang: Lang) {
  switch (status) {
    case 'PICKED_UP': return eventLabel('PRODUCE_PICKED_UP', lang);
    case 'IN_TRANSIT': return eventLabel('IN_TRANSIT', lang);
    case 'ARRIVED_AT_DESTINATION': return eventLabel('ARRIVED_AT_DESTINATION', lang);
    case 'DELIVERED': return eventLabel('DELIVERED', lang);
  }
}

export function DeliveryTrackingTimeline({
  deliveryId,
  lang,
  refreshToken = 0,
  onAdvance,
  advancing = false,
}: {
  deliveryId: number;
  lang: Lang;
  refreshToken?: number;
  onAdvance?: (status: DeliveryProgressStatus) => void;
  advancing?: boolean;
}) {
  const [tracking, setTracking] = useState<DeliveryTracking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const copy = COPY[lang];

  useEffect(() => {
    const abortController = new AbortController();
    let active = true;

    const refresh = async (initial = false) => {
      try {
        const response = await apiFetch<{ data: DeliveryTracking }>(
          `/deliveries/${deliveryId}/tracking`,
          { signal: abortController.signal },
        );
        if (!active) return;
        setTracking(response.data);
        setError(null);
      } catch (err) {
        if (!active || (err instanceof Error && err.name === 'AbortError')) return;
        setError(err instanceof Error ? err.message : 'Could not load tracking.');
      } finally {
        if (active && initial) setLoading(false);
      }
    };

    refresh(true);
    const interval = window.setInterval(() => refresh(false), 30_000);
    return () => {
      active = false;
      window.clearInterval(interval);
      abortController.abort();
    };
  }, [deliveryId, refreshToken, retryToken]);

  if (loading && !tracking) {
    return (
      <section className="rounded-2xl border border-emerald-900/10 bg-white p-4" aria-label={copy.loading}>
        <div className="h-4 w-36 animate-pulse rounded bg-emerald-900/10" />
        <div className="mt-4 space-y-3">
          {[0, 1, 2].map((item) => <div key={item} className="h-10 animate-pulse rounded-xl bg-emerald-900/5" />)}
        </div>
      </section>
    );
  }

  if (!tracking) {
    return (
      <section className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
        <p>{error || copy.empty}</p>
        <button type="button" onClick={() => setRetryToken((token) => token + 1)} className="mt-2 inline-flex items-center gap-1 font-bold underline">
          <RefreshCw className="h-3.5 w-3.5" /> {copy.retry}
        </button>
      </section>
    );
  }

  const currentEventIndex = tracking.events.reduce((latest, event) => Math.max(latest, EVENT_ORDER.indexOf(event.event_name)), -1);
  const lastUpdated = tracking.delivery.last_updated_at
    ? new Date(tracking.delivery.last_updated_at).toLocaleString(lang === 'te' ? 'te-IN' : 'en-IN')
    : null;
  const nextStatus = nextDeliveryStatus(tracking.delivery.current_status as DeliveryProgressStatus);

  return (
    <section className="rounded-2xl border border-emerald-900/10 bg-white/90 p-4 shadow-sm" aria-label={copy.title}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest-900 text-white"><Truck className="h-4 w-4" /></span>
          <div>
            <h3 className="text-sm font-extrabold text-forest-900">{copy.title}</h3>
            <p className="mt-0.5 text-[11px] text-emerald-900/65">{copy.current}: <strong>{tracking.delivery.current_status.replace(/_/g, ' ')}</strong></p>
          </div>
        </div>
        {tracking.delivery.is_completed && (
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-[10px] font-extrabold text-emerald-950">{copy.complete}</span>
        )}
      </div>

      {tracking.driver && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-cream px-3 py-2 text-[11px] text-emerald-950">
          <span className="inline-flex items-center gap-1 font-bold"><UserRound className="h-3.5 w-3.5" /> {copy.driver}: {tracking.driver.full_name}</span>
          {tracking.driver.phone && <a className="font-semibold underline" href={`tel:${tracking.driver.phone}`}>{tracking.driver.phone}</a>}
          {tracking.driver.vehicle_type && <span>{tracking.driver.vehicle_type}{tracking.driver.vehicle_registration ? ` · ${tracking.driver.vehicle_registration}` : ''}</span>}
        </div>
      )}

      {tracking.events.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-emerald-900/20 bg-cream/60 px-3 py-4 text-center text-xs text-emerald-900/70">{copy.empty}</div>
      ) : (
        <ol className="mt-4 space-y-0">
          {EVENT_ORDER.map((eventName, index) => {
            const event = tracking.events.find((item) => item.event_name === eventName);
            const completed = Boolean(event) && index <= currentEventIndex;
            return (
              <li key={eventName} className="relative flex gap-3 pb-4 last:pb-0">
                {index < EVENT_ORDER.length - 1 && <span className={`absolute left-[11px] top-6 h-full w-px ${completed ? 'bg-emerald-500' : 'bg-emerald-900/15'}`} />}
                <span className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${completed ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'}`}>
                  {completed ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-3.5 w-3.5" />}
                </span>
                <div className="min-w-0 flex-1 rounded-xl border border-emerald-900/5 px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <p className={`text-xs font-bold ${event ? 'text-forest-900' : 'text-emerald-900/45'}`}>{eventLabel(eventName, lang)}</p>
                    {event ? (
                      <time className="inline-flex items-center gap-1 text-[10px] text-emerald-900/60"><Clock3 className="h-3 w-3" />{new Date(event.timestamp).toLocaleString(lang === 'te' ? 'te-IN' : 'en-IN')}</time>
                    ) : <span className="text-[10px] text-emerald-900/40">{copy.pending}</span>}
                  </div>
                  {event?.notes && <p className="mt-1 break-words text-[11px] text-emerald-900/70">{event.notes}</p>}
                  {event?.actor && <p className="mt-1 text-[10px] text-emerald-900/50">{copy.actor}: {event.actor.full_name}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {onAdvance && nextStatus && nextStatus !== 'DELIVERED' && (
        <button
          type="button"
          onClick={() => onAdvance(nextStatus)}
          disabled={advancing}
          className="mt-3 rounded-xl bg-forest-900 px-3.5 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {advancing ? copy.updating : `${copy.advance}: ${deliveryStatusLabel(nextStatus, lang)}`}
        </button>
      )}

      {lastUpdated && <p className="mt-3 text-right text-[10px] text-emerald-900/50">{copy.updated}: {lastUpdated}</p>}
      {error && <p className="mt-2 text-xs text-red-700" role="status">{error}</p>}
    </section>
  );
}
