'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Minus,
  Plus,
  ShoppingCart,
  Sprout,
  Trash2,
  ArrowRight,
  PackageOpen,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { calculateCartTotals, calculateItemSubtotal } from '@/lib/cartCalculations';
import { formatINR } from '@/lib/i18n';

export interface CartItemUI {
  id: number;
  name_en: string;
  category: string;
  farmer_name?: string | null;
  price_per_kg: number;
  quantity_kg: number;
  available_kg: number;
  min_order_kg: number;
  unit: string;
  image_url?: string | null;
}

export default function KitchenCartPage() {
  const [items, setItems] = useState<CartItemUI[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const updateQuantity = (id: number, delta: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextQty = item.quantity_kg + delta;
        if (nextQty < Math.max(1, item.min_order_kg || 1)) {
          setFeedback(`Minimum order for ${item.name_en} is ${item.min_order_kg || 1} ${item.unit}.`);
          return item;
        }
        if (nextQty > item.available_kg) {
          setFeedback(`Only ${item.available_kg} ${item.unit} available for ${item.name_en}.`);
          return item;
        }
        setFeedback(null);
        return { ...item, quantity_kg: nextQty };
      })
    );
  };

  const removeItem = (id: number, name: string) => {
    if (!window.confirm(`Remove ${name} from your cart?`)) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
    setFeedback(`${name} removed from cart.`);
  };

  const clearCart = () => {
    if (!window.confirm('Clear all items from your cart?')) return;
    setItems([]);
    setFeedback('Cart cleared.');
  };

  const totals = calculateCartTotals(items);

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
                Continue Shopping
              </Link>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2.5">
                <ShoppingCart className="h-6 w-6 text-emerald-700" />
                Shopping Cart
              </h1>
            </div>

            {items.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Cart
              </button>
            )}
          </div>

          {feedback && (
            <div
              role="status"
              className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-900"
            >
              {feedback}
            </div>
          )}

          {items.length === 0 ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 text-center shadow-sm">
              <PackageOpen className="h-12 w-12 text-gray-400 mx-auto mb-3" />
              <h2 className="text-lg font-bold text-gray-900">Your cart is empty</h2>
              <p className="text-sm text-gray-600 mt-1">
                Browse fresh produce from local farmers to add items to your cart.
              </p>
              <Link
                href="/dashboard/kitchen/marketplace"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
              >
                Browse Marketplace
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Cart Items */}
              <div className="lg:col-span-8 space-y-4">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-emerald-100 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <div className="h-16 w-16 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0 overflow-hidden">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.name_en}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Sprout className="h-7 w-7 text-emerald-700/70" />
                        )}
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-900 text-base">{item.name_en}</h3>
                        {item.farmer_name && (
                          <p className="text-xs text-gray-500">Farmer: {item.farmer_name}</p>
                        )}
                        <p className="text-xs font-semibold text-emerald-800 mt-1">
                          {formatINR(item.price_per_kg)} / {item.unit}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="flex items-center border border-gray-200 rounded-xl bg-gray-50">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, -1)}
                          aria-label={`Decrease quantity of ${item.name_en}`}
                          className="p-2 text-gray-600 hover:text-gray-900"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 text-sm font-bold text-gray-900">
                          {item.quantity_kg} {item.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, 1)}
                          aria-label={`Increase quantity of ${item.name_en}`}
                          className="p-2 text-gray-600 hover:text-gray-900"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="text-right min-w-[80px]">
                        <p className="font-bold text-gray-900 text-sm">
                          {formatINR(calculateItemSubtotal(item.price_per_kg, item.quantity_kg))}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(item.id, item.name_en)}
                        aria-label={`Remove ${item.name_en}`}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Order Summary */}
              <div className="lg:col-span-4">
                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-4">
                  <h2 className="text-base font-bold text-gray-900 border-b border-gray-100 pb-3">
                    Order Summary
                  </h2>

                  <div className="space-y-2.5 text-sm">
                    <div className="flex justify-between text-gray-600">
                      <span>Items</span>
                      <span className="font-semibold text-gray-900">{totals.itemCount}</span>
                    </div>
                    <div className="flex justify-between text-gray-600">
                      <span>Total Quantity</span>
                      <span className="font-semibold text-gray-900">
                        {Object.entries(totals.quantitiesByUnit)
                          .map(([unit, qty]) => `${qty} ${unit}`)
                          .join(', ') || '0 kg'}
                      </span>
                    </div>
                    <div className="flex justify-between text-gray-600">
                      <span>Subtotal</span>
                      <span className="font-semibold text-gray-900">{formatINR(totals.subtotal)}</span>
                    </div>
                    {totals.taxAmount > 0 && (
                      <div className="flex justify-between text-gray-600">
                        <span>Tax</span>
                        <span className="font-semibold text-gray-900">{formatINR(totals.taxAmount)}</span>
                      </div>
                    )}
                    {totals.deliveryCharge > 0 && (
                      <div className="flex justify-between text-gray-600">
                        <span>Delivery</span>
                        <span className="font-semibold text-gray-900">
                          {formatINR(totals.deliveryCharge)}
                        </span>
                      </div>
                    )}
                    <div className="pt-3 border-t border-gray-100 flex justify-between text-base font-bold text-emerald-900">
                      <span>Estimated Total</span>
                      <span>{formatINR(totals.total)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled
                    title="Checkout UI coming in PR 042"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700/50 px-4 py-3 text-sm font-semibold text-white cursor-not-allowed"
                  >
                    Proceed to Checkout (PR 042)
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}
