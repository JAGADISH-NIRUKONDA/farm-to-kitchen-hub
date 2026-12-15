'use client';

import React, { useState } from 'react';
import { MapPin, Sprout, User, ShoppingCart, Eye } from 'lucide-react';
import { formatINR } from '@/lib/i18n';
import { ProduceListing } from '@/types';

export interface ProduceCardProps {
  produce: ProduceListing & {
    image_url?: string | null;
    farmer_name?: string | null;
  };
}

export function ProduceCardSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-emerald-100 overflow-hidden shadow-sm animate-pulse">
      <div className="aspect-[4/3] bg-gray-200" />
      <div className="p-5 space-y-3">
        <div className="h-4 bg-gray-200 rounded w-2/3" />
        <div className="h-3 bg-gray-100 rounded w-1/2" />
        <div className="h-5 bg-gray-200 rounded w-1/3 mt-3" />
        <div className="pt-3 flex gap-2">
          <div className="h-9 bg-gray-100 rounded-xl flex-1" />
          <div className="h-9 bg-gray-100 rounded-xl flex-1" />
        </div>
      </div>
    </div>
  );
}

export function ProduceCard({ produce }: ProduceCardProps) {
  const [imgError, setImgError] = useState(false);
  const availableQty = Number(produce.available_kg ?? 0);
  const unit = produce.unit || 'kg';
  const isAvailable = availableQty > 0 && produce.status !== 'sold_out';

  const statusLabel = !isAvailable
    ? 'Out of Stock'
    : availableQty <= 10
    ? 'Low Stock'
    : 'Available';

  const statusColor = !isAvailable
    ? 'bg-red-50 text-red-700 border-red-200'
    : availableQty <= 10
    ? 'bg-amber-50 text-amber-800 border-amber-200'
    : 'bg-emerald-50 text-emerald-800 border-emerald-200';

  return (
    <article className="group bg-white rounded-2xl border border-emerald-100 overflow-hidden shadow-sm hover:shadow-md hover:border-emerald-200 transition-all duration-200 flex flex-col justify-between">
      {/* Image / Fallback */}
      <div className="relative aspect-[4/3] bg-gradient-to-br from-emerald-50 to-amber-50/40 overflow-hidden flex items-center justify-center">
        {produce.image_url && !imgError ? (
          <img
            src={produce.image_url}
            alt={`${produce.name_en} (${produce.category})`}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-emerald-700/60">
            <Sprout className="h-10 w-10 mb-1" />
            <span className="text-[11px] font-semibold uppercase tracking-wider">
              {produce.category}
            </span>
          </div>
        )}

        <span
          className={`absolute top-3 right-3 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${statusColor}`}
        >
          {statusLabel}
        </span>
      </div>

      {/* Content */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-bold text-gray-900 text-base leading-snug">
              {produce.name_en}
            </h3>
            <span className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
              {produce.category}
            </span>
          </div>

          {produce.farmer_name && (
            <p className="text-xs text-gray-600 flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              <span className="truncate">{produce.farmer_name}</span>
            </p>
          )}

          {produce.village_or_area && (
            <p className="text-xs text-gray-500 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              <span className="truncate">{produce.village_or_area}</span>
            </p>
          )}
        </div>

        <div className="space-y-3 pt-3 border-t border-gray-100">
          <div className="flex items-baseline justify-between">
            <p className="text-lg font-bold text-emerald-800">
              {formatINR(produce.price_per_kg)}
              <span className="text-xs font-medium text-gray-500"> / {unit}</span>
            </p>
            <p className="text-xs font-medium text-gray-600">
              {availableQty} {unit} left
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled
              title="Produce details coming in PR 038"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-500 cursor-not-allowed"
            >
              <Eye className="h-3.5 w-3.5" />
              Details
            </button>
            <button
              type="button"
              disabled
              title="Cart integration coming soon"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700/40 px-3 py-2 text-xs font-semibold text-white cursor-not-allowed"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
