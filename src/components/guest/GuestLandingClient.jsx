'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import BrandLogo from '@/components/ui/BrandLogo';
import StatusBadge from '@/components/ui/StatusBadge';
import RoomDetailDialog from '@/components/guest/RoomDetailDialog';
import { publicHotelApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import {
  formatDateRangeID,
  formatDateTimeID,
  formatRupiah,
  getTodayDateString,
} from '@/lib/format';
import {
  IconMenu,
  IconX,
} from '@/components/icons';

const POLL_INTERVAL_MS = 10000;

const NAV_LINKS = [
  { id: 'beranda', href: '#beranda', label: 'Beranda' },
  { id: 'tentang-hotel', href: '#tentang-hotel', label: 'Tentang' },
  { id: 'tipe-kamar', href: '#tipe-kamar', label: 'Kamar' },
  { id: 'kontak', href: '#kontak', label: 'Kontak' },
];

function addDays(dateStr, delta) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

function getRoomTypeImage(name = '') {
  const lower = String(name).toLowerCase();
  if (lower.includes('family') || lower.includes('suite')) return '/familysuite.png';
  if (lower.includes('deluxe')) return '/deluxe.png';
  if (lower.includes('superior')) return '/superior.png';
  return '/standard.png';
}

function IconChevronDown({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function IconArrowRight({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 5l7 7-7 7" />
    </svg>
  );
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

function IconMail({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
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

export default function GuestLandingClient({ initialData, initialError = '' }) {
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();

  const [data, setData] = useState(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pulseUpdated, setPulseUpdated] = useState(false);
  const [loadError, setLoadError] = useState(initialError);
  const [roomViewTab, setRoomViewTab] = useState('available'); // 'available' | 'all'
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('beranda');
  const [isScrolled, setIsScrolled] = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(null);
  const [activeFacilityIdx, setActiveFacilityIdx] = useState(null);
  const [activePresetNights, setActivePresetNights] = useState(null);
  const [filterActionType, setFilterActionType] = useState(null);

  const tabAvailableRef = useRef(null);
  const tabAllRef = useRef(null);

  // Filter ketersediaan read-only untuk pengunjung
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [selectedRoomTypeId, setSelectedRoomTypeId] = useState('');
  const [minCapacity, setMinCapacity] = useState('');
  const [activeParams, setActiveParams] = useState({});
  const [filterError, setFilterError] = useState('');

  const todayStr = data?.today || getTodayDateString();

  const fetchOverview = useCallback(
    async (paramsToUse, { silent = false, action = null } = {}) => {
      if (!silent) {
        setIsRefreshing(true);
        setFilterActionType(action);
      }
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
        if (!silent) {
          setIsRefreshing(false);
          setFilterActionType(null);
        }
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

  // Adaptasi elevasi navbar saat pengguna menggulir halaman
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => {
      setIsScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Tutup drawer navigasi seluler dengan Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  // Fallback scroll reveal ringan bagi browser tanpa CSS animation-timeline: view()
  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const supportsViewTimeline =
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('(animation-timeline: view()) and (animation-range: entry)');
    if (prefersReduced || supportsViewTimeline) return;

    const elements = Array.from(document.querySelectorAll('.hotel-scroll-reveal'));
    const targets = elements.filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.9);
    targets.forEach((el) => {
      el.dataset.reveal = 'pending';
    });

    if (targets.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.dataset.reveal = 'visible';
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Sinkronisasi garis bawah menu aktif pada navbar sesuai section yang terlihat
  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return;
    const sectionIds = ['beranda', 'tentang-hotel', 'tipe-kamar', 'kamar-tersedia', 'kontak'];
    const mapToNav = {
      beranda: 'beranda',
      'tentang-hotel': 'tentang-hotel',
      'tipe-kamar': 'tipe-kamar',
      'kamar-tersedia': 'tipe-kamar',
      kontak: 'kontak',
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id && mapToNav[visible[0].target.id]) {
          setActiveNav(mapToNav[visible[0].target.id]);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const handleApplyFilter = async (e) => {
    e.preventDefault();
    setFilterError('');

    if ((checkInDate && !checkOutDate) || (!checkInDate && checkOutDate)) {
      setFilterError('Pilih tanggal check-in dan check-out terlebih dahulu.');
      return;
    }

    if (checkInDate && checkOutDate && checkOutDate <= checkInDate) {
      setFilterError('Tanggal check-out harus lebih lambat dari tanggal check-in (minimal 1 malam).');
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
    await fetchOverview(nextParams, { action: 'search' });
  };

  const handleQuickPreset = async (nights) => {
    const start = todayStr;
    const end = addDays(todayStr, nights);
    setCheckInDate(start);
    setCheckOutDate(end);
    setActivePresetNights(nights);
    const nextParams = {
      check_in_date: start,
      check_out_date: end,
      ...(selectedRoomTypeId ? { room_type_id: selectedRoomTypeId } : {}),
      ...(minCapacity ? { min_capacity: minCapacity } : {}),
    };
    setActiveParams(nextParams);
    setRoomViewTab('available');
    await fetchOverview(nextParams, { action: 'preset' });
  };

  const handleFilterByRoomType = async (roomTypeId) => {
    const idStr = String(roomTypeId);
    setGalleryIndex(null);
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
    await fetchOverview(nextParams, { action: 'search' });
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
    setActivePresetNights(null);
    setActiveParams({});
    await fetchOverview({}, { action: 'refresh' });
  };

  const handleTabKeyDown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      if (roomViewTab === 'available') {
        setRoomViewTab('all');
        tabAllRef.current?.focus();
      } else {
        setRoomViewTab('available');
        tabAvailableRef.current?.focus();
      }
    }
  };

  // Arahkan tombol Reservasi sesuai status login dan role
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

  const accountPortalHref = user?.role === 'tamu' ? '/portal-tamu' : '/dashboard';
  const accountPortalLabel = user?.role === 'tamu' ? 'Portal Tamu' : 'Dashboard';

  return (
    <div className="min-h-screen bg-[#F2EEE4] text-[#1C2622]">
      {/* Floating Navbar  */}
      <header
        className={`fixed inset-x-0 z-40 px-4 transition-[top] duration-300 ease-out sm:px-8 lg:px-12 ${
          isScrolled ? 'top-2 sm:top-2.5' : 'top-4 sm:top-5'
        }`}
      >
        <div
          className={`mx-auto max-w-[1220px] rounded-[2px] border transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-out ${
            isScrolled
              ? 'border-[#C4A46A]/25 bg-[#F2EEE4]/95 shadow-[0_14px_32px_-16px_rgba(27,81,64,0.24)] backdrop-blur-md'
              : 'border-transparent bg-[#F2EEE4] shadow-[0_6px_24px_-12px_rgba(27,81,64,0.18)]'
          }`}
        >
          <div
            className={`flex items-center justify-between gap-4 px-5 transition-[height] duration-300 ease-out sm:px-9 ${
              isScrolled ? 'h-[56px] sm:h-[60px]' : 'h-[64px] sm:h-[68px]'
            }`}
          >
            <a
              href="#beranda"
              aria-label="Beranda 4SPACE Hotel"
              onClick={() => setActiveNav('beranda')}
              className="flex items-center rounded-sm transition-opacity duration-200 hover:opacity-80 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B5140]"
            >
              <BrandLogo size="sm" />
            </a>

            <div className="hidden items-center gap-8 md:flex lg:gap-10">
              <nav aria-label="Navigasi utama" className="flex items-center gap-7 lg:gap-9">
                {NAV_LINKS.map((item) => {
                  const isActive = activeNav === item.id;
                  return (
                    <a
                      key={item.id}
                      href={item.href}
                      onClick={() => setActiveNav(item.id)}
                      aria-current={isActive ? 'location' : undefined}
                      className={`group/nav relative py-1.5 text-[15px] font-medium transition-colors duration-200 ${
                        isActive
                          ? 'text-[#1B5140]'
                          : 'text-[#1C2622]/85 hover:text-[#1B5140]'
                      }`}
                    >
                      {item.label}
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-left bg-[#1B5140] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isActive
                            ? 'scale-x-100 opacity-100'
                            : 'scale-x-0 opacity-0 group-hover/nav:scale-x-100 group-hover/nav:opacity-75'
                        }`}
                      />
                    </a>
                  );
                })}
              </nav>

              <div className="flex items-center gap-5">
                {isAuthenticated ? (
                  <Link
                    href={accountPortalHref}
                    className="group/portal relative py-1 text-sm font-medium text-[#1B5140]/90 transition-colors duration-200 hover:text-[#1B5140]"
                  >
                    {accountPortalLabel}
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[#1B5140] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/portal:scale-x-100"
                    />
                  </Link>
                ) : null}

                <button
                  type="button"
                  onClick={handleReservationClick}
                  className="btn-4space-primary cursor-pointer rounded-xl px-6 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140]"
                >
                  Reservasi
                </button>
              </div>
            </div>

            {/* Mobile Controls */}
            <div className="flex items-center md:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label="Menu navigasi"
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-[#1B5140] transition hover:bg-[#1B5140]/6 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140]"
              >
                <span
                  className={`inline-flex transition-transform duration-200 ease-out ${
                    mobileMenuOpen ? 'rotate-90' : 'rotate-0'
                  }`}
                >
                  {mobileMenuOpen ? <IconX className="h-5 w-5" /> : <IconMenu className="h-5 w-5" />}
                </span>
              </button>
            </div>
          </div>

          {/* Mobile Drawer dengan transisi tinggi halus */}
          <div
            id="mobile-nav-drawer"
            aria-hidden={!mobileMenuOpen}
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:hidden ${
              mobileMenuOpen
                ? 'grid-rows-[1fr] border-t border-[#C4A46A]/25 opacity-100'
                : 'pointer-events-none grid-rows-[0fr] border-t border-transparent opacity-0'
            }`}
          >
            <div className="overflow-hidden bg-[#F2EEE4]">
              <nav aria-label="Navigasi seluler" className="grid gap-1 px-5 py-4">
                {NAV_LINKS.map((item) => {
                  const isActive = activeNav === item.id;
                  return (
                    <a
                      key={item.id}
                      href={item.href}
                      tabIndex={mobileMenuOpen ? undefined : -1}
                      onClick={() => {
                        setActiveNav(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors duration-200 ${
                        isActive
                          ? 'bg-[#1B5140] text-[#F2EEE4]'
                          : 'text-[#1C2622] hover:bg-[#E5DEC9]/60'
                      }`}
                    >
                      {item.label}
                    </a>
                  );
                })}
                <div className="mt-3 flex flex-col gap-2 border-t border-[#C4A46A]/25 pt-3">
                  <button
                    type="button"
                    tabIndex={mobileMenuOpen ? undefined : -1}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleReservationClick();
                    }}
                    className="btn-4space-primary w-full cursor-pointer rounded-xl px-4 py-2.5 text-sm font-semibold"
                  >
                    Reservasi
                  </button>
                  <Link
                    href={isAuthenticated ? accountPortalHref : '/login'}
                    tabIndex={mobileMenuOpen ? undefined : -1}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-1.5 text-center text-sm font-medium text-[#1B5140] underline-offset-4 hover:underline"
                  >
                    {isAuthenticated ? accountPortalLabel : 'Masuk Akun'}
                  </Link>
                </div>
              </nav>
            </div>
          </div>
        </div>
      </header>

      <main>
        {/* ============================================================
            SECTION 1: BERANDA / HERO 
            ============================================================ */}
        <section
          id="beranda"
          className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden pt-24 pb-12"
        >
          <Image
            src="/lp_beranda.png"
            alt=""
            fill
            priority
            fetchPriority="high"
            sizes="100vw"
            className="hero-parallax-img object-cover object-center"
          />
          {/* Soft atmospheric contrast wash keeping photo warmth intact */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#F2EEE4]/20 via-[#F2EEE4]/35 to-[#F2EEE4]/45"
          />

          <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center px-4 text-center sm:px-6">
            {loadError && !data ? (
              <div className="mb-8 w-full max-w-lg rounded-xl border border-rose-200 bg-[#F8F5EE]/95 p-5 text-center shadow-sm">
                <p className="text-sm font-semibold text-rose-800">Informasi Hotel Belum Tersedia</p>
                <p className="mt-1 text-xs text-rose-700">{loadError}</p>
                <button
                  type="button"
                  onClick={() => fetchOverview(activeParams)}
                  className="btn-4space-primary mt-3 rounded-xl px-4 py-2 text-xs font-semibold"
                >
                  Coba Lagi
                </button>
              </div>
            ) : null}

            <h1 className="animate-hotel-fade-up text-4xl font-bold leading-[1.12] tracking-[-0.025em] text-[#1B5140] sm:text-5xl lg:text-[62px]">
              Temukan Kenyamanan
              <br />
              dalam Setiap Ruang.
            </h1>

            <p
              className="animate-hotel-fade-up mt-6 max-w-xl text-base leading-relaxed text-[#1C2622] sm:text-[18px]"
              style={{ animationDelay: '90ms' }}
            >
              Nikmati pengalaman menginap yang nyaman dan berkesan bersama{' '}
              <strong className="font-bold text-[#14201C]">4SPACE</strong> Hotel. Hadir dengan
              suasana yang menenangkan untuk menemani setiap perjalanan Anda.
            </p>

            <div
              className="animate-hotel-fade-up mt-9 flex flex-wrap items-center justify-center gap-4"
              style={{ animationDelay: '160ms' }}
            >
              <a
                href="#tipe-kamar"
                className="btn-4space-outline group/explore inline-flex min-w-[164px] items-center justify-center gap-1.5 rounded-xl px-7 py-3 text-[15px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140]"
              >
                <span>Jelajahi Kamar</span>
                <IconChevronDown className="h-4 w-4 transition-transform duration-200 motion-safe:group-hover/explore:translate-y-0.5" />
              </a>
              <button
                type="button"
                onClick={handleReservationClick}
                className="btn-4space-primary group/res inline-flex min-w-[164px] cursor-pointer items-center justify-center gap-2 rounded-xl px-8 py-3 text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140]"
              >
                <span>Reservasi</span>
                <IconArrowRight className="h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover/res:translate-x-1" />
              </button>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 2: TENTANG HOTEL 
            ============================================================ */}
        <section
          id="tentang-hotel"
          className="relative flex min-h-[86vh] items-center overflow-hidden border-t border-[#C4A46A]/20 py-24 sm:py-32 scroll-mt-4"
        >
          <Image
            src="/lp_tentang.png"
            alt="Suasana lobi dan kamar 4SPACE Hotel"
            fill
            sizes="100vw"
            className="object-cover object-right lg:object-center"
          />
          {/* Scrim halus hanya pada layar kecil agar teks kontras tanpa menutup detail visual desktop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#F2EEE4]/92 via-[#F2EEE4]/78 to-transparent lg:bg-none"
          />

          <div className="relative z-10 mx-auto w-full max-w-[1220px] px-4 sm:px-8 lg:px-12">
            <div className="hotel-scroll-reveal max-w-[490px]">
              <h2 className="text-3xl font-bold leading-[1.20] text-[#1B5140] sm:text-4xl lg:text-[48px]">
                Ruang untuk Beristirahat,
                Tempat untuk Merasa Nyaman.
              </h2>

              <p className="mt-7 text-base leading-[1.68] text-[#1C2622] sm:text-[17px]">
                4SPACE Hotel hadir sebagai pilihan akomodasi bagi Anda yang mengutamakan kenyamanan
                dan pengalaman menginap yang menyenangkan.
              </p>

              <p className="mt-5 text-base leading-[1.68] text-[#1C2622] sm:text-[17px]">
                Dengan perhatian pada setiap detail, kami berupaya menghadirkan suasana yang
                mendukung waktu istirahat sekaligus memberikan pengalaman menginap yang berkesan.
              </p>

              {(hotelInfo?.facilities || []).length > 0 && (
                <div className="mt-7 max-w-[460px] border-t border-[#C4A46A]/35 pt-4">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-relaxed text-[#52615B]">
                    {(hotelInfo?.facilities || []).map((fac, idx) => {
                      const isActive = activeFacilityIdx === idx;
                      return (
                        <span key={fac.title} className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveFacilityIdx(isActive ? null : idx)}
                            aria-expanded={isActive}
                            className={`cursor-pointer text-left underline-offset-4 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140] ${
                              isActive
                                ? 'font-semibold text-[#1B5140] underline'
                                : 'hover:text-[#1B5140] hover:underline'
                            }`}
                          >
                            {fac.title}
                          </button>
                          {idx < (hotelInfo?.facilities?.length || 0) - 1 && (
                            <span aria-hidden="true" className="text-[#C4A46A]">
                              &middot;
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                  <p
                    aria-live="polite"
                    className={`mt-2 text-xs leading-relaxed text-[#1B5140] transition-opacity duration-200 ${
                      activeFacilityIdx !== null ? 'opacity-100' : 'hidden'
                    }`}
                  >
                    {activeFacilityIdx !== null ? hotelInfo?.facilities?.[activeFacilityIdx]?.description : ''}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 3: KATALOG TIPE KAMAR 
            ============================================================ */}
        <section
          id="tipe-kamar"
          className="relative overflow-hidden border-t border-[#C4A46A]/20 py-24 sm:py-28 scroll-mt-4"
        >
          <Image
            src="/lp_kamar.png"
            alt=""
            fill
            sizes="100vw"
            className="object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[#F2EEE4]/20"
          />

          <div className="relative z-10 mx-auto max-w-[1220px] px-4 sm:px-8 lg:px-12">
            <div className="hotel-scroll-reveal max-w-3xl">
              <h2 className="text-3xl font-bold leading-[1.15] tracking-[-0.02em] text-[#1B5140] sm:text-4xl lg:text-[42px]">
                Temukan Ruang Istirahat Anda.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#1C2622] sm:text-[17px]">
                Setiap kamar dirancang untuk menghadirkan kenyamanan dan suasana yang mendukung
                waktu istirahat Anda. Temukan pilihan kamar yang sesuai dengan kebutuhan
                perjalanan.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {roomTypes.map((rt, idx) => (
                <article
                  key={rt.id}
                  className="hotel-scroll-reveal group relative flex flex-col overflow-hidden rounded-[2px] bg-gradient-to-b from-[#F2EEE4] to-[#E6E2D8] ring-1 ring-inset ring-transparent shadow-[0_14px_28px_-14px_rgba(27,81,64,0.22)] transition-[box-shadow,ring-color] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] hover:ring-[#C4A46A]/45 hover:shadow-[0_20px_40px_-18px_rgba(27,81,64,0.28)]"
                >
                  {/* Stretched trigger: klik kartu atau foto untuk membuka galeri & detail kamar */}
                  <button
                    type="button"
                    onClick={() => setGalleryIndex(idx)}
                    aria-label={`Lihat galeri dan detail kamar ${rt.name}`}
                    className="block w-full cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140] after:absolute after:inset-0 after:z-0"
                  >
                    <div className="relative aspect-[604/390] w-full overflow-hidden bg-[#E5DEC9]">
                      <Image
                        src={getRoomTypeImage(rt.name)}
                        alt={`Tipe kamar ${rt.name} di 4SPACE Hotel`}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                        className="object-cover transition-transform duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover:scale-[1.045]"
                      />

                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#14201C]/58 via-[#14201C]/15 to-transparent opacity-0 transition-opacity duration-350 ease-out group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-90"
                      />

                      <span className="absolute left-0 top-0 z-10 rounded-br-xl bg-[#DFC896] px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-[#1B5140] transition-colors duration-300 group-hover:bg-[#E7D4A6] sm:text-[13px]">
                        {rt.name}
                      </span>

                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-4 bottom-3 z-10 flex translate-y-2 items-center justify-between text-xs font-medium tracking-wide text-[#F2EEE4] opacity-0 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100"
                      >
                        <span>Explore Room</span>
                        <IconArrowRight className="h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover:translate-x-1" />
                      </span>
                    </div>
                  </button>

                  {/* Body Card: Kapasitas, Fasilitas, Harga */}
                  <div className="flex flex-1 flex-col justify-between p-5 pt-4">
                    <dl className="space-y-3 text-sm text-[#1C2622]">
                      <div className="flex items-baseline justify-between gap-2">
                        <dt className="text-[13px] font-medium text-[#52615B]">Kapasitas tamu</dt>
                        <dd className="text-[13px] font-semibold tabular-nums text-[#1C2622]">
                          Maks. {rt.capacity} tamu
                        </dd>
                      </div>

                      <div>
                        <dt className="text-[13px] font-medium text-[#52615B]">Fasilitas utama</dt>
                        <dd className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-[#1C2622]">
                          {rt.description || 'AC, Wi-Fi cepat, TV, dan kamar mandi air panas.'}
                        </dd>
                      </div>

                      <div className="flex items-baseline justify-between gap-2 pt-0.5">
                        <dt className="text-[13px] font-medium text-[#52615B]">Harga per malam</dt>
                        <dd className="text-[15px] font-bold tabular-nums text-[#1B5140] transition-colors duration-300 group-hover:text-[#133B2E]">
                          {formatRupiah(rt.price_per_night)}
                        </dd>
                      </div>
                    </dl>

                    <footer className="mt-6 flex justify-center">
                      <button
                        type="button"
                        onClick={handleReservationClick}
                        className="btn-4space-primary relative z-10 min-w-[120px] cursor-pointer rounded-xl px-7 py-2 text-sm font-semibold transition-all duration-300 group-hover:brightness-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140]"
                      >
                        Pesan
                      </button>
                    </footer>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 4: CEK KETERSEDIAAN & STATUS UNIT REALTIME (60-30-10)
            ============================================================ */}
        <section
          id="kamar-tersedia"
          className="border-t border-[#C4A46A]/25 bg-[#F2EEE4] py-20 scroll-mt-20"
        >
          <div className="hotel-scroll-reveal mx-auto max-w-[1220px] space-y-6 px-4 sm:px-8 lg:px-12">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-[#1B5140] sm:text-3xl">
                  Cek Ketersediaan Kamar
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#52615B]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={`h-1.5 w-1.5 rounded-full transition-all duration-300 ${
                        pulseUpdated ? 'scale-125 bg-[#C4A46A]' : 'bg-[#1B5140]'
                      }`}
                    />
                    <strong className="font-semibold tabular-nums text-[#1B5140]">
                      {stats?.available_now ?? 0} dari {stats?.total_rooms ?? 0}
                    </strong>{' '}
                    kamar siap dipesan
                  </span>
                  <span aria-hidden="true">&middot;</span>
                  <span className="tabular-nums">
                    Diperbarui {data?.updated_at ? formatDateTimeID(data.updated_at) : '-'}
                  </span>
                  <button
                    type="button"
                    onClick={() => fetchOverview(activeParams, { action: 'refresh' })}
                    disabled={isRefreshing}
                    className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#1B5140] underline-offset-4 transition hover:underline disabled:cursor-wait disabled:opacity-60"
                  >
                    <IconRefresh
                      className={`h-3 w-3 ${isRefreshing && filterActionType !== 'search' ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {isRefreshing && filterActionType !== 'search' ? 'Memperbarui...' : 'Perbarui'}
                    </span>
                  </button>
                </div>
              </div>

              <div
                role="tablist"
                aria-label="Tampilan unit kamar"
                className="inline-flex self-start rounded-xl border border-[#C4A46A]/35 bg-[#F8F5EE] p-1 sm:self-auto"
              >
                <button
                  ref={tabAvailableRef}
                  id="tab-available-rooms"
                  type="button"
                  role="tab"
                  aria-selected={roomViewTab === 'available'}
                  tabIndex={roomViewTab === 'available' ? 0 : -1}
                  onClick={() => setRoomViewTab('available')}
                  onKeyDown={handleTabKeyDown}
                  className={`cursor-pointer rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1B5140] ${
                    roomViewTab === 'available'
                      ? 'bg-[#1B5140] text-[#F2EEE4]'
                      : 'text-[#52615B] hover:text-[#1B5140]'
                  }`}
                >
                  Siap Dipesan ({availableRooms.length})
                </button>
                <button
                  ref={tabAllRef}
                  id="tab-all-rooms"
                  type="button"
                  role="tab"
                  aria-selected={roomViewTab === 'all'}
                  tabIndex={roomViewTab === 'all' ? 0 : -1}
                  onClick={() => setRoomViewTab('all')}
                  onKeyDown={handleTabKeyDown}
                  className={`cursor-pointer rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1B5140] ${
                    roomViewTab === 'all'
                      ? 'bg-[#1B5140] text-[#F2EEE4]'
                      : 'text-[#52615B] hover:text-[#1B5140]'
                  }`}
                >
                  Semua Kamar ({filteredAllRooms.length})
                </button>
              </div>
            </div>

            {/* Panel Filter Ketersediaan */}
            <div className="rounded-xl border border-[#C4A46A]/30 bg-[#F8F5EE] p-5">
              <form onSubmit={handleApplyFilter} className="space-y-3.5">
                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <label
                      htmlFor="guest-check-in"
                      className="block text-xs font-medium text-[#52615B]"
                    >
                      Tanggal Check-in
                    </label>
                    <input
                      id="guest-check-in"
                      type="date"
                      min={todayStr}
                      value={checkInDate}
                      onChange={(e) => {
                        setCheckInDate(e.target.value);
                        setActivePresetNights(null);
                      }}
                      className="mt-1 w-full rounded-xl border border-[#C4A46A]/45 bg-white px-3 py-2 text-sm text-[#1C2622] transition-colors focus:border-[#1B5140] focus:outline-none focus:ring-2 focus:ring-[#1B5140]/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="guest-check-out"
                      className="block text-xs font-medium text-[#52615B]"
                    >
                      Tanggal Check-out
                    </label>
                    <input
                      id="guest-check-out"
                      type="date"
                      min={checkInDate || todayStr}
                      value={checkOutDate}
                      onChange={(e) => {
                        setCheckOutDate(e.target.value);
                        setActivePresetNights(null);
                      }}
                      className="mt-1 w-full rounded-xl border border-[#C4A46A]/45 bg-white px-3 py-2 text-sm text-[#1C2622] transition-colors focus:border-[#1B5140] focus:outline-none focus:ring-2 focus:ring-[#1B5140]/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="guest-room-type"
                      className="block text-xs font-medium text-[#52615B]"
                    >
                      Tipe Kamar
                    </label>
                    <select
                      id="guest-room-type"
                      value={selectedRoomTypeId}
                      onChange={(e) => setSelectedRoomTypeId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#C4A46A]/45 bg-white px-3 py-2 text-sm text-[#1C2622] transition-colors focus:border-[#1B5140] focus:outline-none focus:ring-2 focus:ring-[#1B5140]/20"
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
                    <label
                      htmlFor="guest-capacity"
                      className="block text-xs font-medium text-[#52615B]"
                    >
                      Jumlah Tamu
                    </label>
                    <input
                      id="guest-capacity"
                      type="number"
                      min="1"
                      max="10"
                      placeholder="Misal: 2 tamu"
                      value={minCapacity}
                      onChange={(e) => setMinCapacity(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#C4A46A]/45 bg-white px-3 py-2 text-sm text-[#1C2622] transition-colors focus:border-[#1B5140] focus:outline-none focus:ring-2 focus:ring-[#1B5140]/20"
                    />
                  </div>

                  <div className="flex items-end gap-2">
                    <button
                      type="submit"
                      disabled={isRefreshing}
                      className="btn-4space-primary flex-1 cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold disabled:cursor-wait disabled:opacity-65"
                    >
                      {isRefreshing && filterActionType === 'search' ? 'Mencari...' : 'Cari Kamar'}
                    </button>
                    <button
                      type="button"
                      onClick={handleResetFilter}
                      disabled={isRefreshing}
                      className="cursor-pointer rounded-xl border border-[#C4A46A]/50 bg-[#F2EEE4] px-3.5 py-2 text-xs font-medium text-[#1B5140] transition duration-200 hover:border-[#1B5140] hover:bg-[#E6E2D8] active:scale-[0.98] disabled:opacity-60"
                    >
                      Atur Ulang
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52615B]">
                  <div className="flex items-center gap-2.5">
                    <span>Pilih cepat:</span>
                    <button
                      type="button"
                      onClick={() => handleQuickPreset(1)}
                      aria-pressed={activePresetNights === 1}
                      className={`cursor-pointer rounded-full px-2.5 py-0.5 font-medium transition ${
                        activePresetNights === 1
                          ? 'bg-[#1B5140]/12 font-semibold text-[#1B5140]'
                          : 'text-[#1B5140] underline-offset-4 hover:underline'
                      }`}
                    >
                      Malam Ini
                    </button>
                    <span aria-hidden="true">&middot;</span>
                    <button
                      type="button"
                      onClick={() => handleQuickPreset(2)}
                      aria-pressed={activePresetNights === 2}
                      className={`cursor-pointer rounded-full px-2.5 py-0.5 font-medium transition ${
                        activePresetNights === 2
                          ? 'bg-[#1B5140]/12 font-semibold text-[#1B5140]'
                          : 'text-[#1B5140] underline-offset-4 hover:underline'
                      }`}
                    >
                      2 Malam
                    </button>
                  </div>

                  {isDateFiltered && nightsCount ? (
                    <p className="text-[#1B5140]">
                      Jadwal:{' '}
                      <strong>
                        {formatDateRangeID(data.filter.check_in_date, data.filter.check_out_date)}
                      </strong>{' '}
                      ({nightsCount} malam &middot; {availableRooms.length} kamar tersedia)
                    </p>
                  ) : null}
                </div>

                {filterError && (
                  <p role="alert" className="text-sm font-medium text-rose-700">
                    {filterError}
                  </p>
                )}
              </form>
            </div>

            {/* Grid Unit Kamar */}
            <div
              role="tabpanel"
              aria-labelledby={roomViewTab === 'available' ? 'tab-available-rooms' : 'tab-all-rooms'}
            >
              {roomViewTab === 'available' ? (
                availableRooms.length === 0 ? (
                  <div className="rounded-xl border border-[#C4A46A]/30 bg-[#F8F5EE] p-10 text-center">
                    <p className="text-base font-semibold text-[#1B5140]">
                      Belum ada kamar yang tersedia pada tanggal tersebut
                    </p>
                    <p className="mt-1 text-sm text-[#52615B]">
                      Silakan pilih tanggal lain atau ubah pilihan tipe kamar untuk melihat kamar
                      yang masih tersedia.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {availableRooms.map((room) => (
                      <article
                        key={room.id}
                        className="flex flex-col justify-between rounded-xl border border-[#C4A46A]/25 bg-[#F8F5EE] p-5 transition-[border-color,box-shadow] duration-200 hover:border-[#1B5140]/45 hover:shadow-[0_12px_26px_-16px_rgba(27,81,64,0.22)]"
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="text-base font-bold text-[#1B5140]">
                              Kamar {room.room_number}
                            </h3>
                            <span className="text-xs font-medium text-[#C4A46A]">
                              {room.room_type_name}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#52615B]">
                            Lantai {room.floor} &middot; Maks. {room.capacity} tamu
                          </p>
                          <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#52615B]">
                            {room.room_type_description}
                          </p>
                        </div>

                        <div className="mt-4 flex items-baseline justify-between border-t border-[#C4A46A]/20 pt-3.5">
                          <div>
                            <p className="text-base font-bold tabular-nums text-[#1B5140]">
                              {formatRupiah(
                                isDateFiltered && room.estimated_subtotal
                                  ? room.estimated_subtotal
                                  : room.price_per_night
                              )}
                            </p>
                            <p className="text-[11px] tabular-nums text-[#52615B]">
                              {isDateFiltered && room.estimated_subtotal
                                ? `Perkiraan ${nightsCount} malam`
                                : 'per malam'}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={handleReservationClick}
                            className="group/cta inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#1B5140]/35 bg-[#F2EEE4]/80 px-4 py-2 text-xs font-semibold text-[#1B5140] transition-[background-color,border-color,color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#1B5140] hover:bg-[#1B5140] hover:text-[#F2EEE4] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140]"
                          >
                            <span>Pesan kamar</span>
                            <IconArrowRight className="h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover/cta:translate-x-1" />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {filteredAllRooms.map((room) => (
                    <article
                      key={room.id}
                      className="flex flex-col justify-between rounded-xl border border-[#C4A46A]/25 bg-[#F8F5EE] p-4 transition-[border-color,box-shadow] duration-200 hover:border-[#1B5140]/45 hover:shadow-[0_12px_26px_-16px_rgba(27,81,64,0.2)]"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-[#1C2622]">
                            Kamar {room.room_number}
                          </h3>
                          <StatusBadge type="room" value={room.status} />
                        </div>
                        <p className="mt-1 text-xs text-[#52615B]">
                          {room.room_type_name} &middot; Lantai {room.floor} &middot; Maks.{' '}
                          {room.capacity} tamu
                        </p>
                      </div>

                      <div className="mt-4 flex items-baseline justify-between border-t border-[#C4A46A]/20 pt-3">
                        <span className="text-sm font-bold tabular-nums text-[#1B5140]">
                          {formatRupiah(room.price_per_night)}
                        </span>
                        {room.status === 'tersedia' ? (
                          <button
                            type="button"
                            onClick={handleReservationClick}
                            className="group/cta relative inline-flex cursor-pointer items-center gap-1 py-0.5 text-xs font-semibold text-[#1B5140] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5140]"
                          >
                            <span>Pesan</span>
                            <IconArrowRight className="h-3 w-3 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover/cta:translate-x-1" />
                            <span
                              aria-hidden="true"
                              className="absolute inset-x-0 bottom-0 h-[1.5px] origin-left scale-x-0 bg-[#1B5140] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/cta:scale-x-100"
                            />
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-[#52615B]">
                            {room.status === 'terisi' ? 'Sedang ditempati' : 'Dalam perawatan'}
                          </span>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 5: PAPAN TAMU AKTIF REALTIME (60-30-10)
            ============================================================ */}
      
      </main>

      {/* ============================================================
          SECTION 6: KONTAK & FOOTER (#1B5140 Secondary Anchor + #C4A46A Accent)
          ============================================================ */}
      <footer id="kontak" className="bg-[#1B5140] text-[#F2EEE4] scroll-mt-16">
        <div className="mx-auto max-w-[1220px] px-4 py-10 sm:px-8 lg:px-12">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
            <div className="space-y-3">
              
              <div className="space-y-1.5 text-sm text-[#F2EEE4]/85">
                <p className="flex items-center gap-2">
                  <IconMapPin className="h-4 w-4 shrink-0 text-[#C4A46A]" />
                  <span>{hotelInfo?.address || 'Jl. Perintis Kemerdekaan KM 10, Makassar'}</span>
                </p>
                <p className="flex items-center gap-2 text-sm text-[#fffff]">
                  <IconClock className="h-3.5 w-3.5 shrink-0 text-[#C4A46A]" />
                  <span>
                    Check-in {hotelInfo?.check_in_time || '14:00 WITA'} &middot; Check-out{' '}
                    {hotelInfo?.check_out_time || '12:00 WITA'}
                  </span>
                </p>
              </div>
            </div>

            <div className="space-y-2 text-sm text-[#F2EEE4]/85 md:text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#DFC896]">
                Kontak
              </p>
              <p className="flex items-center gap-2 md:justify-end">
                <IconPhone className="h-4 w-4 shrink-0 text-[#C4A46A]" />
                <span>
                  {hotelInfo?.phone || '(0411) 580-400'} &middot; WA{' '}
                  {hotelInfo?.whatsapp || '+62 811-4000-456'}
                </span>
              </p>
              <p className="flex items-center gap-2 md:justify-end">
                <IconMail className="h-4 w-4 shrink-0 text-[#C4A46A]" />
                <span>{hotelInfo?.email || 'reservasi@4space-stay.id'}</span>
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-[#F2EEE4]/15 pt-5 text-xs text-[#F2EEE4]/70 sm:flex-row">
            <p>&copy; {new Date().getFullYear()} 4SPACE Hotel &amp; Homestay.</p>
            
          </div>
        </div>
      </footer>

      <RoomDetailDialog
        roomTypes={roomTypes}
        activeIndex={galleryIndex}
        onChangeIndex={setGalleryIndex}
        onClose={() => setGalleryIndex(null)}
        onReserve={handleReservationClick}
        onFilterByRoomType={handleFilterByRoomType}
        getRoomTypeImage={getRoomTypeImage}
        checkInTime={hotelInfo?.check_in_time}
        checkOutTime={hotelInfo?.check_out_time}
      />
    </div>
  );
}
