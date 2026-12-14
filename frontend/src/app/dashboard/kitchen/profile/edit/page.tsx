'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChefHat,
  Building2,
  User,
  Mail,
  Phone,
  MapPin,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Save,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface KitchenProfileData {
  business_name: string;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  district: string;
  state: string;
  gstin: string;
}

const EMPTY_FORM: KitchenProfileData = {
  business_name: '',
  full_name: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  district: '',
  state: '',
  gstin: '',
};

export default function EditKitchenProfilePage() {
  const router = useRouter();
  const { refreshSession } = useAuth();
  const [form, setForm] = useState<KitchenProfileData>(EMPTY_FORM);
  const [initialForm, setInitialForm] = useState<KitchenProfileData>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isDirty = JSON.stringify(form) !== JSON.stringify(initialForm);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<{ profile: Partial<KitchenProfileData> }>(
          '/auth/kitchen/profile'
        );
        if (active && res.profile) {
          const loaded: KitchenProfileData = {
            business_name: res.profile.business_name || '',
            full_name: res.profile.full_name || '',
            email: res.profile.email || '',
            phone: res.profile.phone || '',
            address: res.profile.address || '',
            city: res.profile.city || '',
            district: res.profile.district || '',
            state: res.profile.state || '',
            gstin: res.profile.gstin || '',
          };
          setForm(loaded);
          setInitialForm(loaded);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load kitchen profile.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty && !saving) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, saving]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (error) setError(null);
    if (success) setSuccess(null);
  };

  const validateForm = (): string | null => {
    if (
      !form.business_name.trim() ||
      !form.full_name.trim() ||
      !form.phone.trim() ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.district.trim() ||
      !form.state.trim()
    ) {
      return 'Please fill in all required fields.';
    }

    const digitsOnly = form.phone.trim().replace(/[\s\-+()]/g, '');
    if (!/^(\+?91)?[6-9]\d{9}$/.test(digitsOnly) && !/^\d{10,15}$/.test(digitsOnly)) {
      return 'Please enter a valid 10-digit phone number.';
    }

    if (form.gstin.trim()) {
      const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
      if (!gstinRegex.test(form.gstin.trim().toUpperCase())) {
        return 'Invalid GSTIN format. Must be a valid 15-character GSTIN.';
      }
    }

    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch<{ message: string; profile: Partial<KitchenProfileData> }>(
        '/auth/kitchen/profile',
        {
          method: 'PUT',
          body: JSON.stringify({
            business_name: form.business_name.trim(),
            full_name: form.full_name.trim(),
            phone: form.phone.trim(),
            address: form.address.trim(),
            city: form.city.trim(),
            district: form.district.trim(),
            state: form.state.trim(),
            gstin: form.gstin.trim() ? form.gstin.trim().toUpperCase() : '',
          }),
        }
      );

      const updated: KitchenProfileData = {
        ...form,
        business_name: res.profile?.business_name || form.business_name.trim(),
        full_name: res.profile?.full_name || form.full_name.trim(),
        phone: res.profile?.phone || form.phone.trim(),
        address: res.profile?.address || form.address.trim(),
        city: res.profile?.city || form.city.trim(),
        district: res.profile?.district || form.district.trim(),
        state: res.profile?.state || form.state.trim(),
        gstin: res.profile?.gstin || '',
      };
      setForm(updated);
      setInitialForm(updated);
      await refreshSession();

      setSuccess(res.message || 'Kitchen profile updated successfully!');
      setTimeout(() => {
        router.push('/dashboard/kitchen/profile');
      }, 900);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update kitchen profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (isDirty && !window.confirm('You have unsaved changes. Discard them?')) {
      return;
    }
    router.push('/dashboard/kitchen/profile');
  };

  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <div className="min-h-screen bg-[#FAF9F6] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/dashboard/kitchen/profile"
              className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Kitchen Profile
            </Link>
          </div>

          <div className="bg-white rounded-2xl border border-emerald-100 p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-3 pb-6 border-b border-gray-100">
              <div className="h-11 w-11 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-sm">
                <ChefHat className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
                  Edit Kitchen Profile
                </h1>
                <p className="text-sm text-gray-600">
                  Update your registered kitchen business and location details.
                </p>
              </div>
            </div>

            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                <Loader2 className="h-7 w-7 text-emerald-700 animate-spin" />
                <p className="text-sm font-medium text-gray-600">Loading profile details...</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800"
                  >
                    <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {success && (
                  <div
                    role="status"
                    className="flex items-start gap-3 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800"
                  >
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{success}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label
                      htmlFor="business_name"
                      className="block text-sm font-semibold text-gray-700"
                    >
                      Kitchen / Business Name <span className="text-red-500">*</span>
                    </label>
                    <div className="mt-1.5 relative">
                      <Building2 className="h-4 w-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        id="business_name"
                        name="business_name"
                        type="text"
                        required
                        value={form.business_name}
                        onChange={handleChange}
                        className="w-full rounded-xl border border-gray-300 pl-10 pr-3.5 py-2.5 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="full_name" className="block text-sm font-semibold text-gray-700">
                      Owner Full Name <span className="text-red-500">*</span>
                    </label>
                    <div className="mt-1.5 relative">
                      <User className="h-4 w-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        id="full_name"
                        name="full_name"
                        type="text"
                        required
                        value={form.full_name}
                        onChange={handleChange}
                        className="w-full rounded-xl border border-gray-300 pl-10 pr-3.5 py-2.5 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="email" className="block text-sm font-semibold text-gray-700">
                      Registered Email <span className="text-xs font-normal text-gray-500">(Read-only)</span>
                    </label>
                    <div className="mt-1.5 relative">
                      <Mail className="h-4 w-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        id="email"
                        name="email"
                        type="email"
                        readOnly
                        disabled
                        value={form.email}
                        className="w-full rounded-xl border border-gray-200 bg-gray-50 pl-10 pr-3.5 py-2.5 text-sm text-gray-500 cursor-not-allowed"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="phone" className="block text-sm font-semibold text-gray-700">
                      Phone Number <span className="text-red-500">*</span>
                    </label>
                    <div className="mt-1.5 relative">
                      <Phone className="h-4 w-4 text-gray-400 absolute left-3.5 top-3.5" />
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        required
                        value={form.phone}
                        onChange={handleChange}
                        className="w-full rounded-xl border border-gray-300 pl-10 pr-3.5 py-2.5 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="address" className="block text-sm font-semibold text-gray-700">
                    Kitchen Address <span className="text-red-500">*</span>
                  </label>
                  <div className="mt-1.5 relative">
                    <MapPin className="h-4 w-4 text-gray-400 absolute left-3.5 top-3.5" />
                    <textarea
                      id="address"
                      name="address"
                      rows={2}
                      required
                      value={form.address}
                      onChange={handleChange}
                      className="w-full rounded-xl border border-gray-300 pl-10 pr-3.5 py-2.5 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div>
                    <label htmlFor="city" className="block text-sm font-semibold text-gray-700">
                      City <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="city"
                      name="city"
                      type="text"
                      required
                      value={form.city}
                      onChange={handleChange}
                      className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>

                  <div>
                    <label htmlFor="district" className="block text-sm font-semibold text-gray-700">
                      District <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="district"
                      name="district"
                      type="text"
                      required
                      value={form.district}
                      onChange={handleChange}
                      className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>

                  <div>
                    <label htmlFor="state" className="block text-sm font-semibold text-gray-700">
                      State <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="state"
                      name="state"
                      type="text"
                      required
                      value={form.state}
                      onChange={handleChange}
                      className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="gstin" className="block text-sm font-semibold text-gray-700">
                    GSTIN <span className="text-xs font-normal text-gray-500">(Optional)</span>
                  </label>
                  <div className="mt-1.5 relative">
                    <FileText className="h-4 w-4 text-gray-400 absolute left-3.5 top-3.5" />
                    <input
                      id="gstin"
                      name="gstin"
                      type="text"
                      maxLength={15}
                      value={form.gstin}
                      onChange={handleChange}
                      placeholder="e.g., 37AABCU9603R1ZM"
                      className="w-full rounded-xl border border-gray-300 pl-10 pr-3.5 py-2.5 text-sm uppercase text-gray-900 placeholder:normal-case focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-100 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={saving}
                    className="rounded-xl border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving Changes...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        Save Changes
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}
