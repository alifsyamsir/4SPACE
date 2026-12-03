'use client';

/**
 * Donut Chart SVG untuk distribusi status kamar (Tersedia, Terisi, Perawatan).
 */
export function RoomStatusDonutChart({ rooms }) {
  const tersedia = Number(rooms?.tersedia || 0);
  const terisi = Number(rooms?.terisi || 0);
  const perawatan = Number(rooms?.perawatan || 0);
  const total = tersedia + terisi + perawatan;

  const segments = [
    { key: 'tersedia', label: 'Tersedia', count: tersedia, color: '#059669', dotClass: 'bg-emerald-600' },
    { key: 'terisi', label: 'Terisi', count: terisi, color: '#2563EB', dotClass: 'bg-blue-600' },
    { key: 'perawatan', label: 'Perawatan', count: perawatan, color: '#D97706', dotClass: 'bg-amber-600' },
  ];

  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const arcs = segments.reduce(
    (acc, seg) => {
      const pct = total > 0 ? seg.count / total : 0;
      const length = pct * circumference;
      const offset = acc.currentOffset;
      return {
        currentOffset: offset + length,
        items: [...acc.items, { ...seg, length, offset, pct }],
      };
    },
    { currentOffset: 0, items: [] }
  ).items;

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div>
        <h3 className="text-base font-semibold text-slate-800">Distribusi Status Kamar</h3>
        <p className="mt-0.5 text-xs text-slate-500">Proporsi kondisi unit kamar saat ini</p>
      </div>

      <div className="my-5 flex items-center justify-center">
        <div className="relative h-40 w-40">
          <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
            <circle
              cx="72"
              cy="72"
              r={radius}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="16"
            />
            {total > 0 &&
              arcs.map((seg) =>
                seg.length > 0 ? (
                  <circle
                    key={seg.key}
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="16"
                    strokeDasharray={`${seg.length} ${circumference - seg.length}`}
                    strokeDashoffset={-seg.offset}
                    strokeLinecap="butt"
                  />
                ) : null
              )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-bold tabular-nums text-slate-800">{total}</span>
            <span className="text-xs font-medium text-slate-500">Total Kamar</span>
          </div>
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.count / total) * 100) : 0;
          return (
            <div key={seg.key} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${seg.dotClass}`} />
                <span className="text-slate-600">{seg.label}</span>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <span className="font-semibold text-slate-800">{seg.count}</span>
                <span className="w-10 text-right text-xs text-slate-400">({pct}%)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Grafik Tren Hunian & Pendapatan (Indigo 600) menggunakan data nyata dari backend.
 */
export function OccupancyRevenueTrendChart({
  occupancySeries = [],
  revenueSeries = [],
  isAdmin = false,
  mode,
  onModeChange,
  isLoading = false,
}) {
  const activeSeries = mode === 'revenue' && isAdmin ? revenueSeries : occupancySeries;
  const maxVal =
    mode === 'revenue' && isAdmin
      ? Math.max(1, ...activeSeries.map((d) => d.value))
      : 100;

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-800">
            {mode === 'revenue' && isAdmin
              ? 'Tren Arus Kas Bersih 7 Hari Terakhir'
              : 'Tren Tingkat Hunian 7 Hari Terakhir'}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {mode === 'revenue' && isAdmin
              ? 'Pembayaran masuk dikurangi refund per tanggal transaksi'
              : 'Persentase kamar terpakai terhadap kamar aktif (non-perawatan)'}
          </p>
        </div>

        {isAdmin && (
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => onModeChange('occupancy')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                mode === 'occupancy'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Hunian (%)
            </button>
            <button
              type="button"
              onClick={() => onModeChange('revenue')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                mode === 'revenue'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              Pendapatan (Rp)
            </button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="mt-6 flex h-52 items-end gap-3">
          {Array.from({ length: 7 }).map((_, idx) => (
            <div key={idx} className="flex flex-1 flex-col items-center gap-2">
              <div
                className="w-full animate-pulse rounded-t-md bg-slate-200"
                style={{ height: `${35 + (idx % 4) * 20}%` }}
              />
              <div className="h-3 w-10 animate-pulse rounded bg-slate-200" />
            </div>
          ))}
        </div>
      ) : activeSeries.length === 0 ? (
        <div className="mt-6 flex h-52 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">
          Belum ada data tren yang dapat ditampilkan.
        </div>
      ) : (
        <div className="mt-6">
          <div className="flex h-52 items-end gap-2 sm:gap-4 border-b border-slate-200 pb-2">
            {activeSeries.map((item) => {
              const rawHeight = maxVal > 0 ? (Math.max(0, item.value) / maxVal) * 100 : 0;
              const barHeight = item.value > 0 ? Math.max(8, Math.min(100, rawHeight)) : 3;
              return (
                <div
                  key={item.date}
                  className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                  title={`${item.fullLabel}: ${item.formattedValue}`}
                >
                  <span className="text-[11px] font-medium tabular-nums text-slate-500 opacity-90 group-hover:text-indigo-700">
                    {item.shortValue}
                  </span>
                  <div className="flex w-full flex-1 items-end justify-center">
                    <div
                      className={`w-full max-w-[42px] rounded-t-lg transition-all ${
                        item.value > 0
                          ? 'bg-indigo-600 group-hover:bg-indigo-700'
                          : 'bg-slate-200'
                      }`}
                      style={{ height: `${barHeight}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-2 sm:gap-4">
            {activeSeries.map((item) => (
              <div key={item.date} className="flex-1 text-center text-[11px] font-medium text-slate-500">
                {item.label}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
