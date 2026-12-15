'use client';

import React from 'react';
import {
  LayoutGrid,
  Leaf,
  Carrot,
  Apple,
  Wheat,
  Flame,
  Sprout,
  Droplets,
  Package,
  X,
} from 'lucide-react';

export interface CropCategoryItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const CROP_CATEGORIES: CropCategoryItem[] = [
  { id: 'All', label: 'All Categories', icon: LayoutGrid },
  { id: 'Vegetables', label: 'Vegetables', icon: Carrot },
  { id: 'Leafy Greens', label: 'Leafy Vegetables', icon: Leaf },
  { id: 'Root Veg', label: 'Root Veg', icon: Sprout },
  { id: 'Fruits', label: 'Fruits', icon: Apple },
  { id: 'Grains', label: 'Grains', icon: Wheat },
  { id: 'Pulses', label: 'Pulses', icon: Package },
  { id: 'Spices', label: 'Spices', icon: Flame },
  { id: 'Oilseeds', label: 'Oilseeds', icon: Droplets },
];

export interface CropCategoriesProps {
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  counts?: Record<string, number>;
}

export function CropCategories({
  selectedCategory,
  onSelectCategory,
  counts = {},
}: CropCategoriesProps) {
  const totalCount = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
          Browse by Category
        </span>
        {selectedCategory !== 'All' && (
          <button
            type="button"
            onClick={() => onSelectCategory('All')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-900 transition-colors"
          >
            <X className="h-3.5 w-3.5" />
            Clear category
          </button>
        )}
      </div>

      <div
        role="group"
        aria-label="Crop categories"
        className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-thin"
      >
        {CROP_CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isSelected = selectedCategory === cat.id;
          const count = cat.id === 'All' ? totalCount : counts[cat.id] ?? 0;

          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectCategory(cat.id)}
              className={`shrink-0 inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-all focus:outline-none focus:ring-2 focus:ring-emerald-600/30 ${
                isSelected
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-emerald-50 hover:border-emerald-200'
              }`}
            >
              <Icon
                className={`h-3.5 w-3.5 ${isSelected ? 'text-emerald-100' : 'text-emerald-700'}`}
              />
              <span>{cat.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                  isSelected
                    ? 'bg-emerald-800 text-emerald-100'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
