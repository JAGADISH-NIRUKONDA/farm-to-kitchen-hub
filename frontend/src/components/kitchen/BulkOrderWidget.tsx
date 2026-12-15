'use client';

import React, { useState } from 'react';
import { Layers, ShoppingCart, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api';
import { calculateItemSubtotal } from '@/lib/cartCalculations';
import { formatINR } from '@/lib/i18n';

export interface BulkOrderWidgetProps {
  produceId: number;
  name: string;
  unitPrice: number;
  availableQty: number;
  minBulkQty?: number;
  unit?: string;
}

export function BulkOrderWidget({
  produceId,
  name,
  unitPrice,
  availableQty,
  minBulkQty = 1,
  unit = 'kg',
}: BulkOrderWidgetProps) {
  const minQty = Math.max(1, Number(minBulkQty || 1));
  const [quantity, setQuantity] = useState<number>(minQty);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isAvailable = availableQty >= minQty;
  const isValid = isAvailable && quantity >= minQty && quantity <= availableQty;
  const estimatedTotal = calculateItemSubtotal(unitPrice, quantity);

  const handleAddBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!isValid) {
      setError(`Quantity must be between ${minQty} and ${availableQty} ${unit}.`);
      return;
    }

    setLoading(true);
    try {
      await apiFetch('/cart', {
        method: 'POST',
        body: JSON.stringify({
          produce_id: produceId,
          quantity_kg: quantity,
        }),
      });
      setSuccess(`Added ${quantity} ${unit} of ${name} to cart.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to add bulk order to cart.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleAddBulk}
      className="bg-emerald-50/50 rounded-2xl border border-emerald-200 p-4 space-y-3"
    >
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 uppercase tracking-wider">
          <Layers className="h-4 w-4 text-emerald-700" />
          Bulk Order
        </span>
        <span className="text-xs text-gray-600">
          Min: {minQty} {unit} • Stock: {availableQty} {unit}
        </span>
      </div>

      <div className="flex items-center justify-between gap-3">
        <label htmlFor={`bulk-qty-${produceId}`} className="text-xs font-semibold text-gray-700">
          Bulk Quantity ({unit})
        </label>
        <input
          id={`bulk-qty-${produceId}`}
          type="number"
          min={minQty}
          max={availableQty}
          value={quantity}
          onChange={(e) => {
            setQuantity(Number(e.target.value));
            if (error) setError(null);
            if (success) setSuccess(null);
          }}
          disabled={!isAvailable || loading}
          className="w-28 rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold text-gray-900 focus:border-emerald-600 focus:outline-none"
        />
      </div>

      <div className="flex items-center justify-between text-xs font-semibold text-gray-800">
        <span>Estimated Bulk Total</span>
        <span className="text-sm font-bold text-emerald-900">{formatINR(estimatedTotal)}</span>
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-700 flex items-center gap-1.5">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}

      {success && (
        <p role="status" className="text-xs text-emerald-800 flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          {success}
        </p>
      )}

      <button
        type="submit"
        disabled={!isAvailable || loading}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 transition-colors"
      >
        {loading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Adding to Cart...
          </>
        ) : (
          <>
            <ShoppingCart className="h-3.5 w-3.5" />
            Add Bulk Order to Cart
          </>
        )}
      </button>
    </form>
  );
}
