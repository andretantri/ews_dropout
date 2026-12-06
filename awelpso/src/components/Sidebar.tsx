'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AppLogo from '@/components/ui/AppLogo';
import Icon from '@/components/ui/AppIcon';
import { useAuth } from '@/contexts/AuthContext';
import { canAccessPath, type UserRole } from '@/lib/rbac';

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

const navGroups = [
  {
    label: 'Utama',
    roles: ['Admin', 'Dosen Wali', 'Program Studi', 'Mahasiswa'],
    items: [
      { href: '/', label: 'Dashboard', icon: 'HomeIcon', badge: null, roles: ['Admin', 'Dosen Wali', 'Program Studi'] },
      { href: '/student-management', label: 'Data Mahasiswa', icon: 'UsersIcon', badge: null, roles: ['Admin', 'Dosen Wali', 'Program Studi'] },
      { href: '/datasheet', label: 'Datasheet', icon: 'CircleStackIcon', badge: null, roles: ['Admin', 'Dosen Wali', 'Program Studi'] },
    ],
  },
  {
    label: 'Prediksi',
    roles: ['Admin', 'Dosen Wali', 'Program Studi', 'Mahasiswa'],
    items: [
      { href: '/student-prediction-form', label: 'Prediksi Baru', icon: 'ChartBarIcon', badge: null, roles: ['Admin', 'Dosen Wali', 'Program Studi'] },
      { href: '/prediction-history', label: 'History Prediksi', icon: 'ClockIcon', badge: null, roles: ['Admin', 'Dosen Wali', 'Program Studi'] },
      { href: '/my-profile', label: 'Profil Saya', icon: 'IdentificationIcon', badge: null, roles: ['Mahasiswa'] },
    ],
  },
  {
    label: 'Model AI / ML',
    roles: ['Admin'],
    items: [
      { href: '/model-management', label: 'Model AWEL-PSO', icon: 'CpuChipIcon', badge: 'v1.0', roles: ['Admin'] },
    ],
  },
  {
    label: 'Administrasi',
    roles: ['Admin', 'Dosen Wali', 'Program Studi'],
    items: [
      { href: '/user-management', label: 'Manajemen User', icon: 'Cog6ToothIcon', badge: null, roles: ['Admin'] },
      { href: '/reference-data', label: 'Referensi Data', icon: 'CircleStackIcon', badge: null, roles: ['Admin', 'Dosen Wali', 'Program Studi'] },
      { href: '/audit-log', label: 'Audit Log', icon: 'ShieldCheckIcon', badge: null, roles: ['Admin'] },
    ],
  },
];

export default function Sidebar({ collapsed, mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const { appUser, signOut } = useAuth();

  const currentUser = appUser || {
    name: '—',
    role: '—',
    initials: '—',
  };

  const role = appUser?.role;
  const myProfileHref =
    role === 'Mahasiswa' && appUser?.student_nim
      ? `/student-detail?id=${encodeURIComponent(appUser.student_nim)}`
      : '/student-detail';

  const visibleGroups = role
    ? navGroups
        .filter(g => g.roles.includes(role))
        .map(g => ({
          ...g,
          items: g.items.filter(
            i => i.roles.includes(role) && (i.href === '/my-profile' ? role === 'Mahasiswa' : canAccessPath(role as UserRole, i.href))
          ),
        }))
        .filter(g => g.items.length > 0)
    : [];

  const resolveHref = (href: string) => (href === '/my-profile' ? myProfileHref : href);

  const isActive = (href: string) => {
    const real = resolveHref(href);
    if (real === '/') return pathname === '/';
    if (href === '/my-profile') return pathname.startsWith('/student-detail');
    return pathname.startsWith(real);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={`flex items-center gap-3 px-4 py-4 border-b border-border ${collapsed ? 'justify-center' : ''}`}>
        <AppLogo size={36} />
        {!collapsed && (
          <div className="overflow-hidden">
            <p className="text-sm font-700 text-foreground leading-tight truncate">AWEL-PSO</p>
            <p className="text-xs text-muted-foreground truncate">EWS Dropout</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto scrollbar-thin py-3 px-2">
        {visibleGroups.map((group) => (
          <div key={`group-${group.label}`} className="mb-4">
            {!collapsed && (
              <p className="text-xs font-600 uppercase tracking-wider text-muted-foreground px-3 mb-1">
                {group.label}
              </p>
            )}
            {group.items.map((item) => (
              <Link
                key={`nav-${item.href}`}
                href={resolveHref(item.href)}
                onClick={onMobileClose}
                title={collapsed ? item.label : undefined}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg mb-0.5 transition-all duration-150 group relative
                  ${isActive(item.href)
                    ? 'bg-primary/10 text-primary font-600' :'text-secondary-foreground hover:bg-muted/60 hover:text-foreground font-500'
                  }
                  ${collapsed ? 'justify-center' : ''}
                `}
              >
                <Icon
                  name={item.icon as Parameters<typeof Icon>[0]['name']}
                  size={20}
                  className={isActive(item.href) ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'}
                />
                {!collapsed && (
                  <span className="text-sm flex-1 truncate">{item.label}</span>
                )}
                {!collapsed && item.badge && (
                  <span className="text-xs font-600 bg-accent text-accent-foreground rounded-full px-1.5 py-0.5 min-w-[20px] text-center">
                    {item.badge}
                  </span>
                )}
                {collapsed && item.badge && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-accent rounded-full" />
                )}
              </Link>
            ))}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className={`border-t border-border px-3 py-3 ${collapsed ? 'flex justify-center' : ''}`}>
        {!collapsed ? (
          <div className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/60 transition-colors group">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                <span className="text-xs font-700 text-primary-foreground">{currentUser.initials}</span>
              </div>
              <div className="flex-1 overflow-hidden text-left">
                <p className="text-xs font-700 text-foreground truncate">{currentUser.name}</p>
                <p className="text-[11px] text-muted-foreground truncate">{currentUser.role}</p>
              </div>
            </div>
            <button
              onClick={() => signOut()}
              title="Keluar / Logout"
              className="p-1 rounded-lg text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
            >
              <Icon name="ArrowRightStartOnRectangleIcon" size={16} />
            </button>
          </div>
        ) : (
          <button
            onClick={() => signOut()}
            title={`Keluar (${currentUser.name})`}
            className="w-8 h-8 rounded-full bg-primary flex items-center justify-center cursor-pointer hover:ring-2 hover:ring-rose-500 transition-all"
          >
            <span className="text-xs font-700 text-primary-foreground">{currentUser.initials}</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`
          hidden lg:flex flex-col bg-card border-r border-border h-screen flex-shrink-0
          sidebar-transition overflow-hidden
        `}
        style={{ width: collapsed ? 'var(--sidebar-collapsed)' : 'var(--sidebar-width)' }}
      >
        {sidebarContent}
      </aside>

      {/* Mobile sidebar */}
      <aside
        className={`
          lg:hidden fixed left-0 top-0 h-full z-40 flex flex-col bg-card border-r border-border
          sidebar-transition
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
        style={{ width: 'var(--sidebar-width)' }}
      >
        {sidebarContent}
      </aside>
    </>
  );
}