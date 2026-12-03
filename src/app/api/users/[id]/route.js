import { ok, getIdParam, readJson, route } from '@/lib/http';
import { ADMIN_ONLY, requireAuth } from '@/lib/auth';
import { getUser, updateUser } from '@/lib/services/users';

export const GET = route(async (request, context) => {
    await requireAuth(request, ADMIN_ONLY);
    const id = await getIdParam(context);
    return ok(await getUser(id));
});

// FR-04: ubah nama/peran/password/status. Penonaktifan dilakukan lewat is_active=false.
export const PUT = route(async (request, context) => {
    const admin = await requireAuth(request, ADMIN_ONLY);
    const id = await getIdParam(context);
    const body = await readJson(request);
    const user = await updateUser(id, body, admin);
    return ok(user, 'Pengguna berhasil diperbarui.');
});
