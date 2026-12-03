import { ok, getIdParam, readJson, route } from '@/lib/http';
import { ADMIN_ONLY, requireAuth } from '@/lib/auth';
import { deleteRoom, getRoom, updateRoom } from '@/lib/services/rooms';

export const GET = route(async (request, context) => {
    await requireAuth(request);
    const id = await getIdParam(context);
    return ok(await getRoom(id));
});

export const PUT = route(async (request, context) => {
    await requireAuth(request, ADMIN_ONLY);
    const id = await getIdParam(context);
    const body = await readJson(request);
    return ok(await updateRoom(id, body), 'Kamar berhasil diperbarui.');
});

export const DELETE = route(async (request, context) => {
    await requireAuth(request, ADMIN_ONLY);
    const id = await getIdParam(context);
    await deleteRoom(id);
    return ok(null, 'Kamar berhasil dihapus.');
});
