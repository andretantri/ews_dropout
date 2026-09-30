'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from '@/components/ui/AppIcon';
import { useAuth } from '@/contexts/AuthContext';

interface TopbarProps {
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileSidebar: () => void;
}

const breadcrumbMap: Record<string, string> = {
  '/': 'Dashboard',
  '/student-management': 'Data Mahasiswa',
  '/datasheet': 'Datasheet',
  '/student-prediction-form': 'Prediksi Baru',
  '/prediction-history': 'History Prediksi',
  '/prediction-result': 'Hasil Prediksi',
  '/student-detail': 'Detail Mahasiswa',
  '/model-management': 'Model AWEL-PSO',
  '/user-management': 'Manajemen User',
  '/reference-data': 'Referensi Data',
  '/audit-log': 'Audit Log',
};

export default function Topbar({ onToggleSidebar, onOpenMobileSidebar }: TopbarProps) {
  const pathname = usePathname();
  const pageTitle = breadcrumbMap[pathname] || 'AWEL-PSO';

  return (
    <header
      className="flex items-center justify-between px-4 lg:px-6 bg-card border-b border-border flex-shrink-0"
      style={{ height: 'var(--topbar-height)' }}
    >
      {/* Left */}
      <div className="flex items-center gap-3">
        {/* Mobile hamburger */}
        <button
          onClick={onOpenMobileSidebar}
          className="lg:hidden p-2 rounded-lg hover:bg-muted/60 transition-colors"
          aria-label="Buka menu"
        >
          <Icon name="Bars3Icon" size={20} className="text-muted-foreground" />
        </button>

        {/* Desktop collapse */}
        <button
          onClick={onToggleSidebar}
          className="hidden lg:flex p-2 rounded-lg hover:bg-muted/60 transition-colors"
          aria-label="Toggle sidebar"
        >
          <Icon name="Bars3Icon" size={20} className="text-muted-foreground" />
        </button>

        {/* Breadcrumb */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground hidden sm:block">AWEL-PSO</span>
          <Icon name="ChevronRightIcon" size={14} className="text-muted-foreground hidden sm:block" />
          <span className="text-sm font-600 text-foreground">{pageTitle}</span>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        {/* Model status */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-risk-low border border-risk-low rounded-full">
          <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: 'var(--risk-low)' }} />
          <span className="text-xs font-500 text-risk-low">Model Online</span>
        </div>

        {/* New prediction */}
        <Link
          href="/student-prediction-form"
          className="hidden sm:flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-600 hover:bg-primary/90 transition-all duration-150 active:scale-95"
        >
          <Icon name="PlusIcon" size={16} className="text-primary-foreground" />
          Prediksi Baru
        </Link>

        {/* Notifications */}
        <NotificationBell />

        {/* User Dropdown */}
        <UserMenu />
      </div>
    </header>
  );
}

function NotificationBell() {
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<any[] | null>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const load = async () => {
    if (items !== null) return;
    try {
      const res = await fetch('/api/db/students');
      const json = await res.json().catch(() => []);
      const list = (Array.isArray(json) ? json : []).filter(
        (s: any) => s.risk_level === 'High Risk' && s.intervention_status === 'Belum Dilakukan'
      );
      setItems(list.slice(0, 5));
    } catch {
      setItems([]);
    }
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => { setOpen(o => !o); load(); }}
        className="relative p-2 rounded-lg hover:bg-muted/60 transition-colors"
        aria-label="Notifikasi"
      >
        <Icon name="BellIcon" size={20} className="text-muted-foreground" />
        {items !== null && items.length > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-0.5 rounded-full bg-accent text-accent-foreground text-[10px] font-700 flex items-center justify-center">
            {items.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-xl bg-card border border-border shadow-xl py-2 z-50 animate-scale-up">
          <p className="px-4 py-2 text-xs font-700 text-foreground border-b border-border">
            Perlu Perhatian ({items === null ? '…' : items.length} High Risk belum intervensi)
          </p>
          <div className="max-h-72 overflow-y-auto">
            {items === null && <p className="px-4 py-3 text-xs text-muted-foreground">Memuat…</p>}
            {items !== null && items.length === 0 && (
              <p className="px-4 py-3 text-xs text-muted-foreground">Tidak ada peringatan saat ini.</p>
            )}
            {(items || []).map(s => (
              <Link
                key={`notif-${s.id}`}
                href={`/student-detail?id=${s.id}`}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-muted/60 transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-accent flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-600 text-foreground truncate">{s.nama}</p>
                  <p className="text-[11px] text-muted-foreground font-mono">{s.nim} · {Number(s.probability).toFixed(1)}%</p>
                </div>
              </Link>
            ))}
          </div>
          <Link
            href="/student-management"
            onClick={() => setOpen(false)}
            className="block px-4 py-2 text-xs font-600 text-primary hover:underline border-t border-border"
          >
            Lihat semua mahasiswa →
          </Link>
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { appUser, signOut } = useAuth();
  const [open, setOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const user = appUser || {
    name: '—',
    role: '—',
    email: '—',
    initials: '—',
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-muted/60 transition-colors"
        aria-label="User menu"
      >
        <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center">
          <span className="text-xs font-700 text-primary-foreground">{user.initials}</span>
        </div>
        <div className="hidden md:flex flex-col text-left">
          <span className="text-xs font-600 text-foreground leading-tight">{user.name.split(' ')[0]}</span>
          <span className="text-[10px] text-muted-foreground leading-tight">{user.role}</span>
        </div>
        <Icon name="ChevronDownIcon" size={14} className="text-muted-foreground hidden sm:block" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-56 rounded-xl bg-card border border-border shadow-xl py-2 z-50 animate-scale-up">
          <div className="px-4 py-2 border-b border-border">
            <p className="text-sm font-700 text-foreground truncate">{user.name}</p>
            <p className="text-xs text-muted-foreground truncate">{user.email}</p>
            <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-700 bg-primary/10 text-primary border border-primary/20">
              Role: {user.role}
            </span>
          </div>

          <div className="py-1">
            <Link
              href="/model-management"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2 text-xs font-500 text-foreground hover:bg-muted/60 transition-colors"
            >
              <Icon name="CpuChipIcon" size={16} className="text-muted-foreground" />
              Model & Parameter ML
            </Link>
            <Link
              href="/student-management"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2 text-xs font-500 text-foreground hover:bg-muted/60 transition-colors"
            >
              <Icon name="UsersIcon" size={16} className="text-muted-foreground" />
              Kelola Mahasiswa
            </Link>
          </div>

          <div className="border-t border-border pt-1">
            <button
              onClick={() => {
                setOpen(false);
                signOut();
              }}
              className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-600 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors text-left"
            >
              <Icon name="ArrowRightStartOnRectangleIcon" size={16} className="text-rose-500" />
              Keluar (Logout)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}