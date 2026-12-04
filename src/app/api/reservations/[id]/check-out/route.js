import { ok, getIdParam, readJson, route } from '@/lib/http';
import { STAFF_ROLES, requireAuth } from '@/lib/auth';
import { checkOut } from '@/lib/services/reservations';

// FR-14: validasi / proses check-out oleh resepsionis atau admin
export const POST = route(async (request, context) => {
    await requireAuth(request, STAFF_ROLES);
    const id = await getIdParam(context);
    const body = await readJson(request, { optional: true });
    const message =
        body?.action === 'reject'
            ? 'Permintaan check-out tamu ditolak.'
            : 'Check-out berhasil divalidasi.';
    return ok(await checkOut(id, body), message);
});
