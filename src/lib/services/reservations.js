import { pool, query, withTransaction } from '../db.js';
import { ApiError, paginationMeta, parsePagination } from '../http.js';
import { Where } from '../sql.js';
import { diffDays, formatRupiah, todayString } from '../dates.js';
import {
    FieldErrors,
    PAYMENT_METHODS,
    readDate,
    readEnum,
    readIdArray,
    readInteger,
    readString,
    queryDate,
    queryEnum,
} from '../validators.js';

const RESERVATION_STATUSES = ['dipesan', 'check_in', 'selesai', 'dibatalkan'];
const PAYMENT_STATUSES = ['belum_bayar', 'dp', 'lunas'];

const ROOM_NUMBERS_SQL = `
    COALESCE((SELECT json_agg(rm.room_number ORDER BY rm.room_number)
              FROM reservation_details rd
              JOIN rooms rm ON rm.id = rd.room_id
              WHERE rd.reservation_id = r.id), '[]'::json) AS room_numbers`;

// ---------------------------------------------------------------------------
// Pembaca data
// ---------------------------------------------------------------------------

async function getSummary(db, reservationId) {
    const { rows } = await db.query(
        'SELECT * FROM reservation_payment_summaries WHERE reservation_id = $1',
        [reservationId]
    );
    return rows[0];
}

// FR-10: daftar, pencarian, dan filter reservasi (dengan paginasi).
export async function listReservations(searchParams) {
    const pagination = parsePagination(searchParams);
    const where = new Where();

    const search = searchParams.get('search')?.trim();
    if (search) where.add('(r.reservation_code ILIKE ? OR g.full_name ILIKE ?)', `%${search}%`);

    const status = queryEnum(searchParams, 'status', RESERVATION_STATUSES, 'Filter status');
    if (status) where.add('r.status = ?', status);

    const paymentStatus = queryEnum(searchParams, 'payment_status', PAYMENT_STATUSES, 'Filter payment_status');
    if (paymentStatus) where.add('s.payment_status = ?', paymentStatus);

    // Filter rentang tanggal berdasarkan tanggal check-in.
    const dateFrom = queryDate(searchParams, 'date_from', 'date_from');
    if (dateFrom) where.add('r.check_in_date >= ?::date', dateFrom);
    const dateTo = queryDate(searchParams, 'date_to', 'date_to');
    if (dateTo) where.add('r.check_in_date <= ?::date', dateTo);

    const from = `
        FROM reservations r
        JOIN guests g ON g.id = r.guest_id
        JOIN reservation_payment_summaries s ON s.reservation_id = r.id
        ${where.sql}`;

    const count = await query(`SELECT COUNT(*)::int AS total ${from}`, where.values);

    const n = where.values.length;
    const { rows } = await query(
        `SELECT r.id, r.reservation_code, r.guest_id, g.full_name AS guest_name,
                r.check_in_date, r.check_out_date,
                (r.check_out_date - r.check_in_date) AS nights,
                r.guest_count, r.status, r.total_amount,
                s.total_paid, s.total_refunded, s.net_paid, s.remaining_balance, s.payment_status,
                ${ROOM_NUMBERS_SQL},
                r.created_at
         ${from}
         ORDER BY r.id DESC
         LIMIT $${n + 1} OFFSET $${n + 2}`,
        [...where.values, pagination.limit, pagination.offset]
    );
    return { rows, meta: paginationMeta(pagination, count.rows[0].total) };
}

// Detail lengkap satu reservasi: tamu, kamar & subtotal, tagihan, riwayat pembayaran/refund.
export async function getReservationDetail(id, db = pool) {
    const head = await db.query(
        `SELECT r.id, r.reservation_code, r.status, r.check_in_date, r.check_out_date,
                (r.check_out_date - r.check_in_date) AS nights,
                r.guest_count, r.notes, r.cancellation_reason, r.created_at, r.updated_at,
                g.id AS guest_id, g.full_name AS guest_name, g.identity_number AS guest_identity_number,
                g.phone AS guest_phone, g.email AS guest_email,
                u.id AS creator_id, u.full_name AS creator_name,
                s.total_amount, s.total_paid, s.total_refunded, s.net_paid,
                s.remaining_balance, s.payment_status
         FROM reservations r
         JOIN guests g ON g.id = r.guest_id
         JOIN users u ON u.id = r.created_by
         JOIN reservation_payment_summaries s ON s.reservation_id = r.id
         WHERE r.id = $1`,
        [id]
    );
    const r = head.rows[0];
    if (!r) throw new ApiError(404, 'Reservasi tidak ditemukan.');

    const rooms = await db.query(
        `SELECT rd.id, rd.room_id, rm.room_number, rm.floor, rm.status AS room_status,
                rt.id AS room_type_id, rt.name AS room_type_name, rt.capacity,
                rd.price_per_night,
                (res.check_out_date - res.check_in_date) AS nights,
                rd.price_per_night * (res.check_out_date - res.check_in_date) AS subtotal
         FROM reservation_details rd
         JOIN reservations res ON res.id = rd.reservation_id
         JOIN rooms rm ON rm.id = rd.room_id
         JOIN room_types rt ON rt.id = rm.room_type_id
         WHERE rd.reservation_id = $1
         ORDER BY rm.room_number`,
        [id]
    );

    const payments = await db.query(
        `SELECT p.id, p.transaction_type, p.payment_date, p.amount, p.payment_method, p.notes,
                p.recorded_by, u.full_name AS recorded_by_name, p.created_at
         FROM payments p
         JOIN users u ON u.id = p.recorded_by
         WHERE p.reservation_id = $1
         ORDER BY p.payment_date, p.id`,
        [id]
    );

    return {
        id: r.id,
        reservation_code: r.reservation_code,
        status: r.status,
        check_in_date: r.check_in_date,
        check_out_date: r.check_out_date,
        nights: r.nights,
        guest_count: r.guest_count,
        total_capacity: rooms.rows.reduce((sum, room) => sum + room.capacity, 0),
        notes: r.notes,
        cancellation_reason: r.cancellation_reason,
        guest: {
            id: r.guest_id,
            full_name: r.guest_name,
            identity_number: r.guest_identity_number,
            phone: r.guest_phone,
            email: r.guest_email,
        },
        created_by: { id: r.creator_id, full_name: r.creator_name },
        billing: {
            total_amount: r.total_amount,
            total_paid: r.total_paid,
            total_refunded: r.total_refunded,
            net_paid: r.net_paid,
            remaining_balance: r.remaining_balance,
            payment_status: r.payment_status,
        },
        rooms: rooms.rows,
        payments: payments.rows,
        created_at: r.created_at,
        updated_at: r.updated_at,
    };
}

// ---------------------------------------------------------------------------
// Pembantu transaksi
// ---------------------------------------------------------------------------

// Mengunci baris kamar (urut ID menaik agar tidak deadlock), lalu memeriksa:
// kamar ada, bukan perawatan (BR-03), kapasitas cukup (BR-06), dan tidak bertabrakan (BR-04, BR-16).
async function lockAndCheckRooms(client, { roomIds, checkIn, checkOut, guestCount, excludeReservationId }) {
    const { rows: rooms } = await client.query(
        `SELECT rm.id, rm.room_number, rm.status, rt.capacity, rt.price_per_night
         FROM rooms rm
         JOIN room_types rt ON rt.id = rm.room_type_id
         WHERE rm.id = ANY($1::bigint[])
         ORDER BY rm.id
         FOR UPDATE OF rm`,
        [roomIds]
    );

    const found = new Set(rooms.map((room) => room.id));
    const missing = roomIds.filter((id) => !found.has(id));
    if (missing.length > 0) {
        throw new ApiError(404, `Kamar dengan ID ${missing.join(', ')} tidak ditemukan.`);
    }

    const inMaintenance = rooms.filter((room) => room.status === 'perawatan');
    if (inMaintenance.length > 0) {
        throw new ApiError(
            409,
            `Kamar ${inMaintenance.map((room) => room.room_number).join(', ')} sedang dalam perawatan dan tidak dapat dipesan.`
        );
    }

    const totalCapacity = rooms.reduce((sum, room) => sum + room.capacity, 0);
    if (guestCount > totalCapacity) {
        throw new ApiError(
            422,
            `Jumlah tamu (${guestCount}) melebihi total kapasitas kamar terpilih (${totalCapacity}). Kekurangan kapasitas ${guestCount - totalCapacity} orang.`,
            { guest_count: 'Jumlah tamu melebihi total kapasitas kamar yang dipilih.' }
        );
    }

    const conflicts = await client.query(
        `SELECT DISTINCT rm.room_number
         FROM reservation_details rd
         JOIN reservations r ON r.id = rd.reservation_id
         JOIN rooms rm ON rm.id = rd.room_id
         WHERE rd.room_id = ANY($1::bigint[])
           AND r.status IN ('dipesan', 'check_in')
           AND r.check_in_date < $3::date
           AND r.check_out_date > $2::date
           AND ($4::bigint IS NULL OR r.id <> $4::bigint)
         ORDER BY rm.room_number`,
        [roomIds, checkIn, checkOut, excludeReservationId ?? null]
    );
    if (conflicts.rows.length > 0) {
        throw new ApiError(
            409,
            `Kamar ${conflicts.rows.map((row) => row.room_number).join(', ')} sudah dipesan pada rentang tanggal tersebut. Silakan pilih kamar atau tanggal lain.`
        );
    }

    return rooms;
}

async function generateReservationCode(client) {
    // Kunci ringan agar dua transaksi bersamaan tidak mendapat nomor urut yang sama.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('4space_reservation_code'))");

    const prefix = `RSV-${todayString().replaceAll('-', '')}-`;
    const { rows } = await client.query(
        `SELECT COALESCE(MAX(SUBSTRING(reservation_code FROM $2::int)::int), 0) AS last_seq
         FROM reservations
         WHERE reservation_code LIKE $1`,
        [`${prefix}%`, prefix.length + 1]
    );
    return `${prefix}${String(rows[0].last_seq + 1).padStart(3, '0')}`;
}

async function insertRefund(client, { reservationId, userId, amount, method, notes }) {
    const { rows } = await client.query(
        `INSERT INTO payments (reservation_id, recorded_by, transaction_type, payment_date, amount, payment_method, notes)
         VALUES ($1, $2, 'refund', $3::date, $4, $5, $6)
         RETURNING id, transaction_type, payment_date, amount, payment_method, notes`,
        [reservationId, userId, todayString(), amount, method, notes]
    );
    return rows[0];
}

// Membaca field reservasi (tipe data saja). Aturan lintas-field diperiksa di service.
function readBookingFields(body, partial) {
    const errs = new FieldErrors();
    const fields = {
        check_in_date: readDate(errs, body, 'check_in_date', 'Tanggal check-in', { required: true, partial }),
        check_out_date: readDate(errs, body, 'check_out_date', 'Tanggal check-out', { required: true, partial }),
        guest_count: readInteger(errs, body, 'guest_count', 'Jumlah tamu', { required: true, partial, min: 1, max: 32767 }),
        room_ids: readIdArray(errs, body, 'room_ids', 'Daftar kamar', { required: true, partial }),
        notes: readString(errs, body, 'notes', 'Catatan'),
    };
    if (!partial) {
        fields.guest_id = readInteger(errs, body, 'guest_id', 'Tamu', { required: true, min: 1 });
    }
    errs.throwIfAny();
    return fields;
}

function assertDateRange(checkIn, checkOut, { checkPast }) {
    if (checkOut <= checkIn) {
        throw new ApiError(422, 'Data yang dikirim tidak valid.', {
            check_out_date: 'Tanggal check-out harus setelah tanggal check-in (minimal 1 malam).',
        });
    }
    if (checkPast && checkIn < todayString()) {
        throw new ApiError(422, 'Data yang dikirim tidak valid.', {
            check_in_date: 'Tanggal check-in tidak boleh di masa lalu.',
        });
    }
}

// ---------------------------------------------------------------------------
// FR-09: buat reservasi (single / multi-kamar)
// ---------------------------------------------------------------------------

export async function createReservation(user, body) {
    const input = readBookingFields(body, false);
    assertDateRange(input.check_in_date, input.check_out_date, { checkPast: true });
    const nights = diffDays(input.check_in_date, input.check_out_date);

    const reservationId = await withTransaction(async (client) => {
        const guest = await client.query('SELECT id FROM guests WHERE id = $1', [input.guest_id]);
        if (!guest.rows[0]) throw new ApiError(404, 'Tamu tidak ditemukan.');

        const rooms = await lockAndCheckRooms(client, {
            roomIds: input.room_ids,
            checkIn: input.check_in_date,
            checkOut: input.check_out_date,
            guestCount: input.guest_count,
        });

        // Total dihitung di backend dari tarif terkini (snapshot harga, BR-08).
        const totalAmount = rooms.reduce((sum, room) => sum + room.price_per_night * nights, 0);
        const code = await generateReservationCode(client);

        const inserted = await client.query(
            `INSERT INTO reservations
                (reservation_code, guest_id, created_by, check_in_date, check_out_date,
                 guest_count, status, total_amount, notes)
             VALUES ($1, $2, $3, $4::date, $5::date, $6, 'dipesan', $7, $8)
             RETURNING id`,
            [
                code,
                input.guest_id,
                user.id,
                input.check_in_date,
                input.check_out_date,
                input.guest_count,
                totalAmount,
                input.notes ?? null,
            ]
        );
        const id = inserted.rows[0].id;

        await client.query(
            `INSERT INTO reservation_details (reservation_id, room_id, price_per_night)
             SELECT $1, x.room_id, x.price
             FROM unnest($2::bigint[], $3::numeric[]) AS x(room_id, price)`,
            [id, rooms.map((room) => room.id), rooms.map((room) => room.price_per_night)]
        );
        return id;
    });

    return getReservationDetail(reservationId);
}

// ---------------------------------------------------------------------------
// FR-11: ubah reservasi 'dipesan' (+ refund otomatis jika kelebihan bayar)
// ---------------------------------------------------------------------------

export async function updateReservation(id, user, body) {
    const input = readBookingFields(body, true);

    const errs = new FieldErrors();
    const refundMethod = readEnum(errs, body, 'refund_method', 'Metode refund', PAYMENT_METHODS);
    errs.throwIfAny();

    const refund = await withTransaction(async (client) => {
        const found = await client.query('SELECT * FROM reservations WHERE id = $1 FOR UPDATE', [id]);
        const current = found.rows[0];
        if (!current) throw new ApiError(404, 'Reservasi tidak ditemukan.');

        // BR-18
        if (current.status !== 'dipesan') {
            throw new ApiError(
                409,
                `Reservasi berstatus '${current.status}' tidak dapat diubah. Hanya reservasi berstatus 'dipesan' yang dapat diubah.`
            );
        }

        const checkIn = input.check_in_date ?? current.check_in_date;
        const checkOut = input.check_out_date ?? current.check_out_date;
        const guestCount = input.guest_count ?? current.guest_count;

        // BR-20 hanya diperiksa jika tanggal check-in memang diubah.
        assertDateRange(checkIn, checkOut, { checkPast: checkIn !== current.check_in_date });

        const existing = await client.query(
            'SELECT room_id, price_per_night FROM reservation_details WHERE reservation_id = $1',
            [id]
        );
        const snapshot = new Map(existing.rows.map((row) => [row.room_id, row.price_per_night]));
        const roomIds = input.room_ids ?? existing.rows.map((row) => row.room_id);

        const rooms = await lockAndCheckRooms(client, {
            roomIds,
            checkIn,
            checkOut,
            guestCount,
            excludeReservationId: id,
        });

        // Kamar yang dipertahankan memakai harga snapshot lama; kamar baru memakai tarif terkini (BR-08).
        const nights = diffDays(checkIn, checkOut);
        const priced = rooms.map((room) => ({
            room_id: room.id,
            price: snapshot.get(room.id) ?? room.price_per_night,
            isNew: !snapshot.has(room.id),
        }));
        const totalAmount = priced.reduce((sum, room) => sum + room.price * nights, 0);

        // BR-11 / BR-18: total baru lebih kecil dari dana bersih yang masuk -> refund selisihnya.
        const summary = await getSummary(client, id);
        let createdRefund = null;
        if (totalAmount < summary.net_paid) {
            const excess = summary.net_paid - totalAmount;
            if (!refundMethod) {
                throw new ApiError(
                    422,
                    `Total biaya baru lebih kecil dari pembayaran yang sudah masuk. Kelebihan ${formatRupiah(excess)} akan dikembalikan, pilih metode refund.`,
                    { refund_method: 'Metode refund wajib dipilih karena terjadi kelebihan bayar.' }
                );
            }
            createdRefund = await insertRefund(client, {
                reservationId: id,
                userId: user.id,
                amount: excess,
                method: refundMethod,
                notes: `Refund otomatis karena pengubahan reservasi ${current.reservation_code}`,
            });
        }

        await client.query(
            'DELETE FROM reservation_details WHERE reservation_id = $1 AND room_id <> ALL($2::bigint[])',
            [id, priced.map((room) => room.room_id)]
        );
        const added = priced.filter((room) => room.isNew);
        if (added.length > 0) {
            await client.query(
                `INSERT INTO reservation_details (reservation_id, room_id, price_per_night)
                 SELECT $1, x.room_id, x.price
                 FROM unnest($2::bigint[], $3::numeric[]) AS x(room_id, price)`,
                [id, added.map((room) => room.room_id), added.map((room) => room.price)]
            );
        }

        await client.query(
            `UPDATE reservations
             SET check_in_date = $2::date, check_out_date = $3::date, guest_count = $4,
                 total_amount = $5, notes = $6, updated_at = NOW()
             WHERE id = $1`,
            [id, checkIn, checkOut, guestCount, totalAmount, input.notes === undefined ? current.notes : input.notes]
        );
        return createdRefund;
    });

    const detail = await getReservationDetail(id);
    return { ...detail, refund_created: refund };
}

// ---------------------------------------------------------------------------
// FR-12: hapus fisik (Admin) - hanya 'dipesan' tanpa pembayaran
// ---------------------------------------------------------------------------

export async function deleteReservation(id) {
    await withTransaction(async (client) => {
        const found = await client.query('SELECT id, status FROM reservations WHERE id = $1 FOR UPDATE', [id]);
        const current = found.rows[0];
        if (!current) throw new ApiError(404, 'Reservasi tidak ditemukan.');

        if (current.status !== 'dipesan') {
            throw new ApiError(409, `Reservasi berstatus '${current.status}' tidak dapat dihapus.`);
        }
        const payments = await client.query(
            'SELECT COUNT(*)::int AS total FROM payments WHERE reservation_id = $1',
            [id]
        );
        if (payments.rows[0].total > 0) {
            throw new ApiError(409, 'Reservasi yang sudah memiliki catatan pembayaran tidak dapat dihapus.');
        }
        await client.query('DELETE FROM reservations WHERE id = $1', [id]);
    });
}

// ---------------------------------------------------------------------------
// FR-13: check-in
// ---------------------------------------------------------------------------

async function lockReservationRooms(client, reservationId) {
    const { rows } = await client.query(
        `SELECT rm.id, rm.room_number, rm.status
         FROM reservation_details rd
         JOIN rooms rm ON rm.id = rd.room_id
         WHERE rd.reservation_id = $1
         ORDER BY rm.id
         FOR UPDATE OF rm`,
        [reservationId]
    );
    return rows;
}

async function lockReservation(client, id) {
    const { rows } = await client.query('SELECT * FROM reservations WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw new ApiError(404, 'Reservasi tidak ditemukan.');
    return rows[0];
}

export async function checkIn(id) {
    await withTransaction(async (client) => {
        const current = await lockReservation(client, id);
        if (current.status !== 'dipesan') {
            throw new ApiError(409, `Check-in hanya dapat dilakukan pada reservasi berstatus 'dipesan' (status saat ini: '${current.status}').`);
        }

        // BR-19
        const summary = await getSummary(client, id);
        if (summary.payment_status === 'belum_bayar') {
            throw new ApiError(409, 'Check-in ditolak karena belum ada pembayaran. Catat DP atau pelunasan terlebih dahulu.');
        }

        const rooms = await lockReservationRooms(client, id);
        const notReady = rooms.filter((room) => room.status !== 'tersedia');
        if (notReady.length > 0) {
            throw new ApiError(
                409,
                `Check-in ditolak karena kamar ${notReady.map((room) => `${room.room_number} (${room.status})`).join(', ')} belum siap.`
            );
        }

        await client.query("UPDATE reservations SET status = 'check_in', updated_at = NOW() WHERE id = $1", [id]);
        await client.query(
            "UPDATE rooms SET status = 'terisi', updated_at = NOW() WHERE id = ANY($1::bigint[])",
            [rooms.map((room) => room.id)]
        );
    });
    return getReservationDetail(id);
}

// ---------------------------------------------------------------------------
// FR-14: check-out
// ---------------------------------------------------------------------------

export async function checkOut(id) {
    await withTransaction(async (client) => {
        const current = await lockReservation(client, id);
        if (current.status !== 'check_in') {
            throw new ApiError(409, `Check-out hanya dapat dilakukan pada reservasi berstatus 'check_in' (status saat ini: '${current.status}').`);
        }

        // BR-19
        const summary = await getSummary(client, id);
        if (summary.payment_status !== 'lunas') {
            throw new ApiError(
                409,
                `Check-out ditolak karena masih ada sisa tagihan ${formatRupiah(summary.remaining_balance)}. Lakukan pelunasan terlebih dahulu.`
            );
        }

        const rooms = await lockReservationRooms(client, id);
        await client.query("UPDATE reservations SET status = 'selesai', updated_at = NOW() WHERE id = $1", [id]);
        await client.query(
            "UPDATE rooms SET status = 'tersedia', updated_at = NOW() WHERE id = ANY($1::bigint[])",
            [rooms.map((room) => room.id)]
        );
    });
    return getReservationDetail(id);
}

// ---------------------------------------------------------------------------
// FR-15: pembatalan (+ refund penuh jika sudah ada pembayaran)
// ---------------------------------------------------------------------------

export async function cancelReservation(id, user, body) {
    const errs = new FieldErrors();
    const reason = readString(errs, body, 'cancellation_reason', 'Alasan pembatalan');
    const refundMethod = readEnum(errs, body, 'refund_method', 'Metode refund', PAYMENT_METHODS);
    errs.throwIfAny();

    const refund = await withTransaction(async (client) => {
        const current = await lockReservation(client, id);
        if (current.status !== 'dipesan') {
            throw new ApiError(409, `Reservasi berstatus '${current.status}' tidak dapat dibatalkan. Hanya reservasi berstatus 'dipesan' yang dapat dibatalkan.`);
        }

        const summary = await getSummary(client, id);
        let createdRefund = null;
        if (summary.net_paid > 0) {
            if (!refundMethod) {
                throw new ApiError(
                    422,
                    `Reservasi sudah memiliki pembayaran ${formatRupiah(summary.net_paid)} yang akan dikembalikan. Pilih metode refund.`,
                    { refund_method: 'Metode refund wajib dipilih karena sudah ada pembayaran masuk.' }
                );
            }
            createdRefund = await insertRefund(client, {
                reservationId: id,
                userId: user.id,
                amount: summary.net_paid,
                method: refundMethod,
                notes: `Refund otomatis pembatalan reservasi ${current.reservation_code}`,
            });
        }

        await client.query(
            `UPDATE reservations
             SET status = 'dibatalkan', cancellation_reason = $2, updated_at = NOW()
             WHERE id = $1`,
            [id, reason ?? null]
        );
        return createdRefund;
    });

    const detail = await getReservationDetail(id);
    return { ...detail, refund_created: refund };
}
