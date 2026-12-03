import { ok, route } from '@/lib/http';
import { requireAuth } from '@/lib/auth';

// Data pengguna yang sedang login
export const GET = route(async (request) => {
    const user = await requireAuth(request);
    return ok(user);
});
