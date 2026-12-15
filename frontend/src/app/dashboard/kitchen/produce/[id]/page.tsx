'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  ShoppingCart,
  Sprout,
  User,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Leaf,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError } from '@/lib/api';
import { formatINR } from '@/lib/i18n';
import { ProduceListing } from '@/types';

type ProduceDetail = ProduceListing & {
  image_url?: string | null;
  farmer_name?: string | null;
  farmer_village?: string | null;
  farmer_city?: string | null;
  farmer_district?: string | null;
  farmer_state?: string | null;
};

export default function ProduceDetailsPage() {
  const params = useParams<{ id: string }>();
  const produceId = params?.id;

  const [produce, setProduce] = useState<ProduceDetail | null>(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [imgError, setImgError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!produceId) return;
    let active = true;
    async function loadProduce() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<{ produce: ProduceDetail }>(`/produce/${produceId}`);
        if (active && res.produce) {
          setProduce(res.produce);
          const minQty = Number(res.produce.min_order_kg || 1);
          setQuantity(minQty > 0 ? minQty : 1);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load produce details.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProduce();
    return () => {
      active = false;
    };
  }, [produceId]);

  const availableQty = Number(produce?.available_kg ?? 0);
  const minOrderQty = Number(produce?.min_order_kg ?? 1);
  const unit = produce?.unit || 'kg';
  const isAvailable = availableQty > 0 && produce?.status !== 'sold_out';
  const isQuantityValid =
    isAvailable && quantity >= minOrderQty && quantity <= availableQty;
  const estimatedTotal = Number(produce?.price_per_kg ?? 0) * (Number.isFinite(quantity) ? quantity : 0);

  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <div className="min-h-screen bg-[#FAF9F6] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <Link
              href="/dashboard/kitchen/marketplace"
              className="inline-flex items-center gap-2 font-semibold text-emerald-800 hover:text-emerald-950 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Marketplace
            </Link>
            {produce && (
              <span className="text-xs text-gray-500">
                Marketplace / {produce.category} / <span className="text-gray-800 font-medium">{produce.name_en}</span>
              </span>
            )}
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 flex flex-col items-center justify-center gap-3 shadow-sm">
              <Loader2 className="h-8 w-8 text-emerald-700 animate-spin" />
              <p className="text-sm font-medium text-gray-600">Loading produce details...</p>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-start gap-3 text-red-800"
            >
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold">Unable to load produce</h2>
                <p className="text-sm mt-1">{error}</p>
              </div>
            </div>
          ) : !produce ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 text-center shadow-sm">
              <Sprout className="h-10 w-10 text-gray-400 mx-auto mb-3" />
              <h2 className="text-base font-bold text-gray-900">Produce Not Found</h2>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Product Image */}
              <div className="lg:col-span-5 bg-white rounded-2xl border border-emerald-100 overflow-hidden shadow-sm">
                <div className="aspect-square bg-gradient-to-br from-emerald-50 to-amber-50/40 flex items-center justify-center">
                  {produce.image_url && !imgError ? (
                    <img
                      src={produce.image_url}
                      alt={produce.name_en}
                      onError={() => setImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-emerald-700/60">
                      <Sprout className="h-16 w-16 mb-2" />
                      <span className="text-xs font-semibold uppercase tracking-wider">
                        {produce.category}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Product & Purchase Info */}
              <div className="lg:col-span-7 space-y-5">
                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {produce.category}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                        isAvailable
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-red-50 text-red-700 border-red-200'
                      }`}
                    >
                      {isAvailable ? 'Available' : 'Out of Stock'}
                    </span>
                  </div>

                  <div>
                    <h1 className="text-2xl font-bold text-gray-900">{produce.name_en}</h1>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-gray-600">
                      {produce.is_organic && (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <Leaf className="h-3.5 w-3.5" />
                          Organic
                        </span>
                      )}
                      {produce.grade && (
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                          Grade {produce.grade}
                        </span>
                      )}
                      {produce.harvest_date && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-emerald-700" />
                          Harvested {new Date(produce.harvest_date).toLocaleDateString('en-IN')}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex items-baseline justify-between">
                    <p className="text-2xl font-bold text-emerald-800">
                      {formatINR(produce.price_per_kg)}
                      <span className="text-sm font-medium text-gray-500"> / {unit}</span>
                    </p>
                    <p className="text-sm font-semibold text-gray-700">
                      {availableQty} {unit} available
                    </p>
                  </div>

                  {/* Quantity & Estimated Total */}
                  <div className="pt-3 border-t border-gray-100 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <label htmlFor="qty-input" className="text-sm font-semibold text-gray-700">
                        Quantity ({unit})
                        <span className="block text-xs font-normal text-gray-500">
                          Min: {minOrderQty} {unit} • Max: {availableQty} {unit}
                        </span>
                      </label>
                      <input
                        id="qty-input"
                        type="number"
                        min={minOrderQty}
                        max={availableQty}
                        value={quantity}
                        onChange={(e) => setQuantity(Number(e.target.value))}
                        disabled={!isAvailable}
                        className="w-32 rounded-xl border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>

                    {!isQuantityValid && isAvailable && (
                      <p className="text-xs text-red-600 font-medium">
                        Quantity must be between {minOrderQty} and {availableQty} {unit}.
                      </p>
                    )}

                    <div className="flex items-center justify-between bg-emerald-50/60 rounded-xl p-3.5 border border-emerald-100">
                      <span className="text-sm font-semibold text-gray-700">Estimated Total</span>
                      <span className="text-lg font-bold text-emerald-900">
                        {formatINR(estimatedTotal)}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled
                      title="Shopping cart coming in PR 039"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700/50 px-4 py-3 text-sm font-semibold text-white cursor-not-allowed"
                    >
                      <ShoppingCart className="h-4 w-4" />
                      Add to Cart (Coming in PR 039)
                    </button>
                  </div>
                </div>

                {/* Farmer Information */}
                <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Supplied By
                    </p>
                    <p className="text-base font-bold text-gray-900 flex items-center gap-1.5">
                      <User className="h-4 w-4 text-emerald-700" />
                      {produce.farmer_name || 'Verified Farmer'}
                    </p>
                    <p className="text-xs text-gray-600 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                      {[
                        produce.farmer_village,
                        produce.farmer_city,
                        produce.farmer_district,
                        produce.farmer_state,
                      ]
                        .filter(Boolean)
                        .join(', ') || 'Andhra Pradesh'}
                    </p>
                  </div>

                  {produce.farmer_id && (
                    <Link
                      href={`/dashboard/kitchen/farmers/${produce.farmer_id}`}
                      className="inline-flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
                    >
                      View Farmer Profile
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}
