'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  MapPin,
  ShieldCheck,
  Sprout,
  Star,
  User,
  AlertCircle,
  PackageOpen,
  Loader2,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { ProduceCard } from '@/components/kitchen/ProduceCard';
import { apiFetch, ApiError } from '@/lib/api';
import { ProduceListing } from '@/types';

interface PublicFarmer {
  user_id: number;
  full_name: string;
  business_name: string | null;
  village_or_area: string;
  city: string | null;
  district: string | null;
  state: string | null;
  distance_km: number;
  rating: number;
  verified: boolean;
}

export default function FarmerDetailsPage() {
  const params = useParams<{ id: string }>();
  const farmerId = params?.id;

  const [farmer, setFarmer] = useState<PublicFarmer | null>(null);
  const [produce, setProduce] = useState<ProduceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!farmerId) return;
    let active = true;
    async function loadFarmer() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<{ farmer: PublicFarmer; produce: ProduceListing[] }>(
          `/produce/farmers/${farmerId}`
        );
        if (active) {
          setFarmer(res.farmer);
          setProduce(res.produce || []);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load farmer details.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadFarmer();
    return () => {
      active = false;
    };
  }, [farmerId]);

  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <div className="min-h-screen bg-[#FAF9F6] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <Link
            href="/dashboard/kitchen/marketplace"
            className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:text-emerald-950 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Marketplace
          </Link>

          {loading ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 flex flex-col items-center justify-center gap-3 shadow-sm">
              <Loader2 className="h-8 w-8 text-emerald-700 animate-spin" />
              <p className="text-sm font-medium text-gray-600">Loading farmer profile...</p>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-start gap-3 text-red-800"
            >
              <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-bold">Unable to load farmer</h2>
                <p className="text-sm mt-1">{error}</p>
              </div>
            </div>
          ) : !farmer ? (
            <div className="bg-white rounded-2xl border border-emerald-100 p-12 text-center shadow-sm">
              <User className="h-10 w-10 text-gray-400 mx-auto mb-3" />
              <h2 className="text-base font-bold text-gray-900">Farmer Not Found</h2>
            </div>
          ) : (
            <>
              {/* Farmer Header */}
              <div className="bg-white rounded-2xl border border-emerald-100 p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shadow-md shrink-0">
                    <Sprout className="h-8 w-8" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
                        {farmer.full_name}
                      </h1>
                      {farmer.verified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                          Verified Farmer
                        </span>
                      )}
                    </div>
                    {farmer.business_name && (
                      <p className="text-sm font-medium text-emerald-800 mt-0.5">
                        {farmer.business_name}
                      </p>
                    )}
                    <p className="text-xs text-gray-600 mt-1 flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                      {[farmer.village_or_area, farmer.city, farmer.district, farmer.state]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-sm">
                  <div className="bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2 flex items-center gap-1.5">
                    <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                    <span className="font-bold text-gray-900">{Number(farmer.rating).toFixed(2)}</span>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-emerald-900">
                    {farmer.distance_km} km away
                  </div>
                </div>
              </div>

              {/* Available Produce */}
              <div className="space-y-4">
                <h2 className="text-lg font-bold text-gray-900">
                  Available Produce ({produce.length})
                </h2>

                {produce.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-emerald-100 p-10 text-center shadow-sm">
                    <PackageOpen className="h-9 w-9 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-gray-800">
                      No active produce listings from this farmer right now.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {produce.map((item) => (
                      <ProduceCard key={item.id} produce={item} />
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </AuthGuard>
  );
}
