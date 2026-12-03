import bcrypt from 'bcryptjs';
import { query } from '@/lib/db';
import { ApiError, ok, readJson, route } from '@/lib/http';
import { sessionCookieOptions } from '@/lib/auth';
import { COOKIE_NAME, signSession } from '@/lib/token';
import { FieldErrors, readString } from '@/lib/validators';

// Hash pembanding agar waktu respons tetap mirip walaupun username tidak ditemukan.
const DUMMY_HASH = bcrypt.hashSync('dummy-password', 10);

// FR-01: login
export const POST = route(async (request) => {
    const body = await readJson(request);

    const errs = new FieldErrors();
    const username = readString(errs, body, 'username', 'Username', { required: true });
    if (typeof body.password !== 'string' || body.password === '') {
        errs.add('password', 'Password wajib diisi.');
    }
    errs.throwIfAny();

    const { rows } = await query(
        'SELECT id, full_name, username, password_hash, role, is_active FROM users WHERE username = $1',
        [username]
    );
    const user = rows[0];

    const passwordMatch = await bcrypt.compare(body.password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !user.is_active || !passwordMatch) {
        // Pesan sengaja tidak menyebutkan bagian mana yang salah.
        throw new ApiError(401, 'Username atau password salah.');
    }

    const token = await signSession(user);
    const response = ok(
        { id: user.id, full_name: user.full_name, username: user.username, role: user.role },
        'Login berhasil.'
    );
    response.cookies.set(COOKIE_NAME, token, sessionCookieOptions());
    return response;
});
