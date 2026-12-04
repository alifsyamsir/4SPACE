import { ok, created, readJson, route } from '@/lib/http';
import { requireAuth } from '@/lib/auth';
import { createReservation, listReservations } from '@/lib/services/reservations';

// FR-10: daftar, pencarian, dan filter reservasi (dibatasi per tamu jika role = 'tamu')
export const GET = route(async (request) => {
    const user = await requireAuth(request);
    const { rows, meta } = await listReservations(request.nextUrl.searchParams, user);
    return ok(rows, undefined, meta);
});

// FR-09: buat reservasi (petugas -> langsung disetujui; tamu -> menunggu validasi resepsionis)
export const POST = route(async (request) => {
    const user = await requireAuth(request);
    const body = await readJson(request);
    const data = await createReservation(user, body);
    const message =
        user.role === 'tamu'
            ? 'Booking kamar berhasil diajukan dan menunggu validasi resepsionis.'
            : 'Reservasi berhasil dibuat.';
    return created(data, message);
});
