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

const VALIDATION_STATUSES = ['menunggu', 'tervalidasi', 'ditolak'];

// FR-17: rekap transaksi pembayaran dan refund (untuk tamu dibatasi miliknya sendiri).
export async function listPayments(searchParams, user) {
    const pagination = parsePagination(searchParams);
    const where = new Where();

    if (user?.role === 'tamu') {
        if (!user.guest_id) {
            return { rows: [], meta: paginationMeta(pagination, 0) };
        }
        where.add('r.guest_id = ?', user.guest_id);
    }

    const search = searchParams.get('search')?.trim();
    if (search) where.add('(r.reservation_code ILIKE ? OR g.full_name ILIKE ?)', `%${search}%`);

    const type = queryEnum(searchParams, 'transaction_type', ['pembayaran', 'refund'], 'Filter transaction_type');
    if (type) where.add('p.transaction_type = ?', type);

    const validationStatus = queryEnum(
        searchParams,
        'validation_status',
        VALIDATION_STATUSES,
        'Filter validation_status'
    );
    if (validationStatus) where.add('p.validation_status = ?', validationStatus);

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
        LEFT JOIN users pv ON pv.id = p.validated_by
        ${where.sql}`;

    const count = await query(`SELECT COUNT(*)::int AS total ${from}`, where.values);

    const n = where.values.length;
    const { rows } = await query(
        `SELECT p.id, p.reservation_id, r.reservation_code, g.full_name AS guest_name,
                p.transaction_type, p.validation_status, p.validated_by,
                pv.full_name AS validated_by_name, p.validated_at, p.validation_note,
                p.payment_date, p.amount, p.payment_method, p.notes,
                p.recorded_by, u.full_name AS recorded_by_name, p.created_at
         ${from}
         ORDER BY
            CASE WHEN p.validation_status = 'menunggu' THEN 0 ELSE 1 END,
            p.payment_date DESC,
            p.id DESC
         LIMIT $${n + 1} OFFSET $${n + 2}`,
        [...where.values, pagination.limit, pagination.offset]
    );
    return { rows, meta: paginationMeta(pagination, count.rows[0].total) };
}

// FR-16: catat pembayaran masuk.
// Jika dilakukan oleh 'tamu', status validasi otomatis 'menunggu' sampai divalidasi resepsionis.
export async function createPayment(user, body) {
    const errs = new FieldErrors();
    const reservationId = readInteger(errs, body, 'reservation_id', 'Reservasi', { required: true, min: 1 });
    const amount = readInteger(errs, body, 'amount', 'Jumlah bayar', { required: true, min: 1, max: 999999999999 });
    const method = readEnum(errs, body, 'payment_method', 'Metode pembayaran', PAYMENT_METHODS, { required: true });
    const paymentDate = readDate(errs, body, 'payment_date', 'Tanggal bayar');
    const notes = readString(errs, body, 'notes', 'Catatan');
    if (paymentDate && paymentDate > todayString()) {
        errs.add('payment_date', 'Tanggal bayar tidak boleh melebihi hari ini.');
    }
    errs.throwIfAny();

    const isTamu = user.role === 'tamu';

    const { paymentId, billing } = await withTransaction(async (client) => {
        const found = await client.query(
            `SELECT id, guest_id, status, booking_validation_status, reservation_code
             FROM reservations WHERE id = $1 FOR UPDATE`,
            [reservationId]
        );
        const reservation = found.rows[0];
        if (!reservation) throw new ApiError(404, 'Reservasi tidak ditemukan.');

        if (isTamu && reservation.guest_id !== user.guest_id) {
            throw new ApiError(403, 'Anda hanya dapat membayar reservasi milik Anda sendiri.');
        }

        if (reservation.booking_validation_status === 'ditolak') {
            throw new ApiError(409, 'Booking ini telah ditolak dan tidak dapat menerima pembayaran.');
        }

        if (!['dipesan', 'check_in'].includes(reservation.status)) {
            throw new ApiError(
                409,
                `Pembayaran tidak dapat dicatat pada reservasi berstatus '${reservation.status}'.`
            );
        }

        const before = await client.query(
            `SELECT remaining_balance, pending_payment_amount, payment_status
             FROM reservation_payment_summaries WHERE reservation_id = $1`,
            [reservationId]
        );
        const {
            remaining_balance: remaining,
            pending_payment_amount: pendingAmount,
            payment_status: status,
        } = before.rows[0];

        if (status === 'lunas') {
            throw new ApiError(409, 'Reservasi sudah lunas, pembayaran baru tidak dapat dicatat.');
        }

        const maxAllowed = isTamu ? Math.max(0, remaining - pendingAmount) : remaining;
        if (isTamu && maxAllowed === 0) {
            throw new ApiError(
                409,
                'Seluruh sisa tagihan sudah diajukan dan sedang menunggu validasi resepsionis.'
            );
        }

        // BR-11
        if (amount > maxAllowed) {
            throw new ApiError(
                422,
                `Jumlah bayar melebihi batas sisa tagihan yang dapat dibayar (${formatRupiah(maxAllowed)}).`,
                { amount: `Jumlah bayar maksimal ${formatRupiah(maxAllowed)}.` }
            );
        }

        const initialValidation = isTamu ? 'menunggu' : 'tervalidasi';
        const validatedBy = isTamu ? null : user.id;
        const validatedAt = isTamu ? null : new Date().toISOString();

        const inserted = await client.query(
            `INSERT INTO payments
                (reservation_id, recorded_by, transaction_type, validation_status,
                 validated_by, validated_at, payment_date, amount, payment_method, notes)
             VALUES ($1, $2, 'pembayaran', $3, $4, $5, $6::date, $7, $8, $9)
             RETURNING id`,
            [
                reservationId,
                user.id,
                initialValidation,
                validatedBy,
                validatedAt,
                paymentDate ?? todayString(),
                amount,
                method,
                notes ?? null,
            ]
        );

        const after = await client.query(
            `SELECT total_amount, total_paid, pending_payment_amount, total_refunded,
                    net_paid, remaining_balance, payment_status
             FROM reservation_payment_summaries WHERE reservation_id = $1`,
            [reservationId]
        );
        return { paymentId: inserted.rows[0].id, billing: after.rows[0] };
    });

    const { rows } = await query(
        `SELECT p.id, p.reservation_id, p.transaction_type, p.validation_status,
                p.validated_by, pv.full_name AS validated_by_name, p.validated_at, p.validation_note,
                p.payment_date, p.amount, p.payment_method, p.notes,
                p.recorded_by, u.full_name AS recorded_by_name, p.created_at
         FROM payments p
         JOIN users u ON u.id = p.recorded_by
         LEFT JOIN users pv ON pv.id = p.validated_by
         WHERE p.id = $1`,
        [paymentId]
    );
    return { payment: rows[0], billing };
}

/**
 * Validasi pembayaran tamu oleh Resepsionis / Admin ('approve' | 'reject').
 */
export async function validatePayment(paymentId, user, body) {
    const errs = new FieldErrors();
    const action = readEnum(errs, body, 'action', 'Aksi validasi', ['approve', 'reject'], { required: true });
    const note = readString(errs, body, 'note', 'Catatan validasi');
    errs.throwIfAny();

    const { billing } = await withTransaction(async (client) => {
        const payRes = await client.query(
            `SELECT p.*, r.status AS reservation_status
             FROM payments p
             JOIN reservations r ON r.id = p.reservation_id
             WHERE p.id = $1
             FOR UPDATE OF p, r`,
            [paymentId]
        );
        const payment = payRes.rows[0];
        if (!payment) throw new ApiError(404, 'Transaksi pembayaran tidak ditemukan.');

        const isRefund = payment.transaction_type === 'refund';
        if (payment.validation_status !== 'menunggu') {
            throw new ApiError(
                409,
                `Transaksi ini sudah berstatus '${payment.validation_status}'.`
            );
        }
        if (isRefund && action === 'reject') {
            throw new ApiError(
                409,
                'Refund tidak dapat ditolak. Konfirmasi refund setelah dana dikembalikan kepada tamu.'
            );
        }

        if (action === 'approve') {
            if (!isRefund) {
                if (!['dipesan', 'check_in'].includes(payment.reservation_status)) {
                    throw new ApiError(
                        409,
                        `Pembayaran tidak dapat disetujui karena reservasi berstatus '${payment.reservation_status}'.`
                    );
                }

                const summaryRes = await client.query(
                    `SELECT remaining_balance, payment_status
                     FROM reservation_payment_summaries WHERE reservation_id = $1`,
                    [payment.reservation_id]
                );
                const summary = summaryRes.rows[0];
                if (summary.payment_status === 'lunas' || payment.amount > summary.remaining_balance) {
                    throw new ApiError(
                        409,
                        `Nominal pembayaran (${formatRupiah(payment.amount)}) melebihi sisa tagihan (${formatRupiah(summary.remaining_balance)}).`
                    );
                }
            }

            await client.query(
                `UPDATE payments
                 SET validation_status = 'tervalidasi',
                     validated_by = $2,
                     validated_at = NOW(),
                     validation_note = $3
                 WHERE id = $1`,
                [paymentId, user.id, note ?? null]
            );
        } else {
            await client.query(
                `UPDATE payments
                 SET validation_status = 'ditolak',
                     validated_by = $2,
                     validated_at = NOW(),
                     validation_note = $3
                 WHERE id = $1`,
                [paymentId, user.id, note ?? 'Pembayaran ditolak oleh resepsionis.']
            );
        }

        const after = await client.query(
            `SELECT total_amount, total_paid, pending_payment_amount, total_refunded,
                    net_paid, remaining_balance, payment_status
             FROM reservation_payment_summaries WHERE reservation_id = $1`,
            [payment.reservation_id]
        );
        return { billing: after.rows[0] };
    });

    const { rows } = await query(
        `SELECT p.id, p.reservation_id, r.reservation_code, g.full_name AS guest_name,
                p.transaction_type, p.validation_status, p.validated_by,
                pv.full_name AS validated_by_name, p.validated_at, p.validation_note,
                p.payment_date, p.amount, p.payment_method, p.notes,
                p.recorded_by, u.full_name AS recorded_by_name, p.created_at
         FROM payments p
         JOIN reservations r ON r.id = p.reservation_id
         JOIN guests g ON g.id = r.guest_id
         JOIN users u ON u.id = p.recorded_by
         LEFT JOIN users pv ON pv.id = p.validated_by
         WHERE p.id = $1`,
        [paymentId]
    );
    return { payment: rows[0], billing };
}