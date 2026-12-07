'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert, Sprout } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types';

interface AuthGuardProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function AuthGuard({ allowedRoles, children }: AuthGuardProps) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (!allowedRoles.includes(user.role)) {
      router.replace(`/dashboard/${user.role}`);
    }
  }, [loading, user, allowedRoles, router]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 px-4">
        <div className="w-12 h-12 rounded-2xl bg-forest-900 text-white flex items-center justify-center shadow-lg animate-pulse">
          <Sprout className="w-6 h-6 text-emerald-300" />
        </div>
        <p className="text-sm font-bold text-forest-900">Verifying RythuKitchen session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 px-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-harvest-700 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <p className="text-sm font-bold text-forest-900">Redirecting to login...</p>
      </div>
    );
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 px-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 text-harvest-700 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <p className="text-sm font-bold text-forest-900">
          Redirecting to your {user.role} dashboard...
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
