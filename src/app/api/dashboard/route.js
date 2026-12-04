import { ok, route } from '@/lib/http';
import { STAFF_ROLES, requireAuth } from '@/lib/auth';
import { getDashboard } from '@/lib/services/reports';

// FR-18: dashboard operasional (khusus Admin & Resepsionis)
export const GET = route(async (request) => {
    const user = await requireAuth(request, STAFF_ROLES);
    return ok(await getDashboard(user));
});
