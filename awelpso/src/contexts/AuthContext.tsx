'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import type { UserRole } from '@/lib/rbac';
export type { UserRole };

export interface AppUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  initials: string;
  student_nim?: string | null;
  program_studi?: string | null;
  isDemo?: boolean;
}

interface AuthContextType {
  user: any;
  appUser: AppUser | null;
  session: any;
  loading: boolean;
  setAppUserSession: (user: AppUser) => void;
  signUp: (email: string, password: string, metadata?: any) => Promise<any>;
  signIn: (email: string, password: string, role?: UserRole) => Promise<any>;
  signOut: () => Promise<void>;
  getCurrentUser: () => Promise<any>;
  isEmailVerified: () => boolean;
  getUserProfile: () => Promise<any>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context?.setAppUserSession) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

const STORAGE_KEY = 'awelpso_user';

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (typeof window !== 'undefined') {
        try {
          const stored = localStorage.getItem(STORAGE_KEY);
          if (stored && !cancelled) setAppUser(JSON.parse(stored));
        } catch {
          // abaikan
        }
      }
      try {
        const res = await fetch('/api/db/auth', { cache: 'no-store' });
        if (cancelled) return;
        if (res.ok) {
          const serverUser = await res.json();
          if (serverUser?.id) {
            setAppUser(serverUser);
            if (typeof window !== 'undefined') {
              localStorage.setItem(STORAGE_KEY, JSON.stringify(serverUser));
            }
          }
        } else if (res.status === 401) {
          setAppUser(null);
          if (typeof window !== 'undefined') localStorage.removeItem(STORAGE_KEY);
        }
      } catch {
        // abaikan bila offline
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setAppUserSession = (user: AppUser) => {
    setAppUser(user);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      document.cookie = `awelpso_user=${encodeURIComponent(user.id)}; Max-Age=${60 * 60 * 24 * 7}; Path=/; SameSite=Lax`;
    }
  };

  const signUp = async (email: string, password: string, metadata: any = {}) => {
    const res = await fetch('/api/db/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        full_name: metadata?.fullName || email.split('@')[0],
        role: metadata?.role || 'Dosen Wali',
        password,
      }),
    });
    const json = await res.json();
    if (!res.ok || json.error) throw new Error(json.error || 'Registrasi gagal');
    return json;
  };

  const signIn = async (email: string, password: string, role?: UserRole) => {
    const res = await fetch('/api/db/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, role }),
    });
    const json = await res.json();
    if (!res.ok || json.error) throw new Error(json.error || 'Login gagal');
    setAppUserSession({
      id: json.id,
      email: json.email,
      name: json.name,
      role: json.role,
      initials: json.initials,
      student_nim: json.student_nim || null,
      program_studi: json.program_studi || null,
      isDemo: false,
    });
    return json;
  };

  const signOut = async () => {
    try {
      await fetch('/api/db/auth', { method: 'DELETE' });
    } catch {
      // abaikan — tetap bersihkan sesi lokal
    }
    setAppUser(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
      sessionStorage.clear();
      document.cookie = 'awelpso_user=; Max-Age=0; Path=/; SameSite=Lax';
    }
    window.location.href = '/login';
  };

  const getCurrentUser = async () => appUser;

  const isEmailVerified = () => true;

  const getUserProfile = async () => appUser;

  const value = {
    user: appUser,
    appUser,
    session: appUser ? { user: appUser } : null,
    loading,
    setAppUserSession,
    signUp,
    signIn,
    signOut,
    getCurrentUser,
    isEmailVerified,
    getUserProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
