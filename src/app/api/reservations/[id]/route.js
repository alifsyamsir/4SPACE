import { ok, getIdParam, readJson, route } from '@/lib/http';
import { ADMIN_ONLY, requireAuth } from '@/lib/auth';
import {
    deleteReservation,
    getReservationDetail,
    updateReservation,
} from '@/lib/services/reservations';

// FR-10: detail reservasi (tamu hanya bisa melihat miliknya sendiri)
export const GET = route(async (request, context) => {
    const user = await requireAuth(request);
    const id = await getIdParam(context);
    return ok(await getReservationDetail(id, undefined, user));
});

// FR-11: ubah reservasi (hanya status 'dipesan')
export const PUT = route(async (request, context) => {
    const user = await requireAuth(request);
    const id = await getIdParam(context);
    const body = await readJson(request);
    return ok(await updateReservation(id, user, body), 'Reservasi berhasil diperbarui.');
});

// FR-12: hapus fisik (Admin)
export const DELETE = route(async (request, context) => {
    await requireAuth(request, ADMIN_ONLY);
    const id = await getIdParam(context);
    await deleteReservation(id);
    return ok(null, 'Reservasi berhasil dihapus.');
});
