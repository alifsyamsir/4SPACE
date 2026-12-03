import { ok, created, readJson, route } from '@/lib/http';
import { requireAuth } from '@/lib/auth';
import { createReservation, listReservations } from '@/lib/services/reservations';

// FR-10: daftar, pencarian, dan filter reservasi
export const GET = route(async (request) => {
    await requireAuth(request);
    const { rows, meta } = await listReservations(request.nextUrl.searchParams);
    return ok(rows, undefined, meta);
});

// FR-09: buat reservasi (single atau multi-kamar)
export const POST = route(async (request) => {
    const user = await requireAuth(request);
    const body = await readJson(request);
    return created(await createReservation(user, body), 'Reservasi berhasil dibuat.');
});
