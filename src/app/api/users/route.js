import { ok, created, readJson, route } from '@/lib/http';
import { ADMIN_ONLY, requireAuth } from '@/lib/auth';
import { createUser, listUsers } from '@/lib/services/users';

// FR-03: daftar pengguna (Admin)
export const GET = route(async (request) => {
    await requireAuth(request, ADMIN_ONLY);
    const rows = await listUsers(request.nextUrl.searchParams);
    return ok(rows);
});

// FR-04: tambah pengguna (Admin)
export const POST = route(async (request) => {
    await requireAuth(request, ADMIN_ONLY);
    const body = await readJson(request);
    const user = await createUser(body);
    return created(user, 'Pengguna berhasil ditambahkan.');
});
