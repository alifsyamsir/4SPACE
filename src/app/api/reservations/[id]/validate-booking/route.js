import { ok, getIdParam, readJson, route } from '@/lib/http';
import { STAFF_ROLES, requireAuth } from '@/lib/auth';
import { validateBooking } from '@/lib/services/reservations';

// Validasi booking tamu oleh Resepsionis / Admin ('approve' | 'reject')
export const POST = route(async (request, context) => {
    const user = await requireAuth(request, STAFF_ROLES);
    const id = await getIdParam(context);
    const body = await readJson(request);
    const data = await validateBooking(id, user, body);
    const message =
        body.action === 'approve'
            ? 'Booking kamar disetujui.'
            : 'Booking kamar ditolak dan dibatalkan.';
    return ok(data, message);
});
