/**
 * Komponen StatusBadge yang memetakan enum status backend ke warna & label design system 4SPACE.
 */

const STATUS_CONFIG = {
  // Status Kamar (rooms.status)
  room: {
    tersedia: {
      label: 'Tersedia',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    },
    terisi: {
      label: 'Terisi',
      classes: 'bg-blue-50 text-blue-700 ring-blue-600/20',
    },
    perawatan: {
      label: 'Perawatan',
      classes: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    },
  },
  // Status Reservasi (reservations.status)
  reservation: {
    dipesan: {
      label: 'Dipesan',
      classes: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    },
    check_in: {
      label: 'Check-in',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    },
    selesai: {
      label: 'Selesai',
      classes: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    },
    dibatalkan: {
      label: 'Dibatalkan',
      classes: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    },
  },
  // Status Pembayaran (reservation_payment_summaries.payment_status)
  payment: {
    belum_bayar: {
      label: 'Belum Bayar',
      classes: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    },
    dp: {
      label: 'DP / Sebagian',
      classes: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    },
    lunas: {
      label: 'Lunas',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    },
  },
  // Tipe Transaksi Pembayaran (payments.transaction_type)
  transaction: {
    pembayaran: {
      label: 'Pembayaran',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    },
    refund: {
      label: 'Refund',
      classes: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    },
  },
  // Peran Pengguna (users.role)
  role: {
    admin: {
      label: 'Admin',
      classes: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    },
    resepsionis: {
      label: 'Resepsionis',
      classes: 'bg-slate-100 text-slate-700 ring-slate-500/20',
    },
    tamu: {
      label: 'Tamu',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    },
  },
  // Validasi Booking (reservations.booking_validation_status)
  booking_validation: {
    menunggu: {
      label: 'Menunggu Validasi',
      classes: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    },
    disetujui: {
      label: 'Booking Disetujui',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    },
    ditolak: {
      label: 'Booking Ditolak',
      classes: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    },
  },
  // Validasi Pembayaran (payments.validation_status)
  payment_validation: {
    menunggu: {
      label: 'Menunggu Validasi',
      classes: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    },
    tervalidasi: {
      label: 'Tervalidasi',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    },
    ditolak: {
      label: 'Ditolak',
      classes: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    },
  },
  // Konfirmasi Check-in / Check-out Tamu
  request_validation: {
    belum_konfirmasi: {
      label: 'Belum Konfirmasi',
      classes: 'bg-slate-100 text-slate-600 ring-slate-500/20',
    },
    menunggu_validasi: {
      label: 'Menunggu Validasi',
      classes: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    },
    disetujui: {
      label: 'Divalidasi',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    },
    ditolak: {
      label: 'Ditolak',
      classes: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    },
  },
  // Status Aktif Pengguna (users.is_active)
  active: {
    true: {
      label: 'Aktif',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    },
    false: {
      label: 'Nonaktif',
      classes: 'bg-slate-100 text-slate-600 ring-slate-500/20',
    },
  },
};

export default function StatusBadge({ type, value, className = '' }) {
  const key = typeof value === 'boolean' ? String(value) : value;
  const entry = STATUS_CONFIG[type]?.[key];

  const label = entry?.label ?? (value ?? '-');
  const styleClasses =
    entry?.classes ?? 'bg-slate-100 text-slate-600 ring-slate-500/20';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap ${styleClasses} ${className}`}
    >
      {label}
    </span>
  );
}
