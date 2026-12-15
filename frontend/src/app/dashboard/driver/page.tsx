'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Camera,
  CheckCircle2,
  Edit3,
  MapPin,
  Phone,
  Save,
  Scale,
  Snowflake,
  Truck,
  UserRound,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { formatINR } from '@/lib/i18n';
import { Order } from '@/types';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { OrderStepper } from '@/components/ui/OrderStepper';
import { getLocalDateKey, summarizeDriverDeliveries } from '@/lib/driverDashboardSummary';
import { latestPickupEvent, nextPickupStatus, PICKUP_STEPS } from '@/lib/driverPickupProgress';
import type { PickupProgressStatus } from '@/lib/driverPickupProgress';
import { DELIVERY_STEPS, latestDeliveryEvent, nextDeliveryStatus } from '@/lib/driverDeliveryProgress';
import type { DeliveryProgressStatus } from '@/lib/driverDeliveryProgress';

type DriverAvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'ON_DELIVERY';
type PickupStatus = PickupProgressStatus;
type DeliveryStatus = DeliveryProgressStatus;

interface PickupTimeline {
  pickup: { status: PickupStatus; pickup_status_updated_at: string | null };
  history: Array<{ status: PickupStatus; notes: string | null; created_at: string }>;
}

interface DeliveryTimeline {
  delivery: { status: DeliveryStatus | null; delivery_status_updated_at: string | null };
  history: Array<{ previous_status: DeliveryStatus | null; new_status: DeliveryStatus; updated_by: number; notes: string | null; created_at: string }>;
}

interface DriverAvailability {
  availability_status: DriverAvailabilityStatus;
  availability_updated_at: string | null;
  active_deliveries: number;
}

interface DriverProfile {
  user_id: number;
  full_name: string;
  phone: string;
  email: string | null;
  vehicle_type: string | null;
  vehicle_registration: string | null;
  license_number: string | null;
  village_or_city: string;
  verification_status: string;
}

type DriverProfileDraft = Omit<DriverProfile, 'user_id' | 'verification_status'> & {
  email: string;
  vehicle_type: string;
  vehicle_registration: string;
  license_number: string;
};

function DriverDashboardContent() {
  const { user, lang } = useAuth();
  const [deliveries, setDeliveries] = useState<Order[]>([]);
  const [deliveriesLoading, setDeliveriesLoading] = useState(true);
  const [deliveriesError, setDeliveriesError] = useState<string | null>(null);
  const [pickupTimelines, setPickupTimelines] = useState<Record<number, PickupTimeline>>({});
  const [deliveryTimelines, setDeliveryTimelines] = useState<Record<number, DeliveryTimeline>>({});
  const [weightInputs, setWeightInputs] = useState<Record<number, string>>({});
  const [tempInputs, setTempInputs] = useState<Record<number, string>>({});
  const [photoConfirmations, setPhotoConfirmations] = useState<Record<number, boolean>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toastIsError, setToastIsError] = useState(false);
  const [profile, setProfile] = useState<DriverProfile | null>(null);
  const [profileDraft, setProfileDraft] = useState<DriverProfileDraft | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [availability, setAvailability] = useState<DriverAvailability | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilitySaving, setAvailabilitySaving] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [availabilitySuccess, setAvailabilitySuccess] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!user || user.role !== 'driver') return;
    setProfileLoading(true);
    try {
      const res = await apiFetch<{ data: { profile: DriverProfile } }>('/drivers/profile');
      const nextProfile = res.data.profile;
      setProfile(nextProfile);
      setProfileDraft({
        full_name: nextProfile.full_name || '',
        phone: nextProfile.phone || '',
        email: nextProfile.email || '',
        vehicle_type: nextProfile.vehicle_type || '',
        vehicle_registration: nextProfile.vehicle_registration || '',
        license_number: nextProfile.license_number || '',
        village_or_city: nextProfile.village_or_city || '',
      });
      setProfileError(null);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not load your profile.');
    } finally {
      setProfileLoading(false);
    }
  }, [user]);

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
    if (!user || user.role !== 'driver' || profileLoading) return;
    if (!profile || profile.verification_status !== 'verified') {
      setDeliveries([]);
      setDeliveriesError(null);
      setDeliveriesLoading(false);
      return;
    }
    setDeliveriesLoading(true);
    try {
      const res = await apiFetch<{ deliveries: Order[] }>('/deliveries');
      const list = (res.deliveries || []).filter((order) => order.driver_id === user.user_id);
      setDeliveries(list);
      setDeliveriesError(null);

      const timelineEntries = await Promise.all(list.map(async (order) => {
        const deliveryId = order.delivery?.delivery_id;
        if (!deliveryId) return null;
        try {
          const pickup = await apiFetch<{ data: PickupTimeline }>(`/deliveries/${deliveryId}/pickup`);
          const delivery = await apiFetch<{ data: DeliveryTimeline }>(`/deliveries/${deliveryId}/status`);
          return [deliveryId, pickup.data, delivery.data] as const;
        } catch {
          return null;
        }
      }));
      const loadedTimelines = timelineEntries.filter((entry): entry is NonNullable<typeof entry> => entry !== null);
      setPickupTimelines(Object.fromEntries(loadedTimelines.map(([id, pickup]) => [id, pickup])) as Record<number, PickupTimeline>);
      setDeliveryTimelines(Object.fromEntries(loadedTimelines.map(([id, _pickup, delivery]) => [id, delivery])) as Record<number, DeliveryTimeline>);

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
      setDeliveriesError(err instanceof Error ? err.message : 'Could not load deliveries.');
    } finally {
      setDeliveriesLoading(false);
    }
  }, [profile, profileLoading, user]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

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

  const showToast = (msg: string, isError = false) => {
    setToast(msg);
    setToastIsError(isError);
    setTimeout(() => setToast(null), 2600);
  };

  const handleProfileSave = async () => {
    if (!profile || !profileDraft || profileSaving) return;
    const editableFields: Array<keyof DriverProfileDraft> = [
      'full_name', 'phone', 'email', 'vehicle_type', 'vehicle_registration', 'license_number', 'village_or_city',
    ];
    const updates = Object.fromEntries(editableFields
      .filter((field) => profileDraft[field].trim() && profileDraft[field].trim() !== String(profile[field] || '').trim())
      .map((field) => [field, profileDraft[field].trim()]));
    if (Object.keys(updates).length === 0) {
      setProfileEditing(false);
      return;
    }

    setProfileSaving(true);
    setProfileError(null);
    try {
      const res = await apiFetch<{ data: { profile: DriverProfile } }>('/drivers/profile', {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
      const savedProfile = res.data.profile;
      setProfile(savedProfile);
      setProfileDraft({
        full_name: savedProfile.full_name || '',
        phone: savedProfile.phone || '',
        email: savedProfile.email || '',
        vehicle_type: savedProfile.vehicle_type || '',
        vehicle_registration: savedProfile.vehicle_registration || '',
        license_number: savedProfile.license_number || '',
        village_or_city: savedProfile.village_or_city || '',
      });
      setProfileEditing(false);
      showToast('Driver profile updated.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not update your profile.';
      setProfileError(message);
      showToast(message, true);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleVerifyPickup = async (order: Order) => {
    const orderId = order.id;
    const deliveryId = order.delivery?.delivery_id;
    if (!deliveryId) return;
    setBusyId(orderId);
    try {
      const res = await apiFetch<{ order: Order; message: string }>(`/deliveries/${deliveryId}/pickup`, {
        method: 'PATCH',
        body: JSON.stringify({
          actualWeightKg: Number(weightInputs[orderId]),
          coldChainTempC: Number(tempInputs[orderId]),
        }),
      });
      setDeliveries((prev) => prev.map((d) => (d.id === orderId ? res.order : d)));
      const updatedDeliveryId = res.order.delivery?.delivery_id;
      if (updatedDeliveryId) {
        try {
          const pickup = await apiFetch<{ data: PickupTimeline }>(`/deliveries/${updatedDeliveryId}/pickup`);
          setPickupTimelines((prev) => ({ ...prev, [updatedDeliveryId]: pickup.data }));
        } catch {
          // The weigh-in succeeded; keep the timeline snapshot and avoid showing a false failure.
        }
        try {
          const delivery = await apiFetch<{ data: DeliveryTimeline }>(`/deliveries/${updatedDeliveryId}/status`);
          setDeliveryTimelines((prev) => ({ ...prev, [updatedDeliveryId]: delivery.data }));
        } catch {
          // Keep the pickup response successful if only the timeline refresh fails.
        }
      }
      await loadAvailability();
      showToast(res.message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Pickup verification failed.', true);
    } finally {
      setBusyId(null);
    }
  };

  const advancePickupStatus = async (order: Order, status: PickupStatus) => {
    const deliveryId = order.delivery?.delivery_id;
    if (!deliveryId) return;
    setBusyId(order.id);
    try {
      const result = await apiFetch<{ data: { pickup: PickupTimeline['pickup']; event: PickupTimeline['history'][number] }; message: string }>(
        `/deliveries/${deliveryId}/pickup`,
        { method: 'PATCH', body: JSON.stringify({ status }) },
      );
      const previous = pickupTimelines[deliveryId];
      setPickupTimelines((current) => ({
        ...current,
        [deliveryId]: {
          pickup: result.data.pickup,
          history: [...(previous?.history || []), result.data.event],
        },
      }));
      setDeliveries((current) => current.map((item) => item.id === order.id && item.delivery
        ? { ...item, delivery: { ...item.delivery, pickup_status: status, pickup_status_updated_at: result.data.pickup.pickup_status_updated_at } }
        : item));
      showToast('Pickup progress updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update pickup progress.', true);
    } finally {
      setBusyId(null);
    }
  };

  const advanceDeliveryStatus = async (order: Order, status: DeliveryStatus) => {
    const deliveryId = order.delivery?.delivery_id;
    if (!deliveryId) return;
    setBusyId(order.id);
    try {
      const result = await apiFetch<{ data: { delivery: DeliveryTimeline['delivery']; event: DeliveryTimeline['history'][number] }; message: string }>(
        `/deliveries/${deliveryId}/status`,
        { method: 'PATCH', body: JSON.stringify({ status }) },
      );
      const previous = deliveryTimelines[deliveryId];
      setDeliveryTimelines((current) => ({
        ...current,
        [deliveryId]: {
          delivery: result.data.delivery,
          history: [...(previous?.history || []), result.data.event],
        },
      }));
      setDeliveries((current) => current.map((item) => item.id === order.id && item.delivery
        ? { ...item, delivery: { ...item.delivery, delivery_status: status, delivery_status_updated_at: result.data.delivery.delivery_status_updated_at } }
        : item));
      showToast('Delivery progress updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update delivery progress.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyDropoff = async (order: Order) => {
    const orderId = order.id;
    const deliveryId = order.delivery?.delivery_id;
    if (!deliveryId) return;
    setBusyId(orderId);
    try {
      const res = await apiFetch<{ order: Order; message: string }>(`/deliveries/${orderId}/dropoff`, {
        method: 'PATCH',
        body: JSON.stringify({
          dropoffPhotoRef: `POD-CRATE-${orderId}-${Date.now().toString().slice(-4)}`,
        }),
      });
      setDeliveries((prev) => prev.map((d) => (d.id === orderId ? res.order : d)));
      try {
        const status = await apiFetch<{ data: DeliveryTimeline }>(`/deliveries/${deliveryId}/status`);
        setDeliveryTimelines((prev) => ({ ...prev, [deliveryId]: status.data }));
      } catch {
        // Preserve the current screen state if the completion response's timeline refresh fails.
      }
      await loadAvailability();
      showToast(res.message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Drop-off verification failed.', true);
    } finally {
      setBusyId(null);
    }
  };

  const deliverySummary = summarizeDriverDeliveries(deliveries, getLocalDateKey());
  const isVerified = profile?.verification_status === 'verified';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-7">
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 22 }}
          role={toastIsError ? 'alert' : 'status'}
          className={`fixed top-20 right-6 z-40 px-4 py-2.5 rounded-full text-white text-xs font-bold shadow-xl flex items-center gap-2 ${toastIsError ? 'bg-red-800' : 'bg-forest-900'}`}
        >
          <CheckCircle2 className={`w-4 h-4 ${toastIsError ? 'text-red-200' : 'text-emerald-300'}`} />
          {toast}
        </motion.div>
      )}

      <motion.header
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 160, damping: 22 }}
        className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
      >
        <div>
          <span className="inline-flex px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold border border-amber-200">
            Driver workspace
          </span>
          <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold text-forest-900">
            {profileLoading ? 'Loading driver profile…' : profile?.full_name || 'Driver dashboard'}
          </h1>
          <p className="mt-1 text-sm text-emerald-900/70">Your profile, availability, and delivery activity</p>
        </div>
        <span className="text-xs font-semibold text-emerald-900/60">Farm-to-kitchen delivery operations</span>
      </motion.header>

      <section aria-label="Driver summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: "Today's deliveries", value: deliverySummary.today, tone: 'bg-amber-50 border-amber-200 text-amber-900' },
          { label: 'Completed deliveries', value: deliverySummary.completed, tone: 'bg-emerald-50 border-emerald-200 text-forest-900' },
          { label: 'Pending deliveries', value: deliverySummary.pending, tone: 'bg-white border-emerald-900/10 text-forest-900' },
        ].map((item, index) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 170, damping: 20, delay: index * 0.04 }}
            className={`rounded-2xl border p-5 shadow-sm ${item.tone}`}
          >
            <p className="text-xs font-bold opacity-75">{item.label}</p>
            {deliveriesLoading || profileLoading ? (
              <div className="mt-3 h-8 w-14 rounded-lg bg-emerald-900/10 animate-pulse" />
            ) : (
              <p className="mt-2 text-3xl font-extrabold tabular-nums">{isVerified ? item.value : '—'}</p>
            )}
          </motion.div>
        ))}

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 170, damping: 20, delay: 0.12 }}
          className="rounded-2xl border border-white/70 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold text-emerald-900/70">Availability</p>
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
              {availabilityLoading ? 'Loading…' : availability?.availability_status.replace('_', ' ') || 'Unknown'}
            </span>
          </div>
          <button
            type="button"
            onClick={handleAvailabilityToggle}
            disabled={availabilityLoading || availabilitySaving || !availability || availability.availability_status === 'ON_DELIVERY'}
            aria-pressed={availability?.availability_status === 'AVAILABLE'}
            className="mt-3 w-full px-3 py-2.5 rounded-xl bg-forest-900 hover:bg-forest-800 text-white text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {availabilityLoading ? 'Loading status…' : availabilitySaving ? 'Updating…' : availability?.availability_status === 'AVAILABLE' ? 'Go offline' : 'Go online'}
          </button>
          {availability?.availability_status === 'ON_DELIVERY' && (
            <p className="mt-2 text-[10px] text-sky-900/75">Managed while deliveries are active</p>
          )}
          {availabilityError && <p role="alert" className="mt-2 text-[11px] text-red-700">{availabilityError}</p>}
          {availabilitySuccess && <p role="status" className="mt-2 text-[11px] text-emerald-800">{availabilitySuccess}</p>}
        </motion.div>
      </section>

      <section aria-labelledby="driver-profile-heading" className="glass-card rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] font-bold text-emerald-800/65">Account</p>
            <h2 id="driver-profile-heading" className="mt-1 text-xl font-extrabold text-forest-900">Driver profile</h2>
          </div>
          {!profileLoading && profile && !profileEditing && (
            <button type="button" onClick={() => { setProfileError(null); setProfileEditing(true); }} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-900/15 bg-white hover:bg-emerald-50 text-sm font-bold text-forest-900">
              <Edit3 className="w-4 h-4" /> Edit profile
            </button>
          )}
        </div>

        {profileLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" aria-label="Loading profile">
            {Array.from({ length: 8 }).map((_, index) => <div key={index} className="h-[68px] rounded-2xl bg-emerald-900/5 animate-pulse" />)}
          </div>
        ) : profileError && !profile ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
            {profileError}<button type="button" onClick={loadProfile} className="ml-3 underline font-bold">Retry</button>
          </div>
        ) : profile && profileDraft ? (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-forest-900 px-3 py-1.5 text-xs font-bold text-white">
                <UserRound className="w-3.5 h-3.5" /> {profile.full_name}
              </span>
              <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${isVerified ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
                Verification: {profile.verification_status.replace('_', ' ')}
              </span>
            </div>
            {profileEditing ? (
              <form onSubmit={(event) => { event.preventDefault(); handleProfileSave(); }} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  ['full_name', 'Full name'], ['phone', 'Phone'], ['email', 'Email'],
                  ['vehicle_type', 'Vehicle type'], ['vehicle_registration', 'Vehicle registration'],
                  ['license_number', 'Driving licence'], ['village_or_city', 'Village / city'],
                ].map(([field, label]) => (
                  <label key={field} className="text-xs font-bold text-emerald-900/70">
                    {label}
                    <input
                      value={profileDraft[field as keyof DriverProfileDraft]}
                      onChange={(event) => setProfileDraft((current) => current ? { ...current, [field]: event.target.value } : current)}
                      className="mt-1.5 w-full rounded-xl border border-emerald-900/15 bg-white px-3 py-2.5 text-sm font-medium text-forest-900 outline-none focus:border-forest-700"
                    />
                  </label>
                ))}
                {profileError && <p role="alert" className="sm:col-span-2 lg:col-span-4 text-sm text-red-700">{profileError}</p>}
                <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap gap-2">
                  <button type="submit" disabled={profileSaving} className="inline-flex items-center gap-2 rounded-xl bg-forest-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
                    <Save className="w-4 h-4" /> {profileSaving ? 'Saving…' : 'Save changes'}
                  </button>
                  <button type="button" disabled={profileSaving} onClick={() => { setProfileEditing(false); setProfileError(null); }} className="inline-flex items-center gap-2 rounded-xl border border-emerald-900/15 bg-white px-4 py-2.5 text-sm font-bold text-forest-900 disabled:opacity-60">
                    <X className="w-4 h-4" /> Cancel
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  ['Phone', profile.phone], ['Email', profile.email], ['Vehicle type', profile.vehicle_type],
                  ['Vehicle registration', profile.vehicle_registration], ['Driving licence', profile.license_number],
                  ['Village / city', profile.village_or_city],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl border border-emerald-900/10 bg-white/75 px-4 py-3">
                    <p className="text-[11px] font-bold text-emerald-900/55">{label}</p>
                    <p className="mt-1 break-words text-sm font-semibold text-forest-900">{value || 'Not provided'}</p>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : null}
      </section>

      <section aria-labelledby="delivery-overview-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] font-bold text-emerald-800/65">Operations</p>
            <h2 id="delivery-overview-heading" className="mt-1 text-xl font-extrabold text-forest-900">Delivery overview</h2>
          </div>
          {isVerified && !deliveriesLoading && <span className="text-xs text-emerald-900/60">{deliveries.length} assigned</span>}
        </div>

        {deliveriesLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" aria-label="Loading deliveries">
            {[0, 1].map((item) => <div key={item} className="h-48 rounded-3xl bg-white shadow-sm animate-pulse" />)}
          </div>
        ) : !isVerified ? (
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 sm:p-6 text-sm text-amber-950" role="status">
            Delivery operations become available after your driver profile is verified. Your current status is <strong>{profile?.verification_status || 'pending'}</strong>.
          </div>
        ) : deliveriesError ? (
          <div className="rounded-3xl border border-red-200 bg-red-50 p-5 text-sm text-red-800" role="alert">
            {deliveriesError}<button type="button" onClick={loadDeliveries} className="ml-3 underline font-bold">Retry</button>
          </div>
        ) : deliveries.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-emerald-900/20 bg-white/70 px-5 py-12 text-center">
            <Truck className="mx-auto h-9 w-9 text-emerald-800/45" />
            <h3 className="mt-3 font-bold text-forest-900">No deliveries assigned</h3>
            <p className="mt-1 text-sm text-emerald-900/60">Your delivery routes will appear here when they are assigned.</p>
          </div>
        ) : (
        <div className="relative pl-4 sm:pl-6 space-y-6 before:content-[''] before:absolute before:left-[15px] sm:before:left-[23px] before:top-6 before:bottom-6 before:w-0.5 before:bg-gradient-to-b before:from-forest-900 before:via-harvest-500 before:to-emerald-500">
        {deliveries.map((order, idx) => {
          const delivery = order.delivery;
          const pickupDone = Boolean(delivery?.pickup_verified);
          const pickupTimeline = delivery ? pickupTimelines[delivery.delivery_id] : undefined;
          const pickupStatus = pickupTimeline?.pickup.status || delivery?.pickup_status || 'ASSIGNED';
          const pickupSteps = PICKUP_STEPS;
          const pickupNextStep = nextPickupStatus(pickupStatus);
          const dropoffDone = Boolean(delivery?.dropoff_verified);
          const deliveryTimeline = delivery ? deliveryTimelines[delivery.delivery_id] : undefined;
          const deliveryStatus = deliveryTimeline?.delivery.status || delivery?.delivery_status || null;
          const deliveryNextStep = deliveryStatus ? nextDeliveryStatus(deliveryStatus) : null;
          const deliveryDone = dropoffDone || deliveryStatus === 'DELIVERED';
          const uniqueVillages = Array.from(new Set(order.items.map((i) => i.farmer_village)));
          const firstFarmerPhone = order.items[0]?.farmer_phone;

          return (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 150, damping: 20, delay: Math.min(idx * 0.04, 0.2) }}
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
                      {delivery?.crate_code || `Delivery ${order.id}`}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-forest-900 flex items-center gap-2">
                    <Truck className="w-4 h-4 text-harvest-600" />
                    {delivery?.route_name || `${uniqueVillages.join(' & ')} → ${order.kitchen_business}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {firstFarmerPhone && (
                    <a
                      href={`tel:${firstFarmerPhone}`}
                      className="px-3.5 py-2 rounded-xl bg-white border border-emerald-900/15 hover:bg-emerald-50 text-xs font-bold text-forest-900 flex items-center gap-1.5"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-700" />
                      Call Farmer
                    </a>
                  )}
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

              <section className="rounded-2xl border border-emerald-900/10 bg-white/80 p-4" aria-label="Delivery progress timeline">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-forest-900">Delivery progress</h3>
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${deliveryStatus === 'DELIVERED' ? 'bg-emerald-100 text-emerald-950' : 'bg-sky-100 text-sky-950'}`}>
                    {deliveryStatus ? deliveryStatus.replace(/_/g, ' ') : 'PICKUP REQUIRED'}
                  </span>
                </div>
                <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {DELIVERY_STEPS.map((step) => {
                    const event = deliveryTimeline ? latestDeliveryEvent(deliveryTimeline.history, step) : null;
                    const complete = deliveryStatus ? DELIVERY_STEPS.indexOf(step) <= DELIVERY_STEPS.indexOf(deliveryStatus) : false;
                    return (
                      <li key={step} className={`rounded-lg border px-2 py-2 ${complete ? 'border-sky-300 bg-sky-50' : 'border-emerald-900/10 bg-white/70'}`}>
                        <p className={`text-[10px] font-bold ${complete ? 'text-forest-900' : 'text-emerald-900/45'}`}>{step.replace(/_/g, ' ')}</p>
                        <p className="mt-1 text-[9px] text-emerald-900/60">{event ? new Date(event.created_at).toLocaleString() : 'Not reached'}</p>
                      </li>
                    );
                  })}
                </ol>
                {deliveryNextStep && deliveryNextStep !== 'DELIVERED' && (
                  <button
                    type="button"
                    disabled={busyId === order.id}
                    onClick={() => advanceDeliveryStatus(order, deliveryNextStep)}
                    className="mt-3 rounded-lg bg-forest-900 px-3 py-2 text-[11px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyId === order.id ? 'Updating delivery…' : `Mark ${deliveryNextStep.replace(/_/g, ' ').toLowerCase()}`}
                  </button>
                )}
                {!deliveryStatus && <p className="mt-2 text-[11px] text-amber-900">Complete pickup weigh-in before starting delivery progress.</p>}
                {deliveryStatus === 'ARRIVED_AT_DESTINATION' && !dropoffDone && <p className="mt-2 text-[11px] text-emerald-900/65">Confirm drop-off below to complete this delivery.</p>}
              </section>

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

                  <div className="rounded-xl border border-emerald-900/10 bg-cream/70 p-3" aria-label="Pickup progress timeline">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-forest-900">Pickup progress</p>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold text-emerald-950">
                        {pickupStatus.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <ol className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {pickupSteps.map((step) => {
                        const event = pickupTimeline ? latestPickupEvent(pickupTimeline.history, step) : null;
                        const complete = pickupSteps.indexOf(step) <= pickupSteps.indexOf(pickupStatus);
                        return (
                          <li key={step} className={`rounded-lg border px-2 py-2 ${complete ? 'border-emerald-300 bg-emerald-50' : 'border-emerald-900/10 bg-white/70'}`}>
                            <p className={`text-[10px] font-bold ${complete ? 'text-forest-900' : 'text-emerald-900/45'}`}>{step.replace(/_/g, ' ')}</p>
                            <p className="mt-1 text-[9px] text-emerald-900/60">{event ? new Date(event.created_at).toLocaleString() : 'Not reached'}</p>
                          </li>
                        );
                      })}
                    </ol>
                    {pickupNextStep && (
                      <button
                        type="button"
                        disabled={busyId === order.id || pickupDone}
                        onClick={() => advancePickupStatus(order, pickupNextStep)}
                        className="mt-3 rounded-lg bg-forest-900 px-3 py-2 text-[11px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {busyId === order.id ? 'Updating pickup…' : `Mark ${pickupNextStep.replace(/_/g, ' ').toLowerCase()}`}
                      </button>
                    )}
                  </div>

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
                    disabled={pickupDone || busyId === order.id || !['PICKUP_IN_PROGRESS', 'PICKED_UP'].includes(pickupStatus)}
                    onClick={() => handleVerifyPickup(order)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-colors ${
                      pickupDone
                        ? 'bg-emerald-200/70 text-emerald-950 cursor-default'
                      : 'bg-forest-900 hover:bg-forest-800 text-white disabled:cursor-not-allowed disabled:opacity-50'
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
                    deliveryDone ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-emerald-900/15'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-harvest-600" />
                      <h3 className="font-extrabold text-sm text-forest-900">
                        Stop 2: {order.kitchen_business || order.kitchen_name}
                      </h3>
                    </div>
                    {deliveryDone && (
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-forest-900 text-white">
                        {dropoffDone ? 'Delivered' : 'Delivery complete'}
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
                    disabled={deliveryDone}
                    onClick={() =>
                      setPhotoConfirmations((prev) => ({ ...prev, [order.id]: !prev[order.id] }))
                    }
                    className={`w-full p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-colors ${
                      deliveryDone || photoConfirmations[order.id]
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-cream border-emerald-900/15 text-emerald-900/70 hover:bg-amber-50/40'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Camera className="w-4 h-4 text-harvest-600" />
                      {dropoffDone
                        ? `POD Captured: ${delivery?.dropoff_photo_ref}`
                        : deliveryDone
                        ? 'Delivery marked complete'
                        : photoConfirmations[order.id]
                        ? 'Crate Photo & Chef Signature Attached ✓'
                        : 'Tap to Attach Drop-Off Photo & Crate Check'}
                    </span>
                    <span
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                        deliveryDone || photoConfirmations[order.id]
                          ? 'bg-emerald-600 justify-end'
                          : 'bg-emerald-900/20 justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow" />
                    </span>
                  </button>

                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    disabled={deliveryDone || !pickupDone || deliveryStatus !== 'ARRIVED_AT_DESTINATION' || busyId === order.id}
                    onClick={() => handleVerifyDropoff(order)}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-colors ${
                      deliveryDone
                        ? 'bg-emerald-200/70 text-emerald-950 cursor-default'
                        : !pickupDone
                        ? 'bg-emerald-900/10 text-emerald-900/40 cursor-not-allowed'
                        : 'bg-harvest-600 hover:bg-harvest-700 text-white shadow-sm'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {deliveryDone
                      ? dropoffDone ? 'Delivered & Verified' : 'Delivery complete'
                      : !pickupDone
                      ? 'Complete Farm Pickup Weigh-In First'
                      : deliveryStatus !== 'ARRIVED_AT_DESTINATION'
                      ? 'Advance delivery to destination first'
                      : 'Mark Delivered'}
                  </motion.button>
                </div>
              </div>
            </motion.div>
          );
        })}
        </div>
        )}
      </section>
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
