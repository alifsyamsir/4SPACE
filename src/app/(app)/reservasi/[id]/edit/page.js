'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/ToastProvider';
import PageHeader from '@/components/ui/PageHeader';
import CurrencyText from '@/components/ui/CurrencyText';
import StatusBadge from '@/components/ui/StatusBadge';
import Modal from '@/components/ui/Modal';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
  getFieldError,
} from '@/components/ui/FormField';
import { availabilityApi, reservationsApi, roomTypesApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import {
  PAYMENT_METHOD_OPTIONS,
  formatRupiah,
  getTodayDateString,
} from '@/lib/format';

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export default function EditReservationPage() {
  const params = useParams();
  const router = useRouter();
  const toast = useToast();
  const reservationId = params?.id;

  const today = useMemo(() => getTodayDateString(), []);

  const [reservation, setReservation] = useState(null);
  const [roomTypes, setRoomTypes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Form state
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [guestCount, setGuestCount] = useState('1');
  const [selectedRoomIds, setSelectedRoomIds] = useState([]);
  const [notes, setNotes] = useState('');

  // Availability state
  const [roomTypeFilter, setRoomTypeFilter] = useState('');
  const [availability, setAvailability] = useState(null);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [availError, setAvailError] = useState('');

  // Auto-refund confirmation modal state
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundMethod, setRefundMethod] = useState('');
  const [refundErrors, setRefundErrors] = useState({});

  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!reservationId) return;
    let active = true;
    Promise.all([reservationsApi.get(reservationId), roomTypesApi.list()])
      .then(([resvRes, rtRes]) => {
        if (!active) return;
        const r = resvRes.data;
        setReservation(r);
        setRoomTypes(rtRes.data || []);
        setCheckInDate(r.check_in_date);
        setCheckOutDate(r.check_out_date);
        setGuestCount(String(r.guest_count));
        setSelectedRoomIds((r.rooms || []).map((rm) => rm.room_id));
        setNotes(r.notes || '');
      })
      .catch((err) => {
        if (active) setLoadError(extractFormErrors(err).message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reservationId]);

  useEffect(() => {
    if (!reservation || reservation.status !== 'dipesan') return;
    if (!checkInDate || !checkOutDate) return;

    let active = true;
    const timer = setTimeout(() => {
      if (!active) return;
      setLoadingAvail(true);
      setAvailError('');

      availabilityApi
        .check({
          check_in_date: checkInDate,
          check_out_date: checkOutDate,
          room_type_id: roomTypeFilter || undefined,
          exclude_reservation_id: reservation.id,
        })
        .then((res) => {
          if (!active) return;
          setAvailability(res.data);
          setFieldErrors((prev) => ({ ...prev, check_in_date: '', check_out_date: '' }));
          if (!roomTypeFilter) {
            const validIds = new Set((res.data?.rooms || []).map((r) => r.id));
            setSelectedRoomIds((prev) => prev.filter((id) => validIds.has(id)));
          }
        })
        .catch((err) => {
          if (!active) return;
          const parsed = extractFormErrors(err);
          setAvailability(null);
          if (Object.keys(parsed.fieldErrors).length > 0) {
            setFieldErrors((prev) => ({ ...prev, ...parsed.fieldErrors }));
          } else {
            setAvailError(parsed.message);
          }
        })
        .finally(() => {
          if (active) setLoadingAvail(false);
        });
    }, 100);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [reservation, checkInDate, checkOutDate, roomTypeFilter]);

  // Snapshot harga kamar yang sudah ada di reservasi (sesuai BR-08)
  const snapshotPriceMap = useMemo(() => {
    const map = new Map();
    for (const rm of reservation?.rooms || []) {
      map.set(rm.room_id, Number(rm.price_per_night));
    }
    return map;
  }, [reservation]);

  const availableRooms = useMemo(() => availability?.rooms || [], [availability]);

  const selectedRooms = useMemo(() => {
    return availableRooms
      .filter((r) => selectedRoomIds.includes(r.id))
      .map((r) => ({
        ...r,
        effective_price: snapshotPriceMap.get(r.id) ?? Number(r.price_per_night),
        is_snapshot: snapshotPriceMap.has(r.id),
      }));
  }, [availableRooms, selectedRoomIds, snapshotPriceMap]);

  const nights = availability?.nights || 0;
  const totalCapacity = selectedRooms.reduce((sum, r) => sum + Number(r.capacity || 0), 0);
  const newTotalAmount = selectedRooms.reduce(
    (sum, r) => sum + r.effective_price * nights,
    0
  );

  const netPaid = Number(reservation?.billing?.net_paid || 0);
  const needsRefund = selectedRooms.length > 0 && nights > 0 && newTotalAmount < netPaid;
  const refundAmount = needsRefund ? netPaid - newTotalAmount : 0;

  const parsedGuestCount = Number(guestCount) || 0;
  const isCapacityInsufficient =
    selectedRooms.length > 0 && parsedGuestCount > totalCapacity;

  const toggleRoom = (id) => {
    setSelectedRoomIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    if (fieldErrors.room_ids) {
      setFieldErrors((prev) => ({ ...prev, room_ids: '' }));
    }
  };

  const executeUpdate = async (chosenRefundMethod) => {
    setFormError('');
    setFieldErrors({});
    setRefundErrors({});
    setIsSubmitting(true);

    try {
      const payload = {
        check_in_date: checkInDate,
        check_out_date: checkOutDate,
        guest_count: guestCount === '' ? '' : Number(guestCount),
        room_ids: selectedRoomIds,
        notes: notes.trim() || null,
        ...(needsRefund ? { refund_method: chosenRefundMethod } : {}),
      };

      const res = await reservationsApi.update(reservationId, payload);
      setRefundModalOpen(false);
      toast.success(
        res.data?.refund_created
          ? `Reservasi diperbarui dan refund selisih ${formatRupiah(
              res.data.refund_created.amount
            )} dicatat.`
          : res.message || 'Reservasi berhasil diperbarui.'
      );
      router.push(`/reservasi/${reservationId}`);
    } catch (err) {
      const parsed = extractFormErrors(err);
      if (parsed.fieldErrors?.refund_method) {
        setRefundErrors({ refund_method: parsed.fieldErrors.refund_method });
        setRefundModalOpen(true);
      } else if (Object.keys(parsed.fieldErrors).length > 0) {
        setRefundModalOpen(false);
        setFieldErrors(parsed.fieldErrors);
      } else {
        setRefundModalOpen(false);
        setFormError(parsed.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (needsRefund) {
      setRefundErrors({});
      setRefundModalOpen(true);
      return;
    }
    executeUpdate(undefined);
  };

  const handleConfirmRefundModal = (e) => {
    e.preventDefault();
    if (!refundMethod) {
      setRefundErrors({
        refund_method: 'Metode refund wajib dipilih karena terjadi kelebihan bayar.',
      });
      return;
    }
    executeUpdate(refundMethod);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 animate-pulse rounded-lg bg-slate-200" />
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (loadError || !reservation) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
        <p className="text-sm font-medium text-rose-700">
          {loadError || 'Reservasi tidak ditemukan.'}
        </p>
        <Link
          href="/reservasi"
          className="mt-4 inline-flex rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700"
        >
          Kembali ke Daftar Reservasi
        </Link>
      </div>
    );
  }

  if (reservation.status !== 'dipesan') {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
        <p className="text-sm font-medium text-amber-800">
          Reservasi <span className="font-mono">{reservation.reservation_code}</span> berstatus{' '}
          <strong>{reservation.status}</strong> sehingga tidak dapat diubah lagi (hanya reservasi{' '}
          <strong>dipesan</strong> yang dapat diubah).
        </p>
        <Link
          href={`/reservasi/${reservation.id}`}
          className="mt-4 inline-flex rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Kembali ke Detail Reservasi
        </Link>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={`Edit Reservasi ${reservation.reservation_code}`}
        subtitle={`Tamu: ${reservation.guest?.full_name} · Tarif kamar lama tetap memakai snapshot harga awal.`}
        actions={
          <Link
            href={`/reservasi/${reservation.id}`}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            &larr; Kembali ke Detail
          </Link>
        }
      />

      {formError && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleFormSubmit} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Kolom Kiri */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h2 className="border-b border-slate-100 pb-3 text-base font-semibold text-slate-800">
              1. Jadwal &amp; Jumlah Tamu
            </h2>

            <div className="rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm">
              <p className="text-xs text-slate-500">Tamu Terdaftar</p>
              <p className="font-semibold text-slate-800">{reservation.guest?.full_name}</p>
              <p className="font-mono text-xs text-slate-500">
                {reservation.guest?.identity_number}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Tanggal Check-in"
                htmlFor="edit-check-in"
                required
                error={getFieldError(fieldErrors, 'check_in_date')}
                hint={
                  checkInDate !== reservation.check_in_date
                    ? 'Tanggal diubah: minimal hari ini'
                    : undefined
                }
              >
                <TextInput
                  id="edit-check-in"
                  name="check_in_date"
                  type="date"
                  min={checkInDate === reservation.check_in_date ? undefined : today}
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  error={getFieldError(fieldErrors, 'check_in_date')}
                />
              </FormField>

              <FormField
                label="Tanggal Check-out"
                htmlFor="edit-check-out"
                required
                error={getFieldError(fieldErrors, 'check_out_date')}
              >
                <TextInput
                  id="edit-check-out"
                  name="check_out_date"
                  type="date"
                  min={addDays(checkInDate || today, 1)}
                  value={checkOutDate}
                  onChange={(e) => setCheckOutDate(e.target.value)}
                  error={getFieldError(fieldErrors, 'check_out_date')}
                />
              </FormField>
            </div>

            <FormField
              label="Jumlah Tamu"
              htmlFor="edit-guest-count"
              required
              error={getFieldError(fieldErrors, 'guest_count')}
              hint={`Kapasitas kamar terpilih: ${totalCapacity} tamu`}
            >
              <TextInput
                id="edit-guest-count"
                name="guest_count"
                type="number"
                min="1"
                step="1"
                value={guestCount}
                onChange={(e) => setGuestCount(e.target.value)}
                error={getFieldError(fieldErrors, 'guest_count')}
                className="tabular-nums text-right"
              />
            </FormField>

            {isCapacityInsufficient && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Jumlah tamu ({parsedGuestCount}) melebihi kapasitas kamar terpilih ({totalCapacity}).
              </div>
            )}

            <FormField
              label="Catatan Reservasi"
              htmlFor="edit-notes"
              error={getFieldError(fieldErrors, 'notes')}
            >
              <TextareaInput
                id="edit-notes"
                name="notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                error={getFieldError(fieldErrors, 'notes')}
              />
            </FormField>
          </div>
        </div>

        {/* Kolom Kanan */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-800">
                  2. Kamar Tersedia ({availableRooms.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Kamar yang sedang dipilih pada reservasi ini otomatis diikutsertakan dalam pengecekan
                </p>
              </div>
              <div className="w-full sm:w-48">
                <SelectInput
                  value={roomTypeFilter}
                  onChange={(e) => setRoomTypeFilter(e.target.value)}
                >
                  <option value="">Semua Tipe Kamar</option>
                  {roomTypes.map((rt) => (
                    <option key={rt.id} value={rt.id}>
                      {rt.name}
                    </option>
                  ))}
                </SelectInput>
              </div>
            </div>

            {getFieldError(fieldErrors, 'room_ids') && (
              <p className="mb-3 text-xs font-medium text-rose-600" role="alert">
                {getFieldError(fieldErrors, 'room_ids')}
              </p>
            )}

            {availError && (
              <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {availError}
              </div>
            )}

            {loadingAvail ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {availableRooms.map((room) => {
                  const checked = selectedRoomIds.includes(room.id);
                  const effectivePrice = snapshotPriceMap.get(room.id) ?? Number(room.price_per_night);
                  const isSnapshot = snapshotPriceMap.has(room.id);
                  return (
                    <label
                      key={room.id}
                      className={`flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition ${
                        checked
                          ? 'border-emerald-600 bg-emerald-50/40 ring-2 ring-emerald-600/20'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRoom(room.id)}
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                          />
                          <div>
                            <p className="font-mono text-sm font-bold text-slate-800">
                              Kamar {room.room_number}
                            </p>
                            <p className="text-xs text-slate-500">
                              {room.room_type_name} &middot; Maks {room.capacity} tamu
                              {isSnapshot && ' · Snapshot'}
                            </p>
                          </div>
                        </div>
                        <StatusBadge type="room" value={room.status} />
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                        <span className="text-slate-500">
                          <CurrencyText amount={effectivePrice} /> / malam
                        </span>
                        <CurrencyText
                          amount={effectivePrice * nights}
                          className="font-semibold text-emerald-700"
                        />
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Ringkasan Biaya Baru vs Pembayaran Masuk */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <h2 className="text-base font-semibold text-slate-800">
              3. Perbandingan Biaya &amp; Penyesuaian Refund
            </h2>

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Total Biaya Sebelumnya</span>
                <CurrencyText amount={reservation.billing?.total_amount} />
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Dana Bersih Sudah Masuk</span>
                <CurrencyText amount={netPaid} className="font-semibold text-emerald-700" />
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                <span className="font-semibold text-slate-800">
                  Total Biaya Baru ({nights} malam)
                </span>
                <CurrencyText
                  amount={newTotalAmount}
                  className="text-lg font-bold text-slate-800"
                />
              </div>
            </div>

            {needsRefund && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
                <div className="flex items-center justify-between font-semibold text-sm">
                  <span>Kelebihan Bayar (Wajib Refund Otomatis)</span>
                  <CurrencyText amount={refundAmount} className="text-rose-700 font-bold" />
                </div>
                <p className="mt-1">
                  Total biaya baru lebih kecil dari pembayaran yang sudah masuk. Saat menyimpan,
                  Anda wajib memilih metode pengembalian dana (<code>refund_method</code>).
                </p>
              </div>
            )}

            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <Link
                href={`/reservasi/${reservation.id}`}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={isSubmitting || selectedRooms.length === 0 || isCapacityInsufficient}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting
                  ? 'Menyimpan...'
                  : needsRefund
                    ? 'Lanjut Konfirmasi Refund & Simpan'
                    : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Modal Konfirmasi Penyesuaian Biaya & Pilihan Refund Method */}
      <Modal
        open={refundModalOpen}
        title="Konfirmasi Pengembalian Dana Selisih"
        subtitle="Perubahan reservasi menurunkan total tagihan di bawah dana yang telah dibayarkan."
        onClose={() => !isSubmitting && setRefundModalOpen(false)}
      >
        <form onSubmit={handleConfirmRefundModal} noValidate className="space-y-4">
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-2 text-sm">
            <div className="flex items-center justify-between text-slate-700">
              <span>Dana Bersih Masuk</span>
              <CurrencyText amount={netPaid} className="font-medium" />
            </div>
            <div className="flex items-center justify-between text-slate-700">
              <span>Total Biaya Baru</span>
              <CurrencyText amount={newTotalAmount} className="font-medium" />
            </div>
            <div className="flex items-center justify-between border-t border-rose-200 pt-2 font-bold text-rose-700">
              <span>Nominal Refund Otomatis</span>
              <CurrencyText amount={refundAmount} />
            </div>
          </div>

          <FormField
            label="Metode Pengembalian Dana (Refund)"
            htmlFor="edit-refund-method"
            required
            error={getFieldError(refundErrors, 'refund_method')}
          >
            <SelectInput
              id="edit-refund-method"
              name="refund_method"
              value={refundMethod}
              onChange={(e) => {
                setRefundMethod(e.target.value);
                if (refundErrors.refund_method) {
                  setRefundErrors((prev) => ({ ...prev, refund_method: '' }));
                }
              }}
              error={getFieldError(refundErrors, 'refund_method')}
            >
              <option value="">Pilih metode refund...</option>
              {PAYMENT_METHOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setRefundModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Memproses...' : 'Konfirmasi Refund & Simpan Perubahan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
