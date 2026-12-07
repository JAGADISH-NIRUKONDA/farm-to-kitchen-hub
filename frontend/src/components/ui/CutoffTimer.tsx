'use client';

import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

function getCutoffRemaining() {
  const now = new Date();
  const target = new Date(now);
  target.setHours(20, 0, 0, 0); // 8:00 PM daily harvest cutoff
  if (now >= target) {
    target.setDate(target.getDate() + 1);
  }
  const diffSec = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return {
    hrs: String(hrs).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
    isUrgent: hrs < 2,
  };
}

export function CutoffTimer({ compact = false }: { compact?: boolean }) {
  const [timeLeft, setTimeLeft] = useState<{ hrs: string; mins: string; secs: string; isUrgent: boolean } | null>(null);

  useEffect(() => {
    setTimeLeft(getCutoffRemaining());
    const id = setInterval(() => {
      setTimeLeft(getCutoffRemaining());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  if (!timeLeft) {
    return (
      <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 border border-amber-500/25 px-3 py-1.5 text-xs font-semibold text-amber-800">
        <Clock className="w-3.5 h-3.5 text-amber-600" />
        <span className="tabular-nums">8:00 PM Cutoff: --:--:--</span>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
        timeLeft.isUrgent
          ? 'bg-amber-50/90 border-amber-500/40 text-amber-900'
          : 'bg-emerald-50/90 border-emerald-900/15 text-forest-900'
      }`}
    >
      <span className="relative flex h-2 w-2">
        <span
          className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
            timeLeft.isUrgent ? 'bg-amber-500' : 'bg-emerald-500'
          }`}
        />
        <span
          className={`relative inline-flex rounded-full h-2 w-2 ${
            timeLeft.isUrgent ? 'bg-amber-600' : 'bg-emerald-600'
          }`}
        />
      </span>
      <Clock className="w-3.5 h-3.5 text-harvest-600" />
      {!compact && <span className="hidden sm:inline text-emerald-900/75">8:00 PM Cutoff:</span>}
      <span className="tabular-nums font-bold tracking-tight">
        {timeLeft.hrs}h : {timeLeft.mins}m : {timeLeft.secs}s
      </span>
    </div>
  );
}
