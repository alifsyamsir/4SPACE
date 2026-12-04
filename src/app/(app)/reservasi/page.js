'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/components/ui/ToastProvider';
import PageHeader from '@/components/ui/PageHeader';
import DataTable from '@/components/ui/DataTable';
import StatusBadge from '@/components/ui/StatusBadge';
import CurrencyText from '@/components/ui/CurrencyText';
import { SelectInput, TextInput } from '@/components/ui/FormField';
import { reservationsApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import { formatDateRangeID } from '@/lib/format';

export default function ReservasiListPage() {
  const toast = useToast();

  const [reservations, setReservations] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [bookingValidationFilter, setBookingValidationFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const loadReservations = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await reservationsApi.list({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        payment_status: paymentStatusFilter || undefined,
        booking_validation_status: bookingValidationFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page,
        limit: 10,
      });
      setReservations(res.data || []);
      setPagination(res.meta || null);
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, paymentStatusFilter, bookingValidationFilter, dateFrom, dateTo, page, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadReservations();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadReservations]);

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPaymentStatusFilter('');
    setBookingValidationFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const columns = [
    {
      key: 'reservation_code',
      label: 'Kode Booking',
      render: (row) => (
        <Link
          href={`/reservasi/${row.id}`}
          className="font-mono text-xs font-semibold uppercase text-indigo-700 hover:underline"
        >
          {row.reservation_code}
        </Link>
      ),
    },
    {
      key: 'guest_name',
      label: 'Tamu',
      render: (row) => (
        <div>
          <Link
            href={`/tamu/${row.guest_id}`}
            className="font-medium text-slate-800 hover:text-emerald-700"
          >
            {row.guest_name}
          </Link>
          <p className="text-xs text-slate-500">{row.guest_count} tamu</p>
        </div>
      ),
    },
    {
      key: 'room_numbers',
      label: 'Kamar',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {(row.room_numbers || []).map((num) => (
            <span
              key={num}
              className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700"
            >
              {num}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'dates',
      label: 'Jadwal Menginap',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-slate-700">{formatDateRangeID(row.check_in_date, row.check_out_date)}</p>
          <p className="text-xs text-slate-500">{row.nights} malam</p>
        </div>
      ),
    },
    {
      key: 'total_amount',
      label: 'Total Biaya',
      align: 'right',
      render: (row) => (
        <CurrencyText amount={row.total_amount} className="font-semibold text-slate-800" />
      ),
    },
    {
      key: 'remaining_balance',
      label: 'Sisa Tagihan',
      align: 'right',
      render: (row) => (
        <CurrencyText
          amount={row.remaining_balance}
          className={
            Number(row.remaining_balance) > 0
              ? 'font-semibold text-rose-600'
              : 'font-medium text-emerald-700'
          }
        />
      ),
    },
    {
      key: 'payment_status',
      label: 'Status Bayar',
      render: (row) => <StatusBadge type="payment" value={row.payment_status} />,
    },
    {
      key: 'status',
      label: 'Status & Validasi',
      render: (row) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge type="reservation" value={row.status} />
          {row.booking_validation_status === 'menunggu' && (
            <StatusBadge type="booking_validation" value="menunggu" />
          )}
          {row.checkin_request_status === 'menunggu_validasi' && (
            <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
              Konfirmasi Check-in
            </span>
          )}
          {row.checkout_request_status === 'menunggu_validasi' && (
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-800 ring-1 ring-inset ring-indigo-600/20">
              Konfirmasi Check-out
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Aksi',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-2">
          <Link
            href={`/reservasi/${row.id}`}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
          >
            Detail
          </Link>
          {row.status === 'dipesan' && (
            <Link
              href={`/reservasi/${row.id}/edit`}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Ubah
            </Link>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Daftar Reservasi"
        subtitle="Kelola pemesanan multi-kamar, proses check-in/check-out, dan pantau sisa tagihan."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/ketersediaan"
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Cek Ketersediaan
            </Link>
            <Link
              href="/reservasi/baru"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
            >
              + Buat Reservasi Baru
            </Link>
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="mb-5 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <TextInput
            name="search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari kode booking atau nama tamu..."
            className="lg:col-span-2"
          />

          <SelectInput
            name="status_filter"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua Status Reservasi</option>
            <option value="dipesan">Dipesan</option>
            <option value="check_in">Check-in</option>
            <option value="selesai">Selesai</option>
            <option value="dibatalkan">Dibatalkan</option>
          </SelectInput>

          <SelectInput
            name="payment_status_filter"
            value={paymentStatusFilter}
            onChange={(e) => {
              setPaymentStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua Status Bayar</option>
            <option value="belum_bayar">Belum Bayar</option>
            <option value="dp">DP / Sebagian</option>
            <option value="lunas">Lunas</option>
          </SelectInput>

          <button
            type="button"
            onClick={handleResetFilters}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            Reset Filter
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Validasi Booking
            </label>
            <SelectInput
              name="booking_validation_filter"
              value={bookingValidationFilter}
              onChange={(e) => {
                setBookingValidationFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Validasi</option>
              <option value="menunggu">Menunggu Validasi</option>
              <option value="disetujui">Disetujui</option>
              <option value="ditolak">Ditolak</option>
            </SelectInput>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Check-in Dari Tanggal
            </label>
            <TextInput
              name="date_from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Check-in Sampai Tanggal
            </label>
            <TextInput
              name="date_to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={reservations}
        isLoading={isLoading}
        emptyMessage="Tidak ada data reservasi yang cocok dengan filter."
        pagination={pagination}
        onPageChange={(nextPage) => setPage(nextPage)}
      />
    </div>
  );
}
