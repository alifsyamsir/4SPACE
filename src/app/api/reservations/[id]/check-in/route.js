import { ok, getIdParam, readJson, route } from '@/lib/http';
import { STAFF_ROLES, requireAuth } from '@/lib/auth';
import { checkIn } from '@/lib/services/reservations';

// FR-13: validasi / proses check-in oleh resepsionis atau admin
export const POST = route(async (request, context) => {
    await requireAuth(request, STAFF_ROLES);
    const id = await getIdParam(context);
    const body = await readJson(request, { optional: true });
    const message =
        body?.action === 'reject'
            ? 'Permintaan check-in tamu ditolak.'
            : 'Check-in berhasil divalidasi.';
    return ok(await checkIn(id, body), message);
});
