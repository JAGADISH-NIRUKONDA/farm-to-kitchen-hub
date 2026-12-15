'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Globe, LogIn, LogOut, MapPin, ShieldCheck, Sprout, UserPlus } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { CutoffTimer } from '@/components/ui/CutoffTimer';

const ROLE_LABELS: Record<string, { label: string; color: string }> = {
  kitchen: { label: 'Kitchen Buyer', color: 'bg-emerald-100 text-forest-900 border-emerald-300' },
  farmer: { label: 'Farmer Partner', color: 'bg-amber-100 text-amber-900 border-amber-300' },
  driver: { label: 'Cold-Chain Driver', color: 'bg-sky-100 text-sky-900 border-sky-300' },
  admin: { label: 'Ops Command', color: 'bg-purple-100 text-purple-900 border-purple-300' },
};

export function TopNav() {
  const { user, lang, toggleLang, logout } = useAuth();
  const router = useRouter();
  const roleInfo = user ? ROLE_LABELS[user.role] : null;

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-emerald-900/10 bg-[#FAF9F6]/85 backdrop-blur-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-forest-900 text-white flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
            <Sprout className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base sm:text-lg tracking-tight text-forest-900">
                RythuKitchen
              </span>
              <span className="hidden md:inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-harvest-100 text-harvest-700 border border-harvest-500/20">
                Direct Hub
              </span>
            </div>
            <p className="text-[11px] text-emerald-900/60 hidden sm:flex items-center gap-1">
              <MapPin className="w-3 h-3 text-harvest-600" />
              Namburu • Mangalagiri • Tenali → Guntur
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="hidden lg:block">
            <CutoffTimer />
          </div>

          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={toggleLang}
            title="Toggle English / Telugu"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border border-emerald-900/15 bg-white/80 hover:bg-emerald-50 text-forest-900 transition-colors"
          >
            <Globe className="w-3.5 h-3.5 text-forest-900" />
            <span>{lang === 'en' ? 'EN / తెలుగు' : 'తెలుగు / EN'}</span>
          </motion.button>

          {user && roleInfo ? (
            <div className="flex items-center gap-2">
              <Link
                href={`/dashboard/${user.role}`}
                className="flex items-center gap-2 rounded-full bg-white/90 border border-emerald-900/10 pl-2 pr-3 py-1 shadow-sm hover:border-forest-900/30 transition-colors"
              >
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${roleInfo.color}`}>
                  {roleInfo.label}
                </span>
                <div className="hidden sm:block text-left leading-tight">
                  <p className="text-xs font-bold text-forest-900 flex items-center gap-1">
                    {lang === 'te' && user.name_te ? user.name_te : user.full_name}
                    {user.verified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />}
                  </p>
                  <p className="text-[10px] text-emerald-900/60 truncate max-w-[150px]">
                    {user.business_name || user.village_or_area}
                  </p>
                </div>
              </Link>

              {user.role === 'kitchen' && (
                <Link
                  href="/dashboard/kitchen/profile"
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border border-emerald-900/15 bg-white/80 hover:bg-emerald-50 text-forest-900 transition-colors"
                >
                  Profile
                </Link>
              )}

              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={handleLogout}
                title="Sign out"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border border-red-200 bg-red-50/80 hover:bg-red-100 text-red-800 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </motion.button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-full bg-forest-900 text-white hover:bg-forest-800 transition-colors shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5 text-amber-300" />
                Sign In
              </Link>
              <Link
                href="/register"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-full bg-white border border-emerald-900/15 text-forest-900 hover:bg-emerald-50 transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5 text-harvest-600" />
                Register
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
