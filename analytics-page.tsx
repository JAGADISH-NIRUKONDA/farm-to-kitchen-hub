'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  AlertCircle,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError } from '@/lib/api';
import { formatINR } from '@/lib/i18n';

interface AnalyticsResponse {
  summary: {
    total_orders: number;
    total_purchase_amount: number;
    average_order_value: number;
    pending_orders: number;
    completed_orders: number;
  };
  monthly_spending: { month: string; order_count: number; total_spent: number }[];
  orders_by_status: { status: string; count: number }[];
  category_breakdown: { category: string; total_spent: number; total_kg: number }[];
  top_crops: { crop_name: string; total_kg: number; total_spent: number }[];
}

const COLORS = ['#047857', '#d97706', '#0284c7', '#7c3aed', '#dc2626', '#0d9488'];

const RANGES = [
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: '3m', label: 'Last 3 months' },
  { key: '6m', label: 'Last 6 months' },
  { key: 'custom', label: 'Custom' },
];

export default function KitchenAnalyticsPage() {
  const [range, setRange] = useState('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (range === 'custom' && (!startDate || !endDate)) {
      return;
    }

    let active = true;
    async function loadAnalytics() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ range });
        if (range === 'custom' && startDate && endDate) {
          params.set('startDate', startDate);
          params.set('endDate', endDate);
        }
        const res = await apiFetch<AnalyticsResponse>(
          `/auth/kitchen/analytics?${params.toString()}`
        );
        if (active) setData(res);
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load analytics.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAnalytics();
    return () => {
      active = false;
    };
  }, [range, startDate, endDate]);

  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <div className="min-h-screen bg-[#FAF9F6] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Header & Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <Link
                href="/dashboard/kitchen/overview"
                className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950 mb-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Kitchen Dashboard
              </Link>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2.5">
                <BarChart3 className="h-6 w-6 text-emerald-700" />
                Kitchen Purchase & Order Analytics
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {RANGES.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setRange(r.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    range === r.key
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-emerald-50'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {range === 'custom' && (
            <div className="bg-white rounded-2xl border border-emerald-100 p-4 flex flex-wrap items-center gap-4 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold text-gray-700">
                <Calendar className="h-4 w-4 text-emerald-700" />
                <span>Custom Range:</span>
              </div>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-xl border border-gray-300 px-3 py-1.5 text-xs text-gray-900"
              />
              <span className="text-xs text-gray-500">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-xl border border-gray-300 px-3 py-1.5 text-xs text-gray-900"
              />
            </div>
          )}

          {loading ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 flex flex-col items-center justify-center gap-3 shadow-sm">
              <Loader2 className="h-8 w-8 text-emerald-700 animate-spin" />
              <p className="text-sm font-medium text-gray-600">Loading analytics...</p>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-start gap-3 text-red-800"
            >
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold">Unable to load analytics</h2>
                <p className="text-sm mt-1">{error}</p>
              </div>
            </div>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-semibold text-gray-500 uppercase">
                    <span>Total Orders</span>
                    <ShoppingBag className="h-4 w-4 text-emerald-700" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-gray-900">
                    {data?.summary.total_orders ?? 0}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-semibold text-gray-500 uppercase">
                    <span>Total Purchase</span>
                    <IndianRupee className="h-4 w-4 text-emerald-700" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-gray-900">
                    {formatINR(data?.summary.total_purchase_amount ?? 0)}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-semibold text-gray-500 uppercase">
                    <span>Avg Order Value</span>
                    <TrendingUp className="h-4 w-4 text-emerald-700" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-gray-900">
                    {formatINR(data?.summary.average_order_value ?? 0)}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-amber-100 p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-semibold text-gray-500 uppercase">
                    <span>Pending Orders</span>
                    <Clock className="h-4 w-4 text-amber-600" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-gray-900">
                    {data?.summary.pending_orders ?? 0}
                  </p>
                </div>

                <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-semibold text-gray-500 uppercase">
                    <span>Completed</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  </div>
                  <p className="mt-2 text-2xl font-bold text-gray-900">
                    {data?.summary.completed_orders ?? 0}
                  </p>
                </div>
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Monthly Purchase Spending */}
                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-4">
                    Monthly Purchase Spending
                  </h2>
                  {!data?.monthly_spending || data.monthly_spending.length === 0 ? (
                    <p className="text-sm text-gray-500 py-12 text-center">
                      No purchase data for the selected period.
                    </p>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.monthly_spending}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                          <YAxis tick={{ fontSize: 12 }} />
                          <Tooltip />
                          <Bar dataKey="total_spent" name="Spent (INR)" fill="#047857" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Monthly Order Count Trend */}
                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-4">
                    Monthly Order Count Trend
                  </h2>
                  {!data?.monthly_spending || data.monthly_spending.length === 0 ? (
                    <p className="text-sm text-gray-500 py-12 text-center">
                      No order trend data for the selected period.
                    </p>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={data.monthly_spending}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="order_count"
                            name="Orders"
                            stroke="#d97706"
                            strokeWidth={2.5}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Orders by Status */}
                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-4">Orders by Status</h2>
                  {!data?.orders_by_status || data.orders_by_status.length === 0 ? (
                    <p className="text-sm text-gray-500 py-12 text-center">
                      No order status data available.
                    </p>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={data.orders_by_status}
                            dataKey="count"
                            nameKey="status"
                            cx="50%"
                            cy="50%"
                            outerRadius={80}
                            label
                          >
                            {data.orders_by_status.map((_, idx) => (
                              <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Spending by Produce Category */}
                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm">
                  <h2 className="text-base font-bold text-gray-900 mb-4">
                    Spending by Produce Category
                  </h2>
                  {!data?.category_breakdown || data.category_breakdown.length === 0 ? (
                    <p className="text-sm text-gray-500 py-12 text-center">
                      No category breakdown available.
                    </p>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.category_breakdown} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis type="number" tick={{ fontSize: 12 }} />
                          <YAxis dataKey="category" type="category" width={100} tick={{ fontSize: 12 }} />
                          <Tooltip />
                          <Bar dataKey="total_spent" name="Spent (INR)" fill="#0284c7" radius={[0, 6, 6, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {/* Most Purchased Crops */}
              <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm">
                <h2 className="text-base font-bold text-gray-900 mb-4">Most Purchased Crops</h2>
                {!data?.top_crops || data.top_crops.length === 0 ? (
                  <p className="text-sm text-gray-500 py-6 text-center">
                    No crop purchase history for this period.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {data.top_crops.map((crop) => (
                      <div
                        key={crop.crop_name}
                        className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 flex items-center justify-between"
                      >
                        <div>
                          <p className="font-semibold text-gray-900 text-sm">{crop.crop_name}</p>
                          <p className="text-xs text-gray-600 mt-0.5">{crop.total_kg} kg</p>
                        </div>
                        <span className="font-bold text-emerald-800 text-sm">
                          {formatINR(crop.total_spent)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}
