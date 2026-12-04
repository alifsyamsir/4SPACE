'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/ToastProvider';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import CurrencyText from '@/components/ui/CurrencyText';
import DataTable from '@/components/ui/DataTable';
import Modal from '@/components/ui/Modal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import PaymentModal from '@/components/payments/PaymentModal';
import {
  FormField,
  SelectInput,
  TextareaInput,
  getFieldError,
} from '@/components/ui/FormField';
import { paymentsApi, reservationsApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import {
  PAYMENT_METHOD_OPTIONS,
  formatDateID,
  formatDateRangeID,
  formatDateTimeID,
  formatPaymentMethod,
  formatRupiah,
} from '@/lib/format';

const TIMELINE_STEPS = [
  { key: 'dipesan', label: 'Dipesan' },
  { key: 'check_in', label: 'Check-in' },
  { key: 'selesai', label: 'Selesai' },
];

export default function ReservationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const reservationId = params?.id;

  const [reservation, setReservation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  // Action dialogs
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkOutOpen, setCheckOutOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Cancel modal state
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [refundMethod, setRefundMethod] = useState('');
  const [cancelFieldErrors, setCancelFieldErrors] = useState({});
  const [cancelFormError, setCancelFormError] = useState('');

  const triggerReload = useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!reservationId) return;
    let active = true;
    reservationsApi
      .get(reservationId)
      .then((res) => {
        if (active) {
          setReservation(res.data);
          setErrorMsg('');
        }
      })
      .catch((err) => {
        if (active) setErrorMsg(extractFormErrors(err).message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reservationId, reloadKey]);

  const handleCheckIn = async () => {
    setIsProcessing(true);
    try {
      const res = await reservationsApi.checkIn(reservationId, { action: 'approve' });
      setReservation(res.data);
      setCheckInOpen(false);
      toast.success(res.message || 'Check-in berhasil.');
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRejectCheckInRequest = async () => {
    setIsProcessing(true);
    try {
      const res = await reservationsApi.checkIn(reservationId, { action: 'reject' });
      setReservation(res.data);
      toast.success(res.message || 'Permintaan check-in tamu ditolak.');
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCheckOut = async () => {
    setIsProcessing(true);
    try {
      const res = await reservationsApi.checkOut(reservationId, { action: 'approve' });
      setReservation(res.data);
      setCheckOutOpen(false);
      toast.success(res.message || 'Check-out berhasil.');
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRejectCheckOutRequest = async () => {
    setIsProcessing(true);
    try {
      const res = await reservationsApi.checkOut(reservationId, { action: 'reject' });
      setReservation(res.data);
      toast.success(res.message || 'Permintaan check-out tamu ditolak.');
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleValidateBooking = async (action) => {
    setIsProcessing(true);
    try {
      const res = await reservationsApi.validateBooking(reservationId, { action });
      setReservation(res.data);
      toast.success(res.message || 'Status booking diperbarui.');
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleValidatePayment = async (paymentId, action) => {
    setIsProcessing(true);
    try {
      const res = await paymentsApi.validate(paymentId, { action });
      toast.success(res.message || 'Validasi pembayaran berhasil.');
      triggerReload();
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsProcessing(false);
    }
  };

  const openCancelModal = () => {
    setCancelReason('');
    setRefundMethod('');
    setCancelFieldErrors({});
    setCancelFormError('');
    setCancelModalOpen(true);
  };

  const handleCancelReservation = async (e) => {
    e.preventDefault();
    setCancelFieldErrors({});
    setCancelFormError('');

    const netPaid = Number(reservation?.billing?.net_paid || 0);
    if (netPaid > 0 && !refundMethod) {
      setCancelFieldErrors({
        refund_method: 'Metode refund wajib dipilih karena sudah ada pembayaran masuk.',
      });
      return;
    }

    setIsProcessing(true);
    try {
      const res = await reservationsApi.cancel(reservationId, {
        cancellation_reason: cancelReason.trim() || null,
        ...(netPaid > 0 ? { refund_method: refundMethod } : {}),
      });
      setReservation(res.data);
      setCancelModalOpen(false);
      toast.success(
        res.data?.refund_created
          ? `Reservasi dibatalkan dan refund ${formatRupiah(res.data.refund_created.amount)} dicatat.`
          : res.message || 'Reservasi berhasil dibatalkan.'
      );
    } catch (err) {
      const parsed = extractFormErrors(err);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setCancelFieldErrors(parsed.fieldErrors);
      } else {
        setCancelFormError(parsed.message);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeleteReservation = async () => {
    setIsProcessing(true);
    try {
      const res = await reservationsApi.remove(reservationId);
      toast.success(res.message || 'Reservasi berhasil dihapus.');
      router.replace('/reservasi');
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading && !reservation) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-72 animate-pulse rounded-lg bg-slate-200" />
        <div className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (errorMsg || !reservation) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
        <p className="text-sm font-medium text-rose-700">
          {errorMsg || 'Reservasi tidak ditemukan.'}
        </p>
        <Link
          href="/reservasi"
          className="mt-4 inline-flex rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Kembali ke Daftar Reservasi
        </Link>
      </div>
    );
  }

  const { billing, guest, rooms = [], payments = [] } = reservation;
  const netPaid = Number(billing?.net_paid || 0);
  const remainingBalance = Number(billing?.remaining_balance || 0);
  const paymentStatus = billing?.payment_status;

  const isBooked = reservation.status === 'dipesan';
  const isCheckedIn = reservation.status === 'check_in';
  const isBookingPending = reservation.booking_validation_status === 'menunggu';
  const isBookingApproved = reservation.booking_validation_status === 'disetujui';
  const canRecordPayment =
    ['dipesan', 'check_in'].includes(reservation.status) &&
    reservation.booking_validation_status !== 'ditolak' &&
    paymentStatus !== 'lunas';
  const canEdit = isBooked && reservation.booking_validation_status !== 'ditolak';
  const canCancel = isBooked;
  const canPhysicalDelete = isAdmin && isBooked && payments.length === 0;

  // Guardrails Check-in & Check-out
  const roomsNotReady = rooms.filter((rm) => rm.room_status !== 'tersedia');
  const checkInBlockedByValidation = !isBookingApproved;
  const checkInBlockedByPayment = paymentStatus === 'belum_bayar';
  const checkInBlockedByRoom = roomsNotReady.length > 0;
  const canCheckIn =
    isBooked && !checkInBlockedByValidation && !checkInBlockedByPayment && !checkInBlockedByRoom;
  const checkInTooltip = checkInBlockedByValidation
    ? 'Booking kamar harus divalidasi dan disetujui terlebih dahulu'
    : checkInBlockedByPayment
      ? 'Minimal pembayaran DP tervalidasi diperlukan sebelum check-in'
      : checkInBlockedByRoom
        ? `Kamar ${roomsNotReady.map((r) => `${r.room_number} (${r.room_status})`).join(', ')} belum siap`
        : 'Proses check-in tamu';

  const canCheckOut = isCheckedIn && paymentStatus === 'lunas';
  const checkOutTooltip =
    paymentStatus !== 'lunas'
      ? `Sisa tagihan ${formatRupiah(remainingBalance)} harus dilunasi sebelum check-out`
      : 'Proses check-out dan kosongkan kamar';

  const activeStepIndex = TIMELINE_STEPS.findIndex((s) => s.key === reservation.status);

  const roomColumns = [
    {
      key: 'room_number',
      label: 'No. Kamar',
      render: (row) => (
        <span className="font-mono text-sm font-bold text-slate-800">{row.room_number}</span>
      ),
    },
    {
      key: 'room_type_name',
      label: 'Tipe Kamar',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">{row.room_type_name}</p>
          <p className="text-xs text-slate-500">
            Lantai {row.floor} &middot; Maks {row.capacity} tamu
          </p>
        </div>
      ),
    },
    {
      key: 'room_status',
      label: 'Status Kamar Saat Ini',
      render: (row) => <StatusBadge type="room" value={row.room_status} />,
    },
    {
      key: 'price_per_night',
      label: 'Tarif / Malam (Snapshot)',
      align: 'right',
      render: (row) => <CurrencyText amount={row.price_per_night} />,
    },
    {
      key: 'nights',
      label: 'Malam',
      align: 'right',
      render: (row) => <span className="tabular-nums">{row.nights}</span>,
    },
    {
      key: 'subtotal',
      label: 'Subtotal',
      align: 'right',
      render: (row) => (
        <CurrencyText amount={row.subtotal} className="font-semibold text-slate-800" />
      ),
    },
  ];

  const paymentColumns = [
    {
      key: 'payment_date',
      label: 'Tanggal',
      render: (row) => (
        <span className="whitespace-nowrap text-slate-700">
          {formatDateID(row.payment_date)}
        </span>
      ),
    },
    {
      key: 'transaction_type',
      label: 'Tipe',
      render: (row) => <StatusBadge type="transaction" value={row.transaction_type} />,
    },
    {
      key: 'payment_method',
      label: 'Metode',
      render: (row) => (
        <span className="text-slate-700">{formatPaymentMethod(row.payment_method)}</span>
      ),
    },
    {
      key: 'amount',
      label: 'Nominal',
      align: 'right',
      render: (row) => (
        <CurrencyText
          amount={row.transaction_type === 'refund' ? -Number(row.amount) : row.amount}
          className={
            row.transaction_type === 'refund'
              ? 'font-semibold text-rose-600'
              : 'font-semibold text-emerald-700'
          }
        />
      ),
    },
    {
      key: 'validation_status',
      label: 'Validasi',
      render: (row) => <StatusBadge type="payment_validation" value={row.validation_status} />,
    },
    {
      key: 'recorded_by_name',
      label: 'Penginput',
      render: (row) => <span className="text-slate-700">{row.recorded_by_name}</span>,
    },
    {
      key: 'notes',
      label: 'Catatan',
      render: (row) => (
        <span className="text-xs text-slate-500">{row.validation_note || row.notes || '-'}</span>
      ),
    },
    {
      key: 'actions',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        if (row.transaction_type !== 'pembayaran' || row.validation_status !== 'menunggu') {
          return <span className="text-xs text-slate-400">-</span>;
        }
        return (
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => handleValidatePayment(row.id, 'approve')}
              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Validasi
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => handleValidatePayment(row.id, 'reject')}
              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              Tolak
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{reservation.reservation_code}</span>
            <StatusBadge type="reservation" value={reservation.status} />
            <StatusBadge type="booking_validation" value={reservation.booking_validation_status} />
            <StatusBadge type="payment" value={paymentStatus} />
          </span>
        }
        subtitle={`Dibuat oleh ${reservation.created_by?.full_name || '-'} pada ${formatDateTimeID(
          reservation.created_at
        )}`}
        actions={
          <Link
            href="/reservasi"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            &larr; Kembali ke Daftar
          </Link>
        }
      />

      {/* Timeline & Panel Aksi Operasional */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          {/* Status Timeline */}
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Alur Status Reservasi
            </p>
            {reservation.status === 'dibatalkan' ? (
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge type="reservation" value="dibatalkan" />
                {reservation.cancellation_reason && (
                  <span className="text-xs text-slate-600">
                    Alasan: {reservation.cancellation_reason}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {TIMELINE_STEPS.map((step, idx) => {
                  const isPassed = activeStepIndex >= idx;
                  const isCurrent = activeStepIndex === idx;
                  return (
                    <div key={step.key} className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                          isCurrent
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : isPassed
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        {idx + 1}. {step.label}
                      </span>
                      {idx < TIMELINE_STEPS.length - 1 && (
                        <span className="text-slate-300">&rarr;</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Action Buttons with Guardrails */}
          <div className="flex flex-wrap items-center gap-2">
            {canRecordPayment && (
              <button
                type="button"
                onClick={() => setPaymentModalOpen(true)}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100"
              >
                + Catat Pembayaran
              </button>
            )}

            {isBooked && (
              <button
                type="button"
                disabled={!canCheckIn}
                title={checkInTooltip}
                onClick={() => setCheckInOpen(true)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  canCheckIn
                    ? 'bg-emerald-600 text-white shadow-xs hover:bg-emerald-700'
                    : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
                }`}
              >
                Proses Check-in
              </button>
            )}

            {isCheckedIn && (
              <>
                {paymentStatus !== 'lunas' && (
                  <button
                    type="button"
                    onClick={() => setPaymentModalOpen(true)}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-100"
                  >
                    Lunasi Tagihan
                  </button>
                )}
                <button
                  type="button"
                  disabled={!canCheckOut}
                  title={checkOutTooltip}
                  onClick={() => setCheckOutOpen(true)}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    canCheckOut
                      ? 'bg-indigo-600 text-white shadow-xs hover:bg-indigo-700'
                      : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
                  }`}
                >
                  Proses Check-out
                </button>
              </>
            )}

            {canEdit && (
              <Link
                href={`/reservasi/${reservation.id}/edit`}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Edit Reservasi
              </Link>
            )}

            {canCancel && (
              <button
                type="button"
                onClick={openCancelModal}
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
              >
                Batalkan Reservasi
              </button>
            )}

            {canPhysicalDelete && (
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-rose-700"
              >
                Hapus Fisik
              </button>
            )}
          </div>
        </div>

        {/* Banner Validasi Booking Tamu & Konfirmasi Check-in / Check-out */}
        {isBooked && isBookingPending && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <span>
              <strong>Booking Baru dari Tamu:</strong> Reservasi ini diajukan oleh akun tamu dan menunggu validasi resepsionis sebelum check-in dapat diproses.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleValidateBooking('approve')}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Setujui Booking
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => handleValidateBooking('reject')}
                className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                Tolak Booking
              </button>
            </div>
          </div>
        )}

        {isBooked && reservation.checkin_request_status === 'menunggu_validasi' && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
            <span>
              <strong>Konfirmasi Check-in dari Tamu:</strong> Tamu telah mengirim konfirmasi check-in dan menunggu validasi resepsionis.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canCheckIn || isProcessing}
                title={checkInTooltip}
                onClick={() => setCheckInOpen(true)}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                Validasi Check-in
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleRejectCheckInRequest}
                className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                Tolak Permintaan
              </button>
            </div>
          </div>
        )}

        {isCheckedIn && reservation.checkout_request_status === 'menunggu_validasi' && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-indigo-300 bg-indigo-50 px-4 py-3 text-xs text-indigo-900">
            <span>
              <strong>Konfirmasi Check-out dari Tamu:</strong> Tamu telah mengirim konfirmasi check-out dan menunggu validasi resepsionis.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canCheckOut || isProcessing}
                title={checkOutTooltip}
                onClick={() => setCheckOutOpen(true)}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Validasi Check-out
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleRejectCheckOutRequest}
                className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                Tolak Permintaan
              </button>
            </div>
          </div>
        )}

        {/* Guardrail Info Banners */}
        {isBooked && checkInBlockedByPayment && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            <span>
              Tombol <strong>Proses Check-in</strong> dinonaktifkan karena status pembayaran masih{' '}
              <strong>Belum Bayar</strong>. Catat DP atau pelunasan terlebih dahulu.
            </span>
            <button
              type="button"
              onClick={() => setPaymentModalOpen(true)}
              className="rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700"
            >
              Catat DP Sekarang
            </button>
          </div>
        )}

        {isCheckedIn && paymentStatus !== 'lunas' && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            <span>
              Tombol <strong>Proses Check-out</strong> dinonaktifkan karena masih terdapat sisa
              tagihan sebesar <strong>{formatRupiah(remainingBalance)}</strong>.
            </span>
            <button
              type="button"
              onClick={() => setPaymentModalOpen(true)}
              className="rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700"
            >
              Lunasi Sekarang
            </button>
          </div>
        )}
      </div>

      {/* Info Tamu, Jadwal, dan Ringkasan Tagihan */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Tamu & Jadwal (7 Cols) */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-800">Detail Tamu &amp; Jadwal</h2>
            <Link
              href={`/tamu/${guest?.id}`}
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Lihat Profil Tamu &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
            <div>
              <p className="text-xs text-slate-500">Nama Tamu</p>
              <p className="mt-0.5 font-semibold text-slate-800">{guest?.full_name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">NIK / Nomor Identitas</p>
              <p className="mt-0.5 font-mono text-xs font-medium text-slate-800">
                {guest?.identity_number}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Nomor Telepon</p>
              <p className="mt-0.5 tabular-nums text-slate-800">{guest?.phone}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Email</p>
              <p className="mt-0.5 text-slate-800">{guest?.email || '-'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Jadwal Check-in &ndash; Check-out</p>
              <p className="mt-0.5 font-medium text-slate-800">
                {formatDateRangeID(reservation.check_in_date, reservation.check_out_date)} (
                {reservation.nights} malam)
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Jumlah Tamu / Kapasitas</p>
              <p className="mt-0.5 tabular-nums text-slate-800">
                {reservation.guest_count} / {reservation.total_capacity} tamu
              </p>
            </div>
            <div className="sm:col-span-2 border-t border-slate-100 pt-3">
              <p className="text-xs text-slate-500">Catatan Reservasi</p>
              <p className="mt-0.5 text-slate-700">{reservation.notes || '-'}</p>
            </div>
          </div>
        </div>

        {/* Ringkasan Tagihan (5 Cols) */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-800">Ringkasan Tagihan</h2>
            <StatusBadge type="payment" value={paymentStatus} />
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total Biaya Kamar</span>
              <CurrencyText
                amount={billing?.total_amount}
                className="font-semibold text-slate-800"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total Pembayaran Tervalidasi</span>
              <CurrencyText amount={billing?.total_paid} className="text-emerald-700" />
            </div>
            {Number(billing?.pending_payment_amount || 0) > 0 && (
              <div className="flex items-center justify-between text-amber-700">
                <span>Menunggu Validasi Resepsionis</span>
                <CurrencyText amount={billing?.pending_payment_amount} className="font-semibold" />
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Total Refund</span>
              <CurrencyText amount={billing?.total_refunded} className="text-rose-600" />
            </div>
            <div className="flex items-center justify-between border-t border-slate-100 pt-2">
              <span className="font-medium text-slate-700">Pembayaran Bersih</span>
              <CurrencyText amount={netPaid} className="font-semibold text-slate-800" />
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <span className="font-semibold text-slate-800">Sisa Tagihan</span>
              <CurrencyText
                amount={remainingBalance}
                className={`text-lg font-bold ${
                  remainingBalance > 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Rincian Kamar */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-800">
          Rincian Kamar Dipesan ({rooms.length} unit)
        </h2>
        <DataTable columns={roomColumns} data={rooms} />
      </section>

      {/* Riwayat Pembayaran & Refund */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-800">
          Riwayat Pembayaran &amp; Refund ({payments.length} transaksi)
        </h2>
        <DataTable
          columns={paymentColumns}
          data={payments}
          emptyMessage="Belum ada catatan transaksi pembayaran pada reservasi ini."
        />
      </section>

      {/* Modal Catat Pembayaran */}
      <PaymentModal
        open={paymentModalOpen}
        fixedReservation={reservation}
        onClose={() => setPaymentModalOpen(false)}
        onSuccess={() => triggerReload()}
      />

      {/* Dialog Konfirmasi Check-in */}
      <ConfirmDialog
        open={checkInOpen}
        title={`Konfirmasi Check-in (${reservation.reservation_code})`}
        description={`Tamu ${guest?.full_name} akan check-in untuk kamar ${rooms
          .map((r) => r.room_number)
          .join(', ')}. Seluruh kamar terkait akan berubah menjadi status Terisi.`}
        variant="primary"
        confirmLabel="Ya, Proses Check-in"
        isLoading={isProcessing}
        onConfirm={handleCheckIn}
        onCancel={() => setCheckInOpen(false)}
      />

      {/* Dialog Konfirmasi Check-out */}
      <ConfirmDialog
        open={checkOutOpen}
        title={`Konfirmasi Check-out (${reservation.reservation_code})`}
        description={`Tamu ${guest?.full_name} akan menyelesaikan masa inap. Status reservasi menjadi Selesai dan kamar ${rooms
          .map((r) => r.room_number)
          .join(', ')} kembali Tersedia.`}
        variant="primary"
        confirmLabel="Ya, Proses Check-out"
        isLoading={isProcessing}
        onConfirm={handleCheckOut}
        onCancel={() => setCheckOutOpen(false)}
      />

      {/* Modal Konfirmasi Pembatalan (+ Wajib Refund Method jika netPaid > 0) */}
      <Modal
        open={cancelModalOpen}
        title={`Batalkan Reservasi ${reservation.reservation_code}`}
        subtitle="Reservasi yang dibatalkan akan mengembalikan ketersediaan kamar."
        onClose={() => !isProcessing && setCancelModalOpen(false)}
      >
        {cancelFormError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {cancelFormError}
          </div>
        )}

        <form onSubmit={handleCancelReservation} noValidate className="space-y-4">
          {netPaid > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-rose-800">
                  Pengembalian Dana (Refund) Otomatis
                </span>
                <CurrencyText
                  amount={netPaid}
                  className="text-base font-bold text-rose-700"
                />
              </div>
              <p className="text-xs text-rose-700">
                Karena reservasi ini sudah memiliki pembayaran bersih masuk, sistem akan mencatat
                transaksi refund penuh sebesar {formatRupiah(netPaid)}.
              </p>

              <FormField
                label="Metode Pengembalian Dana (Refund)"
                htmlFor="cancel-refund-method"
                required
                error={getFieldError(cancelFieldErrors, 'refund_method')}
              >
                <SelectInput
                  id="cancel-refund-method"
                  name="refund_method"
                  value={refundMethod}
                  onChange={(e) => {
                    setRefundMethod(e.target.value);
                    if (cancelFieldErrors.refund_method) {
                      setCancelFieldErrors((prev) => ({ ...prev, refund_method: '' }));
                    }
                  }}
                  error={getFieldError(cancelFieldErrors, 'refund_method')}
                >
                  <option value="">Pilih metode refund...</option>
                  {PAYMENT_METHOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </SelectInput>
              </FormField>
            </div>
          )}

          <FormField
            label="Alasan Pembatalan"
            htmlFor="cancel-reason"
            error={getFieldError(cancelFieldErrors, 'cancellation_reason')}
          >
            <TextareaInput
              id="cancel-reason"
              name="cancellation_reason"
              rows={3}
              placeholder="Contoh: Tamu membatalkan perjalanan (opsional)"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              error={getFieldError(cancelFieldErrors, 'cancellation_reason')}
            />
          </FormField>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => setCancelModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={isProcessing}
              className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {isProcessing ? 'Memproses...' : 'Ya, Batalkan Reservasi'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Dialog Konfirmasi Hapus Fisik (Admin Only) */}
      <ConfirmDialog
        open={deleteOpen}
        title={`Hapus Permanen Reservasi ${reservation.reservation_code}?`}
        description="Penghapusan fisik hanya tersedia untuk Admin pada reservasi 'dipesan' tanpa transaksi pembayaran. Data tidak dapat dipulihkan."
        variant="danger"
        confirmLabel="Ya, Hapus Permanen"
        isLoading={isProcessing}
        onConfirm={handleDeleteReservation}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
