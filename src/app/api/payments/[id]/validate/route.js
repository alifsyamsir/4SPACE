import { ok, getIdParam, readJson, route } from '@/lib/http';
import { STAFF_ROLES, requireAuth } from '@/lib/auth';
import { validatePayment } from '@/lib/services/payments';

// Validasi pembayaran tamu oleh Resepsionis / Admin ('approve' | 'reject')
export const POST = route(async (request, context) => {
    const user = await requireAuth(request, STAFF_ROLES);
    const id = await getIdParam(context);
    const body = await readJson(request);
    const data = await validatePayment(id, user, body);
    const message =
        body.action === 'approve'
            ? 'Pembayaran berhasil divalidasi.'
            : 'Pembayaran ditolak.';
    return ok(data, message);
});
