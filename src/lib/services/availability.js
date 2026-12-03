import { query } from '../db.js';
import { ApiError } from '../http.js';
import { diffDays, todayString } from '../dates.js';
import { queryDate, queryId } from '../validators.js';

// FR-08 / INF-01: kamar yang bebas dipesan pada rentang tanggal tertentu.
// Dua rentang bertabrakan jika check_in_baru < check_out_lama DAN check_out_baru > check_in_lama (BR-16),
// sehingga check-out tamu sebelumnya boleh sama dengan check-in tamu berikutnya.
export async function findAvailableRooms(searchParams) {
    const checkIn = queryDate(searchParams, 'check_in_date', 'Tanggal check-in');
    const checkOut = queryDate(searchParams, 'check_out_date', 'Tanggal check-out');
    const roomTypeId = queryId(searchParams, 'room_type_id', 'Filter room_type_id');
    const excludeReservationId = queryId(searchParams, 'exclude_reservation_id', 'exclude_reservation_id');

    let minCapacity;
    const rawCapacity = searchParams.get('min_capacity');
    if (rawCapacity) {
        minCapacity = Number(rawCapacity);
        if (!Number.isInteger(minCapacity) || minCapacity < 1) {
            throw new ApiError(422, 'min_capacity harus berupa bilangan bulat lebih dari 0.');
        }
    }

    const errors = {};
    if (!checkIn) errors.check_in_date = 'Tanggal check-in wajib diisi.';
    if (!checkOut) errors.check_out_date = 'Tanggal check-out wajib diisi.';
    if (Object.keys(errors).length) throw new ApiError(422, 'Data yang dikirim tidak valid.', errors);

    // BR-05
    if (checkOut <= checkIn) {
        throw new ApiError(422, 'Data yang dikirim tidak valid.', {
            check_out_date: 'Tanggal check-out harus setelah tanggal check-in (minimal 1 malam).',
        });
    }
    // BR-20 (dilewati saat mengecek untuk mengubah reservasi yang sudah ada)
    if (!excludeReservationId && checkIn < todayString()) {
        throw new ApiError(422, 'Data yang dikirim tidak valid.', {
            check_in_date: 'Tanggal check-in tidak boleh di masa lalu.',
        });
    }

    const nights = diffDays(checkIn, checkOut);
    const { rows } = await query(
        `SELECT rm.id, rm.room_number, rm.floor, rm.status,
                rt.id AS room_type_id, rt.name AS room_type_name, rt.capacity, rt.price_per_night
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
                 AND ($5::bigint IS NULL OR r.id <> $5::bigint)
           )
         ORDER BY rm.room_number`,
        [checkIn, checkOut, roomTypeId ?? null, minCapacity ?? null, excludeReservationId ?? null]
    );

    const rooms = rows.map((room) => ({
        ...room,
        estimated_subtotal: room.price_per_night * nights,
    }));

    return {
        check_in_date: checkIn,
        check_out_date: checkOut,
        nights,
        total_available: rooms.length,
        rooms,
    };
}
