'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { canAccessPath } from '@/lib/rbac';

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const { appUser, loading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    if (!appUser) {
      router.replace('/login');
      return;
    }
    if (appUser.role === 'Mahasiswa') {
      if (!appUser.student_nim) return;
      if (pathname === '/' || !canAccessPath('Mahasiswa', pathname)) {
        router.replace(`/student-detail?id=${encodeURIComponent(appUser.student_nim)}`);
      }
      return;
    }
    if (!canAccessPath(appUser.role, pathname)) {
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

  if (appUser.role === 'Mahasiswa' && !appUser.student_nim) {
    return (
      <div className="flex items-center justify-center h-screen p-6">
        <div className="max-w-md w-full bg-card border border-border rounded-xl p-6 text-center space-y-4">
          <h2 className="text-lg font-700 text-foreground">Akun Belum Ditautkan ke NIM</h2>
          <p className="text-sm text-muted-foreground">
            Akun mahasiswa Anda ({appUser.email}) belum terhubung ke NIM mahasiswa. Silakan hubungi Admin untuk menautkan NIM Anda.
          </p>
          <button
            onClick={() => signOut()}
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  if (!canAccessPath(appUser.role, pathname)) return null;
  return <>{children}</>;
}
