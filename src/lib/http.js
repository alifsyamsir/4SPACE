import { NextResponse } from 'next/server';

export class ApiError extends Error {
    constructor(status, message, errors) {
        super(message);
        this.status = status;
        this.errors = errors;
    }
}

export function ok(data, message, meta) {
    return NextResponse.json({
        success: true,
        ...(message ? { message } : {}),
        data,
        ...(meta ? { meta } : {}),
    });
}

export function created(data, message) {
    return NextResponse.json(
        { success: true, ...(message ? { message } : {}), data },
        { status: 201 }
    );
}

// Pesan untuk pelanggaran constraint PostgreSQL (jaring pengaman saat terjadi race condition).
const CONSTRAINT_MESSAGES = {
    uq_users_username: 'Username sudah digunakan.',
    uq_guests_identity_number: 'Nomor identitas sudah terdaftar.',
    uq_room_types_name: 'Nama tipe kamar sudah digunakan.',
    uq_rooms_room_number: 'Nomor kamar sudah digunakan.',
    uq_reservations_code: 'Kode reservasi bentrok, silakan coba lagi.',
    fk_rooms_room_type: 'Tipe kamar masih memiliki kamar sehingga tidak dapat dihapus.',
    fk_reservations_guest: 'Tamu masih memiliki reservasi sehingga tidak dapat dihapus.',
    fk_res_details_room: 'Kamar sudah memiliki riwayat reservasi sehingga tidak dapat dihapus.',
    fk_payments_reservation: 'Reservasi sudah memiliki pembayaran sehingga tidak dapat dihapus.',
};

function errorResponse(error) {
    if (error instanceof ApiError) {
        return NextResponse.json(
            {
                success: false,
                message: error.message,
                ...(error.errors ? { errors: error.errors } : {}),
            },
            { status: error.status }
        );
    }

    // Error dari PostgreSQL
    if (error?.code === '23505' || error?.code === '23503') {
        const message =
            CONSTRAINT_MESSAGES[error.constraint] ||
            (error.code === '23505'
                ? 'Data duplikat.'
                : 'Data masih berelasi dengan data lain.');
        return NextResponse.json({ success: false, message }, { status: 409 });
    }
    if (error?.code === '23514' || error?.code === '22001' || error?.code === '22003') {
        return NextResponse.json(
            { success: false, message: 'Data yang dikirim melanggar aturan basis data.' },
            { status: 422 }
        );
    }

    console.error(error);
    return NextResponse.json(
        { success: false, message: 'Terjadi kesalahan pada server.' },
        { status: 500 }
    );
}

// Pembungkus route handler: semua error diubah menjadi respons JSON yang rapi.
export function route(handler) {
    return async (request, context) => {
        try {
            return await handler(request, context);
        } catch (error) {
            return errorResponse(error);
        }
    };
}

// Membaca body JSON. Dengan optional=true, body kosong dianggap {}.
export async function readJson(request, { optional = false } = {}) {
    let text;
    try {
        text = await request.text();
    } catch {
        throw new ApiError(400, 'Body permintaan tidak dapat dibaca.');
    }
    if (!text || text.trim() === '') {
        if (optional) return {};
        throw new ApiError(400, 'Body permintaan wajib diisi dengan JSON.');
    }
    let body;
    try {
        body = JSON.parse(text);
    } catch {
        throw new ApiError(400, 'Body harus berupa JSON yang valid.');
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
        throw new ApiError(400, 'Body harus berupa objek JSON.');
    }
    return body;
}

// Mengambil parameter ID dari URL dinamis, misalnya /api/guests/[id].
export async function getIdParam(context, name = 'id') {
    const params = await context.params;
    const raw = params[name];
    const id = Number(raw);
    if (!/^\d+$/.test(String(raw)) || !Number.isSafeInteger(id) || id <= 0) {
        throw new ApiError(400, 'ID tidak valid.');
    }
    return id;
}

export function parsePagination(searchParams) {
    let page = parseInt(searchParams.get('page') ?? '1', 10);
    let limit = parseInt(searchParams.get('limit') ?? '10', 10);
    if (!Number.isInteger(page) || page < 1) page = 1;
    if (!Number.isInteger(limit) || limit < 1) limit = 10;
    if (limit > 100) limit = 100;
    return { page, limit, offset: (page - 1) * limit };
}

export function paginationMeta({ page, limit }, total) {
    return { page, limit, total, total_pages: Math.max(1, Math.ceil(total / limit)) };
}
