'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  ChefHat,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  MapPin,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sprout,
  Truck,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types';
import { CutoffTimer } from '@/components/ui/CutoffTimer';

type AuthMode = 'login' | 'register';

const DEMO_ACCOUNTS: Array<{
  role: UserRole;
  label: string;
  sublabel: string;
  username: string;
  password: string;
  badgeColor: string;
  Icon: typeof ChefHat;
}> = [
  {
    role: 'kitchen',
    label: 'Kitchen Buyer',
    sublabel: 'Hotel Amaravati Grand, Guntur',
    username: 'amaravati_kitchen',
    password: 'password123',
    badgeColor: 'bg-emerald-50 text-forest-900 border-emerald-200 hover:bg-emerald-100',
    Icon: ChefHat,
  },
  {
    role: 'farmer',
    label: 'Farmer',
    sublabel: 'Ramesh Farm, Namburu',
    username: 'ramesh_farm',
    password: 'password123',
    badgeColor: 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100',
    Icon: Sprout,
  },
  {
    role: 'driver',
    label: 'Delivery Driver',
    sublabel: 'Suresh Logistics, AP07',
    username: 'suresh_driver',
    password: 'password123',
    badgeColor: 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100',
    Icon: Truck,
  },
  {
    role: 'admin',
    label: 'Admin',
    sublabel: 'Platform Command Center',
    username: 'jagadish_admin',
    password: 'password123',
    badgeColor: 'bg-purple-50 text-purple-900 border-purple-200 hover:bg-purple-100',
    Icon: Shield,
  },
];

const REGISTER_ROLES: Array<{
  role: Exclude<UserRole, 'admin'>;
  label: string;
  desc: string;
  Icon: typeof ChefHat;
}> = [
  { role: 'farmer', label: 'Farmer', desc: 'Sell direct', Icon: Sprout },
  { role: 'kitchen', label: 'Kitchen Buyer', desc: 'Bulk crates', Icon: ChefHat },
  { role: 'driver', label: 'Driver', desc: 'Cold-chain', Icon: Truck },
];

const REGIONAL_VILLAGES = ['Namburu', 'Mangalagiri', 'Tenali', 'Guntur'];

export function AuthSplitScreen({ initialMode }: { initialMode: AuthMode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, login, register } = useAuth();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeCount, setShakeCount] = useState(0);

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Register form state
  const [regFullName, setRegFullName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<Exclude<UserRole, 'admin'>>('farmer');
  const [regVillage, setRegVillage] = useState('Namburu');
  const [regUpiId, setRegUpiId] = useState('');
  const [regBusinessName, setRegBusinessName] = useState('');

  // Redirect already authenticated user directly to their role dashboard
  useEffect(() => {
    if (!authLoading && user) {
      router.replace(`/dashboard/${user.role}`);
    }
  }, [authLoading, user, router]);

  // Support optional ?demo=role query param from landing page
  useEffect(() => {
    const demoRole = searchParams.get('demo');
    if (demoRole) {
      const match = DEMO_ACCOUNTS.find((a) => a.role === demoRole);
      if (match) {
        setMode('login');
        setUsername(match.username);
        setPassword(match.password);
        setError(null);
      }
    }
  }, [searchParams]);

  const triggerError = (msg: string) => {
    setError(msg);
    setShakeCount((c) => c + 1);
  };

  const handleFillDemo = (account: (typeof DEMO_ACCOUNTS)[number]) => {
    setMode('login');
    setUsername(account.username);
    setPassword(account.password);
    setError(null);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const loggedUser = await login(username.trim(), password);
      router.replace(`/dashboard/${loggedUser.role}`);
    } catch (err: unknown) {
      triggerError(err instanceof Error ? err.message : 'Invalid username or password.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const createdUser = await register({
        full_name: regFullName.trim(),
        username: regUsername.trim().toLowerCase(),
        password: regPassword,
        role: regRole,
        village_or_area: regVillage.trim(),
        upi_id: regUpiId.trim() || undefined,
        business_name: regBusinessName.trim() || undefined,
      });
      router.replace(`/dashboard/${createdUser.role}`);
    } catch (err: unknown) {
      triggerError(err instanceof Error ? err.message : 'Registration failed. Please check details.');
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 flex items-center justify-center">
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Split Panel: Organic Agritech Story & Corridor Trust */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-5 rounded-[2rem] bg-gradient-to-br from-forest-950 via-forest-900 to-emerald-900 text-white p-7 sm:p-9 flex flex-col justify-between gap-8 relative overflow-hidden shadow-2xl"
        >
          <div className="absolute -right-14 -top-14 w-56 h-56 rounded-full bg-amber-400/15 blur-2xl pointer-events-none" />
          <div className="absolute -left-12 -bottom-12 w-52 h-52 rounded-full bg-emerald-400/15 blur-2xl pointer-events-none" />

          <div className="space-y-5 relative z-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-emerald-200">
                <Sprout className="w-3.5 h-3.5 text-amber-400" />
                Namburu • Mangalagiri • Tenali → Guntur
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight tracking-tight">
              Direct Farm-to-Kitchen Supply Chain Hub
            </h1>

            <p className="text-sm text-emerald-100/80 leading-relaxed">
              Sign in with your role credentials to access live village harvest inventory, bilingual{' '}
              <span className="font-semibold text-amber-300">English / తెలుగు</span> farm tools, cold-chain AP07 route tracking, and instant UPI settlements.
            </p>

            <div className="pt-1">
              <CutoffTimer />
            </div>
          </div>

          <div className="space-y-3 relative z-10">
            <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <ShieldCheck className="w-4 h-4" />
                Strict Role-Based Access Control
              </div>
              <p className="text-xs text-emerald-100/80 leading-relaxed">
                Every dashboard is protected by JWT authentication and role guards. Farmers, Kitchen Buyers, Cold-Chain Drivers, and Admins each see tailored operations.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <p className="text-lg font-extrabold text-white tabular-nums">98.4%</p>
                <p className="text-[10px] text-emerald-200/75 font-semibold">Zero Waste</p>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <p className="text-lg font-extrabold text-amber-300 tabular-nums">₹0</p>
                <p className="text-[10px] text-emerald-200/75 font-semibold">Mandi Fees</p>
              </div>
              <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                <p className="text-lg font-extrabold text-white tabular-nums">6 AM</p>
                <p className="text-[10px] text-emerald-200/75 font-semibold">Chilled Drop</p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Right Split Panel: Glassmorphic Auth Form */}
        <motion.div
          key={shakeCount}
          initial={{ opacity: 0, y: 16 }}
          animate={
            shakeCount > 0
              ? { opacity: 1, y: 0, x: [0, -10, 10, -8, 8, -4, 4, 0] }
              : { opacity: 1, y: 0, x: 0 }
          }
          transition={{ duration: shakeCount > 0 ? 0.42 : 0.4 }}
          className="lg:col-span-7 glass-card rounded-[2rem] p-6 sm:p-9 bg-white/85 backdrop-blur-md flex flex-col justify-between gap-6"
        >
          <div className="space-y-6">
            {/* Mode Switcher Tabs with layoutId */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-2xl bg-emerald-950/10 border border-emerald-900/10">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('login')}
                  className={`relative px-5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${
                    mode === 'login' ? 'text-white' : 'text-forest-900'
                  }`}
                >
                  {mode === 'login' && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      className="absolute inset-0 rounded-xl bg-forest-900 shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" />
                    Sign In
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('register')}
                  className={`relative px-5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors ${
                    mode === 'register' ? 'text-white' : 'text-forest-900'
                  }`}
                >
                  {mode === 'register' && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                      className="absolute inset-0 rounded-xl bg-harvest-600 shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5" />
                    Create Account
                  </span>
                </button>
              </div>

              <Link
                href="/"
                className="text-xs font-bold text-emerald-900/70 hover:text-forest-900 underline-offset-4 hover:underline"
              >
                ← Back to Hub Overview
              </Link>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-center gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}

            {mode === 'login' ? (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-forest-900">
                    Welcome back to RythuKitchen
                  </h2>
                  <p className="text-xs sm:text-sm text-emerald-900/65 mt-0.5">
                    Enter your username and password, or click a demo role pill below to autofill.
                  </p>
                </div>

                {/* 1-Click Fill Demo Credentials Pills */}
                <div className="p-4 rounded-2xl bg-cream border border-emerald-900/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-forest-900 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-harvest-600" />
                      1-Click Fill Demo Credentials (Password: password123)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {DEMO_ACCOUNTS.map((acc) => {
                      const Icon = acc.Icon;
                      const isSelected = username === acc.username;
                      return (
                        <motion.button
                          type="button"
                          key={acc.username}
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.97 }}
                          onClick={() => handleFillDemo(acc)}
                          className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                            isSelected
                              ? 'ring-2 ring-forest-900 border-forest-900 bg-white shadow-sm'
                              : acc.badgeColor
                          }`}
                        >
                          <div className="w-8 h-8 rounded-lg bg-white/90 border border-emerald-900/10 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4 text-forest-900" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-forest-900 truncate">
                              {acc.label} • <code className="font-mono text-[11px]">{acc.username}</code>
                            </p>
                            <p className="text-[10px] text-emerald-900/70 truncate">{acc.sublabel}</p>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label htmlFor="login-username" className="text-xs font-bold text-forest-900 block">
                      Username
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-emerald-900/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-username"
                        type="text"
                        required
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="e.g. amaravati_kitchen or ramesh_farm"
                        className="w-full pl-10 pr-4 py-3 rounded-xl bg-cream border border-emerald-900/15 text-sm font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/25"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="login-password" className="text-xs font-bold text-forest-900 block">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-emerald-900/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="w-full pl-10 pr-11 py-3 rounded-xl bg-cream border border-emerald-900/15 text-sm font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/25"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-emerald-900/55 hover:text-forest-900 hover:bg-emerald-900/5"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={busy}
                    className="w-full py-3.5 px-5 rounded-2xl bg-forest-900 hover:bg-forest-800 disabled:opacity-60 text-white font-extrabold text-sm shadow-xl shadow-emerald-950/15 flex items-center justify-center gap-2 transition-colors"
                  >
                    {busy ? 'Authenticating...' : 'Sign In to Dashboard'}
                    <ArrowRight className="w-4 h-4 text-amber-400" />
                  </motion.button>
                </form>
              </div>
            ) : (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-forest-900">
                    Join the Direct Sourcing Network
                  </h2>
                  <p className="text-xs sm:text-sm text-emerald-900/65 mt-0.5">
                    Register as a Farmer, Kitchen Buyer, or Cold-Chain Driver across Guntur district.
                  </p>
                </div>

                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  {/* Role Selector */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-forest-900 block">Select Account Role</label>
                    <div className="grid grid-cols-3 gap-2">
                      {REGISTER_ROLES.map(({ role, label, desc, Icon }) => {
                        const active = regRole === role;
                        return (
                          <button
                            type="button"
                            key={role}
                            onClick={() => setRegRole(role)}
                            className={`p-3 rounded-2xl border text-left transition-all ${
                              active
                                ? 'bg-emerald-50 border-forest-900 ring-2 ring-forest-900/20 shadow-sm'
                                : 'bg-cream border-emerald-900/15 hover:bg-emerald-50/40'
                            }`}
                          >
                            <Icon className={`w-4 h-4 mb-1 ${active ? 'text-forest-900' : 'text-emerald-900/60'}`} />
                            <p className="text-xs font-extrabold text-forest-900">{label}</p>
                            <p className="text-[10px] text-emerald-900/60">{desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-forest-900 block">Full Name</label>
                      <input
                        type="text"
                        required
                        value={regFullName}
                        onChange={(e) => setRegFullName(e.target.value)}
                        placeholder="e.g. Srinivas Rao"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-emerald-900/15 text-sm font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/25"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-forest-900 block">Username</label>
                      <input
                        type="text"
                        required
                        value={regUsername}
                        onChange={(e) => setRegUsername(e.target.value.replace(/\s+/g, '_').toLowerCase())}
                        placeholder="e.g. srinivas_tenali"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-emerald-900/15 text-sm font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/25"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-forest-900 block">Password (min 6 chars)</label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          placeholder="Create password"
                          className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-cream border border-emerald-900/15 text-sm font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/25"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-emerald-900/55 hover:text-forest-900"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-forest-900 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-harvest-600" />
                        Village / Area
                      </label>
                      <input
                        type="text"
                        required
                        value={regVillage}
                        onChange={(e) => setRegVillage(e.target.value)}
                        placeholder="Namburu / Mangalagiri / Tenali / Guntur"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-emerald-900/15 text-sm font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/25"
                      />
                      <div className="flex flex-wrap gap-1 pt-1">
                        {REGIONAL_VILLAGES.map((v) => (
                          <button
                            type="button"
                            key={v}
                            onClick={() => setRegVillage(v)}
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                              regVillage === v
                                ? 'bg-forest-900 text-white border-forest-900'
                                : 'bg-white text-emerald-900/70 border-emerald-900/15'
                            }`}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-forest-900 flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-forest-900" />
                        Farm / Kitchen / Fleet Name
                      </label>
                      <input
                        type="text"
                        value={regBusinessName}
                        onChange={(e) => setRegBusinessName(e.target.value)}
                        placeholder="Optional business or farm name"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-emerald-900/15 text-sm font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/25"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-forest-900 flex items-center gap-1">
                        <Smartphone className="w-3.5 h-3.5 text-harvest-600" />
                        UPI ID (for settlements)
                      </label>
                      <input
                        type="text"
                        value={regUpiId}
                        onChange={(e) => setRegUpiId(e.target.value)}
                        placeholder="e.g. name@okicici"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-cream border border-emerald-900/15 text-sm font-semibold text-forest-900 focus:outline-none focus:ring-2 focus:ring-forest-900/25"
                      />
                    </div>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={busy}
                    className="w-full py-3.5 px-5 rounded-2xl bg-harvest-600 hover:bg-harvest-700 disabled:opacity-60 text-white font-extrabold text-sm shadow-xl flex items-center justify-center gap-2 transition-colors"
                  >
                    {busy ? 'Creating Account...' : 'Create Account & Open Dashboard'}
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>
                </form>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
