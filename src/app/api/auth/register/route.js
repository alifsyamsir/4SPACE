import bcrypt from 'bcryptjs';
import { withTransaction } from '@/lib/db';
import { ApiError, created, readJson, route } from '@/lib/http';
import { sessionCookieOptions } from '@/lib/auth';
import { COOKIE_NAME, signSession } from '@/lib/token';
import { FieldErrors, readEmail, readPassword, readString } from '@/lib/validators';

/**
 * Pendaftaran akun baru khusus role 'tamu'.
 * Membuat baris users (role = 'tamu') sekaligus menautkan / membuat profil di tabel guests.
 */
export const POST = route(async (request) => {
    const body = await readJson(request);

    const errs = new FieldErrors();
    const fullName = readString(errs, body, 'full_name', 'Nama lengkap', { required: true, max: 100 });
    const username = readString(errs, body, 'username', 'Username', { required: true, max: 50 });
    const password = readPassword(errs, body, { required: true });
    const identityNumber = readString(errs, body, 'identity_number', 'Nomor identitas (KTP/Paspor)', {
        required: true,
        max: 50,
    });
    const phone = readString(errs, body, 'phone', 'Nomor telepon / WhatsApp', { required: true, max: 25 });
    const email = readEmail(errs, body);
    const address = readString(errs, body, 'address', 'Alamat');

    if (username && !/^[a-zA-Z0-9._-]+$/.test(username)) {
        errs.add('username', 'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung.');
    }
    errs.throwIfAny();

    const passwordHash = await bcrypt.hash(password, 10);

    const account = await withTransaction(async (client) => {
        const dupUser = await client.query('SELECT 1 FROM users WHERE username = $1', [username]);
        if (dupUser.rows[0]) {
            throw new ApiError(409, 'Username sudah digunakan.', {
                username: 'Username sudah digunakan. Silakan pilih username lain.',
            });
        }

        const existingGuest = await client.query(
            'SELECT id, user_id, phone FROM guests WHERE identity_number = $1 FOR UPDATE',
            [identityNumber]
        );
        if (existingGuest.rows[0] && existingGuest.rows[0].user_id) {
            throw new ApiError(409, 'Nomor identitas sudah terdaftar pada akun lain.', {
                identity_number: 'Nomor identitas sudah terdaftar pada akun lain.',
            });
        }

        // Profil lama hanya boleh ditautkan jika nomor telepon cocok dengan data yang tercatat di hotel.
        if (existingGuest.rows[0]) {
            const digits = (value) => String(value ?? '').replace(/\D/g, '');
            if (digits(existingGuest.rows[0].phone) !== digits(phone)) {
                throw new ApiError(
                    409,
                    'Nomor identitas sudah terdaftar di hotel. Gunakan nomor telepon yang sama dengan data tamu, atau hubungi resepsionis.',
                    {
                        identity_number:
                            'Nomor identitas sudah terdaftar di hotel. Gunakan nomor telepon yang sama dengan data tamu, atau hubungi resepsionis.',
                    }
                );
            }
        }

        const insertedUser = await client.query(
            `INSERT INTO users (full_name, username, password_hash, role, is_active)
             VALUES ($1, $2, $3, 'tamu', TRUE)
             RETURNING id, full_name, username, role`,
            [fullName, username, passwordHash]
        );
        const newUser = insertedUser.rows[0];

        let guestId;
        if (existingGuest.rows[0]) {
            // Tautkan profil tamu lama yang belum memiliki akun login.
            const updatedGuest = await client.query(
                `UPDATE guests
                 SET user_id = $1,
                     email = COALESCE(email, $2),
                     address = COALESCE(address, $3),
                     updated_at = NOW()
                 WHERE id = $4
                 RETURNING id`,
                [newUser.id, email ?? null, address ?? null, existingGuest.rows[0].id]
            );
            guestId = updatedGuest.rows[0].id;
        } else {
            const insertedGuest = await client.query(
                `INSERT INTO guests (user_id, full_name, identity_number, phone, email, address)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 RETURNING id`,
                [newUser.id, fullName, identityNumber, phone, email ?? null, address ?? null]
            );
            guestId = insertedGuest.rows[0].id;
        }

        return { ...newUser, guest_id: guestId };
    });

    const token = await signSession(account);
    const response = created(account, 'Akun tamu berhasil dibuat. Selamat datang di 4SPACE!');
    response.cookies.set(COOKIE_NAME, token, sessionCookieOptions());
    return response;
});