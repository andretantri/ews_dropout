'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export type UserRole = 'Admin' | 'Dosen Wali' | 'Program Studi' | 'Mahasiswa';

export interface AppUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  initials: string;
  student_nim?: string | null;
  isDemo?: boolean;
}

interface AuthContextType {
  user: any;
  appUser: AppUser | null;
  session: any;
  loading: boolean;
  setAppUserSession: (user: AppUser) => void;
  signUp: (email: string, password: string, metadata?: any) => Promise<any>;
  signIn: (email: string, password: string) => Promise<any>;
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
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) setAppUser(JSON.parse(stored));
      } catch {
        // abaikan
      }
    }
    setLoading(false);
  }, []);

  const setAppUserSession = (user: AppUser) => {
    setAppUser(user);
    if (typeof window !== 'undefined') {
      // Cookie sesi httpOnly di-set server saat login — di sini cukup localStorage.
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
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

  const signIn = async (email: string, password: string) => {
    const res = await fetch('/api/db/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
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
    }
    router.push('/login');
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
