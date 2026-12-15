'use client';

import React, { useState } from 'react';
import { SlidersHorizontal, X, Check } from 'lucide-react';

export interface MarketplaceFilterState {
  minPrice: string;
  maxPrice: string;
  location: string;
  category: string;
  availability: 'all' | 'available' | 'out_of_stock';
  sort: 'newest' | 'price_asc' | 'price_desc' | 'name_asc';
}

export const INITIAL_FILTERS: MarketplaceFilterState = {
  minPrice: '',
  maxPrice: '',
  location: '',
  category: 'All',
  availability: 'all',
  sort: 'newest',
};

export interface MarketplaceFiltersProps {
  filters: MarketplaceFilterState;
  onApply: (filters: MarketplaceFilterState) => void;
  onClear: () => void;
}

const CATEGORIES = ['All', 'Vegetables', 'Leafy Greens', 'Root Veg', 'Fruits', 'Spices', 'Grains', 'Pulses'];

export function MarketplaceFilters({ filters, onApply, onClear }: MarketplaceFiltersProps) {
  const [draft, setDraft] = useState<MarketplaceFilterState>(filters);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeCount = [
    filters.minPrice,
    filters.maxPrice,
    filters.location,
    filters.category !== 'All' ? filters.category : '',
    filters.availability !== 'all' ? filters.availability : '',
    filters.sort !== 'newest' ? filters.sort : '',
  ].filter(Boolean).length;

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    onApply(draft);
    setMobileOpen(false);
  };

  const handleClear = () => {
    setDraft(INITIAL_FILTERS);
    onClear();
    setMobileOpen(false);
  };

  const filterForm = (
    <form onSubmit={handleApply} className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
          <span>Filters</span>
          {activeCount > 0 && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              {activeCount}
            </span>
          )}
        </div>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Price Range */}
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700">Price Range (₹/kg)</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder="Min"
            value={draft.minPrice}
            onChange={(e) => setDraft((p) => ({ ...p, minPrice: e.target.value }))}
            className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-900 focus:border-emerald-600 focus:outline-none"
          />
          <input
            type="number"
            min="0"
            placeholder="Max"
            value={draft.maxPrice}
            onChange={(e) => setDraft((p) => ({ ...p, maxPrice: e.target.value }))}
            className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-900 focus:border-emerald-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Location */}
      <div className="space-y-1.5">
        <label htmlFor="filter-location" className="block text-xs font-semibold text-gray-700">
          Location (City / Village)
        </label>
        <input
          id="filter-location"
          type="text"
          placeholder="e.g., Namburu, Guntur"
          value={draft.location}
          onChange={(e) => setDraft((p) => ({ ...p, location: e.target.value }))}
          className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-900 focus:border-emerald-600 focus:outline-none"
        />
      </div>

      {/* Category */}
      <div className="space-y-1.5">
        <label htmlFor="filter-category" className="block text-xs font-semibold text-gray-700">
          Category
        </label>
        <select
          id="filter-category"
          value={draft.category}
          onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value }))}
          className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-900 bg-white focus:border-emerald-600 focus:outline-none"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Availability */}
      <div className="space-y-1.5">
        <label htmlFor="filter-availability" className="block text-xs font-semibold text-gray-700">
          Availability
        </label>
        <select
          id="filter-availability"
          value={draft.availability}
          onChange={(e) =>
            setDraft((p) => ({
              ...p,
              availability: e.target.value as MarketplaceFilterState['availability'],
            }))
          }
          className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-900 bg-white focus:border-emerald-600 focus:outline-none"
        >
          <option value="all">All Produce</option>
          <option value="available">Available Only</option>
          <option value="out_of_stock">Out of Stock</option>
        </select>
      </div>

      {/* Sort */}
      <div className="space-y-1.5">
        <label htmlFor="filter-sort" className="block text-xs font-semibold text-gray-700">
          Sort By
        </label>
        <select
          id="filter-sort"
          value={draft.sort}
          onChange={(e) =>
            setDraft((p) => ({
              ...p,
              sort: e.target.value as MarketplaceFilterState['sort'],
            }))
          }
          className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-900 bg-white focus:border-emerald-600 focus:outline-none"
        >
          <option value="newest">Newest Listings</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="name_asc">Name: A to Z</option>
        </select>
      </div>

      <button
        type="submit"
        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
      >
        <Check className="h-3.5 w-3.5" />
        Apply Filters
      </button>
    </form>
  );

  return (
    <>
      {/* Mobile Filter Trigger */}
      <div className="lg:hidden mb-3">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2 text-xs font-semibold text-emerald-900 shadow-sm"
        >
          <SlidersHorizontal className="h-4 w-4 text-emerald-700" />
          Filters
          {activeCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      {/* Desktop Sidebar */}
      <div className="hidden lg:block bg-white rounded-2xl border border-emerald-100 p-5 shadow-sm">
        {filterForm}
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="relative ml-auto w-80 max-w-full bg-white h-full p-5 overflow-y-auto shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close filters"
              className="absolute top-4 right-4 p-1 text-gray-500 hover:text-gray-800"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="mt-4">{filterForm}</div>
          </div>
        </div>
      )}
    </>
  );
}
