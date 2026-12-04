import { ok, created, readJson, route } from '@/lib/http';
import { STAFF_ROLES, requireAuth } from '@/lib/auth';
import { createGuest, listGuests } from '@/lib/services/guests';

// FR-07: daftar & pencarian tamu
export const GET = route(async (request) => {
    await requireAuth(request, STAFF_ROLES);
    const { rows, meta } = await listGuests(request.nextUrl.searchParams);
    return ok(rows, undefined, meta);
});

// FR-07: tambah tamu
export const POST = route(async (request) => {
    await requireAuth(request, STAFF_ROLES);
    const body = await readJson(request);
    return created(await createGuest(body), 'Tamu berhasil ditambahkan.');
});
