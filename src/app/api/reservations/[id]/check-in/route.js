import { ok, getIdParam, route } from '@/lib/http';
import { requireAuth } from '@/lib/auth';
import { checkIn } from '@/lib/services/reservations';

// FR-13: proses check-in
export const POST = route(async (request, context) => {
    await requireAuth(request);
    const id = await getIdParam(context);
    return ok(await checkIn(id), 'Check-in berhasil.');
});
