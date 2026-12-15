'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  IndianRupee,
  Leaf,
  Percent,
  Scale,
  Send,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { formatINR } from '@/lib/i18n';
import { AdminAnalytics, Order, OrderStatus } from '@/types';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { AnimatedCounter } from '@/components/ui/AnimatedCounter';

const STATUS_FILTERS: Array<'All' | OrderStatus> = [
  'All',
  'Pending',
  'Harvested',
  'In Transit',
  'Delivered',
];

const NEXT_STAGE: Partial<Record<OrderStatus, OrderStatus>> = {
  Pending: 'Harvested',
  Harvested: 'In Transit',
  'Quality Checked': 'In Transit',
  'In Transit': 'Delivered',
};

function AdminCommandCenterContent() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<{ orderCode: string; status: 'success' | 'error' } | null>(null);

  const loadCommandCenter = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    try {
      const [anaRes, ordRes] = await Promise.all([
        apiFetch<AdminAnalytics>('/admin/analytics'),
        apiFetch<{ orders: Order[] }>('/orders'),
      ]);
      setAnalytics(anaRes);
      setOrders(ordRes.orders || []);
    } catch (err) {
      console.error('Admin load error:', err);
    }
  }, [user]);

  useEffect(() => {
    loadCommandCenter();
  }, [loadCommandCenter]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleCopyOrderCode = async (orderCode: string) => {
    try {
      await navigator.clipboard.writeText(orderCode);
      setCopyFeedback({ orderCode, status: 'success' });
    } catch {
      setCopyFeedback({ orderCode, status: 'error' });
    }

    setTimeout(() => {
      setCopyFeedback((current) => (current?.orderCode === orderCode ? null : current));
    }, 1800);
  };

  const handleAdvanceStatus = async (orderId: number, nextStatus: OrderStatus) => {
    setBusyOrderId(orderId);
    try {
      const res = await apiFetch<{ order: Order }>(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      showToast(`Order ${res.order.order_code} moved to ${nextStatus}`);
      await loadCommandCenter();
    } catch (err) {
      console.error(err);
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleTriggerPayout = async (orderId: number) => {
    setBusyOrderId(orderId);
    try {
      const res = await apiFetch<{ order: Order; message: string }>(`/admin/payouts/${orderId}`, {
        method: 'POST',
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      showToast(res.message);
      await loadCommandCenter();
    } catch (err) {
      console.error(err);
    } finally {
      setBusyOrderId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'All') return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const kpis = analytics?.kpis || {
    dailyVolumeKg: 0,
    gmvInr: 0,
    platformCommissionInr: 0,
    zeroWastePct: 98.4,
    activeRoutes: 0,
    totalOrders: 0,
    activeFarmers: 0,
    settledPayoutsInr: 0,
    pendingPayoutsInr: 0,
  };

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

      {/* Header */}
      <div className="glass-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="px-3 py-1 rounded-full bg-purple-100 text-purple-900 text-xs font-extrabold border border-purple-200">
            Platform Command Center
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-forest-900 mt-2">
            Namburu – Mangalagiri – Tenali – Guntur Operations
          </h1>
          <p className="text-xs sm:text-sm text-emerald-900/70">
            Real-time procurement analytics, cold-chain dispatch control, and instant farmer UPI split-payouts
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs">
            <p className="text-emerald-900/65 font-semibold">Pending Farmer Escrow</p>
            <p className="text-lg font-extrabold text-forest-900 tabular-nums">
              {formatINR(kpis.pendingPayoutsInr)}
            </p>
          </div>
          <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs">
            <p className="text-amber-900/70 font-semibold">Active Routes</p>
            <p className="text-lg font-extrabold text-harvest-700 tabular-nums">
              {kpis.activeRoutes}
            </p>
          </div>
        </div>
      </div>

      {/* Animated KPI Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-3xl p-5 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900/65">Total Daily Volume</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-forest-900 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-forest-900">
            <AnimatedCounter value={kpis.dailyVolumeKg} suffix=" kg" />
          </p>
          <p className="text-[11px] font-semibold text-emerald-700">
            {kpis.totalOrders} active corridor orders
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="glass-card rounded-3xl p-5 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900/65">Gross Merchandise Value</span>
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-harvest-700 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-forest-900">
            <AnimatedCounter value={kpis.gmvInr} prefix="₹" />
          </p>
          <p className="text-[11px] font-semibold text-emerald-700">93% net to village farmers</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="glass-card rounded-3xl p-5 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900/65">Platform 7% Commission</span>
            <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-forest-900">
            <AnimatedCounter value={kpis.platformCommissionInr} prefix="₹" />
          </p>
          <p className="text-[11px] font-semibold text-emerald-700">
            7% cold-chain & hub facilitation
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="glass-card rounded-3xl p-5 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900/65">Zero-Waste Rate</span>
            <div className="w-9 h-9 rounded-xl bg-green-100 text-emerald-800 flex items-center justify-center">
              <Leaf className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-forest-900">
            <AnimatedCounter value={kpis.zeroWastePct} decimals={1} suffix="%" />
          </p>
          <p className="text-[11px] font-semibold text-emerald-700">
            {kpis.activeFarmers} active village FPOs
          </p>
        </motion.div>
      </div>

      {/* Interactive Recharts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-extrabold text-base text-forest-900">
                Daily Procurement Volume (kg)
              </h2>
              <p className="text-xs text-emerald-900/60">7-day farm-to-kitchen demand curve</p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-forest-900 text-[11px] font-bold">
              Live Sync
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics?.dailySeries || []} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="forestGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14532D" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#14532D" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(20,83,45,0.08)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#14532D' }} />
                <YAxis tick={{ fontSize: 11, fill: '#14532D' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid rgba(20,83,45,0.15)',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="volume_kg"
                  name="Volume (kg)"
                  stroke="#14532D"
                  strokeWidth={2.5}
                  fill="url(#forestGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 glass-card rounded-3xl p-5 space-y-3">
          <div>
            <h2 className="font-extrabold text-base text-forest-900">Top Selling Crops (kg)</h2>
            <p className="text-xs text-emerald-900/60">Aggregated bulk kitchen demand</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.topCrops || []} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(20,83,45,0.08)" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#14532D' }}
                  tickFormatter={(v: string) => (v.length > 11 ? `${v.slice(0, 10)}…` : v)}
                />
                <YAxis tick={{ fontSize: 11, fill: '#14532D' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid rgba(20,83,45,0.15)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="volume_kg" name="Ordered (kg)" fill="#D97706" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Live Order & Payout Control Table */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-forest-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-harvest-600" />
              Live Order & Payout Control Table
            </h2>
            <p className="text-xs text-emerald-900/65">
              Advance orders (Pending → Harvested → In Transit → Delivered) and trigger simulated UPI payouts to farmers
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {STATUS_FILTERS.map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`relative px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${
                    active ? 'text-white' : 'text-forest-900 bg-white/70 border border-emerald-900/10'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-status-pill"
                      className="absolute inset-0 rounded-full bg-forest-900"
                    />
                  )}
                  <span className="relative z-10">{st}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-emerald-900/10 text-emerald-900/60 font-bold">
                <th className="py-3 px-3">Order</th>
                <th className="py-3 px-3">Kitchen Buyer</th>
                <th className="py-3 px-3">Route & Weight</th>
                <th className="py-3 px-3">Stage</th>
                <th className="py-3 px-3">Farmer UPI Splits</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-900/10">
              {filteredOrders.map((order) => {
                const nextStage = NEXT_STAGE[order.status];
                const allSettled =
                  order.payouts.length > 0 && order.payouts.every((p) => p.status === 'Settled');

                return (
                  <tr key={order.id} className="hover:bg-emerald-50/35 transition-colors">
                    <td className="py-3.5 px-3 align-top">
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-forest-900 tabular-nums">
                          {order.order_code}
                        </span>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            void handleCopyOrderCode(order.order_code);
                          }}
                          aria-label={`Copy order ID ${order.order_code}`}
                          title="Copy order ID"
                          className="p-1 rounded-md text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        {copyFeedback?.orderCode === order.order_code && (
                          <span
                            role="status"
                            className={`text-[10px] font-semibold whitespace-nowrap ${
                              copyFeedback.status === 'success' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {copyFeedback.status === 'success' ? 'Copied!' : 'Copy failed'}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-emerald-900/60">{order.delivery_slot}</span>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <span className="font-bold text-forest-900 block">
                        {order.kitchen_business || order.kitchen_name}
                      </span>
                      <span className="text-[11px] text-emerald-900/60">{order.kitchen_area}</span>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <span className="font-bold text-forest-900 tabular-nums block">
                        {order.total_weight_kg} kg • {formatINR(order.total_inr)}
                      </span>
                      <span className="text-[11px] text-emerald-900/60">
                        {order.delivery?.route_name || 'Local Farm Route'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 align-top">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          order.status === 'Delivered'
                            ? 'bg-emerald-100 text-emerald-900'
                            : order.status === 'In Transit'
                            ? 'bg-sky-100 text-sky-900'
                            : order.status === 'Harvested'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 align-top space-y-1">
                      {order.payouts.map((p) => (
                        <div key={p.id} className="flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              p.status === 'Settled' ? 'bg-emerald-600' : 'bg-amber-500'
                            }`}
                          />
                          <span className="font-semibold text-forest-900">
                            {p.farmer_name} ({formatINR(p.net_payout_inr)})
                          </span>
                          <span className="text-[10px] text-emerald-900/55">{p.status}</span>
                        </div>
                      ))}
                    </td>
                    <td className="py-3.5 px-3 align-top text-right">
                      <div className="flex items-center justify-end gap-2">
                        {nextStage && (
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            disabled={busyOrderId === order.id}
                            onClick={() => handleAdvanceStatus(order.id, nextStage)}
                            className="px-3 py-1.5 rounded-xl bg-forest-900 hover:bg-forest-800 text-white font-bold flex items-center gap-1"
                          >
                            {nextStage} <ArrowRight className="w-3 h-3" />
                          </motion.button>
                        )}
                        <motion.button
                          whileTap={{ scale: 0.96 }}
                          disabled={allSettled || busyOrderId === order.id}
                          onClick={() => handleTriggerPayout(order.id)}
                          className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 ${
                            allSettled
                              ? 'bg-emerald-100 text-emerald-800 cursor-default'
                              : 'bg-harvest-600 hover:bg-harvest-700 text-white'
                          }`}
                        >
                          <Send className="w-3 h-3" />
                          {allSettled ? 'UPI Settled' : 'Pay Farmers UPI'}
                        </motion.button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function AdminCommandCenterPage() {
  return (
    <AuthGuard allowedRoles={['admin']}>
      <AdminCommandCenterContent />
    </AuthGuard>
  );
}
