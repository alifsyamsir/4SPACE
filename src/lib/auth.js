import { query } from './db.js';
import { ApiError } from './http.js';
import { COOKIE_NAME, SESSION_SECONDS, verifySession } from './token.js';

export const ADMIN_ONLY = ['admin'];
export const STAFF_ROLES = ['admin', 'resepsionis'];
export const TAMU_ONLY = ['tamu'];

export function sessionCookieOptions(maxAge = SESSION_SECONDS) {
    return {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge,
    };
}

// Memverifikasi sesi, memastikan akun masih aktif (BR-13), lalu memeriksa role.
// Mengembalikan data pengguna dari database (beserta guest_id jika role = 'tamu').
export async function requireAuth(request, roles) {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    const payload = await verifySession(token);
    if (!payload) {
        throw new ApiError(401, 'Sesi tidak valid. Silakan login kembali.');
    }

    const { rows } = await query(
        `SELECT u.id, u.full_name, u.username, u.role, u.is_active,
                g.id AS guest_id, g.identity_number AS guest_identity_number,
                g.phone AS guest_phone, g.email AS guest_email, g.address AS guest_address
         FROM users u
         LEFT JOIN guests g ON g.user_id = u.id
         WHERE u.id = $1`,
        [payload.sub]
    );
    const row = rows[0];
    if (!row || !row.is_active) {
        throw new ApiError(401, 'Akun tidak ditemukan atau sudah dinonaktifkan.');
    }

    if (roles && !roles.includes(row.role)) {
        throw new ApiError(403, 'Anda tidak memiliki akses ke sumber daya ini.');
    }

    return {
        id: row.id,
        full_name: row.full_name,
        username: row.username,
        role: row.role,
        is_active: row.is_active,
        guest_id: row.guest_id ?? null,
        ...(row.guest_id
            ? {
                  guest_profile: {
                      id: row.guest_id,
                      full_name: row.full_name,
                      identity_number: row.guest_identity_number,
                      phone: row.guest_phone,
                      email: row.guest_email,
                      address: row.guest_address,
                  },
              }
            : {}),
    };
}
