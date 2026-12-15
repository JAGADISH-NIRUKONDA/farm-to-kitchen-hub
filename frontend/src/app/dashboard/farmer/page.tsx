'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  ClipboardCheck,
  Globe,
  IndianRupee,
  MapPin,
  PlusCircle,
  Search,
  ShieldCheck,
  Smartphone,
  Sprout,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { FARMER_COPY, formatINR } from '@/lib/i18n';
import { Order, Payout, ProduceListing } from '@/types';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { AnimatedCounter } from '@/components/ui/AnimatedCounter';
import { CropBadge } from '@/components/ui/CropBadge';
import { HarvestListingDrawer } from '@/components/farmer/HarvestListingDrawer';

function getInventoryStatus(quantity: unknown) {
  if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 0) {
    return {
      label: 'Stock unavailable',
      className: 'bg-slate-100 text-slate-700 border-slate-200',
    };
  }
  if (quantity === 0) {
    return {
      label: 'Out of Stock',
      className: 'bg-rose-100 text-rose-800 border-rose-200',
    };
  }
  if (quantity <= 10) {
    return {
      label: 'Low Stock',
      className: 'bg-amber-100 text-amber-800 border-amber-200',
    };
  }
  return {
    label: 'In Stock',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  };
}

function FarmerDashboardContent() {
  const { user, lang, setLang } = useAuth();
  const copy = FARMER_COPY[lang];

  const [listings, setListings] = useState<ProduceListing[]>([]);
  const [listingSearch, setListingSearch] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [payoutData, setPayoutData] = useState<{
    summary: { settledTotal: number; pendingTotal: number; lifetimeTotal: number };
    payouts: Payout[];
  }>({
    summary: { settledTotal: 0, pendingTotal: 0, lifetimeTotal: 0 },
    payouts: [],
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);

  const loadFarmerData = useCallback(async () => {
    if (!user || user.role !== 'farmer') return;
    try {
      const [mineRes, ordersRes, payoutsRes] = await Promise.all([
        apiFetch<{ produce: ProduceListing[] }>('/produce/mine'),
        apiFetch<{ orders: Order[] }>('/orders'),
        apiFetch<{
          summary: { settledTotal: number; pendingTotal: number; lifetimeTotal: number };
          payouts: Payout[];
        }>('/admin/farmer-payouts'),
      ]);
      setListings(mineRes.produce || []);
      setOrders(ordersRes.orders || []);
      setPayoutData(payoutsRes);
    } catch (err) {
      console.error('Failed to load farmer data:', err);
    }
  }, [user]);

  useEffect(() => {
    loadFarmerData();
  }, [loadFarmerData]);

  const filteredListings = useMemo(() => {
    const query = listingSearch.trim().toLowerCase();
    if (!query) return listings;
    return listings.filter((item) => item.name_en.toLowerCase().includes(query));
  }, [listings, listingSearch]);

  const handleMarkReady = async (orderId: number) => {
    setBusyOrderId(orderId);
    try {
      const res = await apiFetch<{ order: Order }>(`/orders/${orderId}/farmer-ready`, {
        method: 'PATCH',
        body: JSON.stringify({ ready: true }),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch (err) {
      console.error('Failed to mark harvest ready:', err);
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-7">
      {/* Bilingual Hero */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="px-3.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold border border-amber-300">
              {copy.hubTitle}
            </span>
            {user?.village_or_area && (
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-forest-900 text-xs font-bold border border-emerald-200 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-harvest-600" />
                {lang === 'te' && user.village_te ? user.village_te : user.village_or_area}
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-forest-900 tracking-tight">
            {copy.welcome}, {lang === 'te' && user?.name_te ? user.name_te : user?.full_name || 'Farmer'}
          </h1>
          <p className="text-sm sm:text-base text-emerald-900/75 max-w-2xl">{copy.subtitle}</p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
          {/* Prominent English / తెలుగు Pill Toggle */}
          <div className="inline-flex p-1 rounded-2xl bg-emerald-950/10 border border-emerald-900/10 self-start sm:self-auto lg:self-end">
            <button
              onClick={() => setLang('en')}
              className={`relative px-4 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                lang === 'en' ? 'text-white' : 'text-forest-900'
              }`}
            >
              {lang === 'en' && (
                <motion.span
                  layoutId="farmer-lang-pill"
                  className="absolute inset-0 rounded-xl bg-forest-900 shadow-sm"
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" /> English
              </span>
            </button>
            <button
              onClick={() => setLang('te')}
              className={`relative px-4 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                lang === 'te' ? 'text-white' : 'text-forest-900'
              }`}
            >
              {lang === 'te' && (
                <motion.span
                  layoutId="farmer-lang-pill"
                  className="absolute inset-0 rounded-xl bg-harvest-600 shadow-sm"
                />
              )}
              <span className="relative z-10">తెలుగు (Telugu)</span>
            </button>
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setDrawerOpen(true)}
            className="min-h-[54px] px-6 py-3.5 rounded-2xl bg-forest-900 hover:bg-forest-800 text-white font-extrabold text-sm sm:text-base shadow-xl shadow-emerald-950/15 flex items-center justify-center gap-2.5"
          >
            <PlusCircle className="w-5 h-5 text-amber-400" />
            {copy.addHarvestBtn}
          </motion.button>
        </div>
      </div>

      {/* Main Grid: Morning Harvest Checklist + Animated UPI Payout Tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 space-y-4">
          <div>
            <h2 className="text-xl font-extrabold text-forest-900 flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-harvest-600" />
              {copy.checklistTitle}
            </h2>
            <p className="text-xs text-emerald-900/65">{copy.checklistSubtitle}</p>
          </div>

          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="glass-card rounded-3xl p-8 text-center text-sm font-semibold text-emerald-900/65">
                {copy.noChecklist}
              </div>
            ) : (
              orders.map((order) => {
                const myItems = order.items.filter((i) => i.farmer_id === (user?.user_id || user?.id));
                const isReady = myItems.length > 0 && myItems.every((i) => i.farmer_ready);
                const myEarnings = myItems.reduce((sum, i) => sum + i.line_total_inr, 0);

                return (
                  <motion.div
                    key={order.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="glass-card rounded-3xl p-5 space-y-4 border-l-4 border-l-forest-900"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 text-forest-900 tabular-nums">
                          {order.order_code} • {order.delivery_slot}
                        </span>
                        <h3 className="font-bold text-base text-forest-900 mt-1.5">
                          {order.kitchen_business || order.kitchen_name}
                        </h3>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-emerald-900/60 block">{copy.batchValue}</span>
                        <span className="text-lg font-extrabold text-forest-900 tabular-nums">
                          {formatINR(myEarnings)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {myItems.map((it) => (
                        <div
                          key={it.id}
                          className="p-3.5 rounded-2xl bg-cream border border-emerald-900/10 flex items-center justify-between"
                        >
                          <div className="flex items-center gap-3">
                            <Sprout className="w-5 h-5 text-emerald-700" />
                            <div>
                              <p className="font-bold text-sm text-forest-900">
                                {lang === 'te' ? it.crop_name_te : it.crop_name_en}
                              </p>
                              <p className="text-xs text-emerald-900/60 tabular-nums">
                                {formatINR(it.unit_price_inr)}/kg
                              </p>
                            </div>
                          </div>
                          <span className="px-3.5 py-1.5 rounded-xl bg-forest-900 text-white font-extrabold text-sm tabular-nums">
                            {it.quantity_kg} kg
                          </span>
                        </div>
                      ))}
                    </div>

                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      disabled={isReady || busyOrderId === order.id}
                      onClick={() => handleMarkReady(order.id)}
                      className={`w-full min-h-[50px] rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition-all ${
                        isReady
                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-300 cursor-default'
                          : 'bg-harvest-600 hover:bg-harvest-700 text-white shadow-md'
                      }`}
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      {isReady ? copy.readyDoneLabel : copy.markReadyBtn}
                    </motion.button>
                  </motion.div>
                );
              })
            )}
          </div>
        </section>

        {/* Animated UPI Earnings & Payout Tracker */}
        <section className="lg:col-span-5 space-y-4">
          <div className="rounded-3xl bg-gradient-to-br from-forest-900 via-forest-900 to-emerald-900 text-white p-6 shadow-2xl space-y-5 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                  <Wallet className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h2 className="font-extrabold text-base">{copy.payoutTitle}</h2>
                  <p className="text-xs text-emerald-200 flex items-center gap-1">
                    <Smartphone className="w-3.5 h-3.5" />
                    UPI: {user?.upi_id || 'ramesh.namburu@okicici'}
                  </p>
                </div>
              </div>
              <ShieldCheck className="w-6 h-6 text-emerald-300" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10">
                <p className="text-[11px] font-semibold text-emerald-200">{copy.settledLabel}</p>
                <p className="text-2xl font-extrabold mt-1">
                  <AnimatedCounter value={payoutData.summary.settledTotal} prefix="₹" />
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-amber-400/15 backdrop-blur-sm border border-amber-300/25">
                <p className="text-[11px] font-semibold text-amber-200">{copy.pendingLabel}</p>
                <p className="text-2xl font-extrabold text-amber-300 mt-1">
                  <AnimatedCounter value={payoutData.summary.pendingTotal} prefix="₹" />
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <p className="text-xs font-bold text-emerald-100 uppercase tracking-wider">
                {copy.upiLedger}
              </p>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {payoutData.payouts.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-white flex items-center gap-1.5">
                        <IndianRupee className="w-3.5 h-3.5 text-amber-300" />
                        <span className="tabular-nums">{formatINR(p.net_payout_inr)}</span>
                        <span className="text-emerald-200/75 font-normal">({p.order_code})</span>
                      </p>
                      <p className="text-[11px] text-emerald-200/75 mt-0.5">
                        {p.kitchen_business} • {p.upi_ref ? `Ref: ${p.upi_ref}` : copy.escrowLocked}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        p.status === 'Settled'
                          ? 'bg-emerald-400/25 text-emerald-200 border border-emerald-300/30'
                          : 'bg-amber-400/25 text-amber-200 border border-amber-300/30'
                      }`}
                    >
                      {p.status === 'Settled' ? copy.settledStatus : copy.pendingStatus}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Farmer's Active Crop Listings */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="text-xl font-extrabold text-forest-900">{copy.myListingsTitle}</h2>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-emerald-900/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={listingSearch}
              onChange={(event) => setListingSearch(event.target.value)}
              placeholder="Search by English crop name..."
              aria-label="Search produce by English crop name"
              className="w-full pl-10 pr-10 py-2.5 rounded-full bg-white/90 border border-emerald-900/15 text-xs font-medium text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/20"
            />
            {listingSearch && (
              <button
                type="button"
                onClick={() => setListingSearch('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-50"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {filteredListings.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center space-y-2">
            <p className="font-bold text-forest-900">
              {listings.length === 0 ? 'No produce listings yet' : 'No produce matches your search'}
            </p>
            <p className="text-xs text-emerald-900/65">
              {listings.length === 0
                ? 'Add a harvest listing to see it here.'
                : 'Try another English crop name or clear your search.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredListings.map((item) => {
              const quantityIsValid =
                typeof item.available_kg === 'number' &&
                Number.isFinite(item.available_kg) &&
                item.available_kg >= 0;
              const inventoryStatus = getInventoryStatus(item.available_kg);

              return (
                <motion.div
                  key={item.id}
                  whileHover={{ y: -3 }}
                  className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <CropBadge iconKey={item.crop_icon} size="md" />
                      <div>
                        <h3 className="font-bold text-base text-forest-900">
                          {lang === 'te' ? item.name_te : item.name_en}
                        </h3>
                        <p className="text-xs text-emerald-900/60">{item.category}</p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[10px] font-bold whitespace-nowrap ${inventoryStatus.className}`}
                    >
                      {inventoryStatus.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-emerald-900/10 text-xs">
                    <div className="p-2.5 rounded-xl bg-cream">
                      <span className="text-emerald-900/60 block text-[11px]">{copy.cropQty}</span>
                      <span className="font-extrabold text-sm text-forest-900 tabular-nums">
                        {quantityIsValid ? item.available_kg : '—'} kg
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-cream">
                      <span className="text-emerald-900/60 block text-[11px]">{copy.pricePerKg}</span>
                      <span className="font-extrabold text-sm text-forest-900 tabular-nums">
                        {formatINR(item.price_per_kg)} / kg
                      </span>
                    </div>
                  </div>

                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      <HarvestListingDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        lang={lang}
        onPublished={(newItem) => setListings((prev) => [newItem, ...prev])}
      />
    </div>
  );
}

export default function FarmerDashboardPage() {
  return (
    <AuthGuard allowedRoles={['farmer']}>
      <FarmerDashboardContent />
    </AuthGuard>
  );
}
