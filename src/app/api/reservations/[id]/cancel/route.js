import { ok, getIdParam, readJson, route } from '@/lib/http';
import { requireAuth } from '@/lib/auth';
import { cancelReservation } from '@/lib/services/reservations';

// FR-15: batalkan reservasi (refund otomatis jika sudah ada pembayaran)
export const POST = route(async (request, context) => {
    const user = await requireAuth(request);
    const id = await getIdParam(context);
    const body = await readJson(request, { optional: true });
    return ok(await cancelReservation(id, user, body), 'Reservasi berhasil dibatalkan.');
});
