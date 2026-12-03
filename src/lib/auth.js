import { query } from './db.js';
import { ApiError } from './http.js';
import { COOKIE_NAME, SESSION_SECONDS, verifySession } from './token.js';

export const ADMIN_ONLY = ['admin'];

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
// Mengembalikan data pengguna dari database (bukan dari token).
export async function requireAuth(request, roles) {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    const payload = await verifySession(token);
    if (!payload) {
        throw new ApiError(401, 'Sesi tidak valid. Silakan login kembali.');
    }

    const { rows } = await query(
        'SELECT id, full_name, username, role, is_active FROM users WHERE id = $1',
        [payload.sub]
    );
    const user = rows[0];
    if (!user || !user.is_active) {
        throw new ApiError(401, 'Akun tidak ditemukan atau sudah dinonaktifkan.');
    }

    if (roles && !roles.includes(user.role)) {
        throw new ApiError(403, 'Anda tidak memiliki akses ke sumber daya ini.');
    }
    return user;
}
