'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Eye,
  PackageOpen,
  Search,
  AlertCircle,
  Loader2,
  ClipboardList,
  RotateCcw,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError } from '@/lib/api';
import { formatINR } from '@/lib/i18n';

interface OrderSummary {
  id: number;
  order_code: string;
  status: string;
  total_inr: number;
  total_weight_kg: number;
  item_count: number;
  delivery_slot: string;
  delivery_date: string;
  created_at: string;
}

const STATUSES = ['All', 'Pending', 'Harvested', 'Quality Checked', 'In Transit', 'Delivered'];

export default function KitchenOrderHistoryPage() {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [reorderingId, setReorderingId] = useState<number | null>(null);
  const [reorderMsg, setReorderMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleReorder = async (orderId: number) => {
    setReorderingId(orderId);
    setReorderMsg(null);
    setError(null);
    try {
      const res = await apiFetch<{ message: string; skipped_items?: { name: string }[] }>(
        `/orders/${orderId}/reorder`,
        { method: 'POST' }
      );
      const skipped = res.skipped_items?.length
        ? ` (Skipped unavailable: ${res.skipped_items.map((s) => s.name).join(', ')})`
        : '';
      setReorderMsg(`${res.message}${skipped}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to reorder.');
    } finally {
      setReorderingId(null);
    }
  };

  useEffect(() => {
    let active = true;
    async function loadOrders() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ page: String(page), limit: '10' });
        if (status !== 'All') params.set('status', status);
        if (search.trim()) params.set('search', search.trim());
        if (startDate) params.set('startDate', startDate);
        if (endDate) params.set('endDate', endDate);

        const res = await apiFetch<{
          orders: OrderSummary[];
          pagination: { page: number; limit: number; total: number };
        }>(`/orders/history?${params.toString()}`);

        if (active) {
          setOrders(res.orders || []);
          setTotal(res.pagination?.total || 0);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load order history.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadOrders();
    return () => {
      active = false;
    };
  }, [status, search, startDate, endDate, page]);

  const totalPages = Math.max(1, Math.ceil(total / 10));

  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <div className="min-h-screen bg-[#FAF9F6] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div>
            <Link
              href="/dashboard/kitchen/overview"
              className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950 mb-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Kitchen Dashboard
            </Link>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2.5">
              <ClipboardList className="h-6 w-6 text-emerald-700" />
              Order History
            </h1>
          </div>

          {/* Filters */}
          <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {STATUSES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setStatus(s);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    status === s
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-emerald-50'
                  }`}
                >
                  {s === 'All' ? 'All Orders' : s}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative">
                <Search className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
                <input
                  type="search"
                  placeholder="Search order reference..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-xl border border-gray-300 pl-9 pr-3 py-2 text-xs text-gray-900"
                />
              </div>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                aria-label="Start date"
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-900"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                aria-label="End date"
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-900"
              />
            </div>
          </div>

          {reorderMsg && (
            <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-900 flex items-center justify-between">
              <span>{reorderMsg}</span>
              <Link href="/dashboard/kitchen/cart" className="underline font-bold">
                Go to Cart
              </Link>
            </div>
          )}

          {loading ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 flex justify-center">
              <Loader2 className="h-7 w-7 text-emerald-700 animate-spin" />
            </div>
          ) : error ? (
            <div role="alert" className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-center gap-3 text-sm text-red-800">
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
              {error}
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 text-center shadow-sm">
              <PackageOpen className="h-10 w-10 text-gray-400 mx-auto mb-2" />
              <p className="text-sm font-semibold text-gray-800">No orders found</p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-gray-900">{order.order_code}</span>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                        {order.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {new Date(order.created_at).toLocaleDateString('en-IN')} • {order.item_count} items • {order.total_weight_kg} kg
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <span className="font-bold text-emerald-900 text-base">
                      {formatINR(order.total_inr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleReorder(order.id)}
                      disabled={reorderingId === order.id}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {reorderingId === order.id ? 'Adding...' : 'Reorder'}
                    </button>
                    <Link
                      href={`/dashboard/kitchen/orders/${order.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      View Details
                    </Link>
                  </div>
                </div>
              ))}

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <span className="text-xs font-semibold text-gray-600">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}
