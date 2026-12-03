import { ok, getIdParam, route } from '@/lib/http';
import { requireAuth } from '@/lib/auth';
import { checkOut } from '@/lib/services/reservations';

// FR-14: proses check-out
export const POST = route(async (request, context) => {
    await requireAuth(request);
    const id = await getIdParam(context);
    return ok(await checkOut(id), 'Check-out berhasil.');
});
