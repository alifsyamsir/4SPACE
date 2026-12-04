import { ok, getIdParam, route } from '@/lib/http';
import { TAMU_ONLY, requireAuth } from '@/lib/auth';
import { requestCheckIn } from '@/lib/services/reservations';

// Tamu mengirim konfirmasi check-in kepada resepsionis
export const POST = route(async (request, context) => {
    const user = await requireAuth(request, TAMU_ONLY);
    const id = await getIdParam(context);
    return ok(
        await requestCheckIn(id, user),
        'Konfirmasi check-in berhasil dikirim dan menunggu validasi resepsionis.'
    );
});
