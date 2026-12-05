import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { ApiError } from '../http.js';
import { Where, buildSet } from '../sql.js';
import {
    FieldErrors,
    readString,
    readEnum,
    readBoolean,
    readPassword,
    queryEnum,
} from '../validators.js';

const ROLES = ['admin', 'resepsionis', 'tamu'];
// password_hash sengaja tidak pernah dikirim ke client.
const COLUMNS = 'id, full_name, username, role, is_active, created_at, updated_at';

export async function listUsers(searchParams) {
    const where = new Where();

    const search = searchParams.get('search')?.trim();
    if (search) where.add('(full_name ILIKE ? OR username ILIKE ?)', `%${search}%`);

    const role = queryEnum(searchParams, 'role', ROLES, 'Filter role');
    if (role) where.add('role = ?', role);

    const isActive = queryEnum(searchParams, 'is_active', ['true', 'false'], 'Filter is_active');
    if (isActive) where.add('is_active = ?', isActive === 'true');

    const { rows } = await query(
        `SELECT ${COLUMNS} FROM users ${where.sql} ORDER BY id`,
        where.values
    );
    return rows;
}

export async function getUser(id) {
    const { rows } = await query(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
    if (!rows[0]) throw new ApiError(404, 'Pengguna tidak ditemukan.');
    return rows[0];
}

export async function createUser(body) {
    const errs = new FieldErrors();
    const fullName = readString(errs, body, 'full_name', 'Nama lengkap', { required: true, max: 100 });
    const username = readString(errs, body, 'username', 'Username', { required: true, max: 50 });
    const password = readPassword(errs, body, { required: true });
    const role = readEnum(errs, body, 'role', 'Peran', ROLES, { required: true });
    const isActive = readBoolean(errs, body, 'is_active', 'Status aktif');
    errs.throwIfAny();

    const passwordHash = await bcrypt.hash(password, 10);
    const { rows } = await query(
        `INSERT INTO users (full_name, username, password_hash, role, is_active)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${COLUMNS}`,
        [fullName, username, passwordHash, role, isActive ?? true]
    );
    return rows[0];
}

// Username tidak dapat diubah (dipakai sebagai pengenal login).
export async function updateUser(id, body, currentUser) {
    const errs = new FieldErrors();
    const fullName = readString(errs, body, 'full_name', 'Nama lengkap', { required: true, partial: true, max: 100 });
    const password = readPassword(errs, body);
    const role = readEnum(errs, body, 'role', 'Peran', ROLES, { required: true, partial: true });
    const isActive = readBoolean(errs, body, 'is_active', 'Status aktif');
    errs.throwIfAny();

    // BR-17: Admin tidak boleh menonaktifkan akunnya sendiri.
    if (isActive === false && id === currentUser.id) {
        throw new ApiError(422, 'Data yang dikirim tidak valid.', {
            is_active: 'Anda tidak dapat menonaktifkan akun Anda sendiri.',
        });
    }

    const target = await query('SELECT role, is_active FROM users WHERE id = $1', [id]);
    if (!target.rows[0]) throw new ApiError(404, 'Pengguna tidak ditemukan.');

    if (id === currentUser.id && role !== undefined && role !== target.rows[0].role) {
        throw new ApiError(422, 'Data yang dikirim tidak valid.', {
            role: 'Anda tidak dapat mengubah peran akun Anda sendiri.',
        });
    }

    // Pastikan selalu ada minimal satu admin aktif.
    const losesAdmin =
        target.rows[0].role === 'admin' &&
        target.rows[0].is_active &&
        ((role !== undefined && role !== 'admin') || isActive === false);
    if (losesAdmin) {
        const others = await query(
            "SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND is_active = TRUE AND id <> $1",
            [id]
        );
        if (Number(others.rows[0].total) === 0) {
            throw new ApiError(409, 'Tidak dapat dilakukan karena ini adalah satu-satunya admin aktif.');
        }
    }

    const passwordHash = password ? await bcrypt.hash(password, 10) : undefined;
    const { sets, values } = buildSet({
        full_name: fullName,
        role,
        is_active: isActive,
        password_hash: passwordHash,
    });
    if (sets.length === 0) {
        throw new ApiError(422, 'Tidak ada data yang diubah.');
    }

    const { rows } = await query(
        `UPDATE users SET ${sets.join(', ')}, updated_at = NOW()
         WHERE id = $${values.length + 1}
         RETURNING ${COLUMNS}`,
        [...values, id]
    );
    if (!rows[0]) throw new ApiError(404, 'Pengguna tidak ditemukan.');
    return rows[0];
}