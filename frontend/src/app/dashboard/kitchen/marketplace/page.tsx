'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  SlidersHorizontal,
  Sprout,
  User,
  LayoutDashboard,
  AlertCircle,
  PackageOpen,
  MapPin,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { apiFetch, ApiError } from '@/lib/api';
import { formatINR } from '@/lib/i18n';
import { ProduceListing } from '@/types';

const PLACEHOLDER_CATEGORIES = ['All', 'Leafy Greens', 'Vegetables', 'Root Veg', 'Fruits', 'Spices'];

export default function KitchenMarketplacePage() {
  const [listings, setListings] = useState<ProduceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadProduce() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiFetch<{ listings?: ProduceListing[]; produce?: ProduceListing[] }>(
          '/produce'
        );
        if (active) {
          setListings(res.listings || res.produce || []);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Failed to load marketplace listings.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProduce();
    return () => {
      active = false;
    };
  }, []);

  return (
    <AuthGuard allowedRoles={['kitchen']}>
      <div className="min-h-screen bg-[#FAF9F6] py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Marketplace Header */}
          <header className="bg-white rounded-2xl border border-emerald-100 p-6 shadow-sm space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-2.5">
                  <Sprout className="h-7 w-7 text-emerald-700" />
                  Fresh Produce Marketplace
                </h1>
                <p className="text-sm text-gray-600 mt-1">
                  Discover farm-direct vegetables, greens, and spices for your kitchen.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Link
                  href="/dashboard/kitchen/overview"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 transition-colors"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Link>
                <Link
                  href="/dashboard/kitchen/profile"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  <User className="h-4 w-4" />
                  Kitchen Profile
                </Link>
              </div>
            </div>

            {/* Search Bar UI (PR 035) */}
            <div className="relative max-w-xl">
              <Search className="h-4 w-4 text-gray-400 absolute left-3.5 top-3.5" />
              <input
                type="search"
                readOnly
                placeholder="Search crops, varieties, or farms (coming in PR 035)..."
                aria-label="Search marketplace"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 pl-10 pr-4 py-2.5 text-sm text-gray-600 cursor-not-allowed focus:outline-none"
              />
            </div>

            {/* Category Navigation Area (PR 034) */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {PLACEHOLDER_CATEGORIES.map((cat, idx) => (
                <span
                  key={cat}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                    idx === 0
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-gray-600 border-gray-200'
                  }`}
                >
                  {cat}
                </span>
              ))}
            </div>
          </header>

          {/* Main Marketplace Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Filter Sidebar Placeholder (PR 036) */}
            <aside className="lg:col-span-1">
              <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
                  <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
                  <span>Filters</span>
                </div>
                <p className="text-xs text-gray-500">
                  Price range, organic grade, and distance filters will be available here.
                </p>
              </div>
            </aside>

            {/* Produce Listing Area */}
            <section className="lg:col-span-3 space-y-4">
              {!loading && !error && (
                <div className="flex items-center justify-between text-xs font-semibold text-gray-600 px-1">
                  <span>
                    Showing {listings.length} {listings.length === 1 ? 'listing' : 'listings'}
                  </span>
                </div>
              )}

              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm animate-pulse space-y-3"
                    >
                      <div className="h-4 bg-gray-200 rounded w-2/3" />
                      <div className="h-3 bg-gray-100 rounded w-1/2" />
                      <div className="h-6 bg-gray-200 rounded w-1/3 mt-4" />
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div
                  role="alert"
                  className="bg-red-50 border border-red-200 rounded-2xl p-6 flex items-start gap-3 text-red-800"
                >
                  <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-bold">Unable to load marketplace</h2>
                    <p className="text-sm mt-1">{error}</p>
                  </div>
                </div>
              ) : listings.length === 0 ? (
                <div className="bg-white rounded-2xl border border-emerald-100 p-12 text-center shadow-sm">
                  <PackageOpen className="h-10 w-10 text-gray-400 mx-auto mb-3" />
                  <h2 className="text-base font-bold text-gray-900">No Produce Available</h2>
                  <p className="text-sm text-gray-600 mt-1">
                    There are currently no active produce listings from farmers.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {listings.map((item) => (
                    <article
                      key={item.id}
                      className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-gray-900 text-base">{item.name_en}</h3>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {item.category}
                          </span>
                        </div>
                        {item.village_or_area && (
                          <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-emerald-700" />
                            {item.village_or_area}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                        <div>
                          <p className="text-base font-bold text-emerald-800">
                            {formatINR(item.price_per_kg)} / {item.unit || 'kg'}
                          </p>
                          <p className="text-xs text-gray-500">
                            {item.available_kg} {item.unit || 'kg'} available
                          </p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </AuthGuard>
  );
}
