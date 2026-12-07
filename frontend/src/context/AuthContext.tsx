'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, getStoredToken, setStoredToken } from '@/lib/api';
import { Lang } from '@/lib/i18n';
import { RegisterPayload, User } from '@/types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  login: (username: string, password: string) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<Lang>('en');

  const refreshSession = useCallback(async (): Promise<User | null> => {
    const existingToken = getStoredToken();
    try {
      const me = await apiFetch<{ user: User }>('/auth/me', {
        tokenOverride: existingToken || undefined,
      });
      if (existingToken) setToken(existingToken);
      setUser(me.user);
      return me.user;
    } catch {
      setStoredToken(null);
      setToken(null);
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const existingToken = getStoredToken();
      if (existingToken) {
        try {
          const me = await apiFetch<{ user: User }>('/auth/me', { tokenOverride: existingToken });
          if (active) {
            setToken(existingToken);
            setUser(me.user);
            setLoading(false);
            return;
          }
        } catch {
          setStoredToken(null);
        }
      } else {
        // Also try cookie-based session via /auth/me
        try {
          const me = await apiFetch<{ user: User }>('/auth/me');
          if (active) {
            setUser(me.user);
            setLoading(false);
            return;
          }
        } catch {
          // Not authenticated
        }
      }
      if (active) setLoading(false);
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await apiFetch<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await apiFetch<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless of network state
    }
    setStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'en' ? 'te' : 'en'));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        lang,
        setLang,
        toggleLang,
        login,
        register,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
