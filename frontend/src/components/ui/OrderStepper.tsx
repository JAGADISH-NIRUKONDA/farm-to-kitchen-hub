'use client';

import { motion } from 'framer-motion';
import { Check, Clock, PackageCheck, ShieldCheck, Sprout, Truck } from 'lucide-react';
import { OrderStatus } from '@/types';
import { Lang, STATUS_LABELS_TE } from '@/lib/i18n';

const STAGES: Array<{ key: OrderStatus; Icon: typeof Sprout }> = [
  { key: 'Pending', Icon: Clock },
  { key: 'Harvested', Icon: Sprout },
  { key: 'Quality Checked', Icon: ShieldCheck },
  { key: 'In Transit', Icon: Truck },
  { key: 'Delivered', Icon: PackageCheck },
];

export function OrderStepper({
  status,
  lang = 'en',
}: {
  status: OrderStatus;
  lang?: Lang;
}) {
  const activeIdx = Math.max(
    0,
    STAGES.findIndex((s) => s.key === status)
  );
  const progressPct = (activeIdx / (STAGES.length - 1)) * 100;

  return (
    <div className="relative pt-2 pb-1">
      {/* Track line */}
      <div className="absolute top-6 left-5 right-5 h-1 rounded-full bg-emerald-900/10 overflow-hidden">
        <motion.div
          className="h-full bg-gradient-to-r from-forest-900 to-emerald-500 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <div className="relative flex justify-between items-start gap-1.5">
        {STAGES.map((stage, idx) => {
          const done = idx < activeIdx;
          const current = idx === activeIdx;
          const Icon = stage.Icon;

          return (
            <div key={stage.key} className="flex flex-col items-center text-center flex-1">
              <motion.div
                initial={false}
                animate={{
                  scale: current ? 1.08 : 1,
                }}
                transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                className={`relative z-10 w-9 h-9 rounded-full flex items-center justify-center border-2 transition-colors ${
                  done || current
                    ? 'bg-forest-900 border-forest-900 text-white shadow-md'
                    : 'bg-white border-emerald-900/15 text-emerald-900/35'
                }`}
              >
                {done ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                {current && stage.key !== 'Delivered' && (
                  <span className="absolute -inset-1 rounded-full border border-emerald-500/40 animate-ping" />
                )}
              </motion.div>
              <span
                className={`mt-2 text-[10px] sm:text-[11px] font-semibold leading-tight ${
                  done || current ? 'text-forest-900' : 'text-emerald-950/45'
                }`}
              >
                {lang === 'te' ? STATUS_LABELS_TE[stage.key] : stage.key}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
