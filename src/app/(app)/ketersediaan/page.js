'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import CurrencyText from '@/components/ui/CurrencyText';
import { FormField, SelectInput, TextInput, getFieldError } from '@/components/ui/FormField';
import { availabilityApi, roomTypesApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import { formatDateRangeID, getTodayDateString } from '@/lib/format';
import { useToast } from '@/components/ui/ToastProvider';

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export default function KetersediaanPage() {
  const router = useRouter();
  const toast = useToast();

  const today = useMemo(() => getTodayDateString(), []);
  const [checkInDate, setCheckInDate] = useState(today);
  const [checkOutDate, setCheckOutDate] = useState(() => addDays(today, 1));
  const [roomTypeId, setRoomTypeId] = useState('');
  const [minCapacity, setMinCapacity] = useState('');

  const [roomTypes, setRoomTypes] = useState([]);
  const [result, setResult] = useState(null);
  const [selectedRoomIds, setSelectedRoomIds] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMsg, setErrorMsg] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    roomTypesApi
      .list()
      .then((res) => {
        if (active) setRoomTypes(res.data || []);
      })
      .catch((err) => {
        if (active) toast.error(extractFormErrors(err).message);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleSearch = useCallback((e) => {
    e?.preventDefault();
    setIsLoading(true);
    setFieldErrors({});
    setErrorMsg('');
    setSelectedRoomIds([]);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    availabilityApi
      .check({
        check_in_date: checkInDate,
        check_out_date: checkOutDate,
        room_type_id: roomTypeId || undefined,
        min_capacity: minCapacity || undefined,
      })
      .then((res) => {
        if (active) setResult(res.data);
      })
      .catch((err) => {
        if (!active) return;
        const parsed = extractFormErrors(err);
        setResult(null);
        if (Object.keys(parsed.fieldErrors).length > 0) {
          setFieldErrors(parsed.fieldErrors);
        } else {
          setErrorMsg(parsed.message);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  const toggleRoomSelection = (id) => {
    setSelectedRoomIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedSummary = useMemo(() => {
    const rooms = (result?.rooms || []).filter((r) => selectedRoomIds.includes(r.id));
    return {
      count: rooms.length,
      capacity: rooms.reduce((sum, r) => sum + Number(r.capacity || 0), 0),
      total: rooms.reduce((sum, r) => sum + Number(r.estimated_subtotal || 0), 0),
    };
  }, [result, selectedRoomIds]);

  const handleProceedReservation = () => {
    const params = new URLSearchParams({
      check_in_date: checkInDate,
      check_out_date: checkOutDate,
      room_ids: selectedRoomIds.join(','),
    });
    router.push(`/reservasi/baru?${params.toString()}`);
  };

  return (
    <div>
      <PageHeader
        title="Cek Ketersediaan Kamar"
        subtitle="Cari unit kamar bebas bentrok tanggal (anti-overlap) dan lanjutkan ke pembuatan reservasi."
        actions={
          <Link
            href="/reservasi/baru"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            + Buat Reservasi
          </Link>
        }
      />

      {/* Form Pencarian Ketersediaan */}
      <form
        onSubmit={handleSearch}
        noValidate
        className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <FormField
            label="Tanggal Check-in"
            htmlFor="avail-check-in"
            required
            error={getFieldError(fieldErrors, 'check_in_date')}
          >
            <TextInput
              id="avail-check-in"
              name="check_in_date"
              type="date"
              min={today}
              value={checkInDate}
              onChange={(e) => {
                setCheckInDate(e.target.value);
                if (fieldErrors.check_in_date) {
                  setFieldErrors((prev) => ({ ...prev, check_in_date: '' }));
                }
              }}
              error={getFieldError(fieldErrors, 'check_in_date')}
            />
          </FormField>

          <FormField
            label="Tanggal Check-out"
            htmlFor="avail-check-out"
            required
            error={getFieldError(fieldErrors, 'check_out_date')}
          >
            <TextInput
              id="avail-check-out"
              name="check_out_date"
              type="date"
              min={addDays(checkInDate || today, 1)}
              value={checkOutDate}
              onChange={(e) => {
                setCheckOutDate(e.target.value);
                if (fieldErrors.check_out_date) {
                  setFieldErrors((prev) => ({ ...prev, check_out_date: '' }));
                }
              }}
              error={getFieldError(fieldErrors, 'check_out_date')}
            />
          </FormField>

          <FormField label="Tipe Kamar" htmlFor="avail-room-type">
            <SelectInput
              id="avail-room-type"
              name="room_type_id"
              value={roomTypeId}
              onChange={(e) => setRoomTypeId(e.target.value)}
            >
              <option value="">Semua Tipe Kamar</option>
              {roomTypes.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.name}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Kapasitas Minimal" htmlFor="avail-capacity">
            <TextInput
              id="avail-capacity"
              name="min_capacity"
              type="number"
              min="1"
              placeholder="Semua"
              value={minCapacity}
              onChange={(e) => setMinCapacity(e.target.value)}
              className="tabular-nums text-right"
            />
          </FormField>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {isLoading ? 'Mencari...' : 'Cek Ketersediaan'}
            </button>
          </div>
        </div>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {errorMsg}
        </div>
      )}

      {/* Ringkasan & Sticky Action jika kamar dipilih */}
      {result && (
        <div className="mb-5 flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs sm:flex-row sm:items-center">
          <div className="text-sm text-slate-600">
            Menampilkan{' '}
            <span className="font-semibold tabular-nums text-slate-800">
              {result.total_available} kamar tersedia
            </span>{' '}
            untuk <span className="font-semibold text-slate-800">{result.nights} malam</span> (
            {formatDateRangeID(result.check_in_date, result.check_out_date)})
          </div>

          {selectedSummary.count > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-right text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  {selectedSummary.count} kamar
                </span>{' '}
                (kapasitas {selectedSummary.capacity} tamu) &middot; Estimasi{' '}
                <CurrencyText
                  amount={selectedSummary.total}
                  className="font-bold text-emerald-700"
                />
              </div>
              <button
                type="button"
                onClick={handleProceedReservation}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
              >
                Lanjut Buat Reservasi &rarr;
              </button>
            </div>
          )}
        </div>
      )}

      {/* Daftar Kamar Tersedia */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : !result || result.rooms.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center shadow-xs">
          <p className="text-sm font-medium text-slate-700">
            Tidak ada kamar yang tersedia pada rentang tanggal tersebut.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Coba ubah tanggal check-in/check-out atau longgarkan filter tipe kamar dan kapasitas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {result.rooms.map((room) => {
            const selected = selectedRoomIds.includes(room.id);
            return (
              <label
                key={room.id}
                className={`flex cursor-pointer flex-col justify-between rounded-xl border p-4 shadow-xs transition ${
                  selected
                    ? 'border-emerald-600 bg-emerald-50/40 ring-2 ring-emerald-600/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleRoomSelection(room.id)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                    />
                    <div>
                      <p className="font-mono text-base font-bold text-slate-800">
                        Kamar {room.room_number}
                      </p>
                      <p className="text-xs text-slate-500">
                        {room.room_type_name} &middot; Lantai {room.floor} &middot; Maks{' '}
                        {room.capacity} tamu
                      </p>
                    </div>
                  </div>
                  <StatusBadge type="room" value={room.status} />
                </div>

                <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Tarif / malam</span>
                    <CurrencyText amount={room.price_per_night} className="text-slate-700" />
                  </div>
                  <div className="flex items-center justify-between text-sm font-semibold text-slate-800">
                    <span>Estimasi {result.nights} malam</span>
                    <CurrencyText
                      amount={room.estimated_subtotal}
                      className="text-emerald-700"
                    />
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
