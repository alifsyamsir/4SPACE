import { ok, getIdParam, readJson, route } from '@/lib/http';
import { STAFF_ROLES, requireAuth } from '@/lib/auth';
import { deleteGuest, getGuest, updateGuest } from '@/lib/services/guests';

// Profil tamu beserta riwayat reservasi
export const GET = route(async (request, context) => {
    await requireAuth(request, STAFF_ROLES);
    const id = await getIdParam(context);
    return ok(await getGuest(id));
});

export const PUT = route(async (request, context) => {
    await requireAuth(request, STAFF_ROLES);
    const id = await getIdParam(context);
    const body = await readJson(request);
    return ok(await updateGuest(id, body), 'Data tamu berhasil diperbarui.');
});

export const DELETE = route(async (request, context) => {
    await requireAuth(request, STAFF_ROLES);
    const id = await getIdParam(context);
    await deleteGuest(id);
    return ok(null, 'Tamu berhasil dihapus.');
});
