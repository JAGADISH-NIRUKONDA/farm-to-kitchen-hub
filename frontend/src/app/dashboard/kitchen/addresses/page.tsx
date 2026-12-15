'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  MapPin,
  Plus,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError } from '@/lib/api';

interface AddressItem {
  id: number;
  label: string;
  contact_name: string;
  phone: string;
  address: string;
  city: string;
  district: string;
  state: string;
  postal_code: string;
  is_default: boolean;
}

const EMPTY_FORM = {
  label: 'Kitchen',
  contact_name: '',
  phone: '',
  address: '',
  city: '',
  district: '',
  state: 'Andhra Pradesh',
  postal_code: '',
  is_default: false,
};

export default function DeliveryAddressesPage() {
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadAddresses = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ addresses: AddressItem[] }>('/addresses');
      setAddresses(res.addresses || []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load addresses.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAddresses();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (
      !form.contact_name.trim() ||
      !form.phone.trim() ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.district.trim() ||
      !form.state.trim() ||
      !form.postal_code.trim()
    ) {
      setError('Please fill in all required address fields.');
      return;
    }

    setSaving(true);
    try {
      await apiFetch('/addresses', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setForm(EMPTY_FORM);
      setSuccess('Delivery address saved.');
      await loadAddresses();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save address.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this delivery address?')) return;
    try {
      await apiFetch(`/addresses/${id}`, { method: 'DELETE' });
      setAddresses((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete address.');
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
              <MapPin className="h-6 w-6 text-emerald-700" />
              Delivery Addresses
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
            <form
              onSubmit={handleCreate}
              className="lg:col-span-5 bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-4 h-fit"
            >
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Plus className="h-4 w-4 text-emerald-700" />
                Add Delivery Address
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <input
                  placeholder="Label (e.g., Main Kitchen)"
                  value={form.label}
                  onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Contact Name *"
                  value={form.contact_name}
                  onChange={(e) => setForm((p) => ({ ...p, contact_name: e.target.value }))}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  placeholder="Phone *"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Postal Code *"
                  value={form.postal_code}
                  onChange={(e) => setForm((p) => ({ ...p, postal_code: e.target.value }))}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <textarea
                rows={2}
                placeholder="Street Address *"
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
              />

              <div className="grid grid-cols-3 gap-3">
                <input
                  placeholder="City *"
                  value={form.city}
                  onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="District *"
                  value={form.district}
                  onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="State *"
                  value={form.state}
                  onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-gray-700">
                <input
                  type="checkbox"
                  checked={form.is_default}
                  onChange={(e) => setForm((p) => ({ ...p, is_default: e.target.checked }))}
                />
                Set as default delivery address
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Address'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {loading ? (
                <div className="bg-white rounded-2xl border border-emerald-100 p-12 flex justify-center">
                  <Loader2 className="h-7 w-7 text-emerald-700 animate-spin" />
                </div>
              ) : addresses.length === 0 ? (
                <div className="bg-white rounded-2xl border border-emerald-100 p-12 text-center shadow-sm">
                  <MapPin className="h-10 w-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-gray-800">No saved addresses yet</p>
                </div>
              ) : (
                addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm flex items-start justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-gray-900">{addr.label}</h3>
                        {addr.is_default && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-gray-700 mt-1">
                        {addr.contact_name} • {addr.phone}
                      </p>
                      <p className="text-xs text-gray-600 mt-0.5">
                        {addr.address}, {addr.city}, {addr.district}, {addr.state} - {addr.postal_code}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(addr.id)}
                      aria-label={`Delete ${addr.label}`}
                      className="p-2 text-red-500 hover:bg-red-50 rounded-xl"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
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
