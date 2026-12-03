import { ok, getIdParam, readJson, route } from '@/lib/http';
import { ADMIN_ONLY, requireAuth } from '@/lib/auth';
import { deleteRoomType, getRoomType, updateRoomType } from '@/lib/services/roomTypes';

export const GET = route(async (request, context) => {
    await requireAuth(request);
    const id = await getIdParam(context);
    return ok(await getRoomType(id));
});

export const PUT = route(async (request, context) => {
    await requireAuth(request, ADMIN_ONLY);
    const id = await getIdParam(context);
    const body = await readJson(request);
    return ok(await updateRoomType(id, body), 'Tipe kamar berhasil diperbarui.');
});

export const DELETE = route(async (request, context) => {
    await requireAuth(request, ADMIN_ONLY);
    const id = await getIdParam(context);
    await deleteRoomType(id);
    return ok(null, 'Tipe kamar berhasil dihapus.');
});
