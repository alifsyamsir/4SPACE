import { query } from '../db.js';
import { ApiError, paginationMeta, parsePagination } from '../http.js';
import { Where, buildSet } from '../sql.js';
import { FieldErrors, readString, readEmail } from '../validators.js';

export async function listGuests(searchParams) {
    const pagination = parsePagination(searchParams);
    const where = new Where();

    const search = searchParams.get('search')?.trim();
    if (search) {
        where.add('(g.full_name ILIKE ? OR g.identity_number ILIKE ? OR g.phone ILIKE ?)', `%${search}%`);
    }

    const count = await query(`SELECT COUNT(*)::int AS total FROM guests g ${where.sql}`, where.values);
    const total = count.rows[0].total;

    const n = where.values.length;
    const { rows } = await query(
        `SELECT g.id, g.full_name, g.identity_number, g.phone, g.email, g.address,
                (SELECT COUNT(*) FROM reservations r WHERE r.guest_id = g.id)::int AS reservation_count,
                g.created_at, g.updated_at
         FROM guests g
         ${where.sql}
         ORDER BY g.full_name, g.id
         LIMIT $${n + 1} OFFSET $${n + 2}`,
        [...where.values, pagination.limit, pagination.offset]
    );
    return { rows, meta: paginationMeta(pagination, total) };
}

// Profil tamu beserta riwayat reservasinya (INF-03).
export async function getGuest(id) {
    const { rows } = await query(
        `SELECT id, full_name, identity_number, phone, email, address, created_at, updated_at
         FROM guests WHERE id = $1`,
        [id]
    );
    if (!rows[0]) throw new ApiError(404, 'Tamu tidak ditemukan.');

    const history = await query(
        `SELECT r.id, r.reservation_code, r.check_in_date, r.check_out_date, r.guest_count,
                r.status, r.total_amount, s.net_paid, s.remaining_balance, s.payment_status,
                COALESCE((SELECT json_agg(rm.room_number ORDER BY rm.room_number)
                          FROM reservation_details rd JOIN rooms rm ON rm.id = rd.room_id
                          WHERE rd.reservation_id = r.id), '[]'::json) AS room_numbers
         FROM reservations r
         JOIN reservation_payment_summaries s ON s.reservation_id = r.id
         WHERE r.guest_id = $1
         ORDER BY r.check_in_date DESC, r.id DESC`,
        [id]
    );
    return { ...rows[0], reservations: history.rows };
}

function readFields(body, partial) {
    const errs = new FieldErrors();
    const fields = {
        full_name: readString(errs, body, 'full_name', 'Nama lengkap', { required: true, partial, max: 120 }),
        identity_number: readString(errs, body, 'identity_number', 'Nomor identitas', { required: true, partial, max: 50 }),
        phone: readString(errs, body, 'phone', 'Nomor telepon', { required: true, partial, max: 25 }),
        email: readEmail(errs, body),
        address: readString(errs, body, 'address', 'Alamat'),
    };
    errs.throwIfAny();
    return fields;
}

export async function createGuest(body) {
    const f = readFields(body, false);
    const { rows } = await query(
        `INSERT INTO guests (full_name, identity_number, phone, email, address)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [f.full_name, f.identity_number, f.phone, f.email ?? null, f.address ?? null]
    );
    return getGuest(rows[0].id);
}

export async function updateGuest(id, body) {
    const f = readFields(body, true);
    const { sets, values } = buildSet(f);
    if (sets.length === 0) throw new ApiError(422, 'Tidak ada data yang diubah.');

    const { rowCount } = await query(
        `UPDATE guests SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${values.length + 1}`,
        [...values, id]
    );
    if (rowCount === 0) throw new ApiError(404, 'Tamu tidak ditemukan.');
    return getGuest(id);
}

// BR-12a: tamu yang masih memiliki reservasi tidak dapat dihapus.
export async function deleteGuest(id) {
    const { rows } = await query('SELECT id FROM guests WHERE id = $1', [id]);
    if (!rows[0]) throw new ApiError(404, 'Tamu tidak ditemukan.');

    const count = await query('SELECT COUNT(*)::int AS total FROM reservations WHERE guest_id = $1', [id]);
    if (count.rows[0].total > 0) {
        throw new ApiError(409, 'Tamu tidak dapat dihapus karena sudah memiliki data reservasi.');
    }
    await query('DELETE FROM guests WHERE id = $1', [id]);
}
