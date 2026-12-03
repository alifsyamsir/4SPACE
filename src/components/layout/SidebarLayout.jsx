'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import StatusBadge from '@/components/ui/StatusBadge';
import { formatDateID, getTodayDateString } from '@/lib/format';
import {
  IconBed,
  IconBuilding,
  IconCalendarCheck,
  IconChartBar,
  IconCreditCard,
  IconDashboard,
  IconLayers,
  IconLogout,
  IconMenu,
  IconSearchCalendar,
  IconShieldUser,
  IconUsers,
  IconX,
} from '@/components/icons';

const NAV_GROUPS = [
  {
    id: 'utama',
    label: 'Utama',
    items: [
      { label: 'Dashboard', href: '/dashboard', icon: IconDashboard },
    ],
  },
  {
    id: 'operasional',
    label: 'Operasional',
    items: [
      { label: 'Reservasi', href: '/reservasi', icon: IconCalendarCheck },
      { label: 'Cek Ketersediaan', href: '/ketersediaan', icon: IconSearchCalendar },
      { label: 'Pembayaran', href: '/pembayaran', icon: IconCreditCard },
      { label: 'Data Tamu', href: '/tamu', icon: IconUsers },
    ],
  },
  {
    id: 'inventaris',
    label: 'Inventaris',
    items: [
      { label: 'Daftar Kamar', href: '/kamar', icon: IconBed },
      { label: 'Tipe Kamar', href: '/tipe-kamar', icon: IconLayers },
    ],
  },
  {
    id: 'manajemen',
    label: 'Manajemen',
    roles: ['admin'],
    items: [
      { label: 'Laporan', href: '/laporan', icon: IconChartBar, roles: ['admin'] },
      { label: 'Pengguna', href: '/pengguna', icon: IconShieldUser, roles: ['admin'] },
    ],
  },
];

function isRouteActive(pathname, href) {
  if (href === '/dashboard') return pathname === '/dashboard';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getHeaderTitle(pathname) {
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (isRouteActive(pathname, item.href)) return item.label;
    }
  }
  return '4SPACE Operasional';
}

export default function SidebarLayout({ children }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const userRole = user?.role;
  const visibleGroups = NAV_GROUPS.filter(
    (group) => !group.roles || (userRole && group.roles.includes(userRole))
  ).map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => !item.roles || (userRole && item.roles.includes(userRole))
    ),
  }));

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const todayFormatted = formatDateID(getTodayDateString(), {
    shortMonth: false,
    withWeekday: true,
  });

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-300">
      {/* Brand */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800 px-5">
        <Link
          href="/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm">
            <IconBuilding className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-bold tracking-tight text-white">4SPACE</span>
            <span className="block text-[11px] font-medium text-slate-400">Hospitality SaaS</span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup menu navigasi"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <IconX className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Menu Utama">
        {visibleGroups.map((group) => (
          <div key={group.id}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                        active
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <Icon className="h-5 w-5 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer User Info & Logout */}
      <div className="shrink-0 border-t border-slate-800 p-4">
        <div className="mb-3 flex items-center justify-between gap-2 rounded-lg bg-slate-800/70 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">
              {user?.full_name || 'Petugas'}
            </p>
            <p className="truncate font-mono text-xs text-slate-400">
              @{user?.username || '-'}
            </p>
          </div>
          {user?.role && <StatusBadge type="role" value={user.role} />}
        </div>
        <button
          type="button"
          disabled={isLoggingOut}
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/40 px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-rose-600/90 hover:border-rose-600 hover:text-white disabled:opacity-50"
        >
          <IconLogout className="h-4 w-4" />
          <span>{isLoggingOut ? 'Keluar...' : 'Keluar'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden w-64 shrink-0 lg:fixed lg:inset-y-0 lg:left-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] shrink-0 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Top Header (64px) */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 lg:hidden"
            >
              <IconMenu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-sm font-semibold text-slate-800">{getHeaderTitle(pathname)}</p>
              <p className="hidden text-xs text-slate-500 sm:block">{todayFormatted}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-sm font-medium text-slate-700">
                {user?.full_name || 'Petugas'}
              </span>
              {user?.role && <StatusBadge type="role" value={user.role} />}
            </div>
            <button
              type="button"
              disabled={isLoggingOut}
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 lg:hidden"
            >
              <IconLogout className="h-4 w-4" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        {/* Main Content Container */}
        <main className="flex-1 bg-slate-50">
          <div className="mx-auto w-full max-w-7xl p-4 sm:p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
