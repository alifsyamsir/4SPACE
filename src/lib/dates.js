const TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Makassar';

// Tanggal hari ini (YYYY-MM-DD) menurut zona waktu properti.
export function todayString() {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(new Date());
}

export function isValidDateString(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }
    const [y, m, d] = value.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return (
        date.getUTCFullYear() === y &&
        date.getUTCMonth() === m - 1 &&
        date.getUTCDate() === d
    );
}

// Selisih hari (b - a) untuk dua string YYYY-MM-DD.
export function diffDays(a, b) {
    const [ay, am, ad] = a.split('-').map(Number);
    const [by, bm, bd] = b.split('-').map(Number);
    return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

// Tanggal awal dan akhir bulan dari sebuah string YYYY-MM-DD.
export function monthRange(dateString) {
    const [y, m] = dateString.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const mm = String(m).padStart(2, '0');
    return {
        start: `${y}-${mm}-01`,
        end: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
    };
}

export function formatRupiah(value) {
    return 'Rp ' + Number(value).toLocaleString('id-ID');
}
