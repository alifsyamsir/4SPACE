import { query, withTransaction } from '../db.js';
import { ApiError, paginationMeta, parsePagination } from '../http.js';
import { Where } from '../sql.js';
import { formatRupiah, todayString } from '../dates.js';
import {
    FieldErrors,
    PAYMENT_METHODS,
    readDate,
    readEnum,
    readInteger,
    readString,
    queryDate,
    queryEnum,
    queryId,
} from '../validators.js';

// FR-17: rekap seluruh transaksi pembayaran dan refund (dengan paginasi).
export async function listPayments(searchParams) {
    const pagination = parsePagination(searchParams);
    const where = new Where();

    const search = searchParams.get('search')?.trim();
    if (search) where.add('(r.reservation_code ILIKE ? OR g.full_name ILIKE ?)', `%${search}%`);

    const type = queryEnum(searchParams, 'transaction_type', ['pembayaran', 'refund'], 'Filter transaction_type');
    if (type) where.add('p.transaction_type = ?', type);

    const method = queryEnum(searchParams, 'payment_method', PAYMENT_METHODS, 'Filter payment_method');
    if (method) where.add('p.payment_method = ?', method);

    const reservationId = queryId(searchParams, 'reservation_id', 'Filter reservation_id');
    if (reservationId) where.add('p.reservation_id = ?', reservationId);

    const dateFrom = queryDate(searchParams, 'date_from', 'date_from');
    if (dateFrom) where.add('p.payment_date >= ?::date', dateFrom);
    const dateTo = queryDate(searchParams, 'date_to', 'date_to');
    if (dateTo) where.add('p.payment_date <= ?::date', dateTo);

    const from = `
        FROM payments p
        JOIN reservations r ON r.id = p.reservation_id
        JOIN guests g ON g.id = r.guest_id
        JOIN users u ON u.id = p.recorded_by
        ${where.sql}`;

    const count = await query(`SELECT COUNT(*)::int AS total ${from}`, where.values);

    const n = where.values.length;
    const { rows } = await query(
        `SELECT p.id, p.reservation_id, r.reservation_code, g.full_name AS guest_name,
                p.transaction_type, p.payment_date, p.amount, p.payment_method, p.notes,
                p.recorded_by, u.full_name AS recorded_by_name, p.created_at
         ${from}
         ORDER BY p.payment_date DESC, p.id DESC
         LIMIT $${n + 1} OFFSET $${n + 2}`,
        [...where.values, pagination.limit, pagination.offset]
    );
    return { rows, meta: paginationMeta(pagination, count.rows[0].total) };
}

// FR-16: catat pembayaran masuk (DP / cicilan / pelunasan).
export async function createPayment(user, body) {
    const errs = new FieldErrors();
    const reservationId = readInteger(errs, body, 'reservation_id', 'Reservasi', { required: true, min: 1 });
    const amount = readInteger(errs, body, 'amount', 'Jumlah bayar', { required: true, min: 1, max: 999999999999 });
    const method = readEnum(errs, body, 'payment_method', 'Metode pembayaran', PAYMENT_METHODS, { required: true });
    const paymentDate = readDate(errs, body, 'payment_date', 'Tanggal bayar');
    const notes = readString(errs, body, 'notes', 'Catatan');
    errs.throwIfAny();

    const { paymentId, billing } = await withTransaction(async (client) => {
        // Kunci reservasi agar dua pembayaran bersamaan tidak melewati sisa tagihan.
        const found = await client.query(
            'SELECT id, status, reservation_code FROM reservations WHERE id = $1 FOR UPDATE',
            [reservationId]
        );
        const reservation = found.rows[0];
        if (!reservation) throw new ApiError(404, 'Reservasi tidak ditemukan.');

        if (!['dipesan', 'check_in'].includes(reservation.status)) {
            throw new ApiError(
                409,
                `Pembayaran tidak dapat dicatat pada reservasi berstatus '${reservation.status}'.`
            );
        }

        const before = await client.query(
            'SELECT remaining_balance, payment_status FROM reservation_payment_summaries WHERE reservation_id = $1',
            [reservationId]
        );
        const { remaining_balance: remaining, payment_status: status } = before.rows[0];

        if (status === 'lunas') {
            throw new ApiError(409, 'Reservasi sudah lunas, pembayaran baru tidak dapat dicatat.');
        }
        // BR-11
        if (amount > remaining) {
            throw new ApiError(
                422,
                `Jumlah bayar melebihi sisa tagihan. Maksimal ${formatRupiah(remaining)}.`,
                { amount: `Jumlah bayar tidak boleh melebihi sisa tagihan (${formatRupiah(remaining)}).` }
            );
        }

        const inserted = await client.query(
            `INSERT INTO payments (reservation_id, recorded_by, transaction_type, payment_date, amount, payment_method, notes)
             VALUES ($1, $2, 'pembayaran', $3::date, $4, $5, $6)
             RETURNING id`,
            [reservationId, user.id, paymentDate ?? todayString(), amount, method, notes ?? null]
        );

        const after = await client.query(
            `SELECT total_amount, total_paid, total_refunded, net_paid, remaining_balance, payment_status
             FROM reservation_payment_summaries WHERE reservation_id = $1`,
            [reservationId]
        );
        return { paymentId: inserted.rows[0].id, billing: after.rows[0] };
    });

    const { rows } = await query(
        `SELECT p.id, p.reservation_id, p.transaction_type, p.payment_date, p.amount,
                p.payment_method, p.notes, p.recorded_by, u.full_name AS recorded_by_name, p.created_at
         FROM payments p JOIN users u ON u.id = p.recorded_by
         WHERE p.id = $1`,
        [paymentId]
    );
    return { payment: rows[0], billing };
}
