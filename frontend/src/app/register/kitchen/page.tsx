'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChefHat,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  MapPin,
  Building2,
  User,
  Mail,
  Phone,
  Lock,
  FileText,
} from 'lucide-react';
import { apiFetch, ApiError, setStoredToken } from '@/lib/api';

interface KitchenFormData {
  business_name: string;
  full_name: string;
  email: string;
  phone: string;
  password: string;
  confirm_password: string;
  address: string;
  city: string;
  district: string;
  state: string;
  gstin: string;
}

const INITIAL_FORM: KitchenFormData = {
  business_name: '',
  full_name: '',
  email: '',
  phone: '',
  password: '',
  confirm_password: '',
  address: '',
  city: '',
  district: '',
  state: 'Andhra Pradesh',
  gstin: '',
};

export default function KitchenRegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState<KitchenFormData>(INITIAL_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (error) setError(null);
  };

  const validateForm = (): string | null => {
    if (
      !form.business_name.trim() ||
      !form.full_name.trim() ||
      !form.email.trim() ||
      !form.phone.trim() ||
      !form.password ||
      !form.confirm_password ||
      !form.address.trim() ||
      !form.city.trim() ||
      !form.district.trim() ||
      !form.state.trim()
    ) {
      return 'Please fill in all required fields.';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email.trim())) {
      return 'Please enter a valid email address.';
    }

    const digitsOnly = form.phone.trim().replace(/[\s\-+()]/g, '');
    if (!/^(\+?91)?[6-9]\d{9}$/.test(digitsOnly) && !/^\d{10,15}$/.test(digitsOnly)) {
      return 'Please enter a valid 10-digit phone number.';
    }

    if (form.password.length < 6) {
      return 'Password must be at least 6 characters long.';
    }

    if (form.password !== form.confirm_password) {
      return 'Passwords do not match.';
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

    setLoading(true);
    try {
      const data = await apiFetch<{ message: string; token: string; user: { role: string } }>(
        '/auth/register-kitchen',
        {
          method: 'POST',
          body: JSON.stringify({
            business_name: form.business_name.trim(),
            full_name: form.full_name.trim(),
            email: form.email.trim().toLowerCase(),
            phone: form.phone.trim(),
            password: form.password,
            confirm_password: form.confirm_password,
            address: form.address.trim(),
            city: form.city.trim(),
            district: form.district.trim(),
            state: form.state.trim(),
            gstin: form.gstin.trim() ? form.gstin.trim().toUpperCase() : undefined,
          }),
        }
      );

      if (data.token) {
        setStoredToken(data.token);
      }

      setSuccess(data.message || 'Kitchen registered successfully! Redirecting...');
      setTimeout(() => {
        router.push('/dashboard/kitchen');
      }, 1200);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to complete registration. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-amber-50/40 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-2xl">
        <div className="flex items-center justify-center gap-2.5">
          <div className="h-11 w-11 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-md">
            <ChefHat className="h-6 w-6" />
          </div>
          <div>
            <span className="text-xl font-extrabold tracking-tight text-emerald-950">
              RythuKitchen
            </span>
            <p className="text-xs font-medium text-emerald-700">
              Farm-to-Kitchen Direct Sourcing Hub
            </p>
          </div>
        </div>

        <h1 className="mt-6 text-center text-2xl sm:text-3xl font-bold tracking-tight text-gray-900">
          Kitchen Registration
        </h1>
        <p className="mt-2 text-center text-sm text-gray-600">
          Source fresh, farm-direct produce for your restaurant, hotel, or cloud kitchen.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-2xl">
        <div className="bg-white py-8 px-5 sm:px-10 shadow-xl shadow-emerald-950/5 rounded-2xl border border-emerald-100">
          {error && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-3 rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800"
            >
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-6 flex items-start gap-3 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800"
            >
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="business_name" className="block text-sm font-semibold text-gray-700">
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
                    placeholder="e.g., Spice Garden Kitchen"
                    className="w-full rounded-xl border border-gray-300 pl-10 pr-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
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
                    placeholder="e.g., Ramesh Kumar"
                    className="w-full rounded-xl border border-gray-300 pl-10 pr-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="email" className="block text-sm font-semibold text-gray-700">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <div className="mt-1.5 relative">
                  <Mail className="h-4 w-4 text-gray-400 absolute left-3.5 top-3.5" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    value={form.email}
                    onChange={handleChange}
                    placeholder="kitchen@example.com"
                    className="w-full rounded-xl border border-gray-300 pl-10 pr-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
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
                    placeholder="+91 98480 12345"
                    className="w-full rounded-xl border border-gray-300 pl-10 pr-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="password" className="block text-sm font-semibold text-gray-700">
                  Password <span className="text-red-500">*</span>
                </label>
                <div className="mt-1.5 relative">
                  <Lock className="h-4 w-4 text-gray-400 absolute left-3.5 top-3.5" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={form.password}
                    onChange={handleChange}
                    placeholder="Min. 6 characters"
                    className="w-full rounded-xl border border-gray-300 pl-10 pr-10 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600 p-0.5"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="confirm_password" className="block text-sm font-semibold text-gray-700">
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <div className="mt-1.5 relative">
                  <Lock className="h-4 w-4 text-gray-400 absolute left-3.5 top-3.5" />
                  <input
                    id="confirm_password"
                    name="confirm_password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    value={form.confirm_password}
                    onChange={handleChange}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-gray-300 pl-10 pr-10 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600 p-0.5"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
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
                  placeholder="Door No., Street, Landmark"
                  className="w-full rounded-xl border border-gray-300 pl-10 pr-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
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
                  placeholder="e.g., Guntur"
                  className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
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
                  placeholder="e.g., Guntur"
                  className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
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
                  placeholder="e.g., Andhra Pradesh"
                  className="mt-1.5 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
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
                  className="w-full rounded-xl border border-gray-300 pl-10 pr-3.5 py-2.5 text-sm uppercase text-gray-900 placeholder:text-gray-400 placeholder:normal-case focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Registering Kitchen...
                </>
              ) : (
                <>
                  Register Kitchen
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-gray-100 text-center text-sm text-gray-600">
            Already have a kitchen account?{' '}
            <Link
              href="/login?role=kitchen"
              className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
            >
              Kitchen Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
