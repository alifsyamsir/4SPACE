import { query } from '../db.js';
import { ApiError } from '../http.js';
import { diffDays, monthRange, todayString } from '../dates.js';
import { queryDate, queryId } from '../validators.js';

function countsToObject(rows, keys) {
    const result = Object.fromEntries(keys.map((key) => [key, 0]));
    for (const row of rows) result[row.status] = row.total;
    return result;
}

const ROOM_NUMBERS_SQL = `
    COALESCE((SELECT json_agg(rm.room_number ORDER BY rm.room_number)
              FROM reservation_details rd
              JOIN rooms rm ON rm.id = rd.room_id
              WHERE rd.reservation_id = r.id), '[]'::json) AS room_numbers`;

// FR-18: dashboard operasional. Data pendapatan hanya disertakan untuk Admin.
export async function getDashboard(user) {
    const today = todayString();

    const scheduleSql = (condition) => `
        SELECT r.id, r.reservation_code, g.full_name AS guest_name, r.guest_count,
               r.check_in_date, r.check_out_date, r.status,
               r.booking_validation_status, r.checkin_request_status, r.checkout_request_status,
               s.payment_status, s.remaining_balance, s.pending_payment_amount,
               ${ROOM_NUMBERS_SQL}
        FROM reservations r
        JOIN guests g ON g.id = r.guest_id
        JOIN reservation_payment_summaries s ON s.reservation_id = r.id
        WHERE ${condition}
        ORDER BY r.id`;

    const [
        roomRows,
        reservationRows,
        checkIns,
        checkOuts,
        pendingBookings,
        pendingPayments,
        pendingCheckIns,
        pendingCheckOuts,
    ] = await Promise.all([
        query('SELECT status, COUNT(*)::int AS total FROM rooms GROUP BY status'),
        query('SELECT status, COUNT(*)::int AS total FROM reservations GROUP BY status'),
        query(scheduleSql("r.status = 'dipesan' AND r.booking_validation_status = 'disetujui' AND r.check_in_date = $1::date"), [today]),
        query(scheduleSql("r.status = 'check_in' AND r.check_out_date = $1::date"), [today]),
        query(scheduleSql("r.status = 'dipesan' AND r.booking_validation_status = 'menunggu'")),
        query(`
            SELECT p.id, p.reservation_id, r.reservation_code, g.full_name AS guest_name,
                   p.payment_date, p.amount, p.payment_method, p.notes, p.created_at
            FROM payments p
            JOIN reservations r ON r.id = p.reservation_id
            JOIN guests g ON g.id = r.guest_id
            WHERE p.transaction_type = 'pembayaran' AND p.validation_status = 'menunggu'
            ORDER BY p.created_at DESC, p.id DESC
        `),
        query(scheduleSql("r.status = 'dipesan' AND r.booking_validation_status = 'disetujui' AND r.checkin_request_status = 'menunggu_validasi'")),
        query(scheduleSql("r.status = 'check_in' AND r.checkout_request_status = 'menunggu_validasi'")),
    ]);

    const rooms = countsToObject(roomRows.rows, ['tersedia', 'terisi', 'perawatan']);
    rooms.total = rooms.tersedia + rooms.terisi + rooms.perawatan;

    // Tingkat hunian hari ini = kamar terisi / kamar yang aktif (di luar perawatan).
    const activeRooms = rooms.tersedia + rooms.terisi;
    const occupancyRate = activeRooms > 0 ? Number(((rooms.terisi / activeRooms) * 100).toFixed(2)) : 0;

    // Jumlah reservasi per status dihitung dari seluruh reservasi.
    const reservations = countsToObject(reservationRows.rows, ['dipesan', 'check_in', 'selesai', 'dibatalkan']);
    reservations.total =
        reservations.dipesan + reservations.check_in + reservations.selesai + reservations.dibatalkan;

    const data = {
        date: today,
        rooms,
        occupancy_rate: occupancyRate,
        reservations,
        schedule_today: { check_in: checkIns.rows, check_out: checkOuts.rows },
        pending_validations: {
            counts: {
                bookings: pendingBookings.rows.length,
                payments: pendingPayments.rows.length,
                check_ins: pendingCheckIns.rows.length,
                check_outs: pendingCheckOuts.rows.length,
                total:
                    pendingBookings.rows.length +
                    pendingPayments.rows.length +
                    pendingCheckIns.rows.length +
                    pendingCheckOuts.rows.length,
            },
            bookings: pendingBookings.rows,
            payments: pendingPayments.rows,
            check_ins: pendingCheckIns.rows,
            check_outs: pendingCheckOuts.rows,
        },
    };

    if (user.role === 'admin') {
        const period = monthRange(today);
        const cash = await query(
            `SELECT COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'pembayaran' AND validation_status = 'tervalidasi'), 0) AS total_payments,
                    COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'refund'), 0) AS total_refunds
             FROM payments
             WHERE payment_date BETWEEN $1::date AND $2::date`,
            [period.start, period.end]
        );
        const { total_payments, total_refunds } = cash.rows[0];
        data.revenue_this_month = {
            start_date: period.start,
            end_date: period.end,
            total_payments,
            total_refunds,
            net_revenue: total_payments - total_refunds,
            basis: 'Arus kas bersih: total pembayaran masuk dikurangi total refund berdasarkan tanggal transaksi.',
        };
    }
    return data;
}

// FR-19: laporan hunian dan pendapatan (khusus Admin).
export async function getReport(searchParams) {
    const startDate = queryDate(searchParams, 'start_date', 'start_date');
    const endDate = queryDate(searchParams, 'end_date', 'end_date');
    const roomTypeId = queryId(searchParams, 'room_type_id', 'Filter room_type_id');

    const errors = {};
    if (!startDate) errors.start_date = 'Tanggal mulai wajib diisi.';
    if (!endDate) errors.end_date = 'Tanggal akhir wajib diisi.';
    if (Object.keys(errors).length) throw new ApiError(422, 'Data yang dikirim tidak valid.', errors);
    if (endDate < startDate) {
        throw new ApiError(422, 'Data yang dikirim tidak valid.', {
            end_date: 'Tanggal akhir tidak boleh mendahului tanggal mulai.',
        });
    }

    if (roomTypeId) {
        const type = await query('SELECT 1 FROM room_types WHERE id = $1', [roomTypeId]);
        if (!type.rows[0]) throw new ApiError(404, 'Tipe kamar tidak ditemukan.');
    }
    const typeParam = roomTypeId ?? null;

    const [roomCount, occupied, cash, byType, byStatus] = await Promise.all([
        // Kamar aktif (di luar perawatan)
        query(
            `SELECT COUNT(*)::int AS total
             FROM rooms rm
             WHERE rm.status <> 'perawatan'
               AND ($1::bigint IS NULL OR rm.room_type_id = $1::bigint)`,
            [typeParam]
        ),
        // Kamar-malam terpakai: irisan antara malam menginap dan periode laporan
        query(
            `SELECT COALESCE(SUM(
                        GREATEST(0, LEAST(r.check_out_date, $2::date + 1) - GREATEST(r.check_in_date, $1::date))
                    ), 0)::int AS total
             FROM reservation_details rd
             JOIN reservations r ON r.id = rd.reservation_id
             JOIN rooms rm ON rm.id = rd.room_id
             WHERE r.status IN ('check_in', 'selesai')
               AND rm.status <> 'perawatan'
               AND ($3::bigint IS NULL OR rm.room_type_id = $3::bigint)
               AND r.check_in_date < $2::date + 1
               AND r.check_out_date > $1::date`,
            [startDate, endDate, typeParam]
        ),
        // Arus kas bersih berdasarkan tanggal transaksi (hanya pembayaran tervalidasi)
        query(
            `SELECT COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'pembayaran' AND validation_status = 'tervalidasi'), 0) AS total_payments,
                    COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'refund'), 0) AS total_refunds
             FROM payments
             WHERE payment_date BETWEEN $1::date AND $2::date`,
            [startDate, endDate]
        ),
        // Pendapatan per tipe kamar dari subtotal detail reservasi
        query(
            `SELECT rt.id AS room_type_id, rt.name AS room_type_name,
                    COUNT(DISTINCT x.reservation_id)::int AS total_reservations,
                    COALESCE(SUM(x.nights), 0)::int AS total_room_nights,
                    COALESCE(SUM(x.subtotal), 0) AS total_revenue
             FROM room_types rt
             LEFT JOIN (
                 SELECT rd.reservation_id, rm.room_type_id,
                        (r.check_out_date - r.check_in_date) AS nights,
                        rd.price_per_night * (r.check_out_date - r.check_in_date) AS subtotal
                 FROM reservation_details rd
                 JOIN reservations r ON r.id = rd.reservation_id
                 JOIN rooms rm ON rm.id = rd.room_id
                 JOIN reservation_payment_summaries s ON s.reservation_id = r.id
                 WHERE r.check_in_date BETWEEN $1::date AND $2::date
                   AND (r.status = 'selesai'
                        OR (r.status IN ('dipesan', 'check_in') AND s.payment_status = 'lunas'))
             ) x ON x.room_type_id = rt.id
             WHERE ($3::bigint IS NULL OR rt.id = $3::bigint)
             GROUP BY rt.id, rt.name
             ORDER BY rt.id`,
            [startDate, endDate, typeParam]
        ),
        // Jumlah reservasi per status (berdasarkan tanggal check-in dalam periode)
        query(
            `SELECT status, COUNT(*)::int AS total
             FROM reservations
             WHERE check_in_date BETWEEN $1::date AND $2::date
             GROUP BY status`,
            [startDate, endDate]
        ),
    ]);

    const days = diffDays(startDate, endDate) + 1;
    const availableRoomNights = roomCount.rows[0].total * days;
    const occupiedRoomNights = occupied.rows[0].total;
    const occupancyRate =
        availableRoomNights > 0
            ? Number(((occupiedRoomNights / availableRoomNights) * 100).toFixed(2))
            : 0;

    const { total_payments, total_refunds } = cash.rows[0];
    const reservations = countsToObject(byStatus.rows, ['dipesan', 'check_in', 'selesai', 'dibatalkan']);
    reservations.total =
        reservations.dipesan + reservations.check_in + reservations.selesai + reservations.dibatalkan;

    return {
        period: { start_date: startDate, end_date: endDate, days },
        room_type_id: roomTypeId ?? null,
        occupancy: {
            total_active_rooms: roomCount.rows[0].total,
            available_room_nights: availableRoomNights,
            occupied_room_nights: occupiedRoomNights,
            occupancy_rate: occupancyRate,
            basis: 'Kamar-malam terpakai (reservasi check_in/selesai) dibagi total kamar-malam kamar aktif di luar perawatan.',
        },
        revenue: {
            total_payments,
            total_refunds,
            net_revenue: total_payments - total_refunds,
            basis: 'Arus kas bersih: pembayaran masuk dikurangi refund berdasarkan tanggal transaksi pada periode (tidak terpengaruh filter tipe kamar).',
        },
        revenue_by_room_type: {
            basis: 'Jumlah subtotal kamar pada reservasi berstatus selesai (atau lunas dan belum dibatalkan) dengan tanggal check-in pada periode.',
            rows: byType.rows,
        },
        reservations_by_status: reservations,
    };
}
