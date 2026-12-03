import { ok, created, readJson, route } from '@/lib/http';
import { ADMIN_ONLY, requireAuth } from '@/lib/auth';
import { createRoomType, listRoomTypes } from '@/lib/services/roomTypes';

// FR-05: daftar tipe kamar (Admin & Resepsionis)
export const GET = route(async (request) => {
    await requireAuth(request);
    return ok(await listRoomTypes());
});

// FR-05: tambah tipe kamar (Admin)
export const POST = route(async (request) => {
    await requireAuth(request, ADMIN_ONLY);
    const body = await readJson(request);
    return created(await createRoomType(body), 'Tipe kamar berhasil ditambahkan.');
});
