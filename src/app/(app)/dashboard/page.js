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
      toast.error('Halaman tersebut hanya tersedia untuk Admin.');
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
  const [validationTab, setValidationTab] = useState('bookings'); // 'bookings' | 'payments' | 'check_ins' | 'check_outs'
  const [validatingKey, setValidatingKey] = useState(null);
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

  const handleQuickValidation = async (kind, id, action) => {
    const key = `${kind}-${id}`;
    setValidatingKey(key);
    try {
      let res;
      if (kind === 'booking') {
        res = await reservationsApi.validateBooking(id, { action });
      } else if (kind === 'payment') {
        res = await paymentsApi.validate(id, { action });
      } else if (kind === 'check_in') {
        res = await reservationsApi.checkIn(id, { action });
      } else if (kind === 'check_out') {
        res = await reservationsApi.checkOut(id, { action });
      }
      toast.success(res?.message || 'Validasi berhasil diproses.');
      loadDashboardData();
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setValidatingKey(null);
    }
  };

  const pendingValidations = dashboard?.pending_validations || {
    counts: { bookings: 0, payments: 0, check_ins: 0, check_outs: 0, total: 0 },
    bookings: [],
    payments: [],
    check_ins: [],
    check_outs: [],
  };

  const checkInList = dashboard?.schedule_today?.check_in || [];
  const checkOutList = dashboard?.schedule_today?.check_out || [];
  const activeScheduleRows = scheduleTab === 'check_in' ? checkInList : checkOutList;

  const scheduleColumns = [
    {
      key: 'reservation_code',
      label: 'Kode Booking',
      render: (row) => (
        <span className="font-mono text-xs font-semibold uppercase text-[#1B5140]">
          {row.reservation_code}
        </span>
      ),
    },
    {
      key: 'guest_name',
      label: 'Nama Tamu',
      render: (row) => (
        <div>
          <p className="font-medium text-[#1C2622]">{row.guest_name}</p>
          <p className="text-xs text-[#52615B]">{row.guest_count} tamu</p>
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
              className="rounded-md bg-[#F2EEE4] px-2 py-0.5 font-mono text-xs font-medium text-[#1B5140]"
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
        <span className="whitespace-nowrap text-[#52615B]">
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
              ? 'font-semibold text-rose-700'
              : 'font-medium text-[#1B5140]'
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
      label: 'Tindakan',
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
                  title="Catat minimal uang muka (DP) sebelum check-in"
                  className="cursor-not-allowed rounded-lg border border-[#C4A46A]/30 bg-[#F2EEE4] px-3 py-1.5 text-xs font-medium text-[#52615B]/60"
                >
                  Check-in
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActionDialog({ type: 'check_in', row })}
                  className="btn-4space-primary rounded-lg px-3 py-1.5 text-xs"
                >
                  Check-in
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
                className="btn-4space-primary rounded-lg px-3 py-1.5 text-xs"
              >
                Check-out
              </button>
            ) : (
              <Link
                href="/pembayaran"
                title={`Selesaikan sisa tagihan ${formatRupiah(row.remaining_balance)} sebelum check-out`}
                className="btn-4space-secondary rounded-lg px-3 py-1.5 text-xs text-[#7C5A21]"
              >
                Selesaikan Pembayaran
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
        title="Beranda"
        subtitle={`Pantau tingkat hunian, antrean konfirmasi tamu, dan jadwal kedatangan per ${todayFormatted}.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/ketersediaan"
              className="btn-4space-secondary rounded-lg px-4 py-2 text-sm"
            >
              Cek Ketersediaan
            </Link>
            <Link
              href="/reservasi/baru"
              className="btn-4space-primary rounded-lg px-4 py-2 text-sm"
            >
              Buat Reservasi
            </Link>
          </div>
        }
      />

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 flex flex-col items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 sm:flex-row sm:items-center"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={loadDashboardData}
            className="btn-4space-danger-outline rounded-lg bg-white px-3 py-1.5 text-xs font-semibold"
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
        <div className="surface-4space rounded-xl p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#52615B]">
            Tingkat Hunian Hari Ini
          </p>
          {isLoading ? (
            <div className="mt-3 h-8 w-24 animate-pulse rounded bg-[#E5DEC9]/80" />
          ) : (
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <p className="text-2xl font-bold tabular-nums text-[#1B5140]">
                {dashboard?.occupancy_rate ?? 0}%
              </p>
              <span className="text-xs font-medium tabular-nums text-[#C4A46A]">
                {dashboard?.rooms?.terisi ?? 0} / {activeRoomsCount} kamar aktif
              </span>
            </div>
          )}
          <p className="mt-2 text-xs text-[#52615B]">
            Dari seluruh kamar yang siap beroperasi
          </p>
        </div>

        {/* KPI 2: Kamar Tersedia */}
        <div className="surface-4space rounded-xl p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#52615B]">
            Kamar Tersedia
          </p>
          {isLoading ? (
            <div className="mt-3 h-8 w-24 animate-pulse rounded bg-[#E5DEC9]/80" />
          ) : (
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <p className="text-2xl font-bold tabular-nums text-[#1B5140]">
                {dashboard?.rooms?.tersedia ?? 0}
              </p>
              <span className="text-xs font-medium tabular-nums text-[#52615B]">
                dari {dashboard?.rooms?.total ?? 0} kamar
              </span>
            </div>
          )}
          <p className="mt-2 text-xs text-[#52615B]">
            {dashboard?.rooms?.perawatan ?? 0} kamar sedang dalam perawatan
          </p>
        </div>

        {/* KPI 3: Aktivitas Hari Ini */}
        <div className="surface-4space rounded-xl p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#52615B]">
            Jadwal Hari Ini
          </p>
          {isLoading ? (
            <div className="mt-3 h-8 w-24 animate-pulse rounded bg-[#E5DEC9]/80" />
          ) : (
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <p className="text-2xl font-bold tabular-nums text-[#1B5140]">
                {checkInList.length + checkOutList.length}
              </p>
              <span className="text-xs font-medium tabular-nums text-[#52615B]">
                {checkInList.length} Check-in &middot; {checkOutList.length} Check-out
              </span>
            </div>
          )}
          <p className="mt-2 text-xs text-[#52615B]">
            {dashboard?.reservations?.dipesan ?? 0} pesanan aktif &middot;{' '}
            {dashboard?.reservations?.check_in ?? 0} sedang menginap
          </p>
        </div>

        {/* KPI 4: Pendapatan Bulan Ini (Hanya Admin) */}
        {isAdmin && (
          <div className="surface-4space rounded-xl p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#52615B]">
              Pendapatan Bersih Bulan Ini
            </p>
            {isLoading ? (
              <div className="mt-3 h-8 w-36 animate-pulse rounded bg-[#E5DEC9]/80" />
            ) : (
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <p className="text-2xl font-bold text-[#1B5140]">
                  <CurrencyText amount={dashboard?.revenue_this_month?.net_revenue ?? 0} />
                </p>
              </div>
            )}
            <div className="mt-2 flex items-center justify-between text-xs text-[#52615B]">
              <span>Masuk:</span>
              <CurrencyText
                amount={dashboard?.revenue_this_month?.total_payments ?? 0}
                className="font-medium text-[#1B5140]"
              />
            </div>
            <div className="mt-0.5 flex items-center justify-between text-xs text-[#52615B]">
              <span>Refund:</span>
              <CurrencyText
                amount={dashboard?.revenue_this_month?.total_refunds ?? 0}
                className="font-medium text-rose-700"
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

      {/* Antrean Validasi Resepsionis (Booking, Pembayaran, Konfirmasi Check-in & Check-out Tamu) */}
      <section className="surface-4space mb-6 space-y-4 rounded-xl border-[#C4A46A]/40 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-[#1B5140]">
                Perlu Konfirmasi Resepsionis
              </h2>
              <span className="inline-flex items-center rounded-full bg-[#C4A46A]/18 px-2.5 py-0.5 text-xs font-semibold text-[#7C5A21] ring-1 ring-inset ring-[#C4A46A]/35">
                {pendingValidations.counts.total} menunggu
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#52615B]">
              Tinjau pesanan kamar baru, bukti pembayaran, serta pengajuan check-in dan check-out dari tamu.
            </p>
          </div>

          <div className="flex flex-wrap gap-1 rounded-lg border border-[#C4A46A]/35 bg-[#F2EEE4]/80 p-1">
            {[
              { key: 'bookings', label: `Pesanan (${pendingValidations.counts.bookings})` },
              { key: 'payments', label: `Pembayaran (${pendingValidations.counts.payments})` },
              { key: 'check_ins', label: `Check-in (${pendingValidations.counts.check_ins})` },
              { key: 'check_outs', label: `Check-out (${pendingValidations.counts.check_outs})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setValidationTab(tab.key)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  validationTab === tab.key
                    ? 'bg-[#1B5140] text-[#F2EEE4] shadow-xs'
                    : 'text-[#52615B] hover:text-[#1B5140]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {validationTab === 'bookings' && (
          pendingValidations.bookings.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#52615B]">
              Tidak ada pesanan baru yang menunggu konfirmasi.
            </p>
          ) : (
            <div className="divide-y divide-[#C4A46A]/18">
              {pendingValidations.bookings.map((row) => {
                const busy = validatingKey === `booking-${row.id}`;
                return (
                  <div
                    key={row.id}
                    className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-0.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/reservasi/${row.id}`}
                          className="font-mono font-bold text-[#1B5140] underline-offset-4 hover:underline"
                        >
                          {row.reservation_code}
                        </Link>
                        <span className="font-semibold text-[#1C2622]">{row.guest_name}</span>
                        <span className="text-[#52615B]">
                          &middot; Kamar {(row.room_numbers || []).join(', ')}
                        </span>
                      </div>
                      <p className="text-[#52615B]">
                        {formatDateRangeID(row.check_in_date, row.check_out_date)} &middot;{' '}
                        {row.guest_count} tamu
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickValidation('booking', row.id, 'approve')}
                        className="btn-4space-primary rounded-lg px-3 py-1.5 text-xs"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickValidation('booking', row.id, 'reject')}
                        className="btn-4space-danger-outline rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        Tolak
                      </button>
                      <Link
                        href={`/reservasi/${row.id}`}
                        className="btn-4space-secondary rounded-lg px-3 py-1.5 text-xs"
                      >
                        Detail
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

        {validationTab === 'payments' && (
          pendingValidations.payments.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#52615B]">
              Tidak ada pembayaran yang menunggu verifikasi.
            </p>
          ) : (
            <div className="divide-y divide-[#C4A46A]/18">
              {pendingValidations.payments.map((p) => {
                const busy = validatingKey === `payment-${p.id}`;
                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-0.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/reservasi/${p.reservation_id}`}
                          className="font-mono font-bold text-[#1B5140] underline-offset-4 hover:underline"
                        >
                          {p.reservation_code}
                        </Link>
                        <span className="font-semibold text-[#1C2622]">{p.guest_name}</span>
                        <CurrencyText amount={p.amount} className="font-bold text-[#1B5140]" />
                      </div>
                      <p className="text-[#52615B]">
                        Tanggal: {formatDateID(p.payment_date)} &middot; Metode: {p.payment_method}
                        {p.notes ? ` · ${p.notes}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickValidation('payment', p.id, 'approve')}
                        className="btn-4space-primary rounded-lg px-3 py-1.5 text-xs"
                      >
                        Verifikasi
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickValidation('payment', p.id, 'reject')}
                        className="btn-4space-danger-outline rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        Tolak
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

        {validationTab === 'check_ins' && (
          pendingValidations.check_ins.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#52615B]">
              Tidak ada pengajuan check-in dari tamu saat ini.
            </p>
          ) : (
            <div className="divide-y divide-[#C4A46A]/18">
              {pendingValidations.check_ins.map((row) => {
                const busy = validatingKey === `check_in-${row.id}`;
                return (
                  <div
                    key={row.id}
                    className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-0.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/reservasi/${row.id}`}
                          className="font-mono font-bold text-[#1B5140] underline-offset-4 hover:underline"
                        >
                          {row.reservation_code}
                        </Link>
                        <span className="font-semibold text-[#1C2622]">{row.guest_name}</span>
                        <StatusBadge type="payment" value={row.payment_status} />
                      </div>
                      <p className="text-[#52615B]">
                        Kamar {(row.room_numbers || []).join(', ')} &middot;{' '}
                        {formatDateRangeID(row.check_in_date, row.check_out_date)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickValidation('check_in', row.id, 'approve')}
                        className="btn-4space-primary rounded-lg px-3 py-1.5 text-xs"
                      >
                        Setujui Check-in
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickValidation('check_in', row.id, 'reject')}
                        className="btn-4space-danger-outline rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        Tolak
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

        {validationTab === 'check_outs' && (
          pendingValidations.check_outs.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#52615B]">
              Tidak ada pengajuan check-out dari tamu saat ini.
            </p>
          ) : (
            <div className="divide-y divide-[#C4A46A]/18">
              {pendingValidations.check_outs.map((row) => {
                const busy = validatingKey === `check_out-${row.id}`;
                return (
                  <div
                    key={row.id}
                    className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-0.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/reservasi/${row.id}`}
                          className="font-mono font-bold text-[#1B5140] underline-offset-4 hover:underline"
                        >
                          {row.reservation_code}
                        </Link>
                        <span className="font-semibold text-[#1C2622]">{row.guest_name}</span>
                        <StatusBadge type="payment" value={row.payment_status} />
                      </div>
                      <p className="text-[#52615B]">
                        Kamar {(row.room_numbers || []).join(', ')} &middot;{' '}
                        {formatDateRangeID(row.check_in_date, row.check_out_date)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickValidation('check_out', row.id, 'approve')}
                        className="btn-4space-primary rounded-lg px-3 py-1.5 text-xs"
                      >
                        Setujui Check-out
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickValidation('check_out', row.id, 'reject')}
                        className="btn-4space-danger-outline rounded-lg px-3 py-1.5 text-xs font-semibold"
                      >
                        Tolak
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}
      </section>

      {/* Baris 3 — Tabel Operasional Hari Ini */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#1B5140]">Jadwal Kedatangan &amp; Kepulangan</h2>
            <p className="text-xs text-[#52615B]">
              Kelola check-in dan check-out tamu yang dijadwalkan hari ini.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-[#C4A46A]/35 bg-[#F2EEE4]/80 p-1">
            <button
              type="button"
              onClick={() => setScheduleTab('check_in')}
              className={`cursor-pointer rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                scheduleTab === 'check_in'
                  ? 'bg-[#1B5140] text-[#F2EEE4] shadow-xs'
                  : 'text-[#52615B] hover:text-[#1B5140]'
              }`}
            >
              Jadwal Check-in ({checkInList.length})
            </button>
            <button
              type="button"
              onClick={() => setScheduleTab('check_out')}
              className={`cursor-pointer rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                scheduleTab === 'check_out'
                  ? 'bg-[#1B5140] text-[#F2EEE4] shadow-xs'
                  : 'text-[#52615B] hover:text-[#1B5140]'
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
          tableLabel="Jadwal kedatangan dan kepulangan hari ini"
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
            ? `Tamu ${actionDialog?.row?.guest_name} akan check-in ke kamar ${(actionDialog?.row?.room_numbers || []).join(', ')}. Kamar akan ditandai terisi setelah check-in diproses.`
            : `Tamu ${actionDialog?.row?.guest_name} akan check-out dari kamar ${(actionDialog?.row?.room_numbers || []).join(', ')}. Kamar akan kembali tersedia setelah proses check-out selesai.`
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
