'use client';

import React, { useEffect, useState } from 'react';
import { Search, X, Loader2 } from 'lucide-react';

export interface CropSearchProps {
  value: string;
  onSearch: (query: string) => void;
  loading?: boolean;
  placeholder?: string;
}

export function CropSearch({
  value,
  onSearch,
  loading = false,
  placeholder = 'Search vegetables, fruits, grains...',
}: CropSearchProps) {
  const [input, setInput] = useState(value);

  useEffect(() => {
    setInput(value);
  }, [value]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (input.trim() !== value.trim()) {
        onSearch(input.trim());
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [input, value, onSearch]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSearch(input.trim());
    }
  };

  const handleClear = () => {
    setInput('');
    onSearch('');
  };

  return (
    <div className="relative max-w-xl w-full">
      <Search className="h-4 w-4 text-gray-400 absolute left-3.5 top-3.5 pointer-events-none" />
      <input
        type="search"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label="Search produce"
        className="w-full rounded-xl border border-gray-300 bg-white pl-10 pr-10 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
      />
      <div className="absolute right-3 top-2.5 flex items-center gap-1">
        {loading && <Loader2 className="h-4 w-4 text-emerald-700 animate-spin" />}
        {input && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="p-0.5 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
