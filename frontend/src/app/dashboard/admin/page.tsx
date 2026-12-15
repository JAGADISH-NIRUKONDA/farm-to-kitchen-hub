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
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Copy,
  Download,
  IndianRupee,
  Leaf,
  Percent,
  RotateCcw,
  Search,
  Scale,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { formatINR } from '@/lib/i18n';
import { AdminAnalytics, Order, OrderStatus, UserRole } from '@/types';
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

type DirectoryRoleFilter = 'All' | UserRole;
type DirectoryStatusFilter = 'All' | 'verified' | 'unverified';

interface DirectoryUser {
  user_id: number;
  full_name: string;
  email: string | null;
  role: UserRole;
  account_status: 'Verified' | 'Unverified';
  created_at: string;
}

interface DirectoryResponse {
  users: DirectoryUser[];
  pagination: { page: number; limit: number; total: number };
}

const DIRECTORY_PAGE_SIZE_OPTIONS = [10, 25, 50] as const;
type DirectoryPageSize = (typeof DIRECTORY_PAGE_SIZE_OPTIONS)[number];
const DIRECTORY_PAGE_SIZE: DirectoryPageSize = 10;
const DIRECTORY_ROLES: DirectoryRoleFilter[] = ['All', 'kitchen', 'farmer', 'driver', 'admin'];

function formatRegistrationDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function AdminCommandCenterContent() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [commandCenterRefreshing, setCommandCenterRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<{ orderCode: string; status: 'success' | 'error' } | null>(null);
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUser[]>([]);
  const [directoryPagination, setDirectoryPagination] = useState<DirectoryResponse['pagination']>({
    page: 1,
    limit: DIRECTORY_PAGE_SIZE,
    total: 0,
  });
  const [directorySearch, setDirectorySearch] = useState('');
  const [directoryRole, setDirectoryRole] = useState<DirectoryRoleFilter>('All');
  const [directoryStatus, setDirectoryStatus] = useState<DirectoryStatusFilter>('All');
  const [directoryPage, setDirectoryPage] = useState(1);
  const [directoryPageSize, setDirectoryPageSize] = useState<DirectoryPageSize>(DIRECTORY_PAGE_SIZE);
  const [directoryReload, setDirectoryReload] = useState(0);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState<string | null>(null);

  const loadCommandCenter = useCallback(async () => {
    if (!user || user.role !== 'admin') return false;
    try {
      const [anaRes, ordRes] = await Promise.all([
        apiFetch<AdminAnalytics>('/admin/analytics'),
        apiFetch<{ orders: Order[] }>('/orders'),
      ]);
      setAnalytics(anaRes);
      setOrders(ordRes.orders || []);
      return true;
    } catch (err) {
      console.error('Admin load error:', err);
      return false;
    }
  }, [user]);

  useEffect(() => {
    loadCommandCenter();
  }, [loadCommandCenter]);

  useEffect(() => {
    if (!user || user.role !== 'admin') return;

    let isCurrentRequest = true;
    setDirectoryLoading(true);
    setDirectoryError(null);
    const timeout = setTimeout(async () => {
      const params = new URLSearchParams({ page: String(directoryPage), limit: String(directoryPageSize) });
      const search = directorySearch.trim();
      if (search) params.set('search', search);
      if (directoryRole !== 'All') params.set('role', directoryRole);
      if (directoryStatus !== 'All') params.set('status', directoryStatus);

      try {
        const response = await apiFetch<DirectoryResponse>(`/admin/users?${params.toString()}`);
        if (isCurrentRequest) {
          setDirectoryUsers(response.users || []);
          setDirectoryPagination(response.pagination);
        }
      } catch (err) {
        if (isCurrentRequest) {
          setDirectoryError(err instanceof Error ? err.message : 'Unable to load users.');
        }
      } finally {
        if (isCurrentRequest) setDirectoryLoading(false);
      }
    }, 250);

    return () => {
      isCurrentRequest = false;
      clearTimeout(timeout);
    };
  }, [user, directoryPage, directoryPageSize, directoryReload, directoryRole, directorySearch, directoryStatus]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleRefreshCommandCenter = async () => {
    setCommandCenterRefreshing(true);
    try {
      const refreshed = await loadCommandCenter();
      if (!refreshed) showToast('Could not refresh admin dashboard');
    } finally {
      setCommandCenterRefreshing(false);
    }
  };

  const handleCopyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast('Copied!');
      return true;
    } catch {
      showToast(`Could not copy ${label}`);
      return false;
    }
  };

  const handleExportDirectoryCsv = () => {
    try {
      const escapeCsvValue = (value: string | number | null) =>
        `"${String(value ?? '').replace(/"/g, '""')}"`;
      const rows = [
        ['User ID', 'Full Name', 'Email', 'Role', 'Account Status', 'Registration Date'],
        ...directoryUsers.map((directoryUser) => [
          directoryUser.user_id,
          directoryUser.full_name,
          directoryUser.email,
          directoryUser.role,
          directoryUser.account_status,
          directoryUser.created_at,
        ]),
      ];
      const csv = rows.map((row) => row.map(escapeCsvValue).join(',')).join('\r\n');
      const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = 'admin-users.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
      showToast(`Exported ${directoryUsers.length} loaded users`);
    } catch {
      showToast('Could not export users to CSV');
    }
  };

  const handleCopyOrderCode = async (orderCode: string) => {
    const copied = await handleCopyText(orderCode, 'Order ID');
    setCopyFeedback({ orderCode, status: copied ? 'success' : 'error' });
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

      {/* Admin User Directory */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-extrabold text-forest-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-harvest-600" />
                User Directory
              </h2>
              <button
                type="button"
                onClick={() => setDirectoryReload((value) => value + 1)}
                disabled={directoryLoading}
                className="px-3 py-1.5 rounded-xl border border-emerald-900/15 bg-white/90 text-xs font-semibold text-forest-900 hover:bg-emerald-50 disabled:opacity-50 flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Refresh
              </button>
            </div>
            <p className="text-xs text-emerald-900/65">Search and review registered platform accounts</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2 w-full md:w-auto">
            <div className="relative sm:col-span-1">
              <Search className="w-4 h-4 text-emerald-900/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={directorySearch}
                onChange={(event) => {
                  setDirectorySearch(event.target.value);
                  setDirectoryPage(1);
                }}
                placeholder="Search name or email"
                aria-label="Search users by name or email"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/90 border border-emerald-900/15 text-xs font-medium text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/20"
              />
            </div>
            <select
              aria-label="Filter users by role"
              value={directoryRole}
              onChange={(event) => {
                setDirectoryRole(event.target.value as DirectoryRoleFilter);
                setDirectoryPage(1);
              }}
              className="px-3 py-2.5 rounded-xl bg-white/90 border border-emerald-900/15 text-xs font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/20"
            >
              {DIRECTORY_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role === 'All' ? 'All roles' : role.charAt(0).toUpperCase() + role.slice(1)}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter users by account status"
              value={directoryStatus}
              onChange={(event) => {
                setDirectoryStatus(event.target.value as DirectoryStatusFilter);
                setDirectoryPage(1);
              }}
              className="px-3 py-2.5 rounded-xl bg-white/90 border border-emerald-900/15 text-xs font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/20"
            >
              <option value="All">All statuses</option>
              <option value="verified">Verified</option>
              <option value="unverified">Unverified</option>
            </select>
            <select
              aria-label="Users per page"
              value={directoryPageSize}
              onChange={(event) => {
                setDirectoryPageSize(Number(event.target.value) as DirectoryPageSize);
                setDirectoryPage(1);
              }}
              className="px-3 py-2.5 rounded-xl bg-white/90 border border-emerald-900/15 text-xs font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/20"
            >
              {DIRECTORY_PAGE_SIZE_OPTIONS.map((pageSize) => (
                <option key={pageSize} value={pageSize}>
                  {pageSize} users per page
                </option>
              ))}
            </select>
            {(directorySearch.trim() !== '' || directoryRole !== 'All' || directoryStatus !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setDirectorySearch('');
                  setDirectoryRole('All');
                  setDirectoryStatus('All');
                  setDirectoryPage(1);
                }}
                className="px-3 py-2.5 rounded-xl bg-white/90 border border-emerald-900/15 text-xs font-semibold text-forest-900 hover:bg-emerald-50 whitespace-nowrap"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={handleExportDirectoryCsv}
              disabled={directoryLoading || directoryUsers.length === 0}
              title="Export currently loaded users"
              className="px-3 py-2.5 rounded-xl bg-white/90 border border-emerald-900/15 text-xs font-semibold text-forest-900 hover:bg-emerald-50 disabled:opacity-50 whitespace-nowrap flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </button>
          </div>
        </div>

        {directoryError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
            <p className="text-sm font-bold text-rose-800">Could not load users</p>
            <p className="text-xs text-rose-700">{directoryError}</p>
            <button
              type="button"
              onClick={() => setDirectoryReload((value) => value + 1)}
              className="px-4 py-2 rounded-xl bg-forest-900 text-white text-xs font-bold hover:bg-forest-800"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl border border-emerald-900/10">
              <table className="min-w-[720px] w-full text-left text-xs">
                <thead className="bg-emerald-50/80 text-emerald-900/65">
                  <tr>
                    <th className="px-4 py-3 font-bold">Name</th>
                    <th className="px-4 py-3 font-bold">Email</th>
                    <th className="px-4 py-3 font-bold">Role</th>
                    <th className="px-4 py-3 font-bold">Account Status</th>
                    <th className="px-4 py-3 font-bold">Registered</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-900/10 bg-white/50">
                  {directoryLoading ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-emerald-900/60">
                        Loading users…
                      </td>
                    </tr>
                  ) : directoryUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center">
                        <p className="font-bold text-forest-900">
                          {directorySearch || directoryRole !== 'All' || directoryStatus !== 'All'
                            ? 'No users match these filters'
                            : 'No users have registered yet'}
                        </p>
                        <p className="mt-1 text-emerald-900/60">Try changing the search or filters.</p>
                      </td>
                    </tr>
                  ) : (
                    directoryUsers.map((directoryUser) => (
                      <tr key={directoryUser.user_id} className="hover:bg-emerald-50/40">
                        <td className="px-4 py-3.5 font-bold text-forest-900">
                          <div className="flex items-center gap-1.5">
                            <span>{directoryUser.full_name}</span>
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                void handleCopyText(String(directoryUser.user_id), 'User ID');
                              }}
                              aria-label={`Copy user ID ${directoryUser.user_id}`}
                              title="Copy user ID"
                              className="p-1 rounded-md text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-emerald-900/70">
                          <div className="flex items-center gap-1.5">
                            <span>{directoryUser.email || '—'}</span>
                            {directoryUser.email && (
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void handleCopyText(directoryUser.email!, 'Email');
                                }}
                                aria-label={`Copy email ${directoryUser.email}`}
                                title="Copy email"
                                className="p-1 rounded-md text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
                              >
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-semibold capitalize">
                              {directoryUser.role}
                            </span>
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                void handleCopyText(directoryUser.role, 'User Role');
                              }}
                              aria-label={`Copy role ${directoryUser.role} for user ${directoryUser.user_id}`}
                              title={`Copy role ${directoryUser.role} (ID ${directoryUser.user_id})`}
                              className="p-1 rounded-md text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5">
                            <span className={`inline-flex px-2.5 py-1 rounded-full font-bold ${
                              directoryUser.account_status === 'Verified'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {directoryUser.account_status}
                            </span>
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                void handleCopyText(directoryUser.account_status, 'Account Status');
                              }}
                              aria-label={`Copy account status ${directoryUser.account_status} for ${directoryUser.full_name} (ID ${directoryUser.user_id})`}
                              title={`Copy account status for ${directoryUser.full_name} (ID ${directoryUser.user_id})`}
                              className="p-1 rounded-md text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-emerald-900/70">
                          <div className="flex items-center gap-1.5">
                            <span>{formatRegistrationDate(directoryUser.created_at)}</span>
                            {directoryUser.created_at && (
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void handleCopyText(directoryUser.created_at, 'Registration Date');
                                }}
                                aria-label={`Copy registration date for ${directoryUser.full_name} (ID ${directoryUser.user_id})`}
                                title={`Copy registration date for ${directoryUser.full_name} (ID ${directoryUser.user_id})`}
                                className="p-1 rounded-md text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
                              >
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-emerald-900/65" aria-live="polite">
                Showing {directoryPagination.total === 0 ? 0 : (directoryPage - 1) * directoryPageSize + 1}
                {'–'}{Math.min(directoryPage * directoryPageSize, directoryPagination.total)}
                {' of '}{directoryPagination.total} users
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={directoryLoading || directoryPage <= 1}
                  onClick={() => setDirectoryPage((page) => Math.max(1, page - 1))}
                  className="px-3 py-2 rounded-xl border border-emerald-900/15 bg-white text-forest-900 disabled:opacity-40"
                  aria-label="Previous users page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold text-emerald-900/70">
                  Page {directoryPage} of {Math.max(1, Math.ceil(directoryPagination.total / directoryPageSize))}
                </span>
                <button
                  type="button"
                  disabled={directoryLoading || directoryPage * directoryPageSize >= directoryPagination.total}
                  onClick={() => setDirectoryPage((page) => page + 1)}
                  className="px-3 py-2 rounded-xl border border-emerald-900/15 bg-white text-forest-900 disabled:opacity-40"
                  aria-label="Next users page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Live Order & Payout Control Table */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-forest-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-harvest-600" />
              Live Order & Payout Control Table
              <span
                aria-live="polite"
                className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold whitespace-nowrap"
              >
                {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'}
              </span>
            </h2>
            <p className="text-xs text-emerald-900/65">
              Advance orders (Pending → Harvested → In Transit → Delivered) and trigger simulated UPI payouts to farmers
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {STATUS_FILTERS.map((st) => {
              const active = statusFilter === st;
              const count = st === 'All' ? orders.length : orders.filter((order) => order.status === st).length;
              return (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  aria-label={`${st}: ${count} ${count === 1 ? 'order' : 'orders'}`}
                  aria-pressed={active}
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
                  <span
                    className={`relative z-10 ml-1 rounded-full px-1.5 py-0.5 text-[10px] ${
                      active ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-900'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
            {statusFilter !== 'All' && (
              <button
                type="button"
                onClick={() => setStatusFilter('All')}
                className="px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap text-forest-900 bg-white/70 border border-emerald-900/10 hover:bg-emerald-50 flex items-center gap-1.5"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleRefreshCommandCenter()}
              disabled={commandCenterRefreshing}
              className="px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap text-forest-900 bg-white/70 border border-emerald-900/10 hover:bg-emerald-50 disabled:opacity-50 flex items-center gap-1.5"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${commandCenterRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              {commandCenterRefreshing ? 'Refreshing' : 'Refresh'}
            </button>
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
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center">
                    <p className="font-bold text-forest-900">No orders found</p>
                    <p className="mt-1 text-emerald-900/60">
                      {orders.length === 0
                        ? 'There are no orders to display yet.'
                        : `No orders match the selected status filter: ${statusFilter}.`}
                    </p>
                  </td>
                </tr>
              ) : filteredOrders.map((order) => {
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
                          title="Copy Order ID"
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
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-forest-900 tabular-nums">
                          {order.total_weight_kg} kg • {formatINR(order.total_inr)}
                        </span>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            void handleCopyText(String(order.total_inr), 'Order Amount');
                          }}
                          aria-label={`Copy order amount ${order.total_inr} for ${order.order_code}`}
                          title="Copy Order Amount"
                          className="p-1 rounded-md text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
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
                            {p.farmer_name}
                          </span>
                          {p.farmer_name && (
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                void handleCopyText(p.farmer_name!, 'Farmer Name');
                              }}
                              aria-label={`Copy farmer name ${p.farmer_name} in order ${order.order_code}`}
                              title={`Copy farmer name ${p.farmer_name} (${order.order_code})`}
                              className="p-1 rounded-md text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                          <span className="font-semibold text-forest-900">
                            ({formatINR(p.net_payout_inr)})
                          </span>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleCopyText(String(p.net_payout_inr), 'Farmer Payout Amount');
                            }}
                            aria-label={`Copy payout amount for ${p.farmer_name || 'farmer'} in order ${order.order_code}`}
                            title={`Copy payout amount for ${p.farmer_name || 'farmer'} (${order.order_code})`}
                            className="p-1 rounded-md text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
                          >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <span className="text-[10px] text-emerald-900/55">{p.status}</span>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              void handleCopyText(p.status, 'Payout Status');
                            }}
                            aria-label={`Copy payout status for ${p.farmer_name || 'farmer'} in order ${order.order_code}`}
                            title={`Copy payout status for ${p.farmer_name || 'farmer'} (${order.order_code})`}
                            className="p-1 rounded-md text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-900"
                          >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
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
