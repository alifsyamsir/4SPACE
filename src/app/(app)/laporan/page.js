'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import RouteGuard from '@/components/auth/RouteGuard';
import { useToast } from '@/components/ui/ToastProvider';
import PageHeader from '@/components/ui/PageHeader';
import DataTable from '@/components/ui/DataTable';
import CurrencyText from '@/components/ui/CurrencyText';
import StatusBadge from '@/components/ui/StatusBadge';
import { FormField, SelectInput, TextInput, getFieldError } from '@/components/ui/FormField';
import { reportsApi, roomTypesApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import { formatDateID, getTodayDateString } from '@/lib/format';

function getMonthStartString(dateStr) {
  return `${dateStr.slice(0, 7)}-01`;
}

function escapeCsv(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export default function LaporanPage() {
  const toast = useToast();
  const today = useMemo(() => getTodayDateString(), []);

  const [startDate, setStartDate] = useState(() => getMonthStartString(today));
  const [endDate, setEndDate] = useState(today);
  const [roomTypeId, setRoomTypeId] = useState('');

  const [roomTypes, setRoomTypes] = useState([]);
  const [report, setReport] = useState(null);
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

  const handleApplyFilter = useCallback((e) => {
    e?.preventDefault();
    setIsLoading(true);
    setFieldErrors({});
    setErrorMsg('');
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    reportsApi
      .get({
        start_date: startDate,
        end_date: endDate,
        room_type_id: roomTypeId || undefined,
      })
      .then((res) => {
        if (active) {
          setReport(res.data);
          setErrorMsg('');
        }
      })
      .catch((err) => {
        if (!active) return;
        const parsed = extractFormErrors(err);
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

  const handleExportCsv = () => {
    if (!report) return;
    const lines = [
      ['Laporan Hunian & Pendapatan 4SPACE'],
      ['Periode', `${report.period.start_date} s/d ${report.period.end_date}`, `${report.period.days} hari`],
      ['Tingkat Hunian (%)', report.occupancy.occupancy_rate],
      ['Kamar-Malam Terpakai', report.occupancy.occupied_room_nights],
      ['Kapasitas Kamar-Malam Aktif', report.occupancy.available_room_nights],
      ['Total Pembayaran Masuk (Rp)', report.revenue.total_payments],
      ['Total Refund (Rp)', report.revenue.total_refunds],
      ['Pendapatan Bersih Arus Kas (Rp)', report.revenue.net_revenue],
      [],
      ['Pendapatan per Tipe Kamar'],
      ['Tipe Kamar', 'Jumlah Reservasi', 'Kamar-Malam', 'Total Pendapatan (Rp)'],
      ...(report.revenue_by_room_type?.rows || []).map((row) => [
        row.room_type_name,
        row.total_reservations,
        row.total_room_nights,
        row.total_revenue,
      ]),
    ];

    const csvContent = lines.map((cols) => cols.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-4space-${report.period.start_date}-${report.period.end_date}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('File CSV laporan berhasil diunduh.');
  };

  const byTypeRows = useMemo(
    () => report?.revenue_by_room_type?.rows || [],
    [report]
  );
  const maxTypeRevenue = useMemo(
    () => Math.max(1, ...byTypeRows.map((r) => Number(r.total_revenue || 0))),
    [byTypeRows]
  );

  const byTypeColumns = [
    {
      key: 'room_type_name',
      label: 'Tipe Kamar',
      render: (row) => <span className="font-semibold text-[#1C2622]">{row.room_type_name}</span>,
    },
    {
      key: 'total_reservations',
      label: 'Jumlah Reservasi',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums text-[#52615B]">{row.total_reservations}</span>
      ),
    },
    {
      key: 'total_room_nights',
      label: 'Total Kamar-Malam',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums text-[#52615B]">{row.total_room_nights}</span>
      ),
    },
    {
      key: 'share',
      label: 'Kontribusi',
      render: (row) => {
        const pct = Math.round((Number(row.total_revenue || 0) / maxTypeRevenue) * 100);
        return (
          <div className="w-36 sm:w-48">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E9E3D3]/80">
              <div
                className="h-full rounded-full bg-[#1B5140]"
                style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'total_revenue',
      label: 'Total Pendapatan',
      align: 'right',
      render: (row) => (
        <CurrencyText amount={row.total_revenue} className="font-semibold text-[#1B5140]" />
      ),
    },
  ];

  const resByStatus = report?.reservations_by_status || {
    dipesan: 0,
    check_in: 0,
    selesai: 0,
    dibatalkan: 0,
    total: 0,
  };

  return (
    <RouteGuard allowedRoles={['admin']}>
      <div>
        <PageHeader
          title="Laporan"
          subtitle="Ringkasan tingkat hunian, pendapatan bersih, dan kontribusi setiap tipe kamar."
          actions={
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <button
                type="button"
                disabled={!report || isLoading}
                onClick={handleExportCsv}
                className="btn-4space-secondary rounded-lg px-4 py-2 text-sm"
              >
                Unduh CSV
              </button>
              <button
                type="button"
                disabled={!report || isLoading}
                onClick={() => window.print()}
                className="btn-4space-primary rounded-lg px-4 py-2 text-sm"
              >
                Cetak Laporan
              </button>
            </div>
          }
        />

        {/* Filter Periode & Tipe Kamar */}
        <form
          onSubmit={handleApplyFilter}
          noValidate
          className="surface-4space mb-6 p-5 print:hidden"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField
              label="Tanggal Mulai"
              htmlFor="rep-start"
              required
              error={getFieldError(fieldErrors, 'start_date')}
            >
              <TextInput
                id="rep-start"
                name="start_date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (fieldErrors.start_date) {
                    setFieldErrors((p) => ({ ...p, start_date: '' }));
                  }
                }}
                error={getFieldError(fieldErrors, 'start_date')}
              />
            </FormField>

            <FormField
              label="Tanggal Akhir"
              htmlFor="rep-end"
              required
              error={getFieldError(fieldErrors, 'end_date')}
            >
              <TextInput
                id="rep-end"
                name="end_date"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  if (fieldErrors.end_date) {
                    setFieldErrors((p) => ({ ...p, end_date: '' }));
                  }
                }}
                error={getFieldError(fieldErrors, 'end_date')}
              />
            </FormField>

            <FormField label="Filter Tipe Kamar (Opsional)" htmlFor="rep-room-type">
              <SelectInput
                id="rep-room-type"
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

            <div className="flex items-end">
              <button
                type="submit"
                disabled={isLoading}
                className="btn-4space-primary w-full px-4 py-2 text-sm disabled:opacity-60"
              >
                {isLoading ? 'Memuat...' : 'Terapkan Filter'}
              </button>
            </div>
          </div>
        </form>

        {errorMsg && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-rose-300/60 bg-rose-50/90 px-4 py-3 text-sm text-rose-900"
          >
            {errorMsg}
          </div>
        )}

        {report && (
          <div className="space-y-6">
            <div className="text-xs text-[#52615B]">
              Periode laporan:{' '}
              <span className="font-semibold text-[#1C2622]">
                {formatDateID(report.period.start_date, { shortMonth: false })} &ndash;{' '}
                {formatDateID(report.period.end_date, { shortMonth: false })}
              </span>{' '}
              ({report.period.days} hari)
            </div>

            {/* 4 Kartu KPI Laporan */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="surface-4space p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#52615B]">
                  Tingkat Hunian Periode
                </p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-[#1B5140]">
                  {report.occupancy.occupancy_rate}%
                </p>
                <p className="mt-2 text-xs tabular-nums text-[#52615B]">
                  {report.occupancy.occupied_room_nights} / {report.occupancy.available_room_nights}{' '}
                  kamar-malam ({report.occupancy.total_active_rooms} kamar aktif)
                </p>
              </div>

              <div className="surface-4space p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#52615B]">
                  Pendapatan Bersih
                </p>
                <p className="mt-2 text-2xl font-bold text-[#1C2622]">
                  <CurrencyText amount={report.revenue.net_revenue} />
                </p>
                <p className="mt-2 text-xs text-[#52615B]">
                  Pembayaran diterima dikurangi pengembalian dana pada periode ini
                </p>
              </div>

              <div className="surface-4space p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#52615B]">
                  Total Pembayaran Masuk
                </p>
                <p className="mt-2 text-2xl font-bold text-[#1B5140]">
                  <CurrencyText amount={report.revenue.total_payments} />
                </p>
                <p className="mt-2 text-xs text-[#52615B]">
                  Seluruh DP &amp; pelunasan dalam rentang tanggal
                </p>
              </div>

              <div className="surface-4space p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#52615B]">
                  Total Refund
                </p>
                <p className="mt-2 text-2xl font-bold text-rose-700">
                  <CurrencyText amount={report.revenue.total_refunds} />
                </p>
                <p className="mt-2 text-xs text-[#52615B]">
                  Pengembalian dana pembatalan / penyesuaian
                </p>
              </div>
            </div>

            {/* Ringkasan Status Reservasi Periode */}
            <div className="surface-4space p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#1B5140]">
                  Ringkasan Status Reservasi (Check-in dalam Periode)
                </h2>
                <span className="text-xs font-semibold tabular-nums text-[#52615B]">
                  Total: {resByStatus.total} reservasi
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {['dipesan', 'check_in', 'selesai', 'dibatalkan'].map((st) => (
                  <div
                    key={st}
                    className="flex items-center justify-between rounded-lg border border-[#C4A46A]/25 bg-[#F2EEE4]/55 px-3.5 py-2.5"
                  >
                    <StatusBadge type="reservation" value={st} />
                    <span className="text-lg font-bold tabular-nums text-[#1C2622]">
                      {resByStatus[st] ?? 0}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Tabel Pendapatan per Tipe Kamar */}
            <section className="space-y-3">
              <div>
                <h2 className="text-lg font-semibold text-[#1B5140]">
                  Pendapatan per Tipe Kamar
                </h2>
                <p className="text-xs text-[#52615B]">{report.revenue_by_room_type.basis}</p>
              </div>

              <DataTable
                tableLabel="Pendapatan per tipe kamar"
                columns={byTypeColumns}
                data={byTypeRows}
                isLoading={isLoading}
                rowKey={(row) => row.room_type_id}
                emptyMessage="Belum ada data pendapatan tipe kamar pada periode ini."
              />
            </section>

            {/* Catatan Basis Perhitungan */}
            <div className="space-y-1 rounded-xl border border-[#C4A46A]/25 bg-[#F2EEE4]/55 p-4 text-xs text-[#52615B]">
              <p>
                <strong>Basis Tingkat Hunian:</strong> {report.occupancy.basis}
              </p>
              <p>
                <strong>Basis Arus Kas:</strong> {report.revenue.basis}
              </p>
            </div>
          </div>
        )}
      </div>
    </RouteGuard>
  );
}
