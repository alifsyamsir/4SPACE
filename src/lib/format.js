/**
 * Helper pemformatan mata uang, tanggal Indonesia, dan label enum backend 4SPACE.
 */

export const PAYMENT_METHOD_OPTIONS = [
  { value: 'tunai', label: 'Tunai' },
  { value: 'transfer_bank', label: 'Transfer Bank' },
  { value: 'qris_edc', label: 'QRIS / EDC' },
];

export const PAYMENT_METHOD_LABELS = {
  tunai: 'Tunai',
  transfer_bank: 'Transfer Bank',
  qris_edc: 'QRIS / EDC',
};

export const ROLE_LABELS = {
  admin: 'Admin',
  resepsionis: 'Resepsionis',
  tamu: 'Tamu',
};

/**
 * Format nominal angka menjadi Rupiah Indonesia (contoh: Rp 1.250.000).
 */
export function formatRupiah(value, { withPrefix = true } = {}) {
  const num = Number(value);
  const safeNumber = Number.isFinite(num) ? Math.round(num) : 0;
  const formatted = new Intl.NumberFormat('id-ID').format(Math.abs(safeNumber));
  const sign = safeNumber < 0 ? '-' : '';
  return withPrefix ? `${sign}Rp ${formatted}` : `${sign}${formatted}`;
}

/**
 * Parse string tanggal YYYY-MM-DD atau ISO timestamp secara aman tanpa pergeseran hari.
 */
function parseDateSafe(input) {
  if (!input) return null;
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [y, m, d] = input.split('-').map(Number);
    return { date: new Date(Date.UTC(y, m - 1, d)), isDateOnly: true };
  }
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return null;
  return { date, isDateOnly: false };
}

/**
 * Format tanggal ke format Indonesia (contoh: "3 Des 2026" atau "3 Desember 2026").
 */
export function formatDateID(value, { shortMonth = true, withWeekday = false } = {}) {
  const parsed = parseDateSafe(value);
  if (!parsed) return '-';

  const options = {
    day: 'numeric',
    month: shortMonth ? 'short' : 'long',
    year: 'numeric',
    ...(withWeekday ? { weekday: 'long' } : {}),
    timeZone: parsed.isDateOnly ? 'UTC' : 'Asia/Makassar',
  };

  return new Intl.DateTimeFormat('id-ID', options).format(parsed.date);
}

/**
 * Format timestamp ISO menjadi tanggal dan waktu Indonesia (contoh: "3 Des 2026, 14.30").
 */
export function formatDateTimeID(value) {
  const parsed = parseDateSafe(value);
  if (!parsed) return '-';

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Makassar',
  }).format(parsed.date);
}

/**
 * Format rentang tanggal check-in dan check-out (contoh: "3 Des – 5 Des 2026").
 */
export function formatDateRangeID(checkIn, checkOut) {
  if (!checkIn || !checkOut) return '-';
  return `${formatDateID(checkIn)} – ${formatDateID(checkOut)}`;
}

/**
 * Menghitung tanggal hari ini (YYYY-MM-DD) berdasarkan zona waktu Asia/Makassar.
 */
export function getTodayDateString() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Format enum metode pembayaran dari backend.
 */
export function formatPaymentMethod(method) {
  return PAYMENT_METHOD_LABELS[method] || method || '-';
}

/**
 * Format enum role pengguna dari backend.
 */
export function formatRole(role) {
  return ROLE_LABELS[role] || role || '-';
}
