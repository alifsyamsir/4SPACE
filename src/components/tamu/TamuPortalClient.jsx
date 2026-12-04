'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/ToastProvider';
import StatusBadge from '@/components/ui/StatusBadge';
import CurrencyText from '@/components/ui/CurrencyText';
import Modal from '@/components/ui/Modal';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
  getFieldError,
} from '@/components/ui/FormField';
import {
  HotelSpotlightCard,
  TactileActionButton,
} from '@/components/guest/HotelSpotlightCard';
import {
  availabilityApi,
  paymentsApi,
  reservationsApi,
  roomTypesApi,
} from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import {
  PAYMENT_METHOD_OPTIONS,
  formatDateID,
  formatDateRangeID,
  formatPaymentMethod,
  formatRupiah,
  getTodayDateString,
} from '@/lib/format';
import {
  IconBed,
  IconBuilding,
  IconCalendarCheck,
  IconCreditCard,
  IconLogout,
} from '@/components/icons';

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export default function TamuPortalClient() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const searchParams = useSearchParams();

  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    ['reservasi', 'booking', 'pembayaran'].includes(initialTab) ? initialTab : 'reservasi'
  );

  const [reservations, setReservations] = useState([]);
  const [payments, setPayments] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [processingId, setProcessingId] = useState(null);

  // Booking tab state
  const today = useMemo(() => getTodayDateString(), []);
  const [checkInDate, setCheckInDate] = useState(today);
  const [checkOutDate, setCheckOutDate] = useState(() => addDays(today, 1));
  const [guestCount, setGuestCount] = useState('1');
  const [roomTypeFilter, setRoomTypeFilter] = useState('');
  const [availability, setAvailability] = useState(null);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [availError, setAvailError] = useState('');
  const [selectedRoomIds, setSelectedRoomIds] = useState([]);
  const [bookingNotes, setBookingNotes] = useState('');
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);

  // Payment modal state (tamu)
  const [payModalReservation, setPayModalReservation] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('transfer_bank');
  const [payDate, setPayDate] = useState(today);
  const [payNotes, setPayNotes] = useState('');
  const [payFieldErrors, setPayFieldErrors] = useState({});
  const [payFormError, setPayFormError] = useState('');
  const [isSubmittingPay, setIsSubmittingPay] = useState(false);

  // Cancel modal state (tamu)
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [refundMethod, setRefundMethod] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  const [reloadKey, setReloadKey] = useState(0);

  const loadData = useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      reservationsApi.list({ limit: 100 }),
      paymentsApi.list({ limit: 100 }),
      roomTypesApi.list(),
    ])
      .then(([resvRes, payRes, rtRes]) => {
        if (!active) return;
        setReservations(resvRes.data || []);
        setPayments(payRes.data || []);
        setRoomTypes(rtRes.data || []);
      })
      .catch((err) => {
        if (active) toast.error(extractFormErrors(err).message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey, toast]);

  // Cek ketersediaan kamar pada tab Booking
  useEffect(() => {
    if (activeTab !== 'booking' || !checkInDate || !checkOutDate) return;
    let active = true;
    availabilityApi
      .check({
        check_in_date: checkInDate,
        check_out_date: checkOutDate,
        room_type_id: roomTypeFilter || undefined,
      })
      .then((res) => {
        if (!active) return;
        setAvailability(res.data);
        setAvailError('');
        const validIds = new Set((res.data?.rooms || []).map((r) => r.id));
        setSelectedRoomIds((prev) => prev.filter((id) => validIds.has(id)));
      })
      .catch((err) => {
        if (!active) return;
        setAvailability(null);
        setAvailError(extractFormErrors(err).message);
      })
      .finally(() => {
        if (active) setLoadingAvail(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, checkInDate, checkOutDate, roomTypeFilter]);

  const selectedRooms = useMemo(() => {
    const rooms = availability?.rooms || [];
    return rooms.filter((r) => selectedRoomIds.includes(r.id));
  }, [availability, selectedRoomIds]);

  const totalSelectedCapacity = useMemo(
    () => selectedRooms.reduce((sum, r) => sum + Number(r.capacity || 0), 0),
    [selectedRooms]
  );

  const estimatedTotal = useMemo(() => {
    const nights = Number(availability?.nights || 0);
    return selectedRooms.reduce((sum, r) => sum + Number(r.price_per_night || 0) * nights, 0);
  }, [availability, selectedRooms]);

  const toggleRoom = (roomId) => {
    setSelectedRoomIds((prev) =>
      prev.includes(roomId) ? prev.filter((id) => id !== roomId) : [...prev, roomId]
    );
  };

  const handleSubmitBooking = async (e) => {
    e.preventDefault();
    if (selectedRoomIds.length === 0) {
      toast.error('Pilih minimal 1 kamar terlebih dahulu.');
      return;
    }
    const countNum = Number(guestCount);
    if (!Number.isInteger(countNum) || countNum < 1) {
      toast.error('Jumlah tamu minimal 1 orang.');
      return;
    }
    if (countNum > totalSelectedCapacity) {
      toast.error(`Jumlah tamu (${countNum}) melebihi kapasitas kamar (${totalSelectedCapacity} orang).`);
      return;
    }

    setIsSubmittingBooking(true);
    try {
      const res = await reservationsApi.create({
        check_in_date: checkInDate,
        check_out_date: checkOutDate,
        guest_count: countNum,
        room_ids: selectedRoomIds,
        notes: bookingNotes.trim() || null,
      });
      toast.success(
        res.message || 'Booking kamar berhasil diajukan dan menunggu validasi resepsionis.'
      );
      setSelectedRoomIds([]);
      setBookingNotes('');
      setActiveTab('reservasi');
      await loadData();
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  const openPaymentModal = (reservation) => {
    const remaining = Number(reservation.remaining_balance || 0);
    const pending = Number(reservation.pending_payment_amount || 0);
    const maxPayable = Math.max(0, remaining - pending);
    setPayModalReservation(reservation);
    setPayAmount(maxPayable > 0 ? String(maxPayable) : '');
    setPayMethod('transfer_bank');
    setPayDate(today);
    setPayNotes('');
    setPayFieldErrors({});
    setPayFormError('');
  };

  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    if (!payModalReservation) return;
    setPayFieldErrors({});
    setPayFormError('');
    setIsSubmittingPay(true);
    try {
      const res = await paymentsApi.create({
        reservation_id: payModalReservation.id,
        amount: payAmount === '' ? '' : Number(payAmount),
        payment_method: payMethod,
        payment_date: payDate,
        notes: payNotes.trim() || null,
      });
      toast.success(
        res.message || 'Pembayaran dikirim dan menunggu validasi resepsionis.'
      );
      setPayModalReservation(null);
      await loadData();
    } catch (err) {
      const parsed = extractFormErrors(err);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setPayFieldErrors(parsed.fieldErrors);
      } else {
        setPayFormError(parsed.message);
      }
    } finally {
      setIsSubmittingPay(false);
    }
  };

  const handleRequestCheckIn = async (reservationId) => {
    setProcessingId(`ci-${reservationId}`);
    try {
      const res = await reservationsApi.requestCheckIn(reservationId);
      toast.success(res.message || 'Konfirmasi check-in dikirim ke resepsionis.');
      await loadData();
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleRequestCheckOut = async (reservationId) => {
    setProcessingId(`co-${reservationId}`);
    try {
      const res = await reservationsApi.requestCheckOut(reservationId);
      toast.success(res.message || 'Konfirmasi check-out dikirim ke resepsionis.');
      await loadData();
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setProcessingId(null);
    }
  };

  const openCancelModal = (reservation) => {
    setCancelTarget(reservation);
    setCancelReason('');
    setRefundMethod('');
    setCancelError('');
  };

  const handleCancelBooking = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    const netPaid = Number(cancelTarget.net_paid || 0);
    if (netPaid > 0 && !refundMethod) {
      setCancelError('Pilih metode refund karena sudah ada pembayaran tervalidasi.');
      return;
    }

    setIsCancelling(true);
    setCancelError('');
    try {
      const res = await reservationsApi.cancel(cancelTarget.id, {
        cancellation_reason: cancelReason.trim() || null,
        ...(netPaid > 0 ? { refund_method: refundMethod } : {}),
      });
      toast.success(res.message || 'Reservasi berhasil dibatalkan.');
      setCancelTarget(null);
      await loadData();
    } catch (err) {
      setCancelError(extractFormErrors(err).message);
    } finally {
      setIsCancelling(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
    }
  };

  const stats = useMemo(() => {
    const waitingCount =
      reservations.filter(
        (r) =>
          r.booking_validation_status === 'menunggu' ||
          r.checkin_request_status === 'menunggu_validasi' ||
          r.checkout_request_status === 'menunggu_validasi'
      ).length + payments.filter((p) => p.validation_status === 'menunggu').length;
    const checkedInCount = reservations.filter((r) => r.status === 'check_in').length;
    const totalRemaining = reservations
      .filter((r) => ['dipesan', 'check_in'].includes(r.status))
      .reduce((sum, r) => sum + Number(r.remaining_balance || 0), 0);

    return {
      totalReservations: reservations.length,
      waitingCount,
      checkedInCount,
      totalRemaining,
    };
  }, [reservations, payments]);

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-slate-800">
      {/* Header Portal Tamu */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
              <IconBuilding className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900">4SPACE</span>
                <StatusBadge type="role" value="tamu" />
              </div>
              <p className="hidden text-xs text-slate-500 sm:block">
                Portal Tamu · {user?.full_name} (@{user?.username})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="tactile-press rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:text-sm"
            >
              Info Hotel
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="tactile-press inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 sm:text-sm"
            >
              <IconLogout className="h-4 w-4" />
              <span>{isLoggingOut ? 'Keluar...' : 'Keluar'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Ringkasan KPI Tamu */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <HotelSpotlightCard variant="light" className="p-4">
            <p className="text-xs font-medium text-slate-500">Total Booking Saya</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {stats.totalReservations}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">riwayat &amp; aktif</p>
          </HotelSpotlightCard>

          <HotelSpotlightCard variant="warm" className="p-4">
            <p className="text-xs font-medium text-amber-700">Menunggu Validasi Resepsionis</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-amber-800">
              {stats.waitingCount}
            </p>
            <p className="mt-0.5 text-[11px] text-amber-700/80">booking / bayar / konfirmasi</p>
          </HotelSpotlightCard>

          <HotelSpotlightCard variant="light" className="p-4">
            <p className="text-xs font-medium text-emerald-700">Sedang Menginap</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
              {stats.checkedInCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">reservasi berstatus check-in</p>
          </HotelSpotlightCard>

          <HotelSpotlightCard variant="light" className="p-4">
            <p className="text-xs font-medium text-slate-500">Sisa Tagihan Aktif</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {formatRupiah(stats.totalRemaining)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">belum termasuk pembayaran pending</p>
          </HotelSpotlightCard>
        </section>

        {/* Tab Navigasi Portal Tamu */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setActiveTab('reservasi')}
              className={`tactile-press inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold sm:text-sm ${
                activeTab === 'reservasi'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-stone-100'
              }`}
            >
              <IconCalendarCheck className="h-4 w-4" />
              <span>Reservasi Saya ({reservations.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('booking')}
              className={`tactile-press inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold sm:text-sm ${
                activeTab === 'booking'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-stone-100'
              }`}
            >
              <IconBed className="h-4 w-4" />
              <span>Booking Kamar</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pembayaran')}
              className={`tactile-press inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold sm:text-sm ${
                activeTab === 'pembayaran'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-stone-100'
              }`}
            >
              <IconCreditCard className="h-4 w-4" />
              <span>Riwayat Pembayaran ({payments.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={isLoading}
            className="tactile-press rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-50"
          >
            {isLoading ? 'Memuat...' : 'Segarkan Data'}
          </button>
        </div>

        {/* TAB 1: RESERVASI SAYA */}
        {activeTab === 'reservasi' && (
          <section className="space-y-4">
            {isLoading && reservations.length === 0 ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="h-36 animate-pulse rounded-2xl border border-stone-200 bg-white" />
                ))}
              </div>
            ) : reservations.length === 0 ? (
              <HotelSpotlightCard variant="light" className="p-10 text-center">
                <p className="text-base font-bold text-slate-900">
                  Anda belum memiliki reservasi kamar
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Ajukan booking kamar pertama Anda dan tunggu konfirmasi dari resepsionis.
                </p>
                <TactileActionButton
                  variant="primary"
                  onClick={() => setActiveTab('booking')}
                  className="mt-4 px-5 py-2.5 text-sm"
                >
                  Booking Kamar Sekarang
                </TactileActionButton>
              </HotelSpotlightCard>
            ) : (
              <div className="space-y-4">
                {reservations.map((r) => {
                  const isBooked = r.status === 'dipesan';
                  const isCheckedIn = r.status === 'check_in';
                  const isApproved = r.booking_validation_status === 'disetujui';
                  const remaining = Number(r.remaining_balance || 0);
                  const pendingPay = Number(r.pending_payment_amount || 0);
                  const maxPayable = Math.max(0, remaining - pendingPay);

                  const canPay =
                    ['dipesan', 'check_in'].includes(r.status) &&
                    r.booking_validation_status !== 'ditolak' &&
                    r.payment_status !== 'lunas' &&
                    maxPayable > 0;

                  const canConfirmCheckIn =
                    isBooked &&
                    isApproved &&
                    r.payment_status !== 'belum_bayar' &&
                    r.checkin_request_status !== 'menunggu_validasi';

                  const canConfirmCheckOut =
                    isCheckedIn &&
                    r.payment_status === 'lunas' &&
                    r.checkout_request_status !== 'menunggu_validasi';

                  return (
                    <HotelSpotlightCard key={r.id} variant="light" className="p-5">
                      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-bold text-slate-900">
                              {r.reservation_code}
                            </span>
                            <StatusBadge type="reservation" value={r.status} />
                            <StatusBadge type="booking_validation" value={r.booking_validation_status} />
                            <StatusBadge type="payment" value={r.payment_status} />
                          </div>

                          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-600">
                            <span>
                              Jadwal:{' '}
                              <strong className="text-slate-800">
                                {formatDateRangeID(r.check_in_date, r.check_out_date)}
                              </strong>{' '}
                              ({r.nights} malam)
                            </span>
                            <span>{r.guest_count} tamu</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs text-slate-500">Kamar:</span>
                            {(r.room_numbers || []).map((num) => (
                              <span
                                key={num}
                                className="rounded-md bg-stone-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800"
                              >
                                #{num}
                              </span>
                            ))}
                          </div>

                          {/* Status Konfirmasi Check-in & Check-out */}
                          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                            <span className="inline-flex items-center gap-1.5 text-slate-500">
                              Konfirmasi Check-in:
                              <StatusBadge type="request_validation" value={r.checkin_request_status} />
                            </span>
                            {isCheckedIn || r.status === 'selesai' ? (
                              <span className="inline-flex items-center gap-1.5 text-slate-500">
                                Konfirmasi Check-out:
                                <StatusBadge type="request_validation" value={r.checkout_request_status} />
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* Ringkasan Tagihan */}
                        <div className="rounded-xl border border-stone-200 bg-stone-50/80 p-3.5 text-xs lg:min-w-[260px]">
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-500">Total Tagihan</span>
                            <CurrencyText amount={r.total_amount} className="font-bold text-slate-900" />
                          </div>
                          <div className="mt-1 flex justify-between gap-4">
                            <span className="text-slate-500">Tervalidasi</span>
                            <CurrencyText amount={r.net_paid} className="font-semibold text-emerald-700" />
                          </div>
                          {pendingPay > 0 && (
                            <div className="mt-1 flex justify-between gap-4 text-amber-700">
                              <span>Menunggu Validasi</span>
                              <CurrencyText amount={pendingPay} className="font-semibold" />
                            </div>
                          )}
                          <div className="mt-1.5 flex justify-between gap-4 border-t border-stone-200 pt-1.5">
                            <span className="font-medium text-slate-700">Sisa Tagihan</span>
                            <CurrencyText amount={remaining} className="font-bold text-slate-900" />
                          </div>
                        </div>
                      </div>

                      {/* Aksi Tamu */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3.5">
                        <div className="text-xs text-slate-500">
                          {r.booking_validation_status === 'menunggu' && (
                            <span>Booking Anda sedang menunggu persetujuan resepsionis.</span>
                          )}
                          {r.booking_validation_status === 'disetujui' &&
                            isBooked &&
                            r.payment_status === 'belum_bayar' && (
                              <span>
                                {pendingPay > 0
                                  ? 'Pembayaran Anda sedang menunggu validasi resepsionis.'
                                  : 'Silakan lakukan pembayaran minimal DP sebelum konfirmasi check-in.'}
                              </span>
                            )}
                          {isCheckedIn && r.payment_status !== 'lunas' && (
                            <span>
                              {pendingPay > 0
                                ? 'Pelunasan Anda sedang menunggu validasi resepsionis.'
                                : 'Lunasi sisa tagihan sebelum mengajukan konfirmasi check-out.'}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {canPay && (
                            <TactileActionButton
                              variant="primary"
                              onClick={() => openPaymentModal(r)}
                              className="px-3.5 py-2 text-xs"
                            >
                              Bayar / Cicil
                            </TactileActionButton>
                          )}

                          {isBooked && isApproved && (
                            <TactileActionButton
                              variant="concierge"
                              disabled={!canConfirmCheckIn || processingId === `ci-${r.id}`}
                              onClick={() => handleRequestCheckIn(r.id)}
                              className="px-3.5 py-2 text-xs"
                            >
                              {r.checkin_request_status === 'menunggu_validasi'
                                ? 'Menunggu Validasi Check-in'
                                : processingId === `ci-${r.id}`
                                  ? 'Mengirim...'
                                  : 'Konfirmasi Check-in'}
                            </TactileActionButton>
                          )}

                          {isCheckedIn && (
                            <TactileActionButton
                              variant="concierge"
                              disabled={!canConfirmCheckOut || processingId === `co-${r.id}`}
                              onClick={() => handleRequestCheckOut(r.id)}
                              className="px-3.5 py-2 text-xs"
                            >
                              {r.checkout_request_status === 'menunggu_validasi'
                                ? 'Menunggu Validasi Check-out'
                                : processingId === `co-${r.id}`
                                  ? 'Mengirim...'
                                  : 'Konfirmasi Check-out'}
                            </TactileActionButton>
                          )}

                          {isBooked && (
                            <button
                              type="button"
                              onClick={() => openCancelModal(r)}
                              className="tactile-press rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              Batalkan
                            </button>
                          )}
                        </div>
                      </div>
                    </HotelSpotlightCard>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: BOOKING KAMAR */}
        {activeTab === 'booking' && (
          <section className="space-y-5">
            <HotelSpotlightCard variant="light" interactive={false} className="p-5">
              <h2 className="text-base font-bold text-slate-900">
                Ajukan Booking Kamar Baru
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Booking yang diajukan akan masuk ke antrean validasi resepsionis.
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <FormField label="Tanggal Check-in" htmlFor="tamu-ci" required>
                  <TextInput
                    id="tamu-ci"
                    type="date"
                    min={today}
                    value={checkInDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCheckInDate(val);
                      if (checkOutDate <= val) setCheckOutDate(addDays(val, 1));
                    }}
                  />
                </FormField>

                <FormField label="Tanggal Check-out" htmlFor="tamu-co" required>
                  <TextInput
                    id="tamu-co"
                    type="date"
                    min={addDays(checkInDate || today, 1)}
                    value={checkOutDate}
                    onChange={(e) => setCheckOutDate(e.target.value)}
                  />
                </FormField>

                <FormField label="Jumlah Tamu" htmlFor="tamu-count" required>
                  <TextInput
                    id="tamu-count"
                    type="number"
                    min="1"
                    max="20"
                    value={guestCount}
                    onChange={(e) => setGuestCount(e.target.value)}
                  />
                </FormField>

                <FormField label="Filter Tipe Kamar" htmlFor="tamu-rt">
                  <SelectInput
                    id="tamu-rt"
                    value={roomTypeFilter}
                    onChange={(e) => setRoomTypeFilter(e.target.value)}
                  >
                    <option value="">Semua Tipe Kamar</option>
                    {roomTypes.map((rt) => (
                      <option key={rt.id} value={rt.id}>
                        {rt.name} ({formatRupiah(rt.price_per_night)})
                      </option>
                    ))}
                  </SelectInput>
                </FormField>
              </div>
            </HotelSpotlightCard>

            {availError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {availError}
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-8">
                <h3 className="text-sm font-bold text-slate-800">
                  Pilih Kamar Tersedia ({availability?.rooms?.length ?? 0} unit)
                </h3>

                {loadingAvail ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="h-32 animate-pulse rounded-2xl border border-stone-200 bg-white" />
                    ))}
                  </div>
                ) : (availability?.rooms || []).length === 0 ? (
                  <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-slate-500">
                    Tidak ada kamar tersedia pada rentang tanggal yang dipilih.
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(availability?.rooms || []).map((room) => {
                      const isSelected = selectedRoomIds.includes(room.id);
                      return (
                        <HotelSpotlightCard
                          key={room.id}
                          variant={isSelected ? 'warm' : 'light'}
                          onClick={() => toggleRoom(room.id)}
                          className={`p-4 ${
                            isSelected ? 'ring-2 ring-emerald-600 border-emerald-500' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-[11px] uppercase text-slate-400">
                                Lantai {room.floor}
                              </span>
                              <h4 className="text-base font-bold text-slate-900">
                                Kamar {room.room_number}
                              </h4>
                              <p className="text-xs font-medium text-indigo-600">
                                {room.room_type_name} · Maks {room.capacity} orang
                              </p>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                isSelected
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-stone-100 text-slate-600'
                              }`}
                            >
                              {isSelected ? 'Dipilih' : 'Pilih'}
                            </span>
                          </div>

                          <div className="mt-3 flex items-baseline justify-between border-t border-stone-100 pt-2.5">
                            <span className="text-xs text-slate-500">
                              {availability?.nights || 1} malam
                            </span>
                            <span className="text-base font-bold tabular-nums text-emerald-700">
                              {formatRupiah(room.estimated_subtotal)}
                            </span>
                          </div>
                        </HotelSpotlightCard>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="lg:col-span-4">
                <HotelSpotlightCard variant="light" interactive={false} className="sticky top-24 p-5">
                  <form onSubmit={handleSubmitBooking} className="space-y-4">
                    <h3 className="text-base font-bold text-slate-900">Ringkasan Booking</h3>

                    <div className="space-y-1.5 text-xs text-slate-600">
                      <div className="flex justify-between">
                        <span>Periode</span>
                        <span className="font-semibold text-slate-800">
                          {formatDateRangeID(checkInDate, checkOutDate)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Durasi</span>
                        <span className="font-semibold text-slate-800">
                          {availability?.nights || 0} malam
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Kamar Dipilih</span>
                        <span className="font-semibold text-slate-800">
                          {selectedRooms.length > 0
                            ? selectedRooms.map((r) => `#${r.room_number}`).join(', ')
                            : '-'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Total Kapasitas</span>
                        <span className="font-semibold text-slate-800">
                          {totalSelectedCapacity} orang (Tamu: {guestCount || 0})
                        </span>
                      </div>
                    </div>

                    <FormField label="Catatan Tambahan (Opsional)" htmlFor="booking-notes">
                      <TextareaInput
                        id="booking-notes"
                        rows={2}
                        placeholder="Permintaan khusus (opsional)"
                        value={bookingNotes}
                        onChange={(e) => setBookingNotes(e.target.value)}
                      />
                    </FormField>

                    <div className="border-t border-stone-200 pt-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-medium text-slate-500">Estimasi Total</span>
                        <span className="text-xl font-bold tabular-nums text-emerald-700">
                          {formatRupiah(estimatedTotal)}
                        </span>
                      </div>
                    </div>

                    <TactileActionButton
                      type="submit"
                      variant="primary"
                      disabled={isSubmittingBooking || selectedRoomIds.length === 0}
                      className="w-full py-2.5 text-sm"
                    >
                      {isSubmittingBooking ? 'Mengajukan Booking...' : 'Ajukan Booking Kamar'}
                    </TactileActionButton>
                  </form>
                </HotelSpotlightCard>
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: RIWAYAT PEMBAYARAN */}
        {activeTab === 'pembayaran' && (
          <section className="space-y-4">
            {payments.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-slate-500">
                Belum ada riwayat transaksi pembayaran.
              </div>
            ) : (
              <HotelSpotlightCard variant="light" interactive={false} className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-stone-200 text-left text-sm">
                    <thead className="bg-stone-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Tanggal</th>
                        <th className="px-5 py-3">Kode Booking</th>
                        <th className="px-5 py-3">Tipe</th>
                        <th className="px-5 py-3">Metode</th>
                        <th className="px-5 py-3 text-right">Nominal</th>
                        <th className="px-5 py-3">Status Validasi</th>
                        <th className="px-5 py-3">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-5 py-3 whitespace-nowrap text-slate-700">
                            {formatDateID(p.payment_date)}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs font-semibold text-indigo-700">
                            {p.reservation_code}
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge type="transaction" value={p.transaction_type} />
                          </td>
                          <td className="px-5 py-3 text-slate-700">
                            {formatPaymentMethod(p.payment_method)}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <CurrencyText
                              amount={p.transaction_type === 'refund' ? -Number(p.amount) : p.amount}
                              className={
                                p.transaction_type === 'refund'
                                  ? 'font-semibold text-rose-600'
                                  : 'font-semibold text-emerald-700'
                              }
                            />
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge type="payment_validation" value={p.validation_status} />
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-500">
                            {p.validation_note || p.notes || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </HotelSpotlightCard>
            )}
          </section>
        )}
      </main>

      {/* Modal Pembayaran Tamu */}
      <Modal
        open={Boolean(payModalReservation)}
        onClose={() => setPayModalReservation(null)}
        title={`Kirim Pembayaran — ${payModalReservation?.reservation_code || ''}`}
      >
        <form onSubmit={handleSubmitPayment} className="space-y-4">
          {payFormError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {payFormError}
            </div>
          )}

          <div className="rounded-xl bg-stone-50 p-3 text-xs text-slate-600">
            <p>
              Pembayaran yang dikirim akan berstatus <strong>Menunggu Validasi</strong> hingga
              diverifikasi oleh resepsionis.
            </p>
            {payModalReservation && (
              <p className="mt-1 font-semibold text-slate-800">
                Maksimal dapat dibayar:{' '}
                {formatRupiah(
                  Math.max(
                    0,
                    Number(payModalReservation.remaining_balance || 0) -
                      Number(payModalReservation.pending_payment_amount || 0)
                  )
                )}
              </p>
            )}
          </div>

          <FormField
            label="Nominal Pembayaran (Rp)"
            htmlFor="tamu-pay-amount"
            required
            error={getFieldError(payFieldErrors, 'amount')}
          >
            <TextInput
              id="tamu-pay-amount"
              type="number"
              min="1"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              error={Boolean(getFieldError(payFieldErrors, 'amount'))}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Metode Pembayaran"
              htmlFor="tamu-pay-method"
              required
              error={getFieldError(payFieldErrors, 'payment_method')}
            >
              <SelectInput
                id="tamu-pay-method"
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
              >
                {PAYMENT_METHOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField
              label="Tanggal Pembayaran"
              htmlFor="tamu-pay-date"
              required
              error={getFieldError(payFieldErrors, 'payment_date')}
            >
              <TextInput
                id="tamu-pay-date"
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Catatan / Referensi Transfer" htmlFor="tamu-pay-notes">
            <TextareaInput
              id="tamu-pay-notes"
              rows={2}
              placeholder="Contoh: Transfer BCA a.n. Budi"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
            />
          </FormField>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayModalReservation(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <TactileActionButton
              type="submit"
              variant="primary"
              disabled={isSubmittingPay}
              className="px-4 py-2 text-sm"
            >
              {isSubmittingPay ? 'Mengirim...' : 'Kirim Pembayaran'}
            </TactileActionButton>
          </div>
        </form>
      </Modal>

      {/* Modal Batalkan Booking */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Batalkan Booking — ${cancelTarget?.reservation_code || ''}`}
      >
        <form onSubmit={handleCancelBooking} className="space-y-4">
          {cancelError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {cancelError}
            </div>
          )}

          <p className="text-sm text-slate-600">
            Apakah Anda yakin ingin membatalkan booking ini?
          </p>

          {Number(cancelTarget?.net_paid || 0) > 0 && (
            <FormField label="Metode Pengembalian Dana (Refund)" htmlFor="tamu-refund-method" required>
              <SelectInput
                id="tamu-refund-method"
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value)}
              >
                <option value="">Pilih metode refund</option>
                {PAYMENT_METHOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          )}

          <FormField label="Alasan Pembatalan (Opsional)" htmlFor="tamu-cancel-reason">
            <TextareaInput
              id="tamu-cancel-reason"
              rows={2}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </FormField>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={isCancelling}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {isCancelling ? 'Membatalkan...' : 'Ya, Batalkan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
