import { formatRupiah } from '@/lib/format';

/**
 * Komponen pemformat nominal Rupiah dengan perataan angka tabular.
 */
export default function CurrencyText({ amount, className = '', showPositiveSign = false }) {
  const num = Number(amount);
  const safeNum = Number.isFinite(num) ? num : 0;
  const prefix = showPositiveSign && safeNum > 0 ? '+' : '';

  return (
    <span className={`tabular-nums text-right whitespace-nowrap ${className}`}>
      {prefix}
      {formatRupiah(safeNum)}
    </span>
  );
}
