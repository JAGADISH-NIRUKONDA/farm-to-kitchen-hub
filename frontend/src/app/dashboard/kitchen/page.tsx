'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  FileText,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { formatINR, timeAgoLabel } from '@/lib/i18n';
import { CartItem, Order, OrderStatus, ProduceCategory, ProduceListing } from '@/types';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { CropBadge, FreshHarvestPulse } from '@/components/ui/CropBadge';
import { OrderStepper } from '@/components/ui/OrderStepper';
import { CutoffTimer } from '@/components/ui/CutoffTimer';
import { AnimatedCounter } from '@/components/ui/AnimatedCounter';
import { BulkCartDrawer } from '@/components/kitchen/BulkCartDrawer';
import { GstInvoiceModal } from '@/components/kitchen/GstInvoiceModal';
import { DeliveryTrackingTimeline } from '@/components/delivery/DeliveryTrackingTimeline';
import { DeliveryProofSection } from '@/components/delivery/DeliveryProofSection';

const CATEGORIES: ProduceCategory[] = [
  'All',
  'Leafy Greens',
  'Vegetables',
  'Root Veg',
  'Fruits',
  'Spices',
];

const ORDER_STATUS_FILTERS: Array<'All Orders' | OrderStatus> = [
  'All Orders',
  'Pending',
  'Harvested',
  'Quality Checked',
  'In Transit',
  'Delivered',
];

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 260, damping: 22 } },
};

function KitchenDashboardContent() {
  const { user, lang } = useAuth();
  const [produce, setProduce] = useState<ProduceListing[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'All Orders' | OrderStatus>('All Orders');
  const [orderSortDirection, setOrderSortDirection] = useState<'newest' | 'oldest'>('newest');
  const [category, setCategory] = useState<ProduceCategory>('All');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  const fetchMarketplaceAndOrders = useCallback(async () => {
    if (!user || user.role !== 'kitchen') return;
    setLoadingData(true);
    try {
      const [produceData, orderData] = await Promise.all([
        apiFetch<{ produce: ProduceListing[] }>('/produce'),
        apiFetch<{ orders: Order[] }>('/orders'),
      ]);
      setProduce(produceData.produce || []);
      setOrders(orderData.orders || []);
    } catch (err) {
      console.error('Kitchen load failed:', err);
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  useEffect(() => {
    fetchMarketplaceAndOrders();
  }, [fetchMarketplaceAndOrders]);

  const filteredProduce = useMemo(() => {
    return produce.filter((item) => {
      const matchesCat = category === 'All' || item.category === category;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.name_en.toLowerCase().includes(q) ||
        item.name_te.toLowerCase().includes(q) ||
        item.village.toLowerCase().includes(q) ||
        item.farmer_name.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [produce, category, search]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'All Orders') return orders;
    return orders.filter((order) => order.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  const sortedOrders = useMemo(() => {
    return [...filteredOrders].sort((a, b) => {
      const aCreatedAt = typeof a.created_at === 'string' ? Date.parse(a.created_at) : Number.NaN;
      const bCreatedAt = typeof b.created_at === 'string' ? Date.parse(b.created_at) : Number.NaN;
      const aHasDate = Number.isFinite(aCreatedAt);
      const bHasDate = Number.isFinite(bCreatedAt);

      if (!aHasDate && !bHasDate) return 0;
      if (!aHasDate) return 1;
      if (!bHasDate) return -1;
      return orderSortDirection === 'newest'
        ? bCreatedAt - aCreatedAt
        : aCreatedAt - bCreatedAt;
    });
  }, [filteredOrders, orderSortDirection]);

  const addToCart = (item: ProduceListing, addKg: number) => {
    setCheckoutError(null);
    setCart((prev) => {
      const existing = prev.find((c) => c.produce.id === item.id);
      if (existing) {
        const nextQty = Math.min(item.available_kg, existing.quantityKg + addKg);
        return prev.map((c) => (c.produce.id === item.id ? { ...c, quantityKg: nextQty } : c));
      }
      const initialQty = Math.min(item.available_kg, Math.max(item.min_order_kg, addKg));
      return [...prev, { produce: item, quantityKg: initialQty }];
    });
    setToastMsg(`Added ${item.name_en} to Bulk Cart`);
    setTimeout(() => setToastMsg(null), 2200);
  };

  const updateCartQty = (produceId: number, deltaKg: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.produce.id !== produceId) return c;
          const next = Math.min(c.produce.available_kg, c.quantityKg + deltaKg);
          return next <= 0 ? null : { ...c, quantityKg: next };
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const removeFromCart = (produceId: number) => {
    setCart((prev) => prev.filter((c) => c.produce.id !== produceId));
  };

  const handleCheckout = async ({ deliverySlot, notes }: { deliverySlot: string; notes: string }) => {
    setSubmittingOrder(true);
    setCheckoutError(null);
    try {
      const res = await apiFetch<{ order: Order }>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((c) => ({ produceId: c.produce.id, quantityKg: c.quantityKg })),
          deliverySlot,
          notes,
        }),
      });
      setCart([]);
      setCartOpen(false);
      setOrders((prev) => [res.order, ...prev]);
      setInvoiceOrder(res.order);
      await fetchMarketplaceAndOrders();
    } catch (err: unknown) {
      setCheckoutError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const cartWeight = cart.reduce((sum, c) => sum + c.quantityKg, 0);
  const cartTotal = cart.reduce((sum, c) => sum + c.quantityKg * c.produce.price_per_kg, 0);
  const lifetimeSavings = orders.reduce((sum, o) => sum + o.mandi_savings_inr, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8">
      {/* Toast notification */}
      {toastMsg && (
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed top-20 right-6 z-40 px-4 py-2.5 rounded-full bg-forest-900 text-white text-xs font-bold shadow-xl flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-300" />
          {toastMsg}
        </motion.div>
      )}

      {/* Hero Header */}
      <div className="glass-card rounded-3xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-forest-900 text-xs font-bold">
              Kitchen Procurement Hub
            </span>
            <CutoffTimer compact />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-forest-900 tracking-tight">
            {user?.business_name || user?.full_name || 'Hotel Amaravati Grand, Guntur'}
          </h1>
          <p className="text-sm text-emerald-900/70 max-w-2xl">
            Source morning-harvested produce directly from verified farms in Namburu, Mangalagiri & Tenali. Lock bulk crates before 8:00 PM for chilled 6 AM delivery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-3 rounded-2xl bg-emerald-50/80 border border-emerald-900/10">
            <p className="text-[11px] font-semibold text-emerald-900/60">Total Mandi Savings</p>
            <p className="text-xl font-extrabold text-forest-900">
              <AnimatedCounter value={lifetimeSavings} prefix="₹" />
            </p>
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setCartOpen(true)}
            className="px-5 py-3.5 rounded-2xl bg-forest-900 hover:bg-forest-800 text-white font-bold text-sm shadow-lg shadow-emerald-950/15 flex items-center gap-3 transition-colors"
          >
            <ShoppingBasket className="w-5 h-5 text-amber-400" />
            <div className="text-left leading-tight">
              <span className="block text-xs text-emerald-200">Bulk Crate Cart</span>
              <span className="tabular-nums">
                {cartWeight} kg • {formatINR(cartTotal)}
              </span>
            </div>
          </motion.button>
        </div>
      </div>

      {/* Live Marketplace Controls */}
      <section className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`relative px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                    active ? 'text-white' : 'text-forest-900/75 hover:text-forest-900 bg-white/70 border border-emerald-900/10'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="kitchen-cat-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      className="absolute inset-0 rounded-full bg-forest-900 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{cat}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-emerald-900/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search crop, village (Namburu, Tenali)..."
              className="w-full pl-10 pr-10 py-2.5 rounded-full bg-white/90 border border-emerald-900/15 text-xs font-medium text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/20"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-50"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Staggered Produce Grid */}
        {loadingData ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-64 rounded-3xl bg-white/60 border border-emerald-900/10 animate-pulse" />
            ))}
          </div>
        ) : filteredProduce.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center space-y-2">
            <p className="font-bold text-forest-900">No harvest lots match your filter</p>
            <p className="text-xs text-emerald-900/65">
              Try switching category or clearing your search query.
            </p>
          </div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
          >
            {filteredProduce.map((item) => {
              const savingsPct = Math.round(
                ((item.mandi_price_per_kg - item.price_per_kg) / item.mandi_price_per_kg) * 100
              );
              return (
                <motion.div
                  key={item.id}
                  variants={cardVariants}
                  whileHover={{ y: -4, scale: 1.01 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 22 }}
                  className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 hover:border-emerald-700/30 transition-colors"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <CropBadge iconKey={item.crop_icon} size="md" />
                        <div>
                          <h3 className="font-bold text-base text-forest-900 leading-snug">
                            {lang === 'te' ? item.name_te : item.name_en}
                          </h3>
                          <p className="text-[11px] font-medium text-emerald-900/60">
                            {lang === 'te' ? item.name_en : item.name_te} • Grade {item.grade}
                          </p>
                        </div>
                      </div>
                      <FreshHarvestPulse label={`${item.freshness_score}% Fresh`} />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-cream/90 px-3 py-2 rounded-2xl border border-emerald-900/10">
                      <div className="flex items-center gap-1.5 font-semibold text-forest-900">
                        <MapPin className="w-3.5 h-3.5 text-harvest-600" />
                        <span>{lang === 'te' && item.village_te ? item.village_te : item.village}</span>
                        <span className="text-emerald-900/45 tabular-nums">({item.distance_km} km)</span>
                      </div>
                      <div className="flex items-center gap-1 text-amber-700 font-bold">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        <span className="tabular-nums">{item.farmer_rating.toFixed(1)}</span>
                        {item.farmer_verified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 ml-0.5" />}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-emerald-900/65">
                      <span>Farmer: {item.farmer_name}</span>
                      <span>{timeAgoLabel(item.harvested_at, lang)}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-emerald-900/10 space-y-3">
                    <div className="flex items-end justify-between">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl font-extrabold text-forest-900 tabular-nums">
                            {formatINR(item.price_per_kg)}
                          </span>
                          <span className="text-xs font-semibold text-emerald-900/60">/ kg</span>
                          <span className="text-xs line-through text-emerald-900/40 tabular-nums">
                            {formatINR(item.mandi_price_per_kg)}
                          </span>
                        </div>
                        <p className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-harvest-600" />
                          {savingsPct}% cheaper than Mandi
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-900/50 block">
                          Available
                        </span>
                        <span className="text-sm font-extrabold text-forest-900 tabular-nums">
                          {item.available_kg} kg
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        onClick={() => addToCart(item, 5)}
                        className="py-2.5 px-3 rounded-xl border border-emerald-900/15 bg-white hover:bg-emerald-50 text-xs font-bold text-forest-900 flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> 5 kg
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        onClick={() => addToCart(item, 10)}
                        className="py-2.5 px-3 rounded-xl bg-forest-900 hover:bg-forest-800 text-white text-xs font-bold flex items-center justify-center gap-1 shadow-sm"
                      >
                        <Plus className="w-3.5 h-3.5 text-amber-300" /> 10 kg Bulk
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </section>

      {/* Live Order Tracker & Digital GST Invoices */}
      <section className="space-y-4 pt-2">
        <div>
          <h2 className="text-xl font-extrabold text-forest-900 flex items-center gap-2">
            <Truck className="w-5 h-5 text-harvest-600" />
            My Orders & Digital GST Invoices
          </h2>
          <p className="text-xs text-emerald-900/65">
            Real-time farm-to-kitchen stage tracking with verified crate temperatures
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1" aria-label="Filter orders by status">
            {ORDER_STATUS_FILTERS.map((status) => {
              const active = orderStatusFilter === status;
              const count = status === 'All Orders'
                ? orders.length
                : orders.filter((order) => order.status === status).length;

              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setOrderStatusFilter(status)}
                  className={`relative px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                    active ? 'text-white' : 'text-forest-900 bg-white/70 border border-emerald-900/10 hover:bg-emerald-50'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="kitchen-order-status-pill"
                      className="absolute inset-0 rounded-full bg-forest-900"
                    />
                  )}
                  <span className="relative z-10">{status}</span>
                  <span className={`relative z-10 ml-1.5 tabular-nums ${active ? 'text-emerald-100' : 'text-emerald-900/55'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
            <label className="sr-only" htmlFor="kitchen-order-sort">Sort orders by creation date</label>
            <select
              id="kitchen-order-sort"
              value={orderSortDirection}
              onChange={(event) => setOrderSortDirection(event.target.value as 'newest' | 'oldest')}
              className="w-full sm:w-auto px-3.5 py-2 rounded-full bg-white/90 border border-emerald-900/15 text-xs font-bold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/20"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
            <p className="text-xs text-emerald-900/65" aria-live="polite">
              Showing {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {sortedOrders.length === 0 ? (
            <div className="lg:col-span-2 glass-card rounded-3xl p-8 text-center space-y-2">
              <p className="font-bold text-forest-900">No orders match this status</p>
              <p className="text-xs text-emerald-900/65">
                Choose another status or select All Orders to see your orders.
              </p>
            </div>
          ) : sortedOrders.map((order) => (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="glass-card rounded-3xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-forest-900 tabular-nums">
                      {order.order_code}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                      {order.delivery_slot}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-900/65 mt-0.5">
                    {order.items.map((i) => `${i.crop_name_en} (${i.quantity_kg}kg)`).join(', ')}
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-extrabold text-base text-forest-900 tabular-nums">
                    {formatINR(order.total_inr)}
                  </p>
                  <p className="text-[11px] font-bold text-emerald-700 tabular-nums">
                    Saved {formatINR(order.mandi_savings_inr)}
                  </p>
                </div>
              </div>

              <OrderStepper status={order.status} lang={lang} />

              {order.delivery && (
                <>
                  <DeliveryTrackingTimeline deliveryId={order.delivery.delivery_id} lang={lang} />
                  <DeliveryProofSection
                    deliveryId={order.delivery.delivery_id}
                    lang={lang}
                    quantityLimit={Number(order.delivery.actual_pickup_weight_kg || order.delivery.expected_weight_kg)}
                  />
                </>
              )}

              <div className="pt-2 border-t border-emerald-900/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-emerald-900/70 tabular-nums">
                  {order.delivery ? (
                    <span>
                      Crate <strong>{order.delivery.crate_code}</strong> • {order.delivery.cold_chain_temp_c}°C
                    </span>
                  ) : (
                    <span>{order.total_weight_kg} kg total</span>
                  )}
                </div>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setInvoiceOrder(order)}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-forest-900 font-bold flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5 text-forest-900" />
                  Digital GST Invoice
                </motion.button>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      <BulkCartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={updateCartQty}
        onRemove={removeFromCart}
        onCheckout={handleCheckout}
        submitting={submittingOrder}
        errorMsg={checkoutError}
      />

      <GstInvoiceModal order={invoiceOrder} onClose={() => setInvoiceOrder(null)} />
    </div>
  );
}

export default function KitchenDashboardPage() {
  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <KitchenDashboardContent />
    </AuthGuard>
  );
}
