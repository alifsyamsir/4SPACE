'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/ToastProvider';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import CurrencyText from '@/components/ui/CurrencyText';
import DataTable from '@/components/ui/DataTable';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import {
  OccupancyRevenueTrendChart,
  RoomStatusDonutChart,
} from '@/components/dashboard/DashboardCharts';
import { dashboardApi, paymentsApi, reservationsApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import {
  formatDateID,
  formatDateRangeID,
  formatRupiah,
  getTodayDateString,
} from '@/lib/format';

function ForbiddenToastWatcher() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    if (searchParams.get('error') === 'forbidden') {
      toast.error('Akses ditolak. Halaman tersebut hanya dapat diakses oleh Admin.');
      router.replace('/dashboard');
    }
  }, [searchParams, router, toast]);

  return null;
}

function addDays(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function formatShortCompactRp(amount) {
  const num = Number(amount) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace('.0', '')}jt`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}rb`;
  return String(num);
}

export default function DashboardPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [dashboard, setDashboard] = useState(null);
  const [reservations, setReservations] = useState([]);
  const [payments, setPayments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [chartMode, setChartMode] = useState('occupancy');
  const [scheduleTab, setScheduleTab] = useState('check_in');
  const [actionDialog, setActionDialog] = useState(null); // { type: 'check_in' | 'check_out', row }
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  const [reloadKey, setReloadKey] = useState(0);

  const loadDashboardData = useCallback(() => {
    setIsLoading(true);
    setErrorMsg('');
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const today = getTodayDateString();
    const start7 = addDays(today, -6);

    const requests = [
      dashboardApi.get(),
      reservationsApi.list({ limit: 100 }),
      ...(isAdmin
        ? [paymentsApi.list({ date_from: start7, date_to: today, limit: 100 })]
        : []),
    ];

    Promise.all(requests)
      .then(([dashRes, resvRes, payRes]) => {
        if (!active) return;
        setDashboard(dashRes.data);
        setReservations(resvRes.data || []);
        setPayments(payRes?.data || []);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(extractFormErrors(err).message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAdmin, reloadKey]);

  const activeRoomsCount = useMemo(() => {
    if (!dashboard?.rooms) return 0;
    return Number(dashboard.rooms.tersedia || 0) + Number(dashboard.rooms.terisi || 0);
  }, [dashboard]);

  // Hitung tren hunian 7 hari terakhir dari data reservasi aktual
  const occupancySeries = useMemo(() => {
    const anchor = dashboard?.date || getTodayDateString();
    const days = Array.from({ length: 7 }, (_, i) => addDays(anchor, i - 6));

    return days.map((dateStr) => {
      const occupiedRoomSet = new Set();
      for (const r of reservations) {
        if (!['dipesan', 'check_in', 'selesai'].includes(r.status)) continue;
        if (r.check_in_date <= dateStr && r.check_out_date > dateStr) {
          for (const rm of r.room_numbers || []) {
            occupiedRoomSet.add(rm);
          }
        }
      }

      const occupiedCount = occupiedRoomSet.size;
      const pct =
        activeRoomsCount > 0
          ? Number(((occupiedCount / activeRoomsCount) * 100).toFixed(1))
          : 0;

      return {
        date: dateStr,
        label: formatDateID(dateStr).replace(/\s\d{4}$/, ''),
        fullLabel: formatDateID(dateStr, { shortMonth: false }),
        value: pct,
        shortValue: `${Math.round(pct)}%`,
        formattedValue: `${pct}% (${occupiedCount}/${activeRoomsCount} kamar)`,
      };
    });
  }, [dashboard, reservations, activeRoomsCount]);

  // Hitung tren arus kas bersih 7 hari terakhir dari data pembayaran aktual (Admin)
  const revenueSeries = useMemo(() => {
    if (!isAdmin) return [];
    const anchor = dashboard?.date || getTodayDateString();
    const days = Array.from({ length: 7 }, (_, i) => addDays(anchor, i - 6));

    const netByDate = {};
    for (const p of payments) {
      const d = p.payment_date;
      if (!d) continue;
      const delta = p.transaction_type === 'refund' ? -Number(p.amount || 0) : Number(p.amount || 0);
      netByDate[d] = (netByDate[d] || 0) + delta;
    }

    return days.map((dateStr) => {
      const net = netByDate[dateStr] || 0;
      return {
        date: dateStr,
        label: formatDateID(dateStr).replace(/\s\d{4}$/, ''),
        fullLabel: formatDateID(dateStr, { shortMonth: false }),
        value: Math.max(0, net),
        shortValue: net === 0 ? '0' : formatShortCompactRp(net),
        formattedValue: formatRupiah(net),
      };
    });
  }, [isAdmin, dashboard, payments]);

  const handleConfirmQuickAction = async () => {
    if (!actionDialog) return;
    setIsProcessingAction(true);
    try {
      if (actionDialog.type === 'check_in') {
        await reservationsApi.checkIn(actionDialog.row.id);
        toast.success(`Check-in reservasi ${actionDialog.row.reservation_code} berhasil.`);
      } else {
        await reservationsApi.checkOut(actionDialog.row.id);
        toast.success(`Check-out reservasi ${actionDialog.row.reservation_code} berhasil.`);
      }
      setActionDialog(null);
      await loadDashboardData();
    } catch (err) {
      const parsed = extractFormErrors(err);
      toast.error(parsed.message);
    } finally {
      setIsProcessingAction(false);
    }
  };

  const checkInList = dashboard?.schedule_today?.check_in || [];
  const checkOutList = dashboard?.schedule_today?.check_out || [];
  const activeScheduleRows = scheduleTab === 'check_in' ? checkInList : checkOutList;

  const scheduleColumns = [
    {
      key: 'reservation_code',
      label: 'Kode Booking',
      render: (row) => (
        <span className="font-mono text-xs font-semibold uppercase text-slate-800">
          {row.reservation_code}
        </span>
      ),
    },
    {
      key: 'guest_name',
      label: 'Nama Tamu',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">{row.guest_name}</p>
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
        <span className="whitespace-nowrap text-slate-600">
          {formatDateRangeID(row.check_in_date, row.check_out_date)}
        </span>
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
      label: 'Status',
      render: (row) => <StatusBadge type="reservation" value={row.status} />,
    },
    {
      key: 'actions',
      label: 'Aksi Cepat',
      align: 'right',
      render: (row) => {
        if (scheduleTab === 'check_in') {
          const isUnpaid = row.payment_status === 'belum_bayar';
          return (
            <div className="flex items-center justify-end gap-2">
              {isUnpaid ? (
                <button
                  type="button"
                  disabled
                  title="Minimal pembayaran DP diperlukan sebelum check-in"
                  className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-400"
                >
                  Proses Check-in
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActionDialog({ type: 'check_in', row })}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                >
                  Proses Check-in
                </button>
              )}
            </div>
          );
        }

        const isPaidFull = row.payment_status === 'lunas';
        return (
          <div className="flex items-center justify-end gap-2">
            {isPaidFull ? (
              <button
                type="button"
                onClick={() => setActionDialog({ type: 'check_out', row })}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
              >
                Proses Check-out
              </button>
            ) : (
              <Link
                href="/pembayaran"
                title={`Sisa tagihan ${formatRupiah(row.remaining_balance)} harus dilunasi sebelum check-out`}
                className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
              >
                Lunasi Tagihan
              </Link>
            )}
          </div>
        );
      },
    },
  ];

  const todayFormatted = formatDateID(dashboard?.date || getTodayDateString(), {
    shortMonth: false,
    withWeekday: true,
  });

  return (
    <div>
      <Suspense fallback={null}>
        <ForbiddenToastWatcher />
      </Suspense>

      <PageHeader
        title="Dashboard Operasional"
        subtitle={`Ringkasan hunian, status kamar, dan jadwal harian per ${todayFormatted}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/ketersediaan"
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Cek Ketersediaan
            </Link>
            <Link
              href="/reservasi"
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
            >
              Kelola Reservasi
            </Link>
          </div>
        }
      />

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 flex flex-col items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 sm:flex-row sm:items-center"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={loadDashboardData}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {/* Baris 1 — Grid Kartu KPI (4 Kolom untuk Admin, 3 Kolom penuh untuk Resepsionis) */}
      <div
        className={`mb-6 grid gap-4 ${
          isAdmin ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
        }`}
      >
        {/* KPI 1: Tingkat Hunian Hari Ini */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Tingkat Hunian Hari Ini
          </p>
          {isLoading ? (
            <div className="mt-3 h-8 w-24 animate-pulse rounded bg-slate-200" />
          ) : (
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <p className="text-2xl font-bold tabular-nums text-slate-800">
                {dashboard?.occupancy_rate ?? 0}%
              </p>
              <span className="text-xs font-medium tabular-nums text-indigo-600">
                {dashboard?.rooms?.terisi ?? 0} / {activeRoomsCount} kamar aktif
              </span>
            </div>
          )}
          <p className="mt-2 text-xs text-slate-500">
            Dihitung dari kamar terisi terhadap kamar di luar perawatan
          </p>
        </div>

        {/* KPI 2: Kamar Tersedia */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Kamar Tersedia
          </p>
          {isLoading ? (
            <div className="mt-3 h-8 w-24 animate-pulse rounded bg-slate-200" />
          ) : (
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <p className="text-2xl font-bold tabular-nums text-emerald-700">
                {dashboard?.rooms?.tersedia ?? 0}
              </p>
              <span className="text-xs font-medium tabular-nums text-slate-500">
                dari {dashboard?.rooms?.total ?? 0} unit total
              </span>
            </div>
          )}
          <p className="mt-2 text-xs text-slate-500">
            {dashboard?.rooms?.perawatan ?? 0} unit sedang dalam status perawatan
          </p>
        </div>

        {/* KPI 3: Aktivitas Hari Ini */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Aktivitas Hari Ini
          </p>
          {isLoading ? (
            <div className="mt-3 h-8 w-24 animate-pulse rounded bg-slate-200" />
          ) : (
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <p className="text-2xl font-bold tabular-nums text-slate-800">
                {checkInList.length + checkOutList.length}
              </p>
              <span className="text-xs font-medium tabular-nums text-slate-600">
                {checkInList.length} Check-in &middot; {checkOutList.length} Check-out
              </span>
            </div>
          )}
          <p className="mt-2 text-xs text-slate-500">
            Total {dashboard?.reservations?.dipesan ?? 0} reservasi dipesan &middot;{' '}
            {dashboard?.reservations?.check_in ?? 0} menginap
          </p>
        </div>

        {/* KPI 4: Pendapatan Bulan Ini (Hanya Admin) */}
        {isAdmin && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Pendapatan Bulan Ini
            </p>
            {isLoading ? (
              <div className="mt-3 h-8 w-36 animate-pulse rounded bg-slate-200" />
            ) : (
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-bold text-slate-800">
                  <CurrencyText amount={dashboard?.revenue_this_month?.net_revenue ?? 0} />
                </p>
              </div>
            )}
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
              <span>Masuk:</span>
              <CurrencyText
                amount={dashboard?.revenue_this_month?.total_payments ?? 0}
                className="font-medium text-emerald-700"
              />
            </div>
            <div className="mt-0.5 flex items-center justify-between text-xs text-slate-500">
              <span>Refund:</span>
              <CurrencyText
                amount={dashboard?.revenue_this_month?.total_refunds ?? 0}
                className="font-medium text-rose-600"
              />
            </div>
          </div>
        )}
      </div>

      {/* Baris 2 — Visualisasi Ringkas (8 Kiri + 4 Kanan) */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <OccupancyRevenueTrendChart
            occupancySeries={occupancySeries}
            revenueSeries={revenueSeries}
            isAdmin={isAdmin}
            mode={chartMode}
            onModeChange={setChartMode}
            isLoading={isLoading}
          />
        </div>
        <div className="lg:col-span-4">
          <RoomStatusDonutChart rooms={dashboard?.rooms} />
        </div>
      </div>

      {/* Baris 3 — Tabel Operasional Hari Ini */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">Jadwal Operasional Hari Ini</h2>
            <p className="text-xs text-slate-500">
              Proses kedatangan dan kepulangan tamu secara langsung dari meja resepsionis
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setScheduleTab('check_in')}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                scheduleTab === 'check_in'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Jadwal Check-in ({checkInList.length})
            </button>
            <button
              type="button"
              onClick={() => setScheduleTab('check_out')}
              className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                scheduleTab === 'check_out'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Jadwal Check-out ({checkOutList.length})
            </button>
          </div>
        </div>

        <DataTable
          columns={scheduleColumns}
          data={activeScheduleRows}
          isLoading={isLoading}
          emptyMessage={
            scheduleTab === 'check_in'
              ? 'Tidak ada jadwal check-in untuk hari ini.'
              : 'Tidak ada jadwal check-out untuk hari ini.'
          }
        />
      </section>

      {/* Dialog Konfirmasi Check-in / Check-out */}
      <ConfirmDialog
        open={Boolean(actionDialog)}
        title={
          actionDialog?.type === 'check_in'
            ? `Konfirmasi Check-in (${actionDialog?.row?.reservation_code})`
            : `Konfirmasi Check-out (${actionDialog?.row?.reservation_code})`
        }
        description={
          actionDialog?.type === 'check_in'
            ? `Tamu ${actionDialog?.row?.guest_name} akan check-in ke kamar ${(actionDialog?.row?.room_numbers || []).join(', ')}. Status kamar otomatis berubah menjadi Terisi.`
            : `Tamu ${actionDialog?.row?.guest_name} akan check-out dari kamar ${(actionDialog?.row?.room_numbers || []).join(', ')}. Status reservasi menjadi Selesai dan kamar kembali Tersedia.`
        }
        variant="primary"
        confirmLabel={actionDialog?.type === 'check_in' ? 'Ya, Proses Check-in' : 'Ya, Proses Check-out'}
        isLoading={isProcessingAction}
        onConfirm={handleConfirmQuickAction}
        onCancel={() => setActionDialog(null)}
      />
    </div>
  );
}
