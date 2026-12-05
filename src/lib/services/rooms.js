import { query, withTransaction } from '../db.js';
import { ApiError } from '../http.js';
import { Where, buildSet } from '../sql.js';
import { todayString } from '../dates.js';
import { FieldErrors, readString, readInteger, readEnum, queryEnum, queryId } from '../validators.js';

const ROOM_STATUSES = ['tersedia', 'terisi', 'perawatan'];
// Status yang boleh diatur manual. 'terisi' hanya diubah oleh check-in/check-out (BR-15).
const MANUAL_STATUSES = ['tersedia', 'perawatan'];

const SELECT = `
    SELECT rm.id, rm.room_number, rm.floor, rm.status,
           rm.room_type_id, rt.name AS room_type_name, rt.capacity, rt.price_per_night,
           rm.created_at, rm.updated_at
    FROM rooms rm
    JOIN room_types rt ON rt.id = rm.room_type_id`;

export async function listRooms(searchParams) {
    const where = new Where();

    const search = searchParams.get('search')?.trim();
    if (search) where.add('rm.room_number ILIKE ?', `%${search}%`);

    const status = queryEnum(searchParams, 'status', ROOM_STATUSES, 'Filter status');
    if (status) where.add('rm.status = ?', status);

    const typeId = queryId(searchParams, 'room_type_id', 'Filter room_type_id');
    if (typeId) where.add('rm.room_type_id = ?', typeId);

    const { rows } = await query(`${SELECT} ${where.sql} ORDER BY rm.room_number`, where.values);
    return rows;
}

export async function getRoom(id) {
    const { rows } = await query(`${SELECT} WHERE rm.id = $1`, [id]);
    if (!rows[0]) throw new ApiError(404, 'Kamar tidak ditemukan.');
    return rows[0];
}

function readFields(body, partial) {
    const errs = new FieldErrors();
    const fields = {
        room_type_id: readInteger(errs, body, 'room_type_id', 'Tipe kamar', { required: true, partial, min: 1 }),
        room_number: readString(errs, body, 'room_number', 'Nomor kamar', { required: true, partial, max: 20 }),
        floor: readInteger(errs, body, 'floor', 'Lantai', { min: 1, max: 32767 }),
        status: readEnum(errs, body, 'status', 'Status kamar', MANUAL_STATUSES),
    };
    // Memberi pesan jelas jika client mencoba mengatur 'terisi' secara manual.
    if (body.status === 'terisi') {
        errs.errors.status = "Status 'terisi' hanya diatur otomatis melalui proses check-in.";
    }
    errs.throwIfAny();
    return fields;
}

async function assertRoomTypeExists(db, id) {
    const { rows } = await db.query('SELECT 1 FROM room_types WHERE id = $1', [id]);
    if (!rows[0]) throw new ApiError(404, 'Tipe kamar tidak ditemukan.');
}

export async function createRoom(body) {
    const f = readFields(body, false);
    await assertRoomTypeExists({ query }, f.room_type_id);

    const { rows } = await query(
        `INSERT INTO rooms (room_type_id, room_number, floor, status)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [f.room_type_id, f.room_number, f.floor ?? 1, f.status ?? 'tersedia']
    );
    return getRoom(rows[0].id);
}

export async function updateRoom(id, body) {
    const f = readFields(body, true);
    const { sets, values } = buildSet(f);
    if (sets.length === 0) throw new ApiError(422, 'Tidak ada data yang diubah.');

    await withTransaction(async (client) => {
        const { rows } = await client.query('SELECT status FROM rooms WHERE id = $1 FOR UPDATE', [id]);
        if (!rows[0]) throw new ApiError(404, 'Kamar tidak ditemukan.');

        // Kamar yang sedang terisi hanya bisa kembali tersedia lewat check-out.
        if (f.status !== undefined && rows[0].status === 'terisi') {
            throw new ApiError(
                409,
                'Status kamar yang sedang terisi tidak dapat diubah manual. Lakukan check-out terlebih dahulu.'
            );
        }
        if (f.status === 'perawatan') {
            const upcoming = await client.query(
                `SELECT r.reservation_code
                 FROM reservation_details rd
                 JOIN reservations r ON r.id = rd.reservation_id
                 WHERE rd.room_id = $1
                   AND r.status IN ('dipesan', 'check_in')
                   AND r.check_out_date > $2::date
                 ORDER BY r.check_in_date
                 LIMIT 3`,
                [id, todayString()]
            );
            if (upcoming.rows.length > 0) {
                throw new ApiError(
                    409,
                    `Kamar tidak dapat diubah ke perawatan karena masih memiliki reservasi aktif/mendatang (${upcoming.rows
                        .map((row) => row.reservation_code)
                        .join(', ')}).`
                );
            }
        }
        if (f.room_type_id !== undefined) await assertRoomTypeExists(client, f.room_type_id);

        await client.query(
            `UPDATE rooms SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${values.length + 1}`,
            [...values, id]
        );
    });
    return getRoom(id);
}

export async function deleteRoom(id) {
    await getRoom(id);
    const { rows } = await query(
        'SELECT COUNT(*)::int AS total FROM reservation_details WHERE room_id = $1',
        [id]
    );
    if (rows[0].total > 0) {
        throw new ApiError(409, 'Kamar tidak dapat dihapus karena sudah memiliki riwayat reservasi.');
    }
    await query('DELETE FROM rooms WHERE id = $1', [id]);
}