'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, IndianRupee, Scale, Sprout, X } from 'lucide-react';
import { CROP_PRESETS, FARMER_COPY, Lang } from '@/lib/i18n';
import { CropBadge } from '@/components/ui/CropBadge';
import { ProduceListing } from '@/types';
import { apiFetch } from '@/lib/api';

interface HarvestListingDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  onPublished: (listing: ProduceListing) => void;
}

export function HarvestListingDrawer({
  open,
  onClose,
  lang,
  onPublished,
}: HarvestListingDrawerProps) {
  const copy = FARMER_COPY[lang];
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [nameEn, setNameEn] = useState<string>(CROP_PRESETS[0].name_en);
  const [nameTe, setNameTe] = useState<string>(CROP_PRESETS[0].name_te);
  const [category, setCategory] = useState<string>(CROP_PRESETS[0].category);
  const [cropIcon, setCropIcon] = useState<string>(CROP_PRESETS[0].icon);
  const [availableKg, setAvailableKg] = useState('100');
  const [pricePerKg, setPricePerKg] = useState(String(CROP_PRESETS[0].defaultPrice));
  const [harvestDate, setHarvestDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectPreset = (idx: number) => {
    const preset = CROP_PRESETS[idx];
    setSelectedPresetIdx(idx);
    setNameEn(preset.name_en);
    setNameTe(preset.name_te);
    setCategory(preset.category);
    setCropIcon(preset.icon);
    setPricePerKg(String(preset.defaultPrice));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ listing: ProduceListing }>('/produce', {
        method: 'POST',
        body: JSON.stringify({
          name_en: nameEn,
          name_te: nameTe,
          category,
          available_kg: Number(availableKg),
          price_per_kg: Number(pricePerKg),
          harvest_date: harvestDate,
          crop_icon: cropIcon,
          is_organic: true,
        }),
      });
      onPublished(res.listing);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not publish harvest');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-forest-950/45 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            className="relative z-10 w-full max-w-lg bg-[#FAF9F6] h-full shadow-2xl border-l border-emerald-900/15 flex flex-col"
          >
            <div className="px-6 py-4 bg-forest-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                  <Sprout className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h2 className="font-bold text-base">{copy.drawerTitle}</h2>
                  <p className="text-xs text-emerald-200">{copy.drawerSubtitle}</p>
                </div>
              </div>
              <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {error}
                </div>
              )}

              {/* Large Tap-Friendly Crop Selector */}
              <div className="space-y-2.5">
                <label className="text-sm font-bold text-forest-900 block">{copy.selectCrop}</label>
                <div className="grid grid-cols-2 gap-2.5">
                  {CROP_PRESETS.map((preset, idx) => {
                    const active = selectedPresetIdx === idx;
                    return (
                      <motion.button
                        type="button"
                        key={preset.name_en}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => handleSelectPreset(idx)}
                        className={`p-3 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                          active
                            ? 'bg-emerald-50 border-forest-900 ring-2 ring-forest-900/20 shadow-sm'
                            : 'bg-white border-emerald-900/15 hover:bg-emerald-50/50'
                        }`}
                      >
                        <CropBadge iconKey={preset.icon} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-forest-900 truncate">
                            {lang === 'te' ? preset.name_te : preset.name_en}
                          </p>
                          <p className="text-[11px] text-emerald-900/60 truncate">
                            {preset.category} • ₹{preset.defaultPrice}/kg
                          </p>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-forest-900">{copy.cropNameEn}</label>
                  <input
                    required
                    value={nameEn}
                    onChange={(e) => setNameEn(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-900/15 text-sm font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/25"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-forest-900">{copy.cropNameTe}</label>
                  <input
                    required
                    value={nameTe}
                    onChange={(e) => setNameTe(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-900/15 text-sm font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/25"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-forest-900 flex items-center gap-1.5">
                    <Scale className="w-4 h-4 text-forest-900" />
                    {copy.availableKg}
                  </label>
                  <input
                    type="number"
                    min="5"
                    step="1"
                    required
                    value={availableKg}
                    onChange={(e) => setAvailableKg(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-900/15 text-base font-extrabold text-forest-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-forest-900/25"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-forest-900 flex items-center gap-1.5">
                    <IndianRupee className="w-4 h-4 text-harvest-600" />
                    {copy.priceKg}
                  </label>
                  <input
                    type="number"
                    min="5"
                    step="1"
                    required
                    value={pricePerKg}
                    onChange={(e) => setPricePerKg(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-900/15 text-base font-extrabold text-forest-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-forest-900/25"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-forest-900">{copy.category}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-900/15 text-sm font-semibold text-forest-900"
                  >
                    <option value="Leafy Greens">Leafy Greens</option>
                    <option value="Vegetables">Vegetables</option>
                    <option value="Root Veg">Root Veg</option>
                    <option value="Fruits">Fruits</option>
                    <option value="Spices">Spices</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-forest-900 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-forest-900" />
                    {copy.harvestDate}
                  </label>
                  <input
                    type="date"
                    required
                    value={harvestDate}
                    onChange={(e) => setHarvestDate(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-white border border-emerald-900/15 text-sm font-semibold text-forest-900 tabular-nums"
                  />
                </div>
              </div>

              <motion.button
                whileTap={{ scale: 0.97 }}
                disabled={submitting}
                type="submit"
                className="w-full py-4 px-5 rounded-2xl bg-forest-900 hover:bg-forest-800 disabled:opacity-60 text-white font-bold text-base shadow-lg flex items-center justify-center gap-2"
              >
                <Sprout className="w-5 h-5 text-emerald-300" />
                {submitting ? copy.publishing : copy.publishBtn}
              </motion.button>
            </form>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
