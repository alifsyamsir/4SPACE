'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import BrandLogo from '@/components/ui/BrandLogo';
import StatusBadge from '@/components/ui/StatusBadge';
import { formatDateID, getTodayDateString } from '@/lib/format';
import {
  IconBed,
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
      { label: 'Beranda', href: '/dashboard', icon: IconDashboard },
    ],
  },
  {
    id: 'operasional',
    label: 'Front Desk',
    items: [
      { label: 'Reservasi', href: '/reservasi', icon: IconCalendarCheck },
      { label: 'Ketersediaan', href: '/ketersediaan', icon: IconSearchCalendar },
      { label: 'Pembayaran', href: '/pembayaran', icon: IconCreditCard },
      { label: 'Tamu', href: '/tamu', icon: IconUsers },
    ],
  },
  {
    id: 'inventaris',
    label: 'Akomodasi',
    items: [
      { label: 'Kamar', href: '/kamar', icon: IconBed },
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
  return '4SPACE';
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

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const todayFormatted = formatDateID(getTodayDateString(), {
    shortMonth: false,
    withWeekday: true,
  });

  const sidebarContent = (
    <div className="sidebar-shell flex h-full min-h-0 flex-col border-r border-[#C4A46A]/25 bg-[#F2EEE4] text-[#1C2622]">
      {/* Brand */}
      <div className="sidebar-brand flex shrink-0 items-center justify-between border-b border-[#C4A46A]/22">
        <Link
          href="/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center rounded-sm transition-opacity duration-200 hover:opacity-80 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B5140]"
        >
          <BrandLogo size="sm" />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup menu navigasi"
          className="cursor-pointer rounded-lg p-1.5 text-[#52615B] transition hover:bg-[#1B5140]/8 hover:text-[#1B5140] lg:hidden"
        >
          <IconX className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation (non-scrollable, height-adaptive flex layout) */}
      <nav
        className="sidebar-nav flex min-h-0 flex-1 flex-col"
        aria-label="Menu Utama"
      >
        {visibleGroups.map((group) => (
          <div key={group.id}>
            <p className="sidebar-group-title font-semibold uppercase tracking-[0.14em] text-[#52615B]/80">
              {group.label}
            </p>
            <ul className="sidebar-list">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={`sidebar-link group/nav relative flex items-center rounded-lg font-medium transition-[background-color,color,box-shadow] duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140] ${
                        active
                          ? 'bg-[#1B5140] text-[#F2EEE4] shadow-[0_8px_18px_-12px_rgba(27,81,64,0.55)]'
                          : 'text-[#1C2622]/85 hover:bg-[#E6DFCE]/75 hover:text-[#1B5140]'
                      }`}
                    >
                      {!active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0.5 top-1.5 bottom-1.5 w-[2.5px] origin-center scale-y-0 rounded-full bg-[#1B5140] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/nav:scale-y-100"
                        />
                      )}
                      <Icon
                        className={`sidebar-icon shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          active
                            ? 'text-[#DFC896]'
                            : 'text-[#52615B] group-hover/nav:translate-x-0.5 group-hover/nav:text-[#1B5140]'
                        }`}
                      />
                      <span className="truncate transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/nav:translate-x-0.5">
                        {item.label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer User Info & Logout */}
      <div className="sidebar-footer shrink-0 border-t border-[#C4A46A]/22">
        <div className="sidebar-profile flex items-center justify-between gap-2 rounded-lg border border-[#C4A46A]/25 bg-[#E9E3D3]/65">
          <div className="sidebar-profile-text min-w-0">
            <p className="sidebar-profile-name truncate font-semibold text-[#1B5140]">
              {user?.full_name || 'Petugas'}
            </p>
            <p className="sidebar-profile-user shrink-0 truncate font-mono text-[#52615B]">
              @{user?.username || '-'}
            </p>
          </div>
          {user?.role && <StatusBadge type="role" value={user.role} />}
        </div>
        <button
          type="button"
          disabled={isLoggingOut}
          onClick={handleLogout}
          className="btn-4space-secondary sidebar-logout group/logout w-full rounded-lg text-[#1C2622] hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800"
        >
          <IconLogout className="h-4 w-4 shrink-0 transition-transform duration-200 motion-safe:group-hover/logout:translate-x-0.5" />
          <span>{isLoggingOut ? 'Keluar...' : 'Keluar'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8F5EE] text-[#1C2622]">
      {/* Desktop Sidebar (256px, Fixed, Non-Scrollable) */}
      <aside className="hidden h-dvh w-64 shrink-0 overflow-clip lg:fixed lg:inset-y-0 lg:left-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#14201C]/45 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-dvh w-64 max-w-[82vw] shrink-0 flex-col overflow-clip shadow-[0_24px_48px_-16px_rgba(20,32,28,0.45)]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Top Header (64px) */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-[#C4A46A]/22 bg-[#FCFBF8]/92 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="btn-4space-secondary rounded-lg p-2 lg:hidden"
            >
              <IconMenu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-sm font-semibold text-[#1B5140]">{getHeaderTitle(pathname)}</p>
              <p className="hidden text-xs text-[#52615B] sm:block">{todayFormatted}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-sm font-medium text-[#1C2622] sm:inline">
              {user?.full_name || 'Petugas'}
            </span>
            {user?.role && <StatusBadge type="role" value={user.role} />}
          </div>
        </header>

        {/* Main Content Container */}
        <main className="flex-1 bg-[#F8F5EE]">
          <div className="mx-auto w-full max-w-7xl p-4 sm:p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
