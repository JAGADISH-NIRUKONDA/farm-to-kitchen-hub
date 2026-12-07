'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ChefHat,
  KeyRound,
  MapPin,
  Shield,
  ShieldCheck,
  Sprout,
  Truck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { formatINR } from '@/lib/i18n';
import { ProduceListing, UserRole } from '@/types';
import { CutoffTimer } from '@/components/ui/CutoffTimer';
import { CropBadge, FreshHarvestPulse } from '@/components/ui/CropBadge';

const ROLE_CARDS: Array<{
  role: UserRole;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  Icon: typeof ChefHat;
}> = [
  {
    role: 'kitchen',
    title: 'Kitchen & Restaurant Buyer',
    subtitle: 'Browse morning harvests, compare vs Mandi prices, checkout bulk crates & print GST invoices.',
    badge: 'Hotel Amaravati Grand • Guntur',
    accent: 'from-emerald-900 to-forest-900 text-white',
    Icon: ChefHat,
  },
  {
    role: 'farmer',
    title: 'Farmer Harvest Hub (తెలుగు)',
    subtitle: 'Bilingual English/Telugu interface, 2-tap harvest listing, morning crate checklist & UPI tracker.',
    badge: 'Ramesh Farm • Namburu',
    accent: 'from-amber-600 to-amber-700 text-white',
    Icon: Sprout,
  },
  {
    role: 'driver',
    title: 'Cold-Chain Driver',
    subtitle: 'Route timeline, farm-gate digital weigh-in, reefer temp logs & kitchen drop-off verification.',
    badge: 'Suresh Logistics • AP07',
    accent: 'from-sky-700 to-sky-900 text-white',
    Icon: Truck,
  },
  {
    role: 'admin',
    title: 'Ops Command Center',
    subtitle: 'Live GMV, 7% commission & volume charts, stage dispatch controls & farmer UPI split-payouts.',
    badge: 'Platform Command Center',
    accent: 'from-purple-800 to-indigo-950 text-white',
    Icon: Shield,
  },
];

export default function HomePage() {
  const router = useRouter();
  const { user, lang } = useAuth();
  const [previewProduce, setPreviewProduce] = useState<ProduceListing[]>([]);

  useEffect(() => {
    apiFetch<{ produce: ProduceListing[] }>('/produce')
      .then((res) => setPreviewProduce((res.produce || []).slice(0, 4)))
      .catch(() => {});
  }, []);

  const handleCardAction = (role: UserRole) => {
    if (user) {
      if (user.role === role) {
        router.push(`/dashboard/${role}`);
      } else {
        router.push(`/dashboard/${user.role}`);
      }
      return;
    }
    router.push(`/login?demo=${role}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
      {/* Hero */}
      <section className="glass-card rounded-[2rem] p-7 sm:p-11 relative overflow-hidden">
        <div className="max-w-3xl space-y-5 relative z-10">
          <div className="flex flex-wrap items-center gap-3">
            <FreshHarvestPulse label="Namburu • Mangalagiri • Tenali • Guntur" />
            <CutoffTimer />
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold text-forest-900 tracking-tight leading-[1.12]">
            {lang === 'te'
              ? 'పొలం నుండి నేరుగా కిచెన్‌కు — దళారులు లేని తాజా సరఫరా'
              : 'Farm-to-Kitchen Direct Sourcing, Harvested at Dawn.'}
          </h1>

          <p className="text-base sm:text-lg text-emerald-900/75 leading-relaxed">
            Connecting organic growers in <strong>Namburu, Mangalagiri & Tenali</strong> directly with restaurants, hostel messes, and hotels in <strong>Guntur</strong>. Zero APMC middlemen, 98.4% zero-waste procurement, and instant UPI farmer payouts.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {user ? (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => router.push(`/dashboard/${user.role}`)}
                className="px-6 py-3.5 rounded-2xl bg-forest-900 hover:bg-forest-800 text-white font-bold text-sm shadow-xl shadow-emerald-950/15 flex items-center gap-2"
              >
                Open My {user.role.charAt(0).toUpperCase() + user.role.slice(1)} Dashboard
                <ArrowRight className="w-4 h-4 text-amber-400" />
              </motion.button>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-6 py-3.5 rounded-2xl bg-forest-900 hover:bg-forest-800 text-white font-bold text-sm shadow-xl shadow-emerald-950/15 flex items-center gap-2 transition-colors"
                >
                  <KeyRound className="w-4 h-4 text-amber-400" />
                  Sign In with Credentials
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/register"
                  className="px-5 py-3.5 rounded-2xl bg-white border border-emerald-900/15 hover:bg-emerald-50 text-forest-900 font-bold text-sm flex items-center gap-2 transition-colors"
                >
                  <UserPlus className="w-4 h-4 text-harvest-600" />
                  Register New Account
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 4 Role Launch Cards */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-forest-900">
            Role-Protected Supply Chain Dashboards
          </h2>
          <p className="text-xs sm:text-sm text-emerald-900/65">
            {user
              ? `Signed in as ${user.full_name} (${user.role}). Role guards enforce strict dashboard access.`
              : 'Select any role below to pre-fill its demo credentials on the secure Sign In page.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {ROLE_CARDS.map(({ role, title, subtitle, badge, accent, Icon }, idx) => (
            <motion.button
              key={role}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06 }}
              whileHover={{ y: -5, scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleCardAction(role)}
              className="glass-card rounded-3xl p-5 text-left flex flex-col justify-between gap-5 hover:border-forest-900/30 transition-all group"
            >
              <div className="space-y-3">
                <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${accent} flex items-center justify-center shadow-md`}>
                  <Icon className="w-6 h-6" />
                </div>
                <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-cream border border-emerald-900/10 text-forest-900">
                  {badge}
                </span>
                <h3 className="font-extrabold text-base text-forest-900">{title}</h3>
                <p className="text-xs text-emerald-900/70 leading-relaxed">{subtitle}</p>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-emerald-900/10 text-xs font-extrabold text-forest-900">
                <span>
                  {user
                    ? user.role === role
                      ? 'Open Dashboard'
                      : `Locked to ${user.role}`
                    : 'Sign In as Role'}
                </span>
                <ArrowRight className="w-4 h-4 text-harvest-600 group-hover:translate-x-1 transition-transform" />
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* Live Harvest Ticker Preview */}
      {previewProduce.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-forest-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              Today’s Live Harvest Arrivals
            </h2>
            <Link
              href={user ? `/dashboard/${user.role}` : '/login?demo=kitchen'}
              className="text-xs font-bold text-forest-900 hover:underline flex items-center gap-1"
            >
              Sign In to Order <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {previewProduce.map((item) => (
              <div key={item.id} className="glass-card rounded-2xl p-4 flex items-center gap-3.5">
                <CropBadge iconKey={item.crop_icon} size="md" />
                <div className="min-w-0">
                  <p className="font-bold text-sm text-forest-900 truncate">
                    {lang === 'te' ? item.name_te : item.name_en}
                  </p>
                  <p className="text-[11px] text-emerald-900/60 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-harvest-600" />
                    {item.village} • {item.available_kg} kg
                  </p>
                  <p className="text-xs font-extrabold text-forest-900 tabular-nums mt-0.5">
                    {formatINR(item.price_per_kg)}/kg
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
