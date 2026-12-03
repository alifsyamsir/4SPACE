import { ok, route } from '@/lib/http';
import { requireAuth } from '@/lib/auth';
import { findAvailableRooms } from '@/lib/services/availability';

// FR-08: cek ketersediaan kamar berdasarkan rentang tanggal
export const GET = route(async (request) => {
    await requireAuth(request);
    return ok(await findAvailableRooms(request.nextUrl.searchParams));
});
