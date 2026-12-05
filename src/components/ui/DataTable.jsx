'use client';

/**
 * Tabel data standar dengan kontainer scroll horizontal, skeleton loading, empty state, dan paginasi.
 */
export default function DataTable({
  columns,
  data = [],
  isLoading = false,
  emptyMessage = 'Belum ada data untuk ditampilkan.',
  pagination,
  onPageChange,
  rowKey = (row, idx) => row.id ?? idx,
  tableLabel = 'Tabel data operasional',
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#C4A46A]/25 bg-[#FCFBF8] shadow-[0_8px_24px_-18px_rgba(27,81,64,0.16)]">
      <div className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1B5140]" tabIndex={0} role="region" aria-label={tableLabel}>
        <table className="min-w-full divide-y divide-[#C4A46A]/22 text-left text-sm">
          <thead className="bg-[#F2EEE4]/85">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#1B5140] whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                  } ${col.headerClassName || ''}`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#C4A46A]/15 bg-[#FCFBF8]">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, rowIdx) => (
                <tr key={`skeleton-${rowIdx}`} className="animate-pulse">
                  {columns.map((col) => (
                    <td key={col.key} className="px-4 py-3.5">
                      <div className="h-4 w-full rounded bg-[#E5DEC9]/75" />
                    </td>
                  ))}
                </tr>
              ))
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-sm text-[#52615B]">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <tr key={rowKey(row, idx)} className="transition-colors duration-150 hover:bg-[#F2EEE4]/55">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-4 py-3 text-[#1C2622] ${
                        col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                      } ${col.cellClassName || ''}`}
                    >
                      {col.render ? col.render(row) : row[col.key] ?? '-'}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination && pagination.total > 0 && (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-[#C4A46A]/20 bg-[#F2EEE4]/50 px-4 py-3 text-xs text-[#52615B] sm:flex-row">
          <div>
            Halaman <span className="font-semibold text-[#1B5140]">{pagination.page}</span> dari{' '}
            <span className="font-semibold text-[#1B5140]">{pagination.total_pages}</span> &middot;{' '}
            {pagination.total} catatan
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1 || isLoading}
              onClick={() => onPageChange?.(pagination.page - 1)}
              className="btn-4space-secondary rounded-lg px-3 py-1.5 text-xs"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.total_pages || isLoading}
              onClick={() => onPageChange?.(pagination.page + 1)}
              className="btn-4space-secondary rounded-lg px-3 py-1.5 text-xs"
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
