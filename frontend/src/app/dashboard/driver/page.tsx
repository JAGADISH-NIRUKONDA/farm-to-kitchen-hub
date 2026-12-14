'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Camera,
  CheckCircle2,
  MapPin,
  Navigation,
  Phone,
  Scale,
  Snowflake,
  Truck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { formatINR } from '@/lib/i18n';
import { Order } from '@/types';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { OrderStepper } from '@/components/ui/OrderStepper';

type DriverAvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'ON_DELIVERY';

interface DriverAvailability {
  availability_status: DriverAvailabilityStatus;
  availability_updated_at: string | null;
  active_deliveries: number;
}

function DriverDashboardContent() {
  const { user, lang } = useAuth();
  const [deliveries, setDeliveries] = useState<Order[]>([]);
  const [weightInputs, setWeightInputs] = useState<Record<number, string>>({});
  const [tempInputs, setTempInputs] = useState<Record<number, string>>({});
  const [photoConfirmations, setPhotoConfirmations] = useState<Record<number, boolean>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [availability, setAvailability] = useState<DriverAvailability | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilitySaving, setAvailabilitySaving] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [availabilitySuccess, setAvailabilitySuccess] = useState<string | null>(null);

  const fetchAvailability = useCallback(async () => {
    const res = await apiFetch<{ data: { availability: DriverAvailability } }>('/drivers/availability');
    return res.data.availability;
  }, []);

  const loadAvailability = useCallback(async () => {
    if (!user || user.role !== 'driver') return;
    try {
      setAvailability(await fetchAvailability());
      setAvailabilityError(null);
    } catch (err) {
      setAvailabilityError(err instanceof Error ? err.message : 'Could not load availability.');
    } finally {
      setAvailabilityLoading(false);
    }
  }, [fetchAvailability, user]);

  const loadDeliveries = useCallback(async () => {
    if (!user || user.role !== 'driver') return;
    try {
      const res = await apiFetch<{ deliveries: Order[] }>('/deliveries');
      const list = res.deliveries || [];
      setDeliveries(list);

      const nextWeights: Record<number, string> = {};
      const nextTemps: Record<number, string> = {};
      for (const ord of list) {
        nextWeights[ord.id] = String(
          ord.delivery?.actual_pickup_weight_kg ?? ord.delivery?.expected_weight_kg ?? ord.total_weight_kg
        );
        nextTemps[ord.id] = String(ord.delivery?.cold_chain_temp_c ?? 5.2);
      }
      setWeightInputs(nextWeights);
      setTempInputs(nextTemps);
    } catch (err) {
      console.error('Failed to load driver deliveries:', err);
    }
  }, [user]);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  const handleAvailabilityToggle = async () => {
    if (!availability || availability.availability_status === 'ON_DELIVERY' || availabilitySaving) return;
    const nextStatus = availability.availability_status === 'AVAILABLE' ? 'UNAVAILABLE' : 'AVAILABLE';
    setAvailabilitySaving(true);
    setAvailabilityError(null);
    setAvailabilitySuccess(null);
    try {
      const res = await apiFetch<{ data: { availability: DriverAvailability } }>('/drivers/availability', {
        method: 'PATCH',
        body: JSON.stringify({ availability_status: nextStatus }),
      });
      setAvailability(res.data.availability);
      setAvailabilitySuccess(`You are now ${nextStatus === 'AVAILABLE' ? 'online' : 'offline'}.`);
    } catch (err) {
      setAvailabilityError(err instanceof Error ? err.message : 'Could not update availability.');
      try {
        setAvailability(await fetchAvailability());
      } catch {
        // Keep the last known state and show the update error.
      }
    } finally {
      setAvailabilitySaving(false);
    }
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleVerifyPickup = async (orderId: number) => {
    setBusyId(orderId);
    try {
      const res = await apiFetch<{ order: Order; message: string }>(`/deliveries/${orderId}/pickup`, {
        method: 'PATCH',
        body: JSON.stringify({
          actualWeightKg: Number(weightInputs[orderId]),
          coldChainTempC: Number(tempInputs[orderId]),
        }),
      });
      setDeliveries((prev) => prev.map((d) => (d.id === orderId ? res.order : d)));
      showToast(res.message);
    } catch (err) {
      console.error(err);
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyDropoff = async (orderId: number) => {
    setBusyId(orderId);
    try {
      const res = await apiFetch<{ order: Order; message: string }>(`/deliveries/${orderId}/dropoff`, {
        method: 'PATCH',
        body: JSON.stringify({
          dropoffPhotoRef: `POD-CRATE-${orderId}-${Date.now().toString().slice(-4)}`,
        }),
      });
      setDeliveries((prev) => prev.map((d) => (d.id === orderId ? res.order : d)));
      showToast(res.message);
    } catch (err) {
      console.error(err);
    } finally {
      setBusyId(null);
    }
  };

  const activeCount = deliveries.filter((d) => d.status !== 'Delivered').length;
  const completedCount = deliveries.filter((d) => d.status === 'Delivered').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-7">
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed top-20 right-6 z-40 px-4 py-2.5 rounded-full bg-forest-900 text-white text-xs font-bold shadow-xl flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-300" />
          {toast}
        </motion.div>
      )}

      {/* Driver Header */}
      <div className="glass-card rounded-3xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-900 text-xs font-extrabold border border-sky-200">
              Cold-Chain Fleet Console
            </span>
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200 flex items-center gap-1">
              <Snowflake className="w-3.5 h-3.5 text-sky-600" />
              Reefer Temp Optimal (4°C – 6°C)
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-forest-900">
            {user?.business_name || 'Suresh Logistics, AP07'}
          </h1>
          <p className="text-sm text-emerald-900/70">
            Driver: <strong>{user?.full_name || 'Suresh Babu'}</strong> • Namburu & Mangalagiri Farms → Guntur Kitchens
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-3 rounded-2xl bg-white border border-emerald-900/15 min-w-[205px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-bold text-emerald-900/70">Availability</span>
              <span
                aria-live="polite"
                className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                  availability?.availability_status === 'AVAILABLE'
                    ? 'bg-emerald-100 text-emerald-900'
                    : availability?.availability_status === 'ON_DELIVERY'
                    ? 'bg-sky-100 text-sky-900'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {availabilityLoading
                  ? 'Loading…'
                  : availability?.availability_status.replace('_', ' ') || 'Unavailable'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleAvailabilityToggle}
              disabled={availabilityLoading || availabilitySaving || !availability || availability.availability_status === 'ON_DELIVERY'}
              aria-pressed={availability?.availability_status === 'AVAILABLE'}
              className="mt-2 w-full px-3 py-2 rounded-xl bg-forest-900 text-white text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {availabilityLoading ? 'Loading status…' : availabilitySaving ? 'Updating…' : availability?.availability_status === 'AVAILABLE' ? 'Go offline' : 'Go online'}
            </button>
            {availability?.availability_status === 'ON_DELIVERY' && (
              <p className="mt-1 text-[10px] text-sky-900/75">Managed while deliveries are active</p>
            )}
            {availabilityError && <p role="alert" className="mt-1 text-[10px] text-red-700">{availabilityError}</p>}
            {availabilitySuccess && <p role="status" className="mt-1 text-[10px] text-emerald-800">{availabilitySuccess}</p>}
          </div>
          <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-center">
            <span className="text-[11px] font-bold text-amber-800 block">Active Stops</span>
            <span className="text-2xl font-extrabold text-amber-900 tabular-nums">{activeCount}</span>
          </div>
          <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
            <span className="text-[11px] font-bold text-emerald-800 block">Delivered</span>
            <span className="text-2xl font-extrabold text-forest-900 tabular-nums">{completedCount}</span>
          </div>
        </div>
      </div>

      {/* Connected Route Timeline Cards */}
      <div className="relative pl-4 sm:pl-6 space-y-6 before:content-[''] before:absolute before:left-[15px] sm:before:left-[23px] before:top-6 before:bottom-6 before:w-0.5 before:bg-gradient-to-b before:from-forest-900 before:via-harvest-500 before:to-emerald-500">
        {deliveries.map((order, idx) => {
          const delivery = order.delivery;
          const pickupDone = Boolean(delivery?.pickup_verified);
          const dropoffDone = Boolean(delivery?.dropoff_verified);
          const uniqueVillages = Array.from(new Set(order.items.map((i) => i.farmer_village)));
          const firstFarmerPhone = order.items[0]?.farmer_phone || '+91 94401 33445';

          return (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06 }}
              className="relative glass-card rounded-3xl p-5 sm:p-6 space-y-5"
            >
              {/* Timeline node dot */}
              <span
                className={`absolute -left-[22px] sm:-left-[30px] top-7 w-4 h-4 rounded-full border-2 border-white shadow ${
                  dropoffDone ? 'bg-emerald-500' : pickupDone ? 'bg-amber-500' : 'bg-forest-900'
                }`}
              />

              {/* Route Header */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-emerald-900/10">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-forest-900 text-white text-xs font-extrabold flex items-center justify-center tabular-nums">
                      #{idx + 1}
                    </span>
                    <span className="font-extrabold text-base text-forest-900 tabular-nums">
                      {order.order_code}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-forest-900 text-xs font-bold">
                      {delivery?.crate_code || `CRT-${order.id}`}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold flex items-center gap-1 tabular-nums">
                      <Navigation className="w-3 h-3" /> 14.2 km corridor
                    </span>
                  </div>
                  <p className="text-sm font-bold text-forest-900 flex items-center gap-2">
                    <Truck className="w-4 h-4 text-harvest-600" />
                    {delivery?.route_name || `${uniqueVillages.join(' & ')} → ${order.kitchen_business}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`tel:${firstFarmerPhone}`}
                    className="px-3.5 py-2 rounded-xl bg-white border border-emerald-900/15 hover:bg-emerald-50 text-xs font-bold text-forest-900 flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-700" />
                    Call Farmer
                  </a>
                  <a
                    href={`tel:${order.kitchen_phone}`}
                    className="px-3.5 py-2 rounded-xl bg-white border border-emerald-900/15 hover:bg-emerald-50 text-xs font-bold text-forest-900 flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5 text-harvest-600" />
                    Call Kitchen
                  </a>
                </div>
              </div>

              <OrderStepper status={order.status} lang={lang} />

              {/* Two-Column Stop Details: Farm Pickup Weigh-In vs Kitchen Drop-off POD */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    pickupDone ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-emerald-900/15'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-emerald-700" />
                      <h3 className="font-extrabold text-sm text-forest-900">
                        Stop 1: Farm Pickup ({uniqueVillages.join(', ')})
                      </h3>
                    </div>
                    {pickupDone && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white">
                        Weighed & Sealed
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-emerald-900/70">
                    Manifest: {order.items.map((i) => `${i.crop_name_en} (${i.quantity_kg} kg)`).join(' • ')}
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-bold text-emerald-900/70 flex items-center gap-1 mb-1">
                        <Scale className="w-3 h-3" /> Digital Weigh-In (kg)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        disabled={pickupDone}
                        value={weightInputs[order.id] || ''}
                        onChange={(e) =>
                          setWeightInputs((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-cream border border-emerald-900/15 text-sm font-extrabold text-forest-900 tabular-nums disabled:opacity-70"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-emerald-900/70 flex items-center gap-1 mb-1">
                        <Snowflake className="w-3 h-3 text-sky-600" /> Crate Temp (°C)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        disabled={pickupDone}
                        value={tempInputs[order.id] || ''}
                        onChange={(e) =>
                          setTempInputs((prev) => ({ ...prev, [order.id]: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-cream border border-emerald-900/15 text-sm font-extrabold text-forest-900 tabular-nums disabled:opacity-70"
                      />
                    </div>
                  </div>

                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    disabled={pickupDone || busyId === order.id}
                    onClick={() => handleVerifyPickup(order.id)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-colors ${
                      pickupDone
                        ? 'bg-emerald-200/70 text-emerald-950 cursor-default'
                        : 'bg-forest-900 hover:bg-forest-800 text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {pickupDone
                      ? `Verified ${delivery?.actual_pickup_weight_kg} kg @ ${delivery?.cold_chain_temp_c}°C`
                      : 'Confirm Weigh-In & Start Transit'}
                  </motion.button>
                </div>

                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    dropoffDone ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-emerald-900/15'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-harvest-600" />
                      <h3 className="font-extrabold text-sm text-forest-900">
                        Stop 2: {order.kitchen_business || order.kitchen_name}
                      </h3>
                    </div>
                    {dropoffDone && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-forest-900 text-white">
                        Delivered
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-emerald-900/70">
                    {order.kitchen_address || order.kitchen_area} • Slot: <strong>{order.delivery_slot}</strong>
                  </p>
                  <p className="text-xs font-semibold text-forest-900 tabular-nums">
                    Invoice Value: {formatINR(order.total_inr)} • Expected {order.total_weight_kg} kg
                  </p>

                  <button
                    type="button"
                    disabled={dropoffDone}
                    onClick={() =>
                      setPhotoConfirmations((prev) => ({ ...prev, [order.id]: !prev[order.id] }))
                    }
                    className={`w-full p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-colors ${
                      dropoffDone || photoConfirmations[order.id]
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-cream border-emerald-900/15 text-emerald-900/70 hover:bg-amber-50/40'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Camera className="w-4 h-4 text-harvest-600" />
                      {dropoffDone
                        ? `POD Captured: ${delivery?.dropoff_photo_ref}`
                        : photoConfirmations[order.id]
                        ? 'Crate Photo & Chef Signature Attached ✓'
                        : 'Tap to Attach Drop-Off Photo & Crate Check'}
                    </span>
                    <span
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                        dropoffDone || photoConfirmations[order.id]
                          ? 'bg-emerald-600 justify-end'
                          : 'bg-emerald-900/20 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow" />
                    </span>
                  </button>

                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    disabled={dropoffDone || !pickupDone || busyId === order.id}
                    onClick={() => handleVerifyDropoff(order.id)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-colors ${
                      dropoffDone
                        ? 'bg-emerald-200/70 text-emerald-950 cursor-default'
                        : !pickupDone
                        ? 'bg-emerald-900/10 text-emerald-900/40 cursor-not-allowed'
                        : 'bg-harvest-600 hover:bg-harvest-700 text-white shadow-sm'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {dropoffDone
                      ? 'Delivered & Verified'
                      : !pickupDone
                      ? 'Complete Farm Pickup Weigh-In First'
                      : 'Mark Delivered'}
                  </motion.button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

export default function DriverDashboardPage() {
  return (
    <AuthGuard allowedRoles={['driver']}>
      <DriverDashboardContent />
    </AuthGuard>
  );
}
