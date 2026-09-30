'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

// Jalur yang boleh diakses tiap role (selain /login).
// Server (/api/db/*) menegakkan lagi via cookie sesi — ini lapis UX.
const ROLE_PATHS: Record<string, string[]> = {
  Admin: ['/', '/student-management', '/datasheet', '/student-prediction-form', '/prediction-history', '/prediction-result', '/student-detail', '/model-management', '/user-management', '/reference-data', '/audit-log'],
  'Program Studi': ['/', '/student-management', '/datasheet', '/student-prediction-form', '/prediction-history', '/prediction-result', '/student-detail', '/reference-data'],
  'Dosen Wali': ['/', '/student-management', '/datasheet', '/student-prediction-form', '/prediction-history', '/prediction-result', '/student-detail', '/reference-data'],
  Mahasiswa: ['/student-detail', '/prediction-result'],
};

function allowed(role: string, pathname: string): boolean {
  const list = ROLE_PATHS[role] || [];
  return list.some(p => (p === '/' ? pathname === '/' : pathname === p || pathname.startsWith(p + '/')));
}

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const { appUser, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!appUser) {
      router.replace('/login');
      return;
    }
    // Mahasiswa langsung ke profil sendiri
    if (appUser.role === 'Mahasiswa') {
      if (pathname === '/') {
        const dest = appUser.student_nim
          ? `/student-detail?id=${encodeURIComponent(appUser.student_nim)}`
          : '/login';
        router.replace(dest);
        return;
      }
      if (!allowed('Mahasiswa', pathname)) {
        const dest = appUser.student_nim
          ? `/student-detail?id=${encodeURIComponent(appUser.student_nim)}`
          : '/login';
        router.replace(dest);
      }
      return;
    }
    if (!allowed(appUser.role, pathname)) {
      router.replace('/');
    }
  }, [loading, appUser, pathname, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Memeriksa sesi…</p>
        </div>
      </div>
    );
  }

  if (!appUser) return null;
  if (appUser.role === 'Mahasiswa' && !allowed('Mahasiswa', pathname)) return null;
  if (appUser.role !== 'Mahasiswa' && !allowed(appUser.role, pathname)) return null;
  return <>{children}</>;
}
