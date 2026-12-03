import { ok, created, readJson, route } from '@/lib/http';
import { ADMIN_ONLY, requireAuth } from '@/lib/auth';
import { createRoom, listRooms } from '@/lib/services/rooms';

// FR-06: daftar kamar (Admin & Resepsionis)
export const GET = route(async (request) => {
    await requireAuth(request);
    return ok(await listRooms(request.nextUrl.searchParams));
});

// FR-06: tambah kamar (Admin)
export const POST = route(async (request) => {
    await requireAuth(request, ADMIN_ONLY);
    const body = await readJson(request);
    return created(await createRoom(body), 'Kamar berhasil ditambahkan.');
});
