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
        subtitle="Lengkapi data tamu, jadwal menginap, dan pilih kamar yang tersedia."
        actions={
          <Link
            href="/reservasi"
            className="btn-4space-secondary rounded-lg px-4 py-2 text-sm"
          >
            &larr; Kembali ke Daftar
          </Link>
        }
      />

      {formError && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-300/60 bg-rose-50/90 px-4 py-3 text-sm text-rose-900"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Kolom Kiri (5 Kolom): Data Tamu, Tanggal, & Catatan */}
        <div className="space-y-5 lg:col-span-5">
          <div className="surface-4space space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-[#C4A46A]/20 pb-3">
              <h2 className="text-base font-semibold text-[#1B5140]">1. Informasi Tamu &amp; Jadwal</h2>
              <button
                type="button"
                onClick={() => setGuestModalOpen(true)}
                className="btn-4space-soft rounded-lg px-3 py-1.5 text-xs"
              >
                + Tamu Baru
              </button>
            </div>

            <FormField label="Cari Tamu Terdaftar" htmlFor="resv-guest-search">
              <TextInput
                id="resv-guest-search"
                type="search"
                placeholder="Cari nama, nomor identitas, atau telepon..."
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
                    {g.full_name} ({g.identity_number}) · {g.phone}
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
              <div className="rounded-lg border border-[#C4A46A]/45 bg-[#DFC896]/30 px-3 py-2 text-xs text-[#6D5526]">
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
          <div className="surface-4space space-y-4 p-5">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#1C2622]">
                  Catat Pembayaran Awal (Opsional)
                </p>
                <p className="text-xs text-[#52615B]">
                  Rekam uang muka (DP) atau pelunasan bersamaan dengan pembuatan reservasi
                </p>
              </div>
              <input
                type="checkbox"
                checked={payNow}
                onChange={(e) => setPayNow(e.target.checked)}
                className="h-4 w-4 rounded border-[#C4A46A]/50 text-[#1B5140] accent-[#1B5140] focus:ring-[#1B5140]"
              />
            </label>

            {payNow && (
              <div className="space-y-3 border-t border-[#C4A46A]/20 pt-3">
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
                          className="btn-4space-secondary rounded-lg px-3 py-1.5 text-xs"
                        >
                          DP 50% ({formatRupiah(Math.round(totalAmount * 0.5))})
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayAmount(String(totalAmount))}
                          className="btn-4space-soft rounded-lg px-3 py-1.5 text-xs"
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
          <div className="surface-4space p-5">
            <div className="mb-4 flex flex-col gap-3 border-b border-[#C4A46A]/20 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#1B5140]">
                  2. Pilih Kamar Tersedia ({availableRooms.length})
                </h2>
                <p className="text-xs text-[#52615B]">
                  Menampilkan kamar yang siap digunakan pada jadwal menginap terpilih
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
              <p className="mb-3 text-xs font-medium text-rose-700" role="alert">
                {getFieldError(fieldErrors, 'room_ids')}
              </p>
            )}

            {availError && (
              <div className="mb-3 rounded-lg border border-rose-300/60 bg-rose-50/90 px-3 py-2 text-xs text-rose-900">
                {availError}
              </div>
            )}

            {loadingAvail ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-24 animate-pulse rounded-xl border border-[#C4A46A]/25 bg-[#F2EEE4]/55" />
                ))}
              </div>
            ) : availableRooms.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#C4A46A]/40 bg-[#F2EEE4]/45 p-8 text-center text-sm text-[#52615B]">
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
                          ? 'border-[#1B5140] bg-[#F2EEE4]/75 ring-2 ring-[#1B5140]/18'
                          : 'border-[#C4A46A]/30 bg-[#FCFBF8] hover:border-[#C4A46A]/60 hover:bg-[#F2EEE4]/35'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRoom(room.id)}
                            className="mt-1 h-4 w-4 rounded border-[#C4A46A]/50 text-[#1B5140] accent-[#1B5140] focus:ring-[#1B5140]"
                          />
                          <div>
                            <p className="font-mono text-sm font-bold text-[#1C2622]">
                              Kamar {room.room_number}
                            </p>
                            <p className="text-xs text-[#52615B]">
                              {room.room_type_name} &middot; Lt {room.floor} &middot; Maks{' '}
                              {room.capacity} tamu
                            </p>
                          </div>
                        </div>
                        <StatusBadge type="room" value={room.status} />
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-[#C4A46A]/20 pt-2 text-xs">
                        <span className="text-[#52615B]">
                          <CurrencyText amount={room.price_per_night} /> / malam
                        </span>
                        <CurrencyText
                          amount={room.estimated_subtotal}
                          className="font-semibold text-[#1B5140]"
                        />
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Ringkasan Kalkulasi Biaya */}
          <div className="surface-4space p-5">
            <h2 className="mb-3 text-base font-semibold text-[#1B5140]">
              3. Ringkasan Biaya Reservasi
            </h2>

            {selectedRooms.length === 0 ? (
              <p className="text-sm text-[#52615B]">
                Pilih minimal satu kamar di atas untuk menghitung subtotal dan total tagihan.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="divide-y divide-[#C4A46A]/20 rounded-lg border border-[#C4A46A]/25 bg-[#F2EEE4]/55 px-3.5 py-2">
                  {selectedRooms.map((room) => (
                    <div key={room.id} className="flex items-center justify-between py-2 text-sm">
                      <div>
                        <span className="font-mono font-semibold text-[#1C2622]">
                          {room.room_number}
                        </span>{' '}
                        <span className="text-[#52615B]">({room.room_type_name})</span>
                        <p className="text-xs text-[#52615B]">
                          <CurrencyText amount={room.price_per_night} /> &times; {nights} malam
                        </p>
                      </div>
                      <CurrencyText
                        amount={room.price_per_night * nights}
                        className="font-semibold text-[#1C2622]"
                      />
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between text-xs text-[#52615B]">
                  <span>Durasi Menginap</span>
                  <span className="font-semibold tabular-nums text-[#1C2622]">{nights} malam</span>
                </div>
                <div className="flex items-center justify-between text-xs text-[#52615B]">
                  <span>Total Kapasitas Kamar Terpilih</span>
                  <span className="font-semibold tabular-nums text-[#1C2622]">
                    {totalCapacity} tamu
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-[#C4A46A]/30 pt-3">
                  <span className="text-sm font-semibold text-[#1C2622]">Total Tagihan</span>
                  <CurrencyText
                    amount={totalAmount}
                    className="text-xl font-bold text-[#1B5140]"
                  />
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-3 border-t border-[#C4A46A]/20 pt-4">
              <Link
                href="/reservasi"
                className="btn-4space-secondary rounded-lg px-4 py-2 text-sm"
              >
                Batal
              </Link>
              <button
                type="submit"
                disabled={isSubmitting || selectedRooms.length === 0 || isCapacityInsufficient}
                className="btn-4space-primary rounded-lg px-4 py-2 text-sm"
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
        title="Tambah Tamu Baru"
        subtitle="Profil tamu akan otomatis terpilih pada formulir reservasi ini."
        onClose={() => !isSavingGuest && setGuestModalOpen(false)}
      >
        {guestFormError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-300/60 bg-rose-50/90 px-3.5 py-2.5 text-sm text-rose-900"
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

          <div className="mt-5 flex justify-end gap-2 border-t border-[#C4A46A]/20 pt-4">
            <button
              type="button"
              disabled={isSavingGuest}
              onClick={() => setGuestModalOpen(false)}
              className="btn-4space-secondary px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSavingGuest}
              className="btn-4space-primary px-4 py-2 text-sm disabled:opacity-60"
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
        <div className="surface-4space p-8 text-center text-sm text-[#52615B]">
          Memuat formulir reservasi...
        </div>
      }
    >
      <CreateReservationForm />
    </Suspense>
  );
}
