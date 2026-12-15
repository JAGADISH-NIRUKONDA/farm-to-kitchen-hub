'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  PackageOpen,
  AlertCircle,
  ShoppingBag,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError } from '@/lib/api';
import { calculateCartTotals, calculateItemSubtotal } from '@/lib/cartCalculations';
import { formatINR } from '@/lib/i18n';
import type { CartItemUI } from '../cart/page';

interface DeliveryForm {
  business_name: string;
  full_name: string;
  phone: string;
  address: string;
  city: string;
  district: string;
  state: string;
  delivery_date: string;
  delivery_slot: string;
  notes: string;
}

const SLOTS = ['6:00 AM - 9:00 AM', '9:00 AM - 12:00 PM', '4:00 PM - 7:00 PM'];

export default function KitchenCheckoutPage() {
  const [items, setItems] = useState<CartItemUI[]>([]);
  const [form, setForm] = useState<DeliveryForm>({
    business_name: '',
    full_name: '',
    phone: '',
    address: '',
    city: '',
    district: '',
    state: '',
    delivery_date: new Date().toISOString().split('T')[0],
    delivery_slot: SLOTS[0],
    notes: '',
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      setError(null);
      try {
        const [cartRes, profileRes] = await Promise.all([
          apiFetch<{ items: CartItemUI[] }>('/cart'),
          apiFetch<{ profile: Partial<DeliveryForm> }>('/auth/kitchen/profile'),
        ]);
        if (!active) return;
        setItems(cartRes.items || []);
        if (profileRes.profile) {
          setForm((prev) => ({
            ...prev,
            business_name: profileRes.profile.business_name || '',
            full_name: profileRes.profile.full_name || '',
            phone: profileRes.profile.phone || '',
            address: profileRes.profile.address || '',
            city: profileRes.profile.city || '',
            district: profileRes.profile.district || '',
            state: profileRes.profile.state || '',
          }));
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load checkout details.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, []);

  const totals = calculateCartTotals(items);

  const validateDelivery = (): string | null => {
    if (
      !form.business_name.trim() ||
      !form.full_name.trim() ||
      !form.phone.trim() ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.district.trim() ||
      !form.state.trim() ||
      !form.delivery_date
    ) {
      return 'Please fill in all required delivery fields.';
    }
    const digits = form.phone.trim().replace(/[\s\-+()]/g, '');
    if (!/^(\+?91)?[6-9]\d{9}$/.test(digits) && !/^\d{10,15}$/.test(digits)) {
      return 'Please enter a valid 10-digit phone number.';
    }
    return null;
  };

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const validationError = validateDelivery();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      setSuccess(
        'Delivery details validated. Order creation will be enabled in PR 043.'
      );
    }, 300);
  };

  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <div className="min-h-screen bg-[#FAF9F6] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <Link
                href="/dashboard/kitchen/cart"
                className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950 mb-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Cart
              </Link>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2.5">
                <ShoppingBag className="h-6 w-6 text-emerald-700" />
                Checkout
              </h1>
            </div>
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 flex flex-col items-center justify-center gap-3 shadow-sm">
              <Loader2 className="h-8 w-8 text-emerald-700 animate-spin" />
              <p className="text-sm font-medium text-gray-600">Loading checkout...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 text-center shadow-sm">
              <PackageOpen className="h-12 w-12 text-gray-400 mx-auto mb-3" />
              <h2 className="text-lg font-bold text-gray-900">Your cart is empty</h2>
              <p className="text-sm text-gray-600 mt-1">
                Add produce items to your cart before proceeding to checkout.
              </p>
              <Link
                href="/dashboard/kitchen/marketplace"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Browse Marketplace
              </Link>
            </div>
          ) : (
            <form onSubmit={handlePlaceOrder} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Delivery Information */}
              <div className="lg:col-span-7 space-y-5">
                {error && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3 text-sm text-red-800"
                  >
                    <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {success && (
                  <div
                    role="status"
                    className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3 text-sm text-emerald-800"
                  >
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{success}</span>
                  </div>
                )}

                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-4">
                  <h2 className="text-base font-bold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                    <MapPin className="h-4 w-4 text-emerald-700" />
                    Delivery Information
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="business_name" className="block text-xs font-semibold text-gray-700">
                        Kitchen / Business Name *
                      </label>
                      <input
                        id="business_name"
                        type="text"
                        required
                        value={form.business_name}
                        onChange={(e) => setForm((p) => ({ ...p, business_name: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="full_name" className="block text-xs font-semibold text-gray-700">
                        Contact Person *
                      </label>
                      <input
                        id="full_name"
                        type="text"
                        required
                        value={form.full_name}
                        onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="phone" className="block text-xs font-semibold text-gray-700">
                      Phone Number *
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      required
                      value={form.phone}
                      onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="address" className="block text-xs font-semibold text-gray-700">
                      Delivery Address *
                    </label>
                    <textarea
                      id="address"
                      rows={2}
                      required
                      value={form.address}
                      onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="city" className="block text-xs font-semibold text-gray-700">
                        City *
                      </label>
                      <input
                        id="city"
                        type="text"
                        required
                        value={form.city}
                        onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="district" className="block text-xs font-semibold text-gray-700">
                        District *
                      </label>
                      <input
                        id="district"
                        type="text"
                        required
                        value={form.district}
                        onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="state" className="block text-xs font-semibold text-gray-700">
                        State *
                      </label>
                      <input
                        id="state"
                        type="text"
                        required
                        value={form.state}
                        onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Delivery Preferences */}
                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-4">
                  <h2 className="text-base font-bold text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                    <Clock className="h-4 w-4 text-emerald-700" />
                    Delivery Preferences
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="delivery_date" className="block text-xs font-semibold text-gray-700">
                        Delivery Date *
                      </label>
                      <div className="mt-1 relative">
                        <Calendar className="h-4 w-4 text-gray-400 absolute left-3 top-2.5" />
                        <input
                          id="delivery_date"
                          type="date"
                          required
                          value={form.delivery_date}
                          onChange={(e) => setForm((p) => ({ ...p, delivery_date: e.target.value }))}
                          className="w-full rounded-xl border border-gray-300 pl-9 pr-3 py-2 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="delivery_slot" className="block text-xs font-semibold text-gray-700">
                        Delivery Slot
                      </label>
                      <select
                        id="delivery_slot"
                        value={form.delivery_slot}
                        onChange={(e) => setForm((p) => ({ ...p, delivery_slot: e.target.value }))}
                        className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 bg-white focus:border-emerald-600 focus:outline-none"
                      >
                        {SLOTS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="notes" className="block text-xs font-semibold text-gray-700">
                      Delivery Instructions (Optional)
                    </label>
                    <textarea
                      id="notes"
                      rows={2}
                      placeholder="Gate code, unloading instructions, etc."
                      value={form.notes}
                      onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Order Summary */}
              <div className="lg:col-span-5">
                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-4 sticky top-6">
                  <h2 className="text-base font-bold text-gray-900 border-b border-gray-100 pb-3">
                    Order Summary ({totals.itemCount} {totals.itemCount === 1 ? 'item' : 'items'})
                  </h2>

                  <div className="divide-y divide-gray-100 max-h-64 overflow-y-auto">
                    {items.map((item) => (
                      <div key={item.id} className="py-2.5 flex items-center justify-between text-sm">
                        <div>
                          <p className="font-semibold text-gray-900">{item.name_en}</p>
                          <p className="text-xs text-gray-500">
                            {item.quantity_kg} {item.unit} × {formatINR(item.price_per_kg)}
                          </p>
                        </div>
                        <span className="font-bold text-gray-900">
                          {formatINR(calculateItemSubtotal(item.price_per_kg, item.quantity_kg))}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-gray-100 space-y-2 text-sm">
                    <div className="flex justify-between text-gray-600">
                      <span>Subtotal</span>
                      <span className="font-semibold text-gray-900">{formatINR(totals.subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-base font-bold text-emerald-900 pt-2 border-t border-gray-100">
                      <span>Estimated Total</span>
                      <span>{formatINR(totals.total)}</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Validating...
                      </>
                    ) : (
                      'Place Order'
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}
