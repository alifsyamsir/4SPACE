import { ok, getIdParam, route } from '@/lib/http';
import { TAMU_ONLY, requireAuth } from '@/lib/auth';
import { requestCheckOut } from '@/lib/services/reservations';

// Tamu mengirim konfirmasi check-out kepada resepsionis
export const POST = route(async (request, context) => {
    const user = await requireAuth(request, TAMU_ONLY);
    const id = await getIdParam(context);
    return ok(
        await requestCheckOut(id, user),
        'Konfirmasi check-out berhasil dikirim dan menunggu validasi resepsionis.'
    );
});
