import { query } from '../db.js';
import { ApiError } from '../http.js';
import { buildSet } from '../sql.js';
import { FieldErrors, readString, readInteger } from '../validators.js';

const SELECT = `
    SELECT rt.id, rt.name, rt.description, rt.capacity, rt.price_per_night,
           (SELECT COUNT(*) FROM rooms rm WHERE rm.room_type_id = rt.id)::int AS room_count,
           rt.created_at, rt.updated_at
    FROM room_types rt`;

export async function listRoomTypes() {
    const { rows } = await query(`${SELECT} ORDER BY rt.id`);
    return rows;
}

export async function getRoomType(id) {
    const { rows } = await query(`${SELECT} WHERE rt.id = $1`, [id]);
    if (!rows[0]) throw new ApiError(404, 'Tipe kamar tidak ditemukan.');
    return rows[0];
}

function readFields(body, partial) {
    const errs = new FieldErrors();
    const fields = {
        name: readString(errs, body, 'name', 'Nama tipe kamar', { required: true, partial, max: 80 }),
        description: readString(errs, body, 'description', 'Deskripsi'),
        capacity: readInteger(errs, body, 'capacity', 'Kapasitas', { required: true, partial, min: 1, max: 32767 }),
        price_per_night: readInteger(errs, body, 'price_per_night', 'Harga per malam', {
            required: true,
            partial,
            min: 1,
            max: 999999999999,
        }),
    };
    errs.throwIfAny();
    return fields;
}

export async function createRoomType(body) {
    const f = readFields(body, false);
    const { rows } = await query(
        `INSERT INTO room_types (name, description, capacity, price_per_night)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [f.name, f.description ?? null, f.capacity, f.price_per_night]
    );
    return getRoomType(rows[0].id);
}

// Perubahan tarif hanya memengaruhi tarif master, bukan snapshot di reservasi lama (BR-08).
export async function updateRoomType(id, body) {
    const f = readFields(body, true);
    const { sets, values } = buildSet(f);
    if (sets.length === 0) throw new ApiError(422, 'Tidak ada data yang diubah.');

    const { rowCount } = await query(
        `UPDATE room_types SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${values.length + 1}`,
        [...values, id]
    );
    if (rowCount === 0) throw new ApiError(404, 'Tipe kamar tidak ditemukan.');
    return getRoomType(id);
}

export async function deleteRoomType(id) {
    const type = await getRoomType(id);
    if (type.room_count > 0) {
        throw new ApiError(
            409,
            `Tipe kamar tidak dapat dihapus karena masih memiliki ${type.room_count} kamar.`
        );
    }
    await query('DELETE FROM room_types WHERE id = $1', [id]);
}
