/**
 * Komponen StatusBadge yang memetakan enum status backend ke warna & label design system 4SPACE.
 */

const STATUS_CONFIG = {
  // Status Kamar (rooms.status)
  room: {
    tersedia: {
      label: 'Tersedia',
      classes: 'bg-[#1B5140]/10 text-[#1B5140] ring-[#1B5140]/20',
    },
    terisi: {
      label: 'Terisi',
      classes: 'bg-sky-900/8 text-sky-900 ring-sky-800/20',
    },
    perawatan: {
      label: 'Perawatan',
      classes: 'bg-[#C4A46A]/18 text-[#7C5A21] ring-[#C4A46A]/35',
    },
  },
  // Status Reservasi (reservations.status)
  reservation: {
    dipesan: {
      label: 'Dipesan',
      classes: 'bg-[#DFC896]/35 text-[#6E4F1E] ring-[#C4A46A]/40',
    },
    check_in: {
      label: 'Check-in',
      classes: 'bg-[#1B5140]/10 text-[#1B5140] ring-[#1B5140]/20',
    },
    selesai: {
      label: 'Selesai',
      classes: 'bg-[#E5DEC9]/65 text-[#495550] ring-[#C4A46A]/30',
    },
    dibatalkan: {
      label: 'Dibatalkan',
      classes: 'bg-rose-50 text-rose-800 ring-rose-600/20',
    },
  },
  // Status Pembayaran (reservation_payment_summaries.payment_status)
  payment: {
    belum_bayar: {
      label: 'Belum Bayar',
      classes: 'bg-rose-50 text-rose-800 ring-rose-600/20',
    },
    dp: {
      label: 'Uang Muka (DP)',
      classes: 'bg-[#C4A46A]/18 text-[#7C5A21] ring-[#C4A46A]/35',
    },
    lunas: {
      label: 'Lunas',
      classes: 'bg-[#1B5140]/10 text-[#1B5140] ring-[#1B5140]/20',
    },
  },
  // Tipe Transaksi Pembayaran (payments.transaction_type)
  transaction: {
    pembayaran: {
      label: 'Pembayaran',
      classes: 'bg-[#1B5140]/10 text-[#1B5140] ring-[#1B5140]/20',
    },
    refund: {
      label: 'Refund',
      classes: 'bg-rose-50 text-rose-800 ring-rose-600/20',
    },
  },
  // Peran Pengguna (users.role)
  role: {
    admin: {
      label: 'Admin',
      classes: 'bg-[#1B5140]/12 text-[#1B5140] ring-[#1B5140]/25',
    },
    resepsionis: {
      label: 'Resepsionis',
      classes: 'bg-[#E5DEC9]/75 text-[#495550] ring-[#C4A46A]/35',
    },
    tamu: {
      label: 'Tamu',
      classes: 'bg-[#DFC896]/35 text-[#6E4F1E] ring-[#C4A46A]/40',
    },
  },
  // Validasi Booking (reservations.booking_validation_status)
  booking_validation: {
    menunggu: {
      label: 'Menunggu Konfirmasi',
      classes: 'bg-[#C4A46A]/18 text-[#7C5A21] ring-[#C4A46A]/35',
    },
    disetujui: {
      label: 'Disetujui',
      classes: 'bg-[#1B5140]/10 text-[#1B5140] ring-[#1B5140]/20',
    },
    ditolak: {
      label: 'Ditolak',
      classes: 'bg-rose-50 text-rose-800 ring-rose-600/20',
    },
  },
  // Validasi Pembayaran (payments.validation_status)
  payment_validation: {
    menunggu: {
      label: 'Menunggu Verifikasi',
      classes: 'bg-[#C4A46A]/18 text-[#7C5A21] ring-[#C4A46A]/35',
    },
    tervalidasi: {
      label: 'Terverifikasi',
      classes: 'bg-[#1B5140]/10 text-[#1B5140] ring-[#1B5140]/20',
    },
    ditolak: {
      label: 'Ditolak',
      classes: 'bg-rose-50 text-rose-800 ring-rose-600/20',
    },
  },
  // Konfirmasi Check-in / Check-out Tamu
  request_validation: {
    belum_konfirmasi: {
      label: 'Belum Diajukan',
      classes: 'bg-[#E5DEC9]/65 text-[#495550] ring-[#C4A46A]/30',
    },
    menunggu_validasi: {
      label: 'Menunggu Konfirmasi',
      classes: 'bg-[#C4A46A]/18 text-[#7C5A21] ring-[#C4A46A]/35',
    },
    disetujui: {
      label: 'Disetujui',
      classes: 'bg-[#1B5140]/10 text-[#1B5140] ring-[#1B5140]/20',
    },
    ditolak: {
      label: 'Ditolak',
      classes: 'bg-rose-50 text-rose-800 ring-rose-600/20',
    },
  },
  // Status Aktif Pengguna (users.is_active)
  active: {
    true: {
      label: 'Aktif',
      classes: 'bg-[#1B5140]/10 text-[#1B5140] ring-[#1B5140]/20',
    },
    false: {
      label: 'Nonaktif',
      classes: 'bg-[#E5DEC9]/65 text-[#495550] ring-[#C4A46A]/30',
    },
  },
};

export default function StatusBadge({ type, value, className = '' }) {
  const key = typeof value === 'boolean' ? String(value) : value;
  const entry = STATUS_CONFIG[type]?.[key];

  const label = entry?.label ?? (value ?? '-');
  const styleClasses =
    entry?.classes ?? 'bg-[#E5DEC9]/65 text-[#495550] ring-[#C4A46A]/30';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap ${styleClasses} ${className}`}
    >
      {label}
    </span>
  );
}
