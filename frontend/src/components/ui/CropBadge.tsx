'use client';

import {
  Apple,
  Carrot,
  Citrus,
  Flame,
  Leaf,
  Salad,
  Sprout,
  Wheat,
} from 'lucide-react';

const ICON_STYLES: Record<string, { bg: string; fg: string; Icon: typeof Sprout }> = {
  tomato: { bg: 'bg-red-50 border-red-200/70', fg: 'text-red-600', Icon: Apple },
  okra: { bg: 'bg-emerald-50 border-emerald-200/70', fg: 'text-emerald-700', Icon: Sprout },
  leaf: { bg: 'bg-green-50 border-green-200/70', fg: 'text-green-700', Icon: Leaf },
  chilli: { bg: 'bg-orange-50 border-orange-200/70', fg: 'text-orange-600', Icon: Flame },
  banana: { bg: 'bg-amber-50 border-amber-200/70', fg: 'text-amber-600', Icon: Citrus },
  sprout: { bg: 'bg-teal-50 border-teal-200/70', fg: 'text-teal-700', Icon: Salad },
  root: { bg: 'bg-yellow-50 border-yellow-200/70', fg: 'text-amber-700', Icon: Wheat },
  onion: { bg: 'bg-rose-50 border-rose-200/70', fg: 'text-rose-700', Icon: Apple },
  carrot: { bg: 'bg-orange-50 border-orange-200/70', fg: 'text-orange-600', Icon: Carrot },
  fruit: { bg: 'bg-amber-50 border-amber-200/70', fg: 'text-amber-700', Icon: Citrus },
  spice: { bg: 'bg-amber-50 border-amber-200/70', fg: 'text-amber-800', Icon: Flame },
};

export function CropBadge({
  iconKey = 'sprout',
  size = 'md',
}: {
  iconKey?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const cfg = ICON_STYLES[iconKey] || ICON_STYLES.sprout;
  const Icon = cfg.Icon;

  const sizeClass =
    size === 'lg'
      ? 'w-14 h-14 rounded-2xl'
      : size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : 'w-11 h-11 rounded-xl';
  const iconSize = size === 'lg' ? 'w-7 h-7' : size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  return (
    <div className={`${sizeClass} ${cfg.bg} border flex items-center justify-center shrink-0 shadow-sm`}>
      <Icon className={`${iconSize} ${cfg.fg}`} />
    </div>
  );
}

export function FreshHarvestPulse({ label = 'Freshly Harvested' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
      </span>
      {label}
    </span>
  );
}
