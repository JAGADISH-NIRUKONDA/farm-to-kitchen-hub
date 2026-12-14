'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChefHat,
  Building2,
  User,
  Mail,
  Phone,
  MapPin,
  FileText,
  Calendar,
  ShieldCheck,
  AlertCircle,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError } from '@/lib/api';

interface KitchenProfile {
  user_id: number;
  full_name: string;
  email: string | null;
  phone: string;
  business_name: string | null;
  address: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  gstin: string | null;
  role: string;
  verified: boolean;
  created_at?: string;
}

export default function KitchenProfilePage() {
  const [profile, setProfile] = useState<KitchenProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<{ profile: KitchenProfile }>('/auth/kitchen/profile');
        if (active) {
          setProfile(res.profile);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load kitchen profile.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const formattedDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null;

  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <div className="min-h-screen bg-[#FAF9F6] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/dashboard/kitchen"
              className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Kitchen Dashboard
            </Link>
            {profile && (
              <Link
                href="/dashboard/kitchen/profile/edit"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 transition-colors"
              >
                Edit Profile
              </Link>
            )}
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 flex flex-col items-center justify-center gap-3 shadow-sm">
              <Loader2 className="h-8 w-8 text-emerald-700 animate-spin" />
              <p className="text-sm font-medium text-gray-600">Loading kitchen profile...</p>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-start gap-3 text-red-800"
            >
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold">Unable to load profile</h2>
                <p className="text-sm mt-1">{error}</p>
              </div>
            </div>
          ) : !profile ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 text-center shadow-sm">
              <ChefHat className="h-10 w-10 text-gray-400 mx-auto mb-3" />
              <h2 className="text-base font-bold text-gray-900">No Profile Found</h2>
              <p className="text-sm text-gray-600 mt-1">
                We could not find registration details for this kitchen account.
              </p>
            </div>
          ) : (
            <>
              {/* Header Card */}
              <div className="bg-white rounded-2xl border border-emerald-100 p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shadow-md shrink-0">
                    <ChefHat className="h-8 w-8" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
                        {profile.business_name || 'Registered Kitchen'}
                      </h1>
                      {profile.verified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                          Verified Kitchen
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mt-1">
                      Owned by <span className="font-semibold text-gray-800">{profile.full_name}</span>
                    </p>
                  </div>
                </div>

                {formattedDate && (
                  <div className="flex items-center gap-2 text-xs font-medium text-gray-500 bg-gray-50 px-3.5 py-2 rounded-xl border border-gray-100 self-start sm:self-center">
                    <Calendar className="h-4 w-4 text-emerald-700" />
                    <span>Registered {formattedDate}</span>
                  </div>
                )}
              </div>

              {/* Information Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Business & Contact Card */}
                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-4">
                  <h2 className="text-base font-bold text-gray-900 border-b border-gray-100 pb-3">
                    Business & Contact Details
                  </h2>

                  <div className="space-y-3.5 text-sm">
                    <div className="flex items-start gap-3">
                      <Building2 className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-gray-500">Kitchen / Business Name</p>
                        <p className="font-semibold text-gray-900">
                          {profile.business_name || '—'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <User className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-gray-500">Owner Full Name</p>
                        <p className="font-semibold text-gray-900">{profile.full_name}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Mail className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-gray-500">Registered Email</p>
                        <p className="font-semibold text-gray-900">{profile.email || '—'}</p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Phone className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-gray-500">Phone Number</p>
                        <p className="font-semibold text-gray-900">{profile.phone}</p>
                      </div>
                    </div>

                    {profile.gstin && (
                      <div className="flex items-start gap-3">
                        <FileText className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs font-medium text-gray-500">GSTIN</p>
                          <p className="font-semibold text-gray-900 uppercase">{profile.gstin}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Location Card */}
                <div className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-4">
                  <h2 className="text-base font-bold text-gray-900 border-b border-gray-100 pb-3">
                    Kitchen Location
                  </h2>

                  <div className="space-y-3.5 text-sm">
                    <div className="flex items-start gap-3">
                      <MapPin className="h-4 w-4 text-emerald-700 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-medium text-gray-500">Kitchen Address</p>
                        <p className="font-semibold text-gray-900">{profile.address || '—'}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div className="bg-emerald-50/60 rounded-xl p-3 border border-emerald-100">
                        <p className="text-xs font-medium text-gray-500">City</p>
                        <p className="font-semibold text-gray-900 mt-0.5">
                          {profile.city || '—'}
                        </p>
                      </div>
                      <div className="bg-emerald-50/60 rounded-xl p-3 border border-emerald-100">
                        <p className="text-xs font-medium text-gray-500">District</p>
                        <p className="font-semibold text-gray-900 mt-0.5">
                          {profile.district || '—'}
                        </p>
                      </div>
                      <div className="bg-emerald-50/60 rounded-xl p-3 border border-emerald-100">
                        <p className="text-xs font-medium text-gray-500">State</p>
                        <p className="font-semibold text-gray-900 mt-0.5">
                          {profile.state || '—'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}
