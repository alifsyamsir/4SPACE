'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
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
import {
  availabilityApi,
  guestsApi,
  paymentsApi,
  reservationsApi,
  roomTypesApi,
} from '@/lib/api/endpoints';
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

function CreateReservationForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const today = useMemo(() => getTodayDateString(), []);
  const initialCheckIn = searchParams.get('check_in_date') || today;
  const initialCheckOut = searchParams.get('check_out_date') || addDays(initialCheckIn, 1);
  const initialRoomIds = useMemo(() => {
    const raw = searchParams.get('room_ids');
    if (!raw) return [];
    return raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
  }, [searchParams]);

  // Master data
  const [guests, setGuests] = useState([]);
  const [guestSearch, setGuestSearch] = useState('');
  const [roomTypes, setRoomTypes] = useState([]);

  // Main form state
  const [guestId, setGuestId] = useState('');
  const [checkInDate, setCheckInDate] = useState(initialCheckIn);
  const [checkOutDate, setCheckOutDate] = useState(initialCheckOut);
  const [guestCount, setGuestCount] = useState('1');
  const [selectedRoomIds, setSelectedRoomIds] = useState(initialRoomIds);
  const [notes, setNotes] = useState('');

  // Availability state
  const [roomTypeFilter, setRoomTypeFilter] = useState('');
  const [availability, setAvailability] = useState(null);
  const [loadingAvail, setLoadingAvail] = useState(false);
  const [availError, setAvailError] = useState('');

  // Optional initial payment state
  const [payNow, setPayNow] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('transfer_bank');
  const [payDate, setPayDate] = useState(today);
  const [payNotes, setPayNotes] = useState('');

  // Form submission & errors
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Quick add guest modal state
  const [guestModalOpen, setGuestModalOpen] = useState(false);
  const [guestForm, setGuestForm] = useState({
    full_name: '',
    identity_number: '',
    phone: '',
    email: '',
    address: '',
  });
  const [guestFieldErrors, setGuestFieldErrors] = useState({});
  const [guestFormError, setGuestFormError] = useState('');
  const [isSavingGuest, setIsSavingGuest] = useState(false);

  // Load room types & guests on mount
  useEffect(() => {
    let active = true;
    Promise.all([guestsApi.list({ limit: 100 }), roomTypesApi.list()])
      .then(([guestRes, rtRes]) => {
        if (!active) return;
        setGuests(guestRes.data || []);
        setRoomTypes(rtRes.data || []);
      })
      .catch((err) => {
        if (active) toast.error(extractFormErrors(err).message);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  // Check availability whenever dates or roomTypeFilter change
  useEffect(() => {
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
  }, [checkInDate, checkOutDate, roomTypeFilter]);

  const filteredGuests = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    if (!q) return guests;
    return guests.filter(
      (g) =>
        g.full_name?.toLowerCase().includes(q) ||
        g.identity_number?.toLowerCase().includes(q) ||
        g.phone?.toLowerCase().includes(q)
    );
  }, [guests, guestSearch]);

  const availableRooms = useMemo(() => availability?.rooms || [], [availability]);

  const selectedRooms = useMemo(
    () => availableRooms.filter((r) => selectedRoomIds.includes(r.id)),
    [availableRooms, selectedRoomIds]
  );

  const nights = availability?.nights || 0;
  const totalCapacity = selectedRooms.reduce((sum, r) => sum + Number(r.capacity || 0), 0);
  const totalAmount = selectedRooms.reduce(
    (sum, r) => sum + Number(r.price_per_night || 0) * nights,
    0
  );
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

  const handleQuickGuestSubmit = async (e) => {
    e.preventDefault();
    setGuestFormError('');
    setGuestFieldErrors({});
    setIsSavingGuest(true);
    try {
      const res = await guestsApi.create({
        full_name: guestForm.full_name.trim(),
        identity_number: guestForm.identity_number.trim(),
        phone: guestForm.phone.trim(),
        email: guestForm.email.trim() || null,
        address: guestForm.address.trim() || null,
      });
      const createdGuest = res.data;
      setGuests((prev) => [createdGuest, ...prev]);
      setGuestId(String(createdGuest.id));
      setFieldErrors((prev) => ({ ...prev, guest_id: '' }));
      setGuestModalOpen(false);
      setGuestForm({ full_name: '', identity_number: '', phone: '', email: '', address: '' });
      toast.success(`Tamu "${createdGuest.full_name}" berhasil ditambahkan dan dipilih.`);
    } catch (err) {
      const parsed = extractFormErrors(err);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setGuestFieldErrors(parsed.fieldErrors);
      } else if (parsed.status === 409 && parsed.message.toLowerCase().includes('identitas')) {
        setGuestFieldErrors({ identity_number: parsed.message });
      } else {
        setGuestFormError(parsed.message);
      }
    } finally {
      setIsSavingGuest(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setFieldErrors({});

    if (payNow) {
      const numPay = Number(payAmount);
      if (!Number.isInteger(numPay) || numPay <= 0) {
        setFieldErrors({ initial_amount: 'Nominal pembayaran awal harus lebih dari 0.' });
        return;
      }
      if (totalAmount > 0 && numPay > totalAmount) {
        setFieldErrors({
          initial_amount: `Pembayaran awal tidak boleh melebihi total biaya (${formatRupiah(
            totalAmount
          )}).`,
        });
        return;
      }
    }

    setIsSubmitting(true);
    let createdReservation = null;
    try {
      const res = await reservationsApi.create({
        guest_id: guestId === '' ? '' : Number(guestId),
        check_in_date: checkInDate,
        check_out_date: checkOutDate,
        guest_count: guestCount === '' ? '' : Number(guestCount),
        room_ids: selectedRoomIds,
        notes: notes.trim() || null,
      });
      createdReservation = res.data;

      if (payNow && Number(payAmount) > 0) {
        try {
          await paymentsApi.create({
            reservation_id: createdReservation.id,
            amount: Number(payAmount),
            payment_method: payMethod,
            payment_date: payDate,
            notes: payNotes.trim() || 'Pembayaran awal saat pembuatan reservasi',
          });
          toast.success(
            `Reservasi ${createdReservation.reservation_code} dan pembayaran awal berhasil disimpan.`
          );
        } catch (payErr) {
          toast.warning(
            `Reservasi ${createdReservation.reservation_code} berhasil dibuat, namun pencatatan pembayaran awal gagal: ${
              extractFormErrors(payErr).message
            }`
          );
        }
      } else {
        toast.success(`Reservasi ${createdReservation.reservation_code} berhasil dibuat.`);
      }

      router.push(`/reservasi/${createdReservation.id}`);
    } catch (err) {
      const parsed = extractFormErrors(err);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setFieldErrors(parsed.fieldErrors);
      } else {
        setFormError(parsed.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Buat Reservasi Baru"
        subtitle="Pilih tamu, rentang tanggal menginap, serta satu atau beberapa kamar tersedia."
        actions={
          <Link
            href="/reservasi"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            &larr; Kembali ke Daftar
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

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Kolom Kiri (5 Kolom): Data Tamu, Tanggal, & Catatan */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-semibold text-slate-800">1. Informasi Tamu &amp; Jadwal</h2>
              <button
                type="button"
                onClick={() => setGuestModalOpen(true)}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
              >
                + Tamu Cepat
              </button>
            </div>

            <FormField label="Cari Tamu Terdaftar" htmlFor="resv-guest-search">
              <TextInput
                id="resv-guest-search"
                type="search"
                placeholder="Ketik nama, NIK, atau nomor telepon..."
                value={guestSearch}
                onChange={(e) => setGuestSearch(e.target.value)}
              />
            </FormField>

            <FormField
              label="Pilih Tamu"
              htmlFor="resv-guest-id"
              required
              error={getFieldError(fieldErrors, 'guest_id')}
            >
              <SelectInput
                id="resv-guest-id"
                name="guest_id"
                value={guestId}
                onChange={(e) => {
                  setGuestId(e.target.value);
                  if (fieldErrors.guest_id) {
                    setFieldErrors((prev) => ({ ...prev, guest_id: '' }));
                  }
                }}
                error={getFieldError(fieldErrors, 'guest_id')}
              >
                <option value="">Pilih tamu...</option>
                {filteredGuests.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.full_name} ({g.identity_number}) &mdash; {g.phone}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Tanggal Check-in"
                htmlFor="resv-check-in"
                required
                error={getFieldError(fieldErrors, 'check_in_date')}
              >
                <TextInput
                  id="resv-check-in"
                  name="check_in_date"
                  type="date"
                  min={today}
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  error={getFieldError(fieldErrors, 'check_in_date')}
                />
              </FormField>

              <FormField
                label="Tanggal Check-out"
                htmlFor="resv-check-out"
                required
                error={getFieldError(fieldErrors, 'check_out_date')}
              >
                <TextInput
                  id="resv-check-out"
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
              htmlFor="resv-guest-count"
              required
              error={getFieldError(fieldErrors, 'guest_count')}
              hint={
                selectedRooms.length > 0
                  ? `Kapasitas kamar terpilih: ${totalCapacity} tamu`
                  : 'Pilih kamar di sebelah kanan untuk melihat kapasitas total'
              }
            >
              <TextInput
                id="resv-guest-count"
                name="guest_count"
                type="number"
                min="1"
                step="1"
                value={guestCount}
                onChange={(e) => {
                  setGuestCount(e.target.value);
                  if (fieldErrors.guest_count) {
                    setFieldErrors((prev) => ({ ...prev, guest_count: '' }));
                  }
                }}
                error={getFieldError(fieldErrors, 'guest_count')}
                className="tabular-nums text-right"
              />
            </FormField>

            {isCapacityInsufficient && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Jumlah tamu ({parsedGuestCount}) melebihi total kapasitas kamar terpilih (
                {totalCapacity}). Tambahkan kamar lain atau sesuaikan jumlah tamu.
              </div>
            )}

            <FormField
              label="Catatan Reservasi"
              htmlFor="resv-notes"
              error={getFieldError(fieldErrors, 'notes')}
            >
              <TextareaInput
                id="resv-notes"
                name="notes"
                rows={3}
                placeholder="Permintaan khusus, perkiraan jam tiba, dll (opsional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                error={getFieldError(fieldErrors, 'notes')}
              />
            </FormField>
          </div>

          {/* Opsi Pembayaran Awal */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  Catat Pembayaran Awal (Opsional)
                </p>
                <p className="text-xs text-slate-500">
                  Langsung catat DP atau pelunasan setelah reservasi tersimpan
                </p>
              </div>
              <input
                type="checkbox"
                checked={payNow}
                onChange={(e) => setPayNow(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
            </label>

            {payNow && (
              <div className="space-y-3 border-t border-slate-100 pt-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField label="Tanggal Bayar" htmlFor="init-pay-date">
                    <TextInput
                      id="init-pay-date"
                      type="date"
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                    />
                  </FormField>

                  <FormField label="Metode Pembayaran" htmlFor="init-pay-method">
                    <SelectInput
                      id="init-pay-method"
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
                </div>

                <FormField
                  label="Nominal Pembayaran Awal (Rp)"
                  htmlFor="init-pay-amount"
                  required
                  error={getFieldError(fieldErrors, 'initial_amount')}
                >
                  <div className="space-y-2">
                    <TextInput
                      id="init-pay-amount"
                      type="number"
                      min="1"
                      step="1000"
                      placeholder="Masukkan nominal DP / pelunasan"
                      value={payAmount}
                      onChange={(e) => {
                        setPayAmount(e.target.value);
                        if (fieldErrors.initial_amount) {
                          setFieldErrors((prev) => ({ ...prev, initial_amount: '' }));
                        }
                      }}
                      error={getFieldError(fieldErrors, 'initial_amount')}
                      className="tabular-nums text-right font-semibold"
                    />
                    {totalAmount > 0 && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setPayAmount(String(Math.round(totalAmount * 0.5)))}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          DP 50% ({formatRupiah(Math.round(totalAmount * 0.5))})
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayAmount(String(totalAmount))}
                          className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                        >
                          Lunas 100% ({formatRupiah(totalAmount)})
                        </button>
                      </div>
                    )}
                  </div>
                </FormField>

                <FormField label="Catatan Pembayaran" htmlFor="init-pay-notes">
                  <TextInput
                    id="init-pay-notes"
                    placeholder="Opsional"
                    value={payNotes}
                    onChange={(e) => setPayNotes(e.target.value)}
                  />
                </FormField>
              </div>
            )}
          </div>
        </div>

        {/* Kolom Kanan (7 Kolom): Pemilihan Multi-Kamar & Ringkasan Biaya */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-800">
                  2. Pilih Kamar Tersedia ({availableRooms.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Menampilkan kamar non-perawatan yang bebas bentrok pada tanggal terpilih
                </p>
              </div>
              <div className="w-full sm:w-48">
                <SelectInput
                  name="room_type_filter"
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
            ) : availableRooms.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
                Tidak ada kamar tersedia pada rentang tanggal tersebut.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {availableRooms.map((room) => {
                  const checked = selectedRoomIds.includes(room.id);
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
                              {room.room_type_name} &middot; Lt {room.floor} &middot; Maks{' '}
                              {room.capacity} tamu
                            </p>
                          </div>
                        </div>
                        <StatusBadge type="room" value={room.status} />
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                        <span className="text-slate-500">
                          <CurrencyText amount={room.price_per_night} /> / malam
                        </span>
                        <CurrencyText
                          amount={room.estimated_subtotal}
                          className="font-semibold text-emerald-700"
                        />
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Ringkasan Kalkulasi Biaya */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-base font-semibold text-slate-800">
              3. Ringkasan Biaya Reservasi
            </h2>

            {selectedRooms.length === 0 ? (
              <p className="text-sm text-slate-500">
                Pilih minimal satu kamar di atas untuk menghitung subtotal dan total tagihan.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-100 bg-slate-50/60 px-3.5 py-2">
                  {selectedRooms.map((room) => (
                    <div key={room.id} className="flex items-center justify-between py-2 text-sm">
                      <div>
                        <span className="font-mono font-semibold text-slate-800">
                          {room.room_number}
                        </span>{' '}
                        <span className="text-slate-600">({room.room_type_name})</span>
                        <p className="text-xs text-slate-500">
                          <CurrencyText amount={room.price_per_night} /> &times; {nights} malam
                        </p>
                      </div>
                      <CurrencyText
                        amount={room.price_per_night * nights}
                        className="font-semibold text-slate-800"
                      />
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Durasi Menginap</span>
                  <span className="font-semibold tabular-nums text-slate-700">{nights} malam</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Total Kapasitas Kamar Terpilih</span>
                  <span className="font-semibold tabular-nums text-slate-700">
                    {totalCapacity} tamu
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="text-sm font-semibold text-slate-800">Total Tagihan</span>
                  <CurrencyText
                    amount={totalAmount}
                    className="text-xl font-bold text-emerald-700"
                  />
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-3 border-t border-slate-100 pt-4">
              <Link
                href="/reservasi"
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={isSubmitting || selectedRooms.length === 0 || isCapacityInsufficient}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? 'Menyimpan...' : 'Simpan Reservasi'}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Modal Tambah Tamu Cepat */}
      <Modal
        open={guestModalOpen}
        title="Tambah Tamu Baru Cepat"
        subtitle="Tamu akan langsung terpilih pada formulir reservasi ini."
        onClose={() => !isSavingGuest && setGuestModalOpen(false)}
      >
        {guestFormError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {guestFormError}
          </div>
        )}

        <form onSubmit={handleQuickGuestSubmit} noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Nama Lengkap"
              htmlFor="qg-name"
              required
              error={getFieldError(guestFieldErrors, 'full_name')}
            >
              <TextInput
                id="qg-name"
                value={guestForm.full_name}
                onChange={(e) => {
                  setGuestForm((p) => ({ ...p, full_name: e.target.value }));
                  if (guestFieldErrors.full_name) {
                    setGuestFieldErrors((p) => ({ ...p, full_name: '' }));
                  }
                }}
                error={getFieldError(guestFieldErrors, 'full_name')}
              />
            </FormField>

            <FormField
              label="Nomor Identitas (KTP/SIM/Paspor)"
              htmlFor="qg-identity"
              required
              error={getFieldError(guestFieldErrors, 'identity_number')}
            >
              <TextInput
                id="qg-identity"
                value={guestForm.identity_number}
                onChange={(e) => {
                  setGuestForm((p) => ({ ...p, identity_number: e.target.value }));
                  if (guestFieldErrors.identity_number) {
                    setGuestFieldErrors((p) => ({ ...p, identity_number: '' }));
                  }
                }}
                error={getFieldError(guestFieldErrors, 'identity_number')}
                className="font-mono"
              />
            </FormField>

            <FormField
              label="Nomor Telepon"
              htmlFor="qg-phone"
              required
              error={getFieldError(guestFieldErrors, 'phone')}
            >
              <TextInput
                id="qg-phone"
                value={guestForm.phone}
                onChange={(e) => {
                  setGuestForm((p) => ({ ...p, phone: e.target.value }));
                  if (guestFieldErrors.phone) {
                    setGuestFieldErrors((p) => ({ ...p, phone: '' }));
                  }
                }}
                error={getFieldError(guestFieldErrors, 'phone')}
              />
            </FormField>

            <FormField
              label="Email"
              htmlFor="qg-email"
              error={getFieldError(guestFieldErrors, 'email')}
            >
              <TextInput
                id="qg-email"
                type="email"
                value={guestForm.email}
                onChange={(e) => setGuestForm((p) => ({ ...p, email: e.target.value }))}
                error={getFieldError(guestFieldErrors, 'email')}
              />
            </FormField>

            <FormField
              label="Alamat"
              htmlFor="qg-address"
              error={getFieldError(guestFieldErrors, 'address')}
              className="sm:col-span-2"
            >
              <TextareaInput
                id="qg-address"
                rows={2}
                value={guestForm.address}
                onChange={(e) => setGuestForm((p) => ({ ...p, address: e.target.value }))}
                error={getFieldError(guestFieldErrors, 'address')}
              />
            </FormField>
          </div>

          <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={isSavingGuest}
              onClick={() => setGuestModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSavingGuest}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSavingGuest ? 'Menyimpan...' : 'Simpan & Pilih Tamu'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function BuatReservasiPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat formulir reservasi...
        </div>
      }
    >
      <CreateReservationForm />
    </Suspense>
  );
}
