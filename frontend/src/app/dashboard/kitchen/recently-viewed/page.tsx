'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  Loader2,
  AlertCircle,
  Sprout,
  Trash2,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError } from '@/lib/api';
import { formatINR } from '@/lib/i18n';
import { ProduceListing } from '@/types';

type ViewedItem = ProduceListing & { farmer_name?: string | null; viewed_at?: string };

export default function RecentlyViewedPage() {
  const [items, setItems] = useState<ViewedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadViewed() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<{ items: ViewedItem[] }>('/recently-viewed');
        if (active) setItems(res.items || []);
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load viewing history.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadViewed();
    return () => {
      active = false;
    };
  }, []);

  const handleClear = async () => {
    if (!window.confirm('Clear your recently viewed products history?')) return;
    try {
      await apiFetch('/recently-viewed', { method: 'DELETE' });
      setItems([]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to clear history.');
    }
  };

  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <div className="min-h-screen bg-[#FAF9F6] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Link
                href="/dashboard/kitchen/marketplace"
                className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950 mb-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Marketplace
              </Link>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2.5">
                <Clock className="h-6 w-6 text-emerald-700" />
                Recently Viewed Products
              </h1>
            </div>

            {items.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear History
              </button>
            )}
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 flex justify-center">
              <Loader2 className="h-7 w-7 text-emerald-700 animate-spin" />
            </div>
          ) : error ? (
            <div role="alert" className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-center gap-3 text-sm text-red-800">
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
              {error}
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 text-center shadow-sm">
              <Clock className="h-10 w-10 text-gray-300 mx-auto mb-3" />
              <h2 className="text-base font-bold text-gray-900">No recently viewed products</h2>
              <p className="text-sm text-gray-600 mt-1">
                Products you view in the marketplace will appear here.
              </p>
              <Link
                href="/dashboard/kitchen/marketplace"
                className="mt-4 inline-flex items-center rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Browse Marketplace
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-12 w-12 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                      <Sprout className="h-6 w-6 text-emerald-700" />
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">{item.name_en}</h3>
                      <p className="text-xs text-gray-500">{item.category}</p>
                      {item.farmer_name && (
                        <p className="text-xs text-gray-500">Farmer: {item.farmer_name}</p>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                    <span className="font-bold text-emerald-800">
                      {formatINR(item.price_per_kg)} / {item.unit || 'kg'}
                    </span>
                    <Link
                      href={`/dashboard/kitchen/produce/${item.id}`}
                      className="text-xs font-semibold text-emerald-700 hover:underline"
                    >
                      View Details
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}
