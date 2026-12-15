'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  Loader2,
  Pause,
  Play,
  Plus,
  Repeat,
  XCircle,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError } from '@/lib/api';
import { ProduceListing } from '@/types';

interface RecurringSchedule {
  id: number;
  produce_id: number;
  produce_name: string;
  quantity_kg: number;
  unit: string;
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  start_date: string;
  end_date?: string | null;
  next_run_date: string;
  status: 'active' | 'paused' | 'cancelled';
}

export default function RecurringOrdersPage() {
  const [schedules, setSchedules] = useState<RecurringSchedule[]>([]);
  const [produceList, setProduceList] = useState<ProduceListing[]>([]);
  const [produceId, setProduceId] = useState('');
  const [quantity, setQuantity] = useState('10');
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'biweekly' | 'monthly'>('weekly');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [schedRes, prodRes] = await Promise.all([
        apiFetch<{ schedules: RecurringSchedule[] }>('/recurring-orders'),
        apiFetch<{ listings?: ProduceListing[]; produce?: ProduceListing[] }>('/produce'),
      ]);
      setSchedules(schedRes.schedules || []);
      const list = prodRes.listings || prodRes.produce || [];
      setProduceList(list);
      if (list.length > 0 && !produceId) {
        setProduceId(String(list[0].id));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load recurring orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!produceId || Number(quantity) <= 0 || !startDate) {
      setError('Please select a produce item, valid quantity, and start date.');
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch<{ message: string; schedule: RecurringSchedule }>(
        '/recurring-orders',
        {
          method: 'POST',
          body: JSON.stringify({
            produce_id: Number(produceId),
            quantity_kg: Number(quantity),
            frequency,
            start_date: startDate,
            end_date: endDate || undefined,
          }),
        }
      );
      setSuccess(res.message || 'Recurring order created.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create recurring order.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: number, status: 'active' | 'paused' | 'cancelled') => {
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch<{ message: string }>(`/recurring-orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setSuccess(res.message);
      setSchedules((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update schedule.');
    }
  };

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
              <Repeat className="h-6 w-6 text-emerald-700" />
              Recurring Orders
            </h1>
          </div>

          {error && (
            <div role="alert" className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-center gap-2 text-sm text-red-800">
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
              {error}
            </div>
          )}

          {success && (
            <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-2 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              {success}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Create Form */}
            <form
              onSubmit={handleCreate}
              className="lg:col-span-4 bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-4 h-fit"
            >
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Plus className="h-4 w-4 text-emerald-700" />
                Schedule Recurring Order
              </h2>

              <div>
                <label className="block text-xs font-semibold text-gray-700">Produce</label>
                <select
                  value={produceId}
                  onChange={(e) => setProduceId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white"
                >
                  {produceList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name_en} (₹{p.price_per_kg}/{p.unit || 'kg'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700">Quantity (kg)</label>
                  <input
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700">Frequency</label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as RecurringSchedule['frequency'])}
                    className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="biweekly">Every two weeks</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700">End Date (Opt.)</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {saving ? 'Scheduling...' : 'Create Schedule'}
              </button>
            </form>

            {/* Schedules List */}
            <div className="lg:col-span-8 space-y-4">
              {loading ? (
                <div className="bg-white rounded-2xl border border-emerald-100 p-12 flex justify-center">
                  <Loader2 className="h-7 w-7 text-emerald-700 animate-spin" />
                </div>
              ) : schedules.length === 0 ? (
                <div className="bg-white rounded-2xl border border-emerald-100 p-12 text-center shadow-sm">
                  <Calendar className="h-10 w-10 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-gray-800">No recurring orders yet</p>
                </div>
              ) : (
                schedules.map((s) => (
                  <div
                    key={s.id}
                    className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-gray-900">{s.produce_name}</h3>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 capitalize">
                          {s.status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 mt-1">
                        {s.quantity_kg} {s.unit || 'kg'} • <span className="capitalize">{s.frequency}</span> • Next: {new Date(s.next_run_date).toLocaleDateString('en-IN')}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {s.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(s.id, 'paused')}
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
                        >
                          <Pause className="h-3.5 w-3.5" />
                          Pause
                        </button>
                      )}
                      {s.status === 'paused' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(s.id, 'active')}
                          className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Resume
                        </button>
                      )}
                      {s.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(s.id, 'cancelled')}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}
