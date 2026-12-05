'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/ToastProvider';
import BrandLogo from '@/components/ui/BrandLogo';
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
      toast.error(`Jumlah tamu (${countNum} orang) melebihi kapasitas kamar pilihan Anda (${totalSelectedCapacity} orang).`);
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
        res.message || 'Pesanan kamar Anda telah kami terima dan sedang menunggu konfirmasi resepsionis.'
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
        res.message || 'Pembayaran Anda telah diterima dan sedang diverifikasi resepsionis.'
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
      toast.success(res.message || 'Pengajuan check-in Anda telah dikirim ke resepsionis.');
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
      toast.success(res.message || 'Pengajuan check-out Anda telah dikirim ke resepsionis.');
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
      setCancelError('Pilih metode pengembalian dana terlebih dahulu.');
      return;
    }

    setIsCancelling(true);
    setCancelError('');
    try {
      const res = await reservationsApi.cancel(cancelTarget.id, {
        cancellation_reason: cancelReason.trim() || null,
        ...(netPaid > 0 ? { refund_method: refundMethod } : {}),
      });
      toast.success(res.message || 'Pesanan kamar Anda telah dibatalkan.');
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
    <div className="min-h-screen bg-[#F8F5EE] text-[#1C2622]">
      {/* Header Akun Tamu */}
      <header className="sticky top-0 z-30 border-b border-[#C4A46A]/25 bg-[#F2EEE4]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3.5">
            <BrandLogo size="sm" />
            <span aria-hidden="true" className="hidden h-4 w-px bg-[#C4A46A]/45 sm:inline-block" />
            <p className="hidden text-xs font-medium text-[#52615B] sm:block">
              Akun Tamu &middot; {user?.full_name}
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="btn-4space-secondary rounded-lg px-3.5 py-2 text-xs text-[#1C2622] hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 sm:text-sm"
          >
            <IconLogout className="h-4 w-4" />
            <span>{isLoggingOut ? 'Keluar...' : 'Keluar'}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Ringkasan KPI Tamu */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <HotelSpotlightCard variant="light" className="p-4">
            <p className="text-xs font-medium text-[#52615B]">Total Pemesanan</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1B5140]">
              {stats.totalReservations}
            </p>
            <p className="mt-0.5 text-[11px] text-[#52615B]">Aktif dan riwayat menginap</p>
          </HotelSpotlightCard>

          <HotelSpotlightCard variant="warm" className="p-4">
            <p className="text-xs font-medium text-[#7C5A21]">Menunggu Konfirmasi</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#7C5A21]">
              {stats.waitingCount}
            </p>
            <p className="mt-0.5 text-[11px] text-[#7C5A21]/80">Pesanan, pembayaran, atau kedatangan</p>
          </HotelSpotlightCard>

          <HotelSpotlightCard variant="light" className="p-4">
            <p className="text-xs font-medium text-[#1B5140]">Sedang Menginap</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1B5140]">
              {stats.checkedInCount}
            </p>
            <p className="mt-0.5 text-[11px] text-[#52615B]">Masa inap berlangsung</p>
          </HotelSpotlightCard>

          <HotelSpotlightCard variant="light" className="p-4">
            <p className="text-xs font-medium text-[#52615B]">Sisa Pembayaran</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1B5140]">
              {formatRupiah(stats.totalRemaining)}
            </p>
            <p className="mt-0.5 text-[11px] text-[#52615B]">Belum termasuk yang sedang diverifikasi</p>
          </HotelSpotlightCard>
        </section>

        {/* Tab Navigasi Akun Tamu */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-[#C4A46A]/35 bg-[#F8F5EE] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('reservasi')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                activeTab === 'reservasi'
                  ? 'bg-[#1B5140] text-[#F2EEE4]'
                  : 'text-[#52615B] hover:text-[#1B5140]'
              }`}
            >
              <IconCalendarCheck className="h-4 w-4" />
              <span>Pesanan Saya ({reservations.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('booking')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                activeTab === 'booking'
                  ? 'bg-[#1B5140] text-[#F2EEE4]'
                  : 'text-[#52615B] hover:text-[#1B5140]'
              }`}
            >
              <IconBed className="h-4 w-4" />
              <span>Pesan Kamar</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pembayaran')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                activeTab === 'pembayaran'
                  ? 'bg-[#1B5140] text-[#F2EEE4]'
                  : 'text-[#52615B] hover:text-[#1B5140]'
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
            className="btn-4space-secondary rounded-lg px-3.5 py-2 text-xs font-semibold"
          >
            {isLoading ? 'Memperbarui...' : 'Perbarui'}
          </button>
        </div>

        {/* TAB 1: RESERVASI SAYA */}
        {activeTab === 'reservasi' && (
          <section className="space-y-4">
            {isLoading && reservations.length === 0 ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="h-36 animate-pulse rounded-2xl border border-[#C4A46A]/25 bg-[#FCFBF8]" />
                ))}
              </div>
            ) : reservations.length === 0 ? (
              <HotelSpotlightCard variant="light" className="p-10 text-center">
                <p className="text-base font-bold text-[#1B5140]">
                  Belum ada rencana menginap
                </p>
                <p className="mt-1 text-sm text-[#52615B]">
                  Pilih kamar yang sesuai untuk perjalanan Anda berikutnya bersama 4SPACE.
                </p>
                <TactileActionButton
                  variant="primary"
                  onClick={() => setActiveTab('booking')}
                  className="mt-4 px-5 py-2.5 text-sm"
                >
                  Pilih Kamar Sekarang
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
                            <span className="font-mono text-sm font-bold text-[#1B5140]">
                              {r.reservation_code}
                            </span>
                            <StatusBadge type="reservation" value={r.status} />
                            <StatusBadge type="booking_validation" value={r.booking_validation_status} />
                            <StatusBadge type="payment" value={r.payment_status} />
                          </div>

                          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-[#52615B]">
                            <span>
                              Tanggal Menginap:{' '}
                              <strong className="text-[#1C2622]">
                                {formatDateRangeID(r.check_in_date, r.check_out_date)}
                              </strong>{' '}
                              ({r.nights} malam)
                            </span>
                            <span>{r.guest_count} tamu</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs text-[#52615B]">Kamar:</span>
                            {(r.room_numbers || []).map((num) => (
                              <span
                                key={num}
                                className="rounded-md bg-[#F2EEE4] px-2 py-0.5 font-mono text-xs font-semibold text-[#1B5140]"
                              >
                                #{num}
                              </span>
                            ))}
                          </div>

                          {/* Status Konfirmasi Check-in & Check-out */}
                          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                            <span className="inline-flex items-center gap-1.5 text-[#52615B]">
                              Status Check-in:
                              <StatusBadge type="request_validation" value={r.checkin_request_status} />
                            </span>
                            {isCheckedIn || r.status === 'selesai' ? (
                              <span className="inline-flex items-center gap-1.5 text-[#52615B]">
                                Status Check-out:
                                <StatusBadge type="request_validation" value={r.checkout_request_status} />
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {/* Ringkasan Tagihan */}
                        <div className="rounded-xl border border-[#C4A46A]/25 bg-[#F2EEE4]/65 p-3.5 text-xs lg:min-w-[260px]">
                          <div className="flex justify-between gap-4">
                            <span className="text-[#52615B]">Total Biaya</span>
                            <CurrencyText amount={r.total_amount} className="font-bold text-[#1C2622]" />
                          </div>
                          <div className="mt-1 flex justify-between gap-4">
                            <span className="text-[#52615B]">Sudah Dibayar</span>
                            <CurrencyText amount={r.net_paid} className="font-semibold text-[#1B5140]" />
                          </div>
                          {pendingPay > 0 && (
                            <div className="mt-1 flex justify-between gap-4 text-[#7C5A21]">
                              <span>Sedang Diverifikasi</span>
                              <CurrencyText amount={pendingPay} className="font-semibold" />
                            </div>
                          )}
                          <div className="mt-1.5 flex justify-between gap-4 border-t border-[#C4A46A]/25 pt-1.5">
                            <span className="font-medium text-[#1C2622]">Sisa Pembayaran</span>
                            <CurrencyText amount={remaining} className="font-bold text-[#1B5140]" />
                          </div>
                        </div>
                      </div>

                      {/* Aksi Tamu */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#C4A46A]/18 pt-3.5">
                        <div className="text-xs text-[#52615B]">
                          {r.booking_validation_status === 'menunggu' && (
                            <span>Pesanan Anda sedang ditinjau oleh resepsionis kami.</span>
                          )}
                          {r.booking_validation_status === 'disetujui' &&
                            isBooked &&
                            r.payment_status === 'belum_bayar' && (
                              <span>
                                {pendingPay > 0
                                  ? 'Pembayaran Anda telah kami terima dan sedang diverifikasi resepsionis.'
                                  : 'Lakukan pembayaran uang muka (DP) untuk dapat mengonfirmasi kedatangan.'}
                              </span>
                            )}
                          {isCheckedIn && r.payment_status !== 'lunas' && (
                            <span>
                              {pendingPay > 0
                                ? 'Pembayaran pelunasan Anda sedang diverifikasi resepsionis.'
                                : 'Selesaikan sisa pembayaran sebelum mengajukan konfirmasi check-out.'}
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
                              Lakukan Pembayaran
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
                                ? 'Menunggu Konfirmasi Check-in'
                                : processingId === `ci-${r.id}`
                                  ? 'Mengirim...'
                                  : 'Ajukan Check-in'}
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
                                ? 'Menunggu Konfirmasi Check-out'
                                : processingId === `co-${r.id}`
                                  ? 'Mengirim...'
                                  : 'Ajukan Check-out'}
                            </TactileActionButton>
                          )}

                          {isBooked && (
                            <button
                              type="button"
                              onClick={() => openCancelModal(r)}
                              className="btn-4space-danger-outline rounded-lg px-3.5 py-2 text-xs font-semibold"
                            >
                              Batalkan Pesanan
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
              <h2 className="text-base font-bold text-[#1B5140]">
                Pesan Kamar Baru
              </h2>
              <p className="mt-1 text-xs text-[#52615B]">
                Pilih tanggal menginap dan kamar yang tersedia. Pesanan Anda akan segera dikonfirmasi oleh resepsionis kami.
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
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                {availError}
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-8">
                <h3 className="text-sm font-bold text-[#1B5140]">
                  Kamar Tersedia ({availability?.rooms?.length ?? 0} kamar)
                </h3>

                {loadingAvail ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="h-32 animate-pulse rounded-2xl border border-[#C4A46A]/25 bg-[#FCFBF8]" />
                    ))}
                  </div>
                ) : (availability?.rooms || []).length === 0 ? (
                  <div className="rounded-2xl border border-[#C4A46A]/25 bg-[#FCFBF8] p-8 text-center text-sm text-[#52615B]">
                    Belum ada kamar yang tersedia pada tanggal tersebut. Silakan pilih jadwal lain.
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
                            isSelected ? 'border-[#1B5140] ring-2 ring-[#1B5140]' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-[11px] uppercase text-[#C4A46A]">
                                Lantai {room.floor}
                              </span>
                              <h4 className="text-base font-bold text-[#1B5140]">
                                Kamar {room.room_number}
                              </h4>
                              <p className="text-xs font-medium text-[#52615B]">
                                {room.room_type_name} · Maks {room.capacity} orang
                              </p>
                            </div>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                isSelected
                                  ? 'bg-[#1B5140] text-[#F2EEE4]'
                                  : 'bg-[#F2EEE4] text-[#1B5140]'
                              }`}
                            >
                              {isSelected ? 'Dipilih' : 'Pilih'}
                            </span>
                          </div>

                          <div className="mt-3 flex items-baseline justify-between border-t border-[#C4A46A]/18 pt-2.5">
                            <span className="text-xs text-[#52615B]">
                              {availability?.nights || 1} malam
                            </span>
                            <span className="text-base font-bold tabular-nums text-[#1B5140]">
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
                    <h3 className="text-base font-bold text-[#1B5140]">Ringkasan Pemesanan</h3>

                    <div className="space-y-1.5 text-xs text-[#52615B]">
                      <div className="flex justify-between">
                        <span>Tanggal Menginap</span>
                        <span className="font-semibold text-[#1C2622]">
                          {formatDateRangeID(checkInDate, checkOutDate)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Lama Menginap</span>
                        <span className="font-semibold text-[#1C2622]">
                          {availability?.nights || 0} malam
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Kamar Pilihan</span>
                        <span className="font-semibold text-[#1C2622]">
                          {selectedRooms.length > 0
                            ? selectedRooms.map((r) => `#${r.room_number}`).join(', ')
                            : '-'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Kapasitas Kamar</span>
                        <span className="font-semibold text-[#1C2622]">
                          {totalSelectedCapacity} tamu (Dipilih: {guestCount || 0})
                        </span>
                      </div>
                    </div>

                    <FormField label="Permintaan Khusus (Opsional)" htmlFor="booking-notes">
                      <TextareaInput
                        id="booking-notes"
                        rows={2}
                        placeholder="Contoh: perkiraan tiba pukul 16.00 atau kamar berdekatan"
                        value={bookingNotes}
                        onChange={(e) => setBookingNotes(e.target.value)}
                      />
                    </FormField>

                    <div className="border-t border-[#C4A46A]/25 pt-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-xs font-medium text-[#52615B]">Total Biaya</span>
                        <span className="text-xl font-bold tabular-nums text-[#1B5140]">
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
                      {isSubmittingBooking ? 'Memproses pesanan...' : 'Konfirmasi Pemesanan'}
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
              <div className="rounded-2xl border border-[#C4A46A]/25 bg-[#FCFBF8] p-10 text-center text-sm text-[#52615B]">
                Belum ada riwayat pembayaran.
              </div>
            ) : (
              <HotelSpotlightCard variant="light" interactive={false} className="overflow-hidden">
                <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Riwayat pembayaran tamu">
                  <table className="min-w-full divide-y divide-[#C4A46A]/22 text-left text-sm">
                    <thead className="bg-[#F2EEE4]/85 text-xs font-semibold uppercase tracking-wider text-[#1B5140]">
                      <tr>
                        <th className="px-5 py-3">Tanggal</th>
                        <th className="px-5 py-3">Kode Reservasi</th>
                        <th className="px-5 py-3">Jenis</th>
                        <th className="px-5 py-3">Metode</th>
                        <th className="px-5 py-3 text-right">Jumlah</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#C4A46A]/15">
                      {payments.map((p) => (
                        <tr key={p.id} className="transition-colors hover:bg-[#F2EEE4]/45">
                          <td className="px-5 py-3 whitespace-nowrap text-[#1C2622]">
                            {formatDateID(p.payment_date)}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs font-semibold text-[#1B5140]">
                            {p.reservation_code}
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge type="transaction" value={p.transaction_type} />
                          </td>
                          <td className="px-5 py-3 text-[#1C2622]">
                            {formatPaymentMethod(p.payment_method)}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <CurrencyText
                              amount={p.transaction_type === 'refund' ? -Number(p.amount) : p.amount}
                              className={
                                p.transaction_type === 'refund'
                                  ? 'font-semibold text-rose-700'
                                  : 'font-semibold text-[#1B5140]'
                              }
                            />
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge type="payment_validation" value={p.validation_status} />
                          </td>
                          <td className="px-5 py-3 text-xs text-[#52615B]">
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
        title={`Kirim Pembayaran (${payModalReservation?.reservation_code || ''})`}
      >
        <form onSubmit={handleSubmitPayment} className="space-y-4">
          {payFormError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {payFormError}
            </div>
          )}

          <div className="rounded-xl border border-[#C4A46A]/25 bg-[#F2EEE4]/70 p-3.5 text-xs text-[#52615B]">
            <p>
              Pembayaran Anda akan segera diperiksa oleh resepsionis kami. Status tagihan akan diperbarui setelah verifikasi selesai.
            </p>
            {payModalReservation && (
              <p className="mt-1 font-semibold text-[#1B5140]">
                Batas pembayaran saat ini:{' '}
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
            label="Jumlah Pembayaran (Rp)"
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

          <FormField label="Keterangan / Referensi Transfer" htmlFor="tamu-pay-notes">
            <TextareaInput
              id="tamu-pay-notes"
              rows={2}
              placeholder="Contoh: Transfer BCA a.n. Budi"
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
            />
          </FormField>

          <div className="flex justify-end gap-2.5 border-t border-[#C4A46A]/20 pt-4">
            <button
              type="button"
              onClick={() => setPayModalReservation(null)}
              className="btn-4space-secondary rounded-lg px-4 py-2 text-sm"
            >
              Batal
            </button>
            <TactileActionButton
              type="submit"
              variant="primary"
              disabled={isSubmittingPay}
              className="rounded-lg px-4 py-2 text-sm"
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
        title={`Batalkan Pesanan (${cancelTarget?.reservation_code || ''})`}
      >
        <form onSubmit={handleCancelBooking} className="space-y-4">
          {cancelError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {cancelError}
            </div>
          )}

          <p className="text-sm text-[#52615B]">
            Pesanan yang dibatalkan akan melepas ketersediaan kamar Anda. Yakin ingin melanjutkan?
          </p>

          {Number(cancelTarget?.net_paid || 0) > 0 && (
            <FormField label="Metode Pengembalian Dana (Refund)" htmlFor="tamu-refund-method" required>
              <SelectInput
                id="tamu-refund-method"
                value={refundMethod}
                onChange={(e) => setRefundMethod(e.target.value)}
              >
                <option value="">Pilih metode pengembalian dana</option>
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
              placeholder="Contoh: perubahan jadwal perjalanan"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </FormField>

          <div className="flex justify-end gap-2.5 border-t border-[#C4A46A]/20 pt-4">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="btn-4space-secondary rounded-lg px-4 py-2 text-sm"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={isCancelling}
              className="btn-4space-danger rounded-lg px-4 py-2 text-sm"
            >
              {isCancelling ? 'Membatalkan...' : 'Ya, Batalkan Pesanan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
