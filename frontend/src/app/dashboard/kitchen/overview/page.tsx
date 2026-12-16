'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  User,
  Store,
  ShoppingCart,
  Package,
  Layers,
  Repeat,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  ChefHat,
  Clock,
  CheckCircle2,
  IndianRupee,
  ShoppingBag,
  ArrowRight,
  AlertCircle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatINR } from '@/lib/i18n';

interface DashboardProfile {
  user_id: number;
  full_name: string;
  email: string | null;
  phone: string;
  business_name: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  gstin: string | null;
  verified: boolean;
}

interface DashboardStats {
  total_orders: number;
  pending_orders: number;
  completed_orders: number;
  total_purchase_amount: number;
}

interface RecentOrder {
  id: number;
  order_code: string;
  status: string;
  total_inr: number;
  total_weight_kg: number;
  delivery_slot: string;
  delivery_date: string;
  created_at: string;
}

interface DashboardResponse {
  profile: DashboardProfile;
  stats: DashboardStats;
  recent_orders: RecentOrder[];
}

export default function KitchenDashboardOverviewPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<DashboardResponse>('/auth/kitchen/dashboard');
        if (active) setData(res);
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load kitchen dashboard.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    router.push('/login/kitchen');
  };

  const profileFields = data?.profile
    ? [
        data.profile.business_name,
        data.profile.full_name,
        data.profile.email,
        data.profile.phone,
        data.profile.address,
        data.profile.city,
        data.profile.district,
        data.profile.state,
        data.profile.gstin,
      ]
    : [];
  const completedCount = profileFields.filter((v) => Boolean(v && String(v).trim())).length;
  const profileCompletion =
    profileFields.length > 0 ? Math.round((completedCount / profileFields.length) * 100) : 0;

  const navItems = [
    { label: 'Dashboard', href: '/dashboard/kitchen/overview', icon: LayoutDashboard, active: true },
    { label: 'Kitchen Profile', href: '/dashboard/kitchen/profile', icon: User, active: false },
    { label: 'Marketplace', href: '/dashboard/kitchen', icon: Store, active: false },
    { label: 'My Cart', href: null, icon: ShoppingCart, disabled: true },
    { label: 'My Orders', href: '/dashboard/kitchen', icon: Package, active: false },
    { label: 'Bulk Orders', href: null, icon: Layers, disabled: true },
    { label: 'Recurring Orders', href: null, icon: Repeat, disabled: true },
    { label: 'Analytics', href: null, icon: BarChart3, disabled: true },
    { label: 'Settings', href: '/dashboard/kitchen/profile/edit', icon: Settings, active: false },
  ];

  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <div className="min-h-screen bg-[#FAF9F6] flex">
        {/* Mobile Sidebar Backdrop */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 bg-emerald-950 text-white transform transition-transform duration-200 lg:static lg:translate-x-0 flex flex-col ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="h-16 px-5 flex items-center justify-between border-b border-emerald-800/60">
            <Link href="/dashboard/kitchen/overview" className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-lg bg-emerald-700 flex items-center justify-center">
                <ChefHat className="h-5 w-5 text-emerald-100" />
              </div>
              <span className="font-bold text-base tracking-tight">RythuKitchen</span>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="lg:hidden text-emerald-200 hover:text-white p-1"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Kitchen Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              if (item.disabled || !item.href) {
                return (
                  <div
                    key={item.label}
                    aria-disabled="true"
                    title="Coming soon"
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-emerald-300/50 cursor-not-allowed"
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider bg-emerald-900/70 px-2 py-0.5 rounded-full">
                      Soon
                    </span>
                  </div>
                );
              }
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    item.active
                      ? 'bg-emerald-800 text-white shadow-sm'
                      : 'text-emerald-100/80 hover:bg-emerald-900/70 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="p-3 border-t border-emerald-800/60">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-200 hover:bg-red-950/60 hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="h-16 bg-white border-b border-emerald-100 px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                className="lg:hidden p-2 rounded-lg text-gray-600 hover:bg-emerald-50"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-base sm:text-lg font-bold text-gray-900 truncate">
                  Welcome, {data?.profile?.full_name || 'Kitchen Owner'}
                </h1>
                <p className="text-xs text-gray-500 hidden sm:block">
                  {data?.profile?.business_name || 'Kitchen Operations Overview'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/dashboard/kitchen/profile"
                className="flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
              >
                <ChefHat className="h-4 w-4 text-emerald-700" />
                <span className="hidden sm:inline">
                  {data?.profile?.business_name || 'Profile'}
                </span>
                {data?.profile?.verified && (
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                )}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </header>

          {/* Dashboard Body */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
            {loading ? (
              <div className="bg-white rounded-2xl border border-emerald-100 p-12 flex flex-col items-center justify-center gap-3 shadow-sm">
                <Loader2 className="h-8 w-8 text-emerald-700 animate-spin" />
                <p className="text-sm font-medium text-gray-600">Loading kitchen dashboard...</p>
              </div>
            ) : error ? (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-start gap-3 text-red-800"
              >
                <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-bold">Unable to load dashboard</h2>
                  <p className="text-sm mt-1">{error}</p>
                </div>
              </div>
            ) : (
              <>
                {/* Overview Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Total Orders
                      </span>
                      <ShoppingBag className="h-5 w-5 text-emerald-700" />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-gray-900">
                      {data?.stats.total_orders ?? 0}
                    </p>
                  </div>

                  <div className="bg-white rounded-2xl border border-amber-100 p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Pending Orders
                      </span>
                      <Clock className="h-5 w-5 text-amber-600" />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-gray-900">
                      {data?.stats.pending_orders ?? 0}
                    </p>
                  </div>

                  <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Completed Orders
                      </span>
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-gray-900">
                      {data?.stats.completed_orders ?? 0}
                    </p>
                  </div>

                  <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Total Purchase
                      </span>
                      <IndianRupee className="h-5 w-5 text-emerald-700" />
                    </div>
                    <p className="mt-3 text-2xl font-bold text-gray-900">
                      {formatINR(data?.stats.total_purchase_amount ?? 0)}
                    </p>
                  </div>
                </div>

                {/* Quick Actions & Profile Completion */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-base font-bold text-gray-900">Recent Orders</h2>
                      <Link
                        href="/dashboard/kitchen"
                        className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
                      >
                        Go to Marketplace & Orders
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>

                    {!data?.recent_orders || data.recent_orders.length === 0 ? (
                      <div className="py-10 text-center border border-dashed border-gray-200 rounded-xl">
                        <Package className="h-9 w-9 text-gray-400 mx-auto mb-2" />
                        <p className="text-sm font-semibold text-gray-800">No orders yet</p>
                        <p className="text-xs text-gray-500 mt-1">
                          Start sourcing fresh farm produce from the marketplace.
                        </p>
                        <Link
                          href="/dashboard/kitchen"
                          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
                        >
                          Browse Marketplace
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    ) : (
                      <div className="divide-y divide-gray-100">
                        {data.recent_orders.map((order) => (
                          <div
                            key={order.id}
                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                          >
                            <div>
                              <p className="font-semibold text-gray-900">{order.order_code}</p>
                              <p className="text-xs text-gray-500">
                                {order.total_weight_kg} kg • {order.delivery_slot}
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
                                {order.status}
                              </span>
                              <span className="font-bold text-gray-900">
                                {formatINR(order.total_inr)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-6">
                    {/* Profile Completion */}
                    <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm">
                      <h2 className="text-base font-bold text-gray-900">Profile Completion</h2>
                      <p className="text-xs text-gray-500 mt-1">
                        Keep your kitchen details up to date for smooth deliveries.
                      </p>
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs font-semibold text-gray-700 mb-1.5">
                          <span>Completed</span>
                          <span>{profileCompletion}%</span>
                        </div>
                        <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full transition-all"
                            style={{ width: `${profileCompletion}%` }}
                          />
                        </div>
                      </div>
                      <Link
                        href="/dashboard/kitchen/profile/edit"
                        className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                      >
                        Update Kitchen Profile
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>

                    {/* Quick Actions */}
                    <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-3">
                      <h2 className="text-base font-bold text-gray-900">Quick Actions</h2>
                      <Link
                        href="/dashboard/kitchen"
                        className="w-full flex items-center justify-between rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
                      >
                        <span>Browse Marketplace</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                      <Link
                        href="/dashboard/kitchen/profile"
                        className="w-full flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
                      >
                        <span>View Kitchen Profile</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </div>
              </>
            )}
          </main>
        </div>
      </div>
    </AuthGuard>
  );
}
