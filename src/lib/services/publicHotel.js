import { query } from '../db.js';
import { ApiError } from '../http.js';
import { diffDays, todayString } from '../dates.js';
import { queryDate, queryId } from '../validators.js';

export const HOTEL_PROFILE = {
    name: '4SPACE Hotel & Homestay',
    tagline: 'Kenyamanan Menginap Modern dengan Pelayanan Hangat & Terintegrasi',
    description:
        '4SPACE adalah hotel dan homestay modern yang menghadirkan kamar bersih, nyaman, dan tenang untuk perjalanan bisnis maupun liburan keluarga. Seluruh ketersediaan kamar dan status tamu terpantau secara langsung oleh tim operasional kami.',
    address: 'Jl. Perintis Kemerdekaan KM 10, Tamalanrea, Makassar',
    check_in_time: '14:00 WITA',
    check_out_time: '12:00 WITA',
    phone: '(0411) 580-400',
    whatsapp: '+62 811-4000-456',
    email: 'reservasi@4space-stay.id',
    facilities: [
        { title: 'Wi-Fi Cepat 24 Jam', description: 'Koneksi internet stabil di seluruh kamar dan area lobi.' },
        { title: 'Resepsionis 24 Jam', description: 'Layanan front desk siap membantu proses check-in dan kebutuhan tamu.' },
        { title: 'Parkir Aman & Luas', description: 'Area parkir kendaraan roda dua maupun roda empat dengan pengawasan CCTV.' },
        { title: 'AC & Air Panas', description: 'Setiap unit dilengkapi pendingin ruangan, kamar mandi dalam, dan air hangat.' },
        { title: 'Area Kerja & Santai', description: 'Tersedia meja kerja nyaman serta ruang duduk keluarga pada tipe suite.' },
        { title: 'Kebersihan Terjaga', description: 'Pembersihan kamar rutin serta perawatan berkala untuk kenyamanan optimal.' },
    ],
};

/**
 * Mengambil ringkasan data hotel yang aman untuk ditampilkan pada mode pengunjung (guest/read-only):
 * - Informasi profil hotel
 * - Statistik kamar & tamu aktif secara realtime
 * - Daftar tipe kamar beserta unit tersedia
 * - Daftar kamar tersedia (saat ini atau berdasarkan filter tanggal check-in/check-out)
 * - Daftar seluruh unit kamar beserta status operasionalnya (tersedia/terisi/perawatan)
 * - Daftar tamu yang sedang menginap (status check_in) tanpa data pribadi sensitif
 */
export async function getPublicHotelOverview(searchParams = new URLSearchParams()) {
    const today = todayString();
    const checkIn = queryDate(searchParams, 'check_in_date', 'Tanggal check-in');
    const checkOut = queryDate(searchParams, 'check_out_date', 'Tanggal check-out');
    const roomTypeId = queryId(searchParams, 'room_type_id', 'Filter tipe kamar');

    let minCapacity = null;
    const rawCapacity = searchParams.get('min_capacity');
    if (rawCapacity) {
        minCapacity = Number(rawCapacity);
        if (!Number.isInteger(minCapacity) || minCapacity < 1) {
            throw new ApiError(422, 'Kapasitas minimum harus berupa bilangan bulat lebih dari 0.');
        }
    }

    const hasDateFilter = Boolean(checkIn || checkOut);
    let nights = null;

    if (hasDateFilter) {
        const errors = {};
        if (!checkIn) errors.check_in_date = 'Tanggal check-in wajib diisi.';
        if (!checkOut) errors.check_out_date = 'Tanggal check-out wajib diisi.';
        if (Object.keys(errors).length) {
            throw new ApiError(422, 'Rentang tanggal belum lengkap.', errors);
        }
        if (checkOut <= checkIn) {
            throw new ApiError(422, 'Tanggal check-out harus setelah tanggal check-in.', {
                check_out_date: 'Minimal menginap 1 malam.',
            });
        }
        if (checkIn < today) {
            throw new ApiError(422, 'Tanggal check-in tidak boleh di masa lalu.', {
                check_in_date: 'Pilih tanggal hari ini atau mendatang.',
            });
        }
        nights = diffDays(checkIn, checkOut);
    }

    const roomTypesPromise = query(`
        SELECT rt.id,
               rt.name,
               rt.description,
               rt.capacity,
               rt.price_per_night,
               COUNT(rm.id)::int AS total_units,
               COUNT(rm.id) FILTER (WHERE rm.status = 'tersedia')::int AS available_units,
               COUNT(rm.id) FILTER (WHERE rm.status = 'terisi')::int AS occupied_units,
               COUNT(rm.id) FILTER (WHERE rm.status = 'perawatan')::int AS maintenance_units
        FROM room_types rt
        LEFT JOIN rooms rm ON rm.room_type_id = rt.id
        GROUP BY rt.id
        ORDER BY rt.price_per_night ASC, rt.id ASC
    `);

    const allRoomsPromise = query(`
        SELECT rm.id,
               rm.room_number,
               rm.floor,
               rm.status,
               rt.id AS room_type_id,
               rt.name AS room_type_name,
               rt.description AS room_type_description,
               rt.capacity,
               rt.price_per_night
        FROM rooms rm
        JOIN room_types rt ON rt.id = rm.room_type_id
        ORDER BY rm.room_number ASC
    `);

    const availableRoomsPromise = hasDateFilter
        ? query(
              `SELECT rm.id,
                      rm.room_number,
                      rm.floor,
                      rm.status,
                      rt.id AS room_type_id,
                      rt.name AS room_type_name,
                      rt.description AS room_type_description,
                      rt.capacity,
                      rt.price_per_night
               FROM rooms rm
               JOIN room_types rt ON rt.id = rm.room_type_id
               WHERE rm.status <> 'perawatan'
                 AND ($3::bigint IS NULL OR rt.id = $3::bigint)
                 AND ($4::int IS NULL OR rt.capacity >= $4::int)
                 AND NOT EXISTS (
                     SELECT 1
                     FROM reservation_details rd
                     JOIN reservations r ON r.id = rd.reservation_id
                     WHERE rd.room_id = rm.id
                       AND r.status IN ('dipesan', 'check_in')
                       AND r.check_in_date < $2::date
                       AND r.check_out_date > $1::date
                 )
               ORDER BY rm.room_number ASC`,
              [checkIn, checkOut, roomTypeId ?? null, minCapacity ?? null]
          )
        : query(
              `SELECT rm.id,
                      rm.room_number,
                      rm.floor,
                      rm.status,
                      rt.id AS room_type_id,
                      rt.name AS room_type_name,
                      rt.description AS room_type_description,
                      rt.capacity,
                      rt.price_per_night
               FROM rooms rm
               JOIN room_types rt ON rt.id = rm.room_type_id
               WHERE rm.status = 'tersedia'
                 AND ($1::bigint IS NULL OR rt.id = $1::bigint)
                 AND ($2::int IS NULL OR rt.capacity >= $2::int)
               ORDER BY rm.room_number ASC`,
              [roomTypeId ?? null, minCapacity ?? null]
          );

    // Hanya menampilkan nama tamu dan detail kamar yang ditempati (tanpa NIK, telepon, email, alamat, maupun nominal tagihan).
    const currentGuestsPromise = query(`
        SELECT r.id AS reservation_id,
               g.full_name AS guest_name,
               r.guest_count,
               r.check_in_date,
               r.check_out_date,
               r.status,
               COALESCE(
                   (
                       SELECT json_agg(
                           json_build_object(
                               'room_id', rm.id,
                               'room_number', rm.room_number,
                               'floor', rm.floor,
                               'room_type_name', rt.name
                           )
                           ORDER BY rm.room_number
                       )
                       FROM reservation_details rd
                       JOIN rooms rm ON rm.id = rd.room_id
                       JOIN room_types rt ON rt.id = rm.room_type_id
                       WHERE rd.reservation_id = r.id
                   ),
                   '[]'::json
               ) AS rooms
        FROM reservations r
        JOIN guests g ON g.id = r.guest_id
        WHERE r.status = 'check_in'
        ORDER BY r.check_in_date DESC, r.id DESC
    `);

    const upcomingTodayPromise = query(
        `SELECT COUNT(*)::int AS total
         FROM reservations
         WHERE status = 'dipesan' AND check_in_date = $1::date`,
        [today]
    );

    const [roomTypesRes, allRoomsRes, availableRoomsRes, currentGuestsRes, upcomingTodayRes] =
        await Promise.all([
            roomTypesPromise,
            allRoomsPromise,
            availableRoomsPromise,
            currentGuestsPromise,
            upcomingTodayPromise,
        ]);

    const allRooms = allRoomsRes.rows;
    const availableNow = allRooms.filter((r) => r.status === 'tersedia').length;
    const occupiedNow = allRooms.filter((r) => r.status === 'terisi').length;
    const maintenanceNow = allRooms.filter((r) => r.status === 'perawatan').length;

    const currentGuests = currentGuestsRes.rows;
    const activeGuestsTotal = currentGuests.reduce(
        (sum, item) => sum + Number(item.guest_count || 0),
        0
    );

    const availableRooms = availableRoomsRes.rows.map((room) => ({
        ...room,
        ...(nights ? { estimated_subtotal: room.price_per_night * nights } : {}),
    }));

    return {
        hotel_info: HOTEL_PROFILE,
        today,
        updated_at: new Date().toISOString(),
        filter: {
            mode: hasDateFilter ? 'date_range' : 'realtime_now',
            check_in_date: checkIn ?? null,
            check_out_date: checkOut ?? null,
            nights,
            room_type_id: roomTypeId ?? null,
            min_capacity: minCapacity ?? null,
        },
        stats: {
            total_rooms: allRooms.length,
            available_now: availableNow,
            occupied_now: occupiedNow,
            maintenance_now: maintenanceNow,
            active_stays_count: currentGuests.length,
            active_guests_total: activeGuestsTotal,
            upcoming_checkins_today: upcomingTodayRes.rows[0]?.total ?? 0,
        },
        room_types: roomTypesRes.rows,
        available_rooms: availableRooms,
        all_rooms: allRooms,
        current_guests: currentGuests,
    };
}
