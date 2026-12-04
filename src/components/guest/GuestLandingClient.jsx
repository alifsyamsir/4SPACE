'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import StatusBadge from '@/components/ui/StatusBadge';
import {
  HotelSpotlightCard,
  RevealOnScroll,
  TactileActionButton,
} from '@/components/guest/HotelSpotlightCard';
import { publicHotelApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import {
  formatDateID,
  formatDateRangeID,
  formatDateTimeID,
  formatRupiah,
  getTodayDateString,
} from '@/lib/format';
import {
  IconBed,
  IconBuilding,
  IconCalendarCheck,
  IconLayers,
  IconMenu,
  IconSearchCalendar,
  IconUsers,
  IconX,
} from '@/components/icons';

const POLL_INTERVAL_MS = 10000;

function addDays(dateStr, delta) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function getRoomTierTheme(name = '') {
  const lower = name.toLowerCase();
  if (lower.includes('family') || lower.includes('suite')) {
    return {
      tierLabel: 'Signature Suite',
      gradient: 'from-amber-500/15 via-emerald-500/10 to-slate-900/5',
      accentText: 'text-amber-700',
      badgeClass: 'bg-amber-50 text-amber-800 ring-amber-600/20',
      barClass: 'bg-amber-500',
      spotlight: 'rgba(245, 158, 11, 0.16)',
      variant: 'warm',
    };
  }
  if (lower.includes('deluxe')) {
    return {
      tierLabel: 'Premier Comfort',
      gradient: 'from-emerald-500/15 via-teal-500/10 to-transparent',
      accentText: 'text-emerald-700',
      badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
      barClass: 'bg-emerald-600',
      spotlight: 'rgba(16, 185, 129, 0.16)',
      variant: 'light',
    };
  }
  if (lower.includes('superior')) {
    return {
      tierLabel: 'Executive Stay',
      gradient: 'from-indigo-500/15 via-slate-500/10 to-transparent',
      accentText: 'text-indigo-700',
      badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
      barClass: 'bg-indigo-600',
      spotlight: 'rgba(99, 102, 241, 0.15)',
      variant: 'light',
    };
  }
  return {
    tierLabel: 'Essential Cozy',
    gradient: 'from-slate-500/10 via-emerald-500/10 to-transparent',
    accentText: 'text-slate-700',
    badgeClass: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    barClass: 'bg-emerald-600',
    spotlight: 'rgba(16, 185, 129, 0.13)',
    variant: 'light',
  };
}

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function IconClock({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function IconMapPin({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function IconPhone({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92Z" />
    </svg>
  );
}

function IconRefresh({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}

function IconArrowRight({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 5l7 7-7 7" />
    </svg>
  );
}

function IconLock({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function IconKeycard({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M3 10h18" />
      <circle cx="8" cy="14.5" r="1.25" />
      <path d="M12 14.5h5" />
    </svg>
  );
}

function FacilityIcon({ index }) {
  const icons = [
    // Wi-Fi
    <svg key="wifi" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12.55a11 11 0 0 1 14.08 0" />
      <path d="M1.42 9a16 16 0 0 1 21.16 0" />
      <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
      <circle cx="12" cy="19.5" r="1" fill="currentColor" />
    </svg>,
    // Concierge 24 Jam
    <svg key="bell" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 18h18" />
      <path d="M5 18a7 7 0 0 1 14 0" />
      <path d="M12 7v4M10 7h4" />
    </svg>,
    // Parkir
    <svg key="shield" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>,
    // AC & Air Panas
    <svg key="spark" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
      <circle cx="12" cy="12" r="3.5" />
    </svg>,
    // Lounge / Kerja
    <svg key="lounge" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M2 20h20M8 16v4m8-4v4" />
    </svg>,
    // Housekeeping
    <svg key="clean" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2l2.4 5.6L20 10l-5.6 2.4L12 18l-2.4-5.6L4 10l5.6-2.4Z" />
    </svg>,
  ];
  return icons[index % icons.length];
}

function OccupancyGauge({ occupied, available, maintenance, total }) {
  const active = occupied + available;
  const pct = active > 0 ? Math.round((occupied / active) * 100) : 0;
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="flex items-center gap-4 rounded-xl border border-slate-700/70 bg-slate-950/60 p-3.5">
      <div className="relative h-20 w-20 shrink-0">
        <svg viewBox="0 0 84 84" className="h-full w-full -rotate-90">
          <circle cx="42" cy="42" r={radius} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="7" />
          <circle
            cx="42"
            cy="42"
            r={radius}
            fill="none"
            stroke="#10B981"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-base font-bold tabular-nums text-white">{pct}%</span>
          <span className="text-[9px] uppercase tracking-wider text-slate-400">Terisi</span>
        </div>
      </div>

      <div className="min-w-0 flex-1 space-y-1.5 text-xs">
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Siap Huni
          </span>
          <span className="font-semibold tabular-nums text-white">{available} unit</span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-blue-400" />
            Terisi Tamu
          </span>
          <span className="font-semibold tabular-nums text-white">{occupied} unit</span>
        </div>
        <div className="flex items-center justify-between text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Perawatan
          </span>
          <span className="tabular-nums">{maintenance} / {total}</span>
        </div>
      </div>
    </div>
  );
}

export default function GuestLandingClient({ initialData, initialError = '' }) {
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();

  const [data, setData] = useState(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pulseUpdated, setPulseUpdated] = useState(false);
  const [loadError, setLoadError] = useState(initialError);
  const [roomViewTab, setRoomViewTab] = useState('available'); // 'available' | 'all'
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Filter ketersediaan read-only untuk pengunjung
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [selectedRoomTypeId, setSelectedRoomTypeId] = useState('');
  const [minCapacity, setMinCapacity] = useState('');
  const [activeParams, setActiveParams] = useState({});
  const [filterError, setFilterError] = useState('');

  const todayStr = data?.today || getTodayDateString();

  const fetchOverview = useCallback(
    async (paramsToUse, { silent = false } = {}) => {
      if (!silent) setIsRefreshing(true);
      try {
        const res = await publicHotelApi.overview(paramsToUse);
        setData(res.data);
        setLoadError('');
        setFilterError('');
        setPulseUpdated(true);
        setTimeout(() => setPulseUpdated(false), 900);
      } catch (err) {
        const parsed = extractFormErrors(err);
        if (Object.keys(parsed.fieldErrors).length > 0) {
          setFilterError(Object.values(parsed.fieldErrors)[0]);
        } else {
          setFilterError(parsed.message);
        }
        if (!data) setLoadError(parsed.message);
      } finally {
        if (!silent) setIsRefreshing(false);
      }
    },
    [data]
  );

  // Polling realtime setiap 10 detik
  useEffect(() => {
    const intervalId = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchOverview(activeParams, { silent: true });
      }
    }, POLL_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [activeParams, fetchOverview]);

  const handleApplyFilter = async (e) => {
    e.preventDefault();
    setFilterError('');

    if ((checkInDate && !checkOutDate) || (!checkInDate && checkOutDate)) {
      setFilterError('Lengkapi tanggal check-in dan check-out untuk mengecek ketersediaan tanggal.');
      return;
    }

    if (checkInDate && checkOutDate && checkOutDate <= checkInDate) {
      setFilterError('Tanggal check-out harus setelah tanggal check-in (minimal 1 malam).');
      return;
    }

    const nextParams = {
      ...(checkInDate && checkOutDate
        ? { check_in_date: checkInDate, check_out_date: checkOutDate }
        : {}),
      ...(selectedRoomTypeId ? { room_type_id: selectedRoomTypeId } : {}),
      ...(minCapacity ? { min_capacity: minCapacity } : {}),
    };

    setActiveParams(nextParams);
    setRoomViewTab('available');
    await fetchOverview(nextParams);
  };

  const handleQuickPreset = async (nights) => {
    const start = todayStr;
    const end = addDays(todayStr, nights);
    setCheckInDate(start);
    setCheckOutDate(end);
    const nextParams = {
      check_in_date: start,
      check_out_date: end,
      ...(selectedRoomTypeId ? { room_type_id: selectedRoomTypeId } : {}),
      ...(minCapacity ? { min_capacity: minCapacity } : {}),
    };
    setActiveParams(nextParams);
    setRoomViewTab('available');
    await fetchOverview(nextParams);
  };

  const handleInspectRoomType = async (roomTypeId) => {
    const idStr = String(roomTypeId);
    setSelectedRoomTypeId(idStr);
    const nextParams = {
      ...(checkInDate && checkOutDate
        ? { check_in_date: checkInDate, check_out_date: checkOutDate }
        : {}),
      room_type_id: idStr,
      ...(minCapacity ? { min_capacity: minCapacity } : {}),
    };
    setActiveParams(nextParams);
    setRoomViewTab('available');
    await fetchOverview(nextParams);
    if (typeof document !== 'undefined') {
      document.getElementById('kamar-tersedia')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleResetFilter = async () => {
    setCheckInDate('');
    setCheckOutDate('');
    setSelectedRoomTypeId('');
    setMinCapacity('');
    setFilterError('');
    setActiveParams({});
    await fetchOverview({});
  };

  // Ketika pengunjung guest ingin melakukan reservasi -> langsung diarahkan ke laman login
  // Jika sudah login sebagai tamu -> ke /portal-tamu?tab=booking; jika staf -> ke /reservasi/baru
  const handleReservationClick = () => {
    if (isAuthenticated) {
      if (user?.role === 'tamu') {
        router.push('/portal-tamu?tab=booking');
      } else {
        router.push('/reservasi/baru');
      }
      return;
    }
    router.push('/login?redirect=/reservasi/baru');
  };

  const hotelInfo = data?.hotel_info;
  const stats = data?.stats;
  const roomTypes = useMemo(() => data?.room_types || [], [data?.room_types]);
  const availableRooms = useMemo(() => data?.available_rooms || [], [data?.available_rooms]);
  const allRooms = useMemo(() => data?.all_rooms || [], [data?.all_rooms]);
  const currentGuests = useMemo(() => data?.current_guests || [], [data?.current_guests]);
  const isDateFiltered = data?.filter?.mode === 'date_range';
  const nightsCount = data?.filter?.nights;

  const filteredAllRooms = useMemo(() => {
    return allRooms.filter((room) => {
      if (selectedRoomTypeId && String(room.room_type_id) !== String(selectedRoomTypeId)) {
        return false;
      }
      if (minCapacity && Number(room.capacity) < Number(minCapacity)) {
        return false;
      }
      return true;
    });
  }, [allRooms, selectedRoomTypeId, minCapacity]);

  const reservationHref = isAuthenticated
    ? user?.role === 'tamu'
      ? '/portal-tamu?tab=booking'
      : '/reservasi/baru'
    : '/login?redirect=/reservasi/baru';
  const accountPortalHref = user?.role === 'tamu' ? '/portal-tamu' : '/dashboard';
  const accountPortalLabel = user?.role === 'tamu' ? 'Portal Tamu' : 'Dashboard';

  const navLinks = [
    { href: '#tentang-hotel', label: 'Tentang Hotel' },
    { href: '#tipe-kamar', label: 'Tipe Kamar' },
    { href: '#kamar-tersedia', label: 'Kamar Tersedia' },
    { href: '#tamu-saat-ini', label: 'Tamu Aktif' },
  ];

  return (
    <div className="min-h-screen bg-[#F7F6F2] pb-20 text-slate-800 md:pb-0">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 shadow-sm ring-1 ring-slate-800">
              <IconBuilding className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  4SPACE
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {isAuthenticated ? `${user?.role}` : 'Guest · Read-Only'}
                </span>
              </div>
              <p className="hidden text-xs text-slate-500 sm:block">
                Boutique Hotel &amp; Homestay · Live Availability
              </p>
            </div>
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-stone-100 hover:text-slate-900"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <Link
                  href={accountPortalHref}
                  className="tactile-press hidden rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
                >
                  {accountPortalLabel}
                </Link>
                <TactileActionButton
                  onClick={handleReservationClick}
                  className="px-3.5 py-2 text-xs sm:px-4 sm:text-sm"
                >
                  <span>{user?.role === 'tamu' ? 'Booking Kamar' : 'Buat Reservasi'}</span>
                  <IconArrowRight className="h-4 w-4" />
                </TactileActionButton>
              </>
            ) : (
              <>
                <Link
                  href="/register"
                  className="tactile-press hidden rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-stone-100 lg:inline-flex"
                >
                  Daftar Tamu
                </Link>
                <Link
                  href="/login"
                  className="tactile-press hidden rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
                >
                  Login
                </Link>
                <TactileActionButton
                  onClick={handleReservationClick}
                  className="px-3.5 py-2 text-xs sm:px-4 sm:text-sm"
                >
                  <span>Reservasi</span>
                  <IconArrowRight className="h-4 w-4" />
                </TactileActionButton>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Menu navigasi"
              className="tactile-press inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 md:hidden"
            >
              {mobileMenuOpen ? <IconX className="h-5 w-5" /> : <IconMenu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-stone-200 bg-white px-4 py-3 md:hidden">
            <nav className="grid gap-1">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-stone-100"
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-2 flex gap-2 border-t border-stone-100 pt-3">
                <Link
                  href={isAuthenticated ? accountPortalHref : '/login'}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-center text-sm font-medium text-slate-700"
                >
                  {isAuthenticated ? accountPortalLabel : 'Login'}
                </Link>
                {!isAuthenticated && (
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 rounded-xl border border-slate-300 bg-stone-50 px-3 py-2 text-center text-sm font-medium text-slate-700"
                  >
                    Daftar
                  </Link>
                )}
                <Link
                  href={reservationHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 rounded-xl bg-emerald-600 px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  Reservasi
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl space-y-14 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {loadError && !data ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
            <h2 className="text-base font-semibold text-rose-800">Gagal Memuat Data Hotel</h2>
            <p className="mt-1 text-sm text-rose-700">{loadError}</p>
            <TactileActionButton
              onClick={() => fetchOverview(activeParams)}
              className="mt-4 px-4 py-2 text-sm"
            >
              Coba Lagi
            </TactileActionButton>
          </div>
        ) : null}

        {/* Hero Boutique Hotel & Concierge Live Card */}
        <section
          id="tentang-hotel"
          className="relative overflow-hidden rounded-3xl bg-slate-950 p-5 text-white shadow-xl sm:p-8 lg:p-11"
        >
          {/* Ambient Lighting & Architectural Line Motif */}
          <div
            aria-hidden="true"
            className="animate-hotel-float pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="animate-hotel-float-reverse pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-amber-400/15 blur-3xl"
          />
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.06]"
          >
            <defs>
              <pattern id="hotel-grid" width="44" height="44" patternUnits="userSpaceOnUse">
                <path d="M 44 0 L 0 0 0 44" fill="none" stroke="white" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hotel-grid)" />
          </svg>

          <div className="relative z-10 grid items-stretch gap-8 lg:grid-cols-12">
            {/* Kolom Kiri: Editorial Story & Info Hotel */}
            <div className="animate-hotel-fade-up flex flex-col justify-between space-y-6 lg:col-span-7">
              <div>
                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-300">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  <span>Portal Pengunjung (Guest) · Akses Hanya Baca</span>
                </div>

                <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.14]">
                  {hotelInfo?.name || '4SPACE Hotel & Homestay'}
                </h1>
                <p className="mt-2.5 text-base font-medium text-amber-200/95 sm:text-lg">
                  {hotelInfo?.tagline}
                </p>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-[15px]">
                  {hotelInfo?.description}
                </p>
              </div>

              {/* Info Strip Operasional */}
              <div className="grid gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm sm:grid-cols-3">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                    <IconMapPin className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Alamat Properti
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-slate-100">
                      {hotelInfo?.address}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-300">
                    <IconClock className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Waktu Check-in / Out
                    </p>
                    <p className="mt-0.5 text-xs text-slate-100">
                      Check-in: <span className="font-semibold">{hotelInfo?.check_in_time}</span>
                    </p>
                    <p className="text-xs text-slate-300">
                      Check-out: <span className="font-semibold">{hotelInfo?.check_out_time}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                    <IconPhone className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Front Desk 24 Jam
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-slate-100">{hotelInfo?.phone}</p>
                    <p className="truncate text-xs text-slate-300">{hotelInfo?.whatsapp}</p>
                  </div>
                </div>
              </div>

              {/* Tactile Actions */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <TactileActionButton
                  onClick={handleReservationClick}
                  variant="primary"
                  className="w-full px-5 py-3 text-sm sm:w-auto"
                >
                  <IconCalendarCheck className="h-4 w-4" />
                  <span>{isAuthenticated ? 'Buat Reservasi Baru' : 'Reservasi Kamar (Login)'}</span>
                </TactileActionButton>

                <a
                  href="#kamar-tersedia"
                  className="tactile-press inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3 text-sm font-medium text-slate-200 hover:border-slate-500 hover:bg-slate-800 sm:flex-initial"
                >
                  <IconSearchCalendar className="h-4 w-4 text-emerald-400" />
                  <span>Cek Kamar</span>
                </a>

                <a
                  href="#tamu-saat-ini"
                  className="tactile-press inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3 text-sm font-medium text-slate-200 hover:border-slate-500 hover:bg-slate-800 sm:flex-initial"
                >
                  <IconUsers className="h-4 w-4 text-amber-300" />
                  <span>Tamu Aktif</span>
                </a>
              </div>
            </div>

            {/* Kolom Kanan: Kartu Interaktif Spotlight Live Concierge */}
            <div className="animate-hotel-fade-up lg:col-span-5" style={{ animationDelay: '120ms' }}>
              <HotelSpotlightCard variant="dark" interactive={false} className="h-full p-5 sm:p-6">
                <div className="flex h-full flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                          Concierge Realtime Board
                        </p>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {formatDateID(todayStr, { shortMonth: false, withWeekday: true })}
                      </p>
                    </div>

                    <TactileActionButton
                      variant="darkGhost"
                      onClick={() => fetchOverview(activeParams)}
                      disabled={isRefreshing}
                      className="px-3 py-1.5 text-xs"
                    >
                      <IconRefresh className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                      <span>{isRefreshing ? 'Memuat...' : 'Segarkan'}</span>
                    </TactileActionButton>
                  </div>

                  {/* Occupancy Gauge */}
                  <OccupancyGauge
                    occupied={stats?.occupied_now ?? 0}
                    available={stats?.available_now ?? 0}
                    maintenance={stats?.maintenance_now ?? 0}
                    total={stats?.total_rooms ?? 0}
                  />

                  {/* Grid Angka Live */}
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className={`rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 transition-colors duration-500 ${
                        pulseUpdated ? 'ring-2 ring-emerald-400/50' : ''
                      }`}
                    >
                      <p className="text-xs font-medium text-emerald-200">Kamar Tersedia</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums text-white sm:text-3xl">
                        {stats?.available_now ?? 0}
                      </p>
                      <p className="mt-0.5 text-[11px] text-emerald-300/90">siap ditempati sekarang</p>
                    </div>

                    <div
                      className={`rounded-xl border border-blue-500/25 bg-blue-500/10 p-3.5 transition-colors duration-500 ${
                        pulseUpdated ? 'ring-2 ring-blue-400/50' : ''
                      }`}
                    >
                      <p className="text-xs font-medium text-blue-200">Tamu Menginap</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums text-white sm:text-3xl">
                        {stats?.active_stays_count ?? 0}
                      </p>
                      <p className="mt-0.5 text-[11px] text-blue-300/90">
                        {stats?.active_guests_total ?? 0} total tamu in-house
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-700/70 pt-3 text-[11px] text-slate-400">
                    <span>
                      Jadwal tiba hari ini:{' '}
                      <strong className="text-slate-200">
                        {stats?.upcoming_checkins_today ?? 0} reservasi
                      </strong>
                    </span>
                    <span className="tabular-nums text-slate-300">
                      Sync: {data?.updated_at ? formatDateTimeID(data.updated_at) : '-'}
                    </span>
                  </div>
                </div>
              </HotelSpotlightCard>
            </div>
          </div>
        </section>

        {/* Fasilitas & Pengalaman Hotel (Spotlight Cards) */}
        <RevealOnScroll>
          <section className="space-y-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Hospitality Standard
                </p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                  Fasilitas &amp; Kenyamanan Menginap
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Dirancang untuk istirahat berkualitas maupun produktivitas selama perjalanan Anda.
                </p>
              </div>
              <p className="text-xs text-slate-500">
                Email resmi: <span className="font-semibold text-slate-700">{hotelInfo?.email}</span>
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {(hotelInfo?.facilities || []).map((fac, idx) => (
                <HotelSpotlightCard key={fac.title} variant="light" className="p-5">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/15 transition-transform duration-300 group-hover:scale-105 group-hover:bg-emerald-600 group-hover:text-white">
                      <FacilityIcon index={idx} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{fac.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-500">
                        {fac.description}
                      </p>
                    </div>
                  </div>
                </HotelSpotlightCard>
              ))}
            </div>
          </section>
        </RevealOnScroll>

        {/* Katalog Tipe Kamar (Interactive Suite Spotlight Cards) */}
        <RevealOnScroll>
          <section id="tipe-kamar" className="space-y-5 scroll-mt-20">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  <IconLayers className="h-4 w-4" />
                  <span>Suite &amp; Room Collection</span>
                </div>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                  Pilihan Tipe Kamar &amp; Tarif Resmi
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Sentuh atau arahkan kursor pada kartu untuk menyorot detail tipe kamar dan ketersediaannya.
                </p>
              </div>
              {!isAuthenticated && (
                <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-stone-200/70 px-3 py-1 text-xs font-medium text-slate-600 sm:self-auto">
                  <IconLock className="h-3.5 w-3.5 text-slate-500" />
                  <span>Reservasi diarahkan ke halaman Login</span>
                </span>
              )}
            </div>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {roomTypes.map((rt) => {
                const theme = getRoomTierTheme(rt.name);
                const availPct =
                  rt.total_units > 0 ? Math.round((rt.available_units / rt.total_units) * 100) : 0;

                return (
                  <HotelSpotlightCard
                    key={rt.id}
                    variant={theme.variant}
                    spotlightColor={theme.spotlight}
                    className="flex flex-col justify-between"
                  >
                    <div className="flex h-full flex-col justify-between">
                      {/* Header Visual Motif */}
                      <div>
                        <div
                          className={`relative border-b border-stone-200/70 bg-gradient-to-br ${theme.gradient} px-5 pt-5 pb-4`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[11px] font-bold uppercase tracking-wider ${theme.accentText}`}>
                              {theme.tierLabel}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                                rt.available_units > 0
                                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                                  : 'bg-slate-100 text-slate-600 ring-slate-500/20'
                              }`}
                            >
                              {rt.available_units > 0 && (
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />
                              )}
                              {rt.available_units}/{rt.total_units} tersedia
                            </span>
                          </div>

                          <h3 className="mt-2 text-xl font-bold tracking-tight text-slate-900">
                            {rt.name}
                          </h3>

                          {/* Availability Meter */}
                          <div className="mt-3">
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                              <div
                                className={`h-full rounded-full transition-all duration-700 ${theme.barClass}`}
                                style={{ width: `${availPct}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="p-5 pb-3">
                          <p className="text-sm leading-relaxed text-slate-600">
                            {rt.description || 'Kamar nyaman dengan fasilitas modern lengkap.'}
                          </p>

                          {/* Capacity Dots */}
                          <div className="mt-4 flex items-center justify-between rounded-xl bg-stone-100/80 px-3 py-2 text-xs">
                            <span className="text-slate-500">Kapasitas maks</span>
                            <div className="flex items-center gap-2 font-semibold text-slate-800">
                              <div className="flex items-center gap-0.5">
                                {Array.from({ length: Math.min(Number(rt.capacity) || 1, 6) }).map(
                                  (_, idx) => (
                                    <span
                                      key={idx}
                                      className="h-2 w-2 rounded-full bg-emerald-600/80"
                                    />
                                  )
                                )}
                              </div>
                              <span>{rt.capacity} tamu</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="px-5 pt-2 pb-5">
                        <div className="flex items-baseline justify-between border-t border-stone-200/70 pt-3.5">
                          <span className="text-xs text-slate-500">Tarif / malam</span>
                          <span className="text-xl font-bold tabular-nums text-emerald-700">
                            {formatRupiah(rt.price_per_night)}
                          </span>
                        </div>

                        <div className="mt-4 flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleInspectRoomType(rt.id)}
                            className="tactile-press rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Lihat Unit
                          </button>
                          <TactileActionButton
                            variant="concierge"
                            onClick={handleReservationClick}
                            className="flex-1 px-3.5 py-2.5 text-xs"
                          >
                            <span>{isAuthenticated ? 'Reservasi' : 'Pesan (Login)'}</span>
                            <IconArrowRight className="h-3.5 w-3.5" />
                          </TactileActionButton>
                        </div>
                      </div>
                    </div>
                  </HotelSpotlightCard>
                );
              })}
            </div>
          </section>
        </RevealOnScroll>

        {/* Kamar Tersedia & Digital Keycards */}
        <RevealOnScroll>
          <section id="kamar-tersedia" className="space-y-5 scroll-mt-20">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-700">
                  <IconBed className="h-4 w-4" />
                  <span>Live Room Keycards</span>
                </div>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                  Kamar Tersedia &amp; Status Unit Realtime
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Periksa kamar yang bebas dipesan saat ini maupun pada rentang tanggal rencana menginap Anda.
                </p>
              </div>

              <div className="inline-flex self-start rounded-xl border border-stone-200 bg-white p-1 shadow-xs sm:self-auto">
                <button
                  type="button"
                  onClick={() => setRoomViewTab('available')}
                  className={`tactile-press rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                    roomViewTab === 'available'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-stone-100'
                  }`}
                >
                  Tersedia ({availableRooms.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRoomViewTab('all')}
                  className={`tactile-press rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                    roomViewTab === 'all'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-stone-100'
                  }`}
                >
                  Semua Unit ({filteredAllRooms.length})
                </button>
              </div>
            </div>

            {/* Filter Panel Read-Only */}
            <HotelSpotlightCard variant="light" interactive={false} className="p-4 sm:p-5">
              <form onSubmit={handleApplyFilter} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Filter Ketersediaan (Read-Only)
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleQuickPreset(1)}
                      className="tactile-press rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      Malam Ini (1 Malam)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickPreset(2)}
                      className="tactile-press rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      2 Malam ke Depan
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <label htmlFor="guest-check-in" className="block text-xs font-medium text-slate-600">
                      Tanggal Check-in
                    </label>
                    <input
                      id="guest-check-in"
                      type="date"
                      min={todayStr}
                      value={checkInDate}
                      onChange={(e) => setCheckInDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>

                  <div>
                    <label htmlFor="guest-check-out" className="block text-xs font-medium text-slate-600">
                      Tanggal Check-out
                    </label>
                    <input
                      id="guest-check-out"
                      type="date"
                      min={checkInDate || todayStr}
                      value={checkOutDate}
                      onChange={(e) => setCheckOutDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>

                  <div>
                    <label htmlFor="guest-room-type" className="block text-xs font-medium text-slate-600">
                      Tipe Kamar
                    </label>
                    <select
                      id="guest-room-type"
                      value={selectedRoomTypeId}
                      onChange={(e) => setSelectedRoomTypeId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    >
                      <option value="">Semua Tipe Kamar</option>
                      {roomTypes.map((rt) => (
                        <option key={rt.id} value={rt.id}>
                          {rt.name} ({formatRupiah(rt.price_per_night)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="guest-capacity" className="block text-xs font-medium text-slate-600">
                      Kapasitas Min. Tamu
                    </label>
                    <input
                      id="guest-capacity"
                      type="number"
                      min="1"
                      max="10"
                      placeholder="Contoh: 2"
                      value={minCapacity}
                      onChange={(e) => setMinCapacity(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>

                  <div className="flex items-end gap-2">
                    <TactileActionButton
                      type="submit"
                      variant="primary"
                      disabled={isRefreshing}
                      className="flex-1 px-4 py-2 text-sm"
                    >
                      Cek Kamar
                    </TactileActionButton>
                    <TactileActionButton
                      type="button"
                      variant="secondary"
                      onClick={handleResetFilter}
                      className="px-3 py-2 text-sm"
                    >
                      Reset
                    </TactileActionButton>
                  </div>
                </div>

                {filterError && (
                  <p className="text-sm font-medium text-rose-600">{filterError}</p>
                )}

                {isDateFiltered && nightsCount ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/80 px-3.5 py-2 text-xs text-indigo-800">
                    <span>
                      Periode dipilih:{' '}
                      <strong>
                        {formatDateRangeID(data.filter.check_in_date, data.filter.check_out_date)}
                      </strong>{' '}
                      ({nightsCount} malam)
                    </span>
                    <span className="font-bold">{availableRooms.length} unit tersedia</span>
                  </div>
                ) : null}
              </form>
            </HotelSpotlightCard>

            {/* Grid Digital Room Keycards */}
            {roomViewTab === 'available' ? (
              availableRooms.length === 0 ? (
                <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center">
                  <p className="text-base font-semibold text-slate-800">
                    Tidak ada kamar yang tersedia untuk kriteria ini
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Coba ubah rentang tanggal, tipe kamar, atau reset filter untuk melihat unit tersedia saat ini.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {availableRooms.map((room) => (
                    <HotelSpotlightCard key={room.id} variant="light" className="p-5">
                      <div className="flex h-full flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs transition-colors duration-300 group-hover:bg-emerald-700">
                                <span className="text-[9px] font-medium uppercase tracking-wider text-slate-400 group-hover:text-emerald-200">
                                  No.
                                </span>
                                <span className="font-mono text-sm font-bold leading-none">
                                  {room.room_number}
                                </span>
                              </div>
                              <div>
                                <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                                  <IconKeycard className="h-3.5 w-3.5 text-emerald-600" />
                                  <span>Lantai {room.floor}</span>
                                </div>
                                <h3 className="text-base font-bold text-slate-900">
                                  Kamar {room.room_number}
                                </h3>
                              </div>
                            </div>

                            <StatusBadge
                              type="room"
                              value={isDateFiltered ? 'tersedia' : room.status}
                            />
                          </div>

                          <div className="mt-3.5 flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                              {room.room_type_name}
                            </span>
                            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                              Maks {room.capacity} orang
                            </span>
                          </div>

                          <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
                            {room.room_type_description}
                          </p>
                        </div>

                        <div className="mt-4 flex items-end justify-between border-t border-stone-100 pt-3.5">
                          <div>
                            <p className="text-[11px] text-slate-500">
                              {isDateFiltered && room.estimated_subtotal
                                ? `Estimasi ${nightsCount} malam`
                                : 'Tarif / malam'}
                            </p>
                            <p className="text-lg font-bold tabular-nums text-slate-900">
                              {formatRupiah(
                                isDateFiltered && room.estimated_subtotal
                                  ? room.estimated_subtotal
                                  : room.price_per_night
                              )}
                            </p>
                            {isDateFiltered && room.estimated_subtotal ? (
                              <p className="text-[11px] tabular-nums text-slate-400">
                                {formatRupiah(room.price_per_night)} / malam
                              </p>
                            ) : null}
                          </div>

                          <TactileActionButton
                            variant="primary"
                            onClick={handleReservationClick}
                            className="px-3.5 py-2 text-xs"
                          >
                            <span>{isAuthenticated ? 'Pesan' : 'Reservasi'}</span>
                            <IconArrowRight className="h-3.5 w-3.5" />
                          </TactileActionButton>
                        </div>
                      </div>
                    </HotelSpotlightCard>
                  ))}
                </div>
              )
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {filteredAllRooms.map((room) => (
                  <HotelSpotlightCard
                    key={room.id}
                    variant={room.status === 'perawatan' ? 'warm' : 'light'}
                    className="p-4"
                  >
                    <div className="flex h-full flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono text-[11px] uppercase text-slate-400">
                              Lantai {room.floor}
                            </span>
                            <h3 className="text-base font-bold text-slate-900">
                              Kamar {room.room_number}
                            </h3>
                          </div>
                          <StatusBadge type="room" value={room.status} />
                        </div>
                        <p className="mt-1.5 text-xs font-medium text-slate-700">
                          {room.room_type_name} · {room.capacity} tamu
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
                        <span className="text-sm font-bold tabular-nums text-slate-800">
                          {formatRupiah(room.price_per_night)}
                        </span>
                        {room.status === 'tersedia' ? (
                          <TactileActionButton
                            variant="primary"
                            onClick={handleReservationClick}
                            className="px-3 py-1.5 text-xs"
                          >
                            Reservasi
                          </TactileActionButton>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400">
                            {room.status === 'terisi' ? 'Sedang ditempati' : 'Dalam perawatan'}
                          </span>
                        )}
                      </div>
                    </div>
                  </HotelSpotlightCard>
                ))}
              </div>
            )}
          </section>
        </RevealOnScroll>

        {/* Papan Tamu Saat Ini Secara Realtime (Responsif Mobile Cards + Desktop Table) */}
        <RevealOnScroll>
          <section id="tamu-saat-ini" className="space-y-4 scroll-mt-20">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  <IconUsers className="h-4 w-4" />
                  <span>In-House Guest Board</span>
                </div>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                  Daftar Tamu Saat Ini (Realtime)
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Tamu yang sedang aktif menginap (status Check-in). Demi privasi, nomor identitas, kontak, dan rincian pembayaran disembunyikan.
                </p>
              </div>
              <span className="inline-flex items-center gap-2 self-start rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 sm:self-auto">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600" />
                <span>{currentGuests.length} Reservasi Check-in Aktif</span>
              </span>
            </div>

            {currentGuests.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  Belum ada tamu yang sedang check-in saat ini.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Cards (< md) */}
                <div className="grid gap-3 md:hidden">
                  {currentGuests.map((guest) => (
                    <HotelSpotlightCard key={guest.reservation_id} variant="light" className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-emerald-300">
                            {getInitials(guest.guest_name)}
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-slate-900">{guest.guest_name}</h3>
                            <p className="text-xs text-slate-500">{guest.guest_count} orang</p>
                          </div>
                        </div>
                        <StatusBadge type="reservation" value={guest.status} />
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {(guest.rooms || []).map((rm) => (
                          <span
                            key={rm.room_id}
                            className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                          >
                            <span className="font-mono font-bold text-slate-900">
                              #{rm.room_number}
                            </span>
                            <span className="text-slate-500">({rm.room_type_name})</span>
                          </span>
                        ))}
                      </div>

                      <p className="mt-3 border-t border-stone-100 pt-2.5 text-xs text-slate-500">
                        Menginap:{' '}
                        <span className="font-medium text-slate-700">
                          {formatDateRangeID(guest.check_in_date, guest.check_out_date)}
                        </span>
                      </p>
                    </HotelSpotlightCard>
                  ))}
                </div>

                {/* Desktop Table (md+) */}
                <HotelSpotlightCard
                  variant="light"
                  interactive={false}
                  className="hidden overflow-hidden md:block"
                >
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
                      <thead className="bg-stone-50/90 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-5 py-3.5">Nama Tamu</th>
                          <th className="px-5 py-3.5">Kamar Ditempati</th>
                          <th className="px-5 py-3.5 text-right">Jumlah Tamu</th>
                          <th className="px-5 py-3.5">Periode Menginap</th>
                          <th className="px-5 py-3.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {currentGuests.map((guest) => (
                          <tr
                            key={guest.reservation_id}
                            className="transition-colors hover:bg-emerald-50/35"
                          >
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-emerald-300">
                                  {getInitials(guest.guest_name)}
                                </div>
                                <span className="font-semibold text-slate-800">
                                  {guest.guest_name}
                                </span>
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap gap-1.5">
                                {(guest.rooms || []).map((rm) => (
                                  <span
                                    key={rm.room_id}
                                    className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                                  >
                                    <span className="font-mono font-semibold text-slate-900">
                                      #{rm.room_number}
                                    </span>
                                    <span className="text-slate-500">({rm.room_type_name})</span>
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">
                              {guest.guest_count} orang
                            </td>
                            <td className="px-5 py-3.5 text-slate-600">
                              {formatDateRangeID(guest.check_in_date, guest.check_out_date)}
                            </td>
                            <td className="px-5 py-3.5">
                              <StatusBadge type="reservation" value={guest.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </HotelSpotlightCard>
              </>
            )}
          </section>
        </RevealOnScroll>

        {/* Concierge CTA Card */}
        <RevealOnScroll>
          <HotelSpotlightCard variant="warm" className="p-6 sm:p-8">
            <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  Mode Guest · Read-Only
                </span>
                <h2 className="mt-2 text-xl font-bold text-slate-900">
                  Siap Memproses Reservasi Kamar?
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  Pengunjung tanpa akun dapat melihat informasi hotel, tipe kamar, ketersediaan kamar, dan daftar tamu aktif. Untuk membuat reservasi, Anda akan diarahkan langsung ke halaman Login.
                </p>
              </div>
              <TactileActionButton
                variant="primary"
                onClick={handleReservationClick}
                className="w-full shrink-0 px-6 py-3 text-sm sm:w-auto"
              >
                <span>{isAuthenticated ? 'Ke Halaman Reservasi' : 'Login untuk Reservasi'}</span>
                <IconArrowRight className="h-4 w-4" />
              </TactileActionButton>
            </div>
          </HotelSpotlightCard>
        </RevealOnScroll>
      </main>

      <footer className="mt-12 border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>
            &copy; {new Date().getFullYear()} 4SPACE Hotel &amp; Homestay · Portal Informasi Pengunjung (Guest)
          </p>
          <div className="flex items-center gap-4">
            <a href="#tentang-hotel" className="hover:text-slate-800">
              Tentang Hotel
            </a>
            <a href="#kamar-tersedia" className="hover:text-slate-800">
              Ketersediaan Kamar
            </a>
            <Link href="/login" className="font-semibold text-emerald-700 hover:text-emerald-800">
              Halaman Login
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Concierge Quick-Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 px-3 py-2.5 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2">
          <a
            href="#kamar-tersedia"
            className="tactile-press flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 py-2.5 text-xs font-semibold text-slate-700"
          >
            <IconBed className="h-4 w-4 text-emerald-600" />
            <span>Kamar ({stats?.available_now ?? 0})</span>
          </a>
          <a
            href="#tamu-saat-ini"
            className="tactile-press flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 py-2.5 text-xs font-semibold text-slate-700"
          >
            <IconUsers className="h-4 w-4 text-indigo-600" />
            <span>Tamu ({stats?.active_stays_count ?? 0})</span>
          </a>
          <TactileActionButton
            variant="primary"
            onClick={handleReservationClick}
            className="flex-[1.2] py-2.5 text-xs"
          >
            <span>Reservasi</span>
            <IconArrowRight className="h-3.5 w-3.5" />
          </TactileActionButton>
        </div>
      </div>
    </div>
  );
}
