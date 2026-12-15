'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Heart,
  Loader2,
  AlertCircle,
  Sprout,
  Trash2,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError } from '@/lib/api';
import { formatINR } from '@/lib/i18n';
import { ProduceListing } from '@/types';

type SavedItem = ProduceListing & { farmer_name?: string | null };

export default function SavedProductsPage() {
  const [items, setItems] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadSaved() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<{ items: SavedItem[] }>('/saved-products');
        if (active) setItems(res.items || []);
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load saved products.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadSaved();
    return () => {
      active = false;
    };
  }, []);

  const handleUnsave = async (produceId: number) => {
    try {
      await apiFetch(`/saved-products/${produceId}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((item) => item.id !== produceId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to remove saved product.');
    }
  };

  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <div className="min-h-screen bg-[#FAF9F6] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div>
            <Link
              href="/dashboard/kitchen/marketplace"
              className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950 mb-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Marketplace
            </Link>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2.5">
              <Heart className="h-6 w-6 text-rose-600 fill-rose-600" />
              Saved Products
            </h1>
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
              <Heart className="h-10 w-10 text-gray-300 mx-auto mb-3" />
              <h2 className="text-base font-bold text-gray-900">No saved products yet</h2>
              <p className="text-sm text-gray-600 mt-1">
                Save produce from the marketplace to quickly reorder them later.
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
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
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
                    <button
                      type="button"
                      onClick={() => handleUnsave(item.id)}
                      aria-label={`Remove ${item.name_en} from saved`}
                      className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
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
