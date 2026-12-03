import { ok, route } from '@/lib/http';
import { requireAuth } from '@/lib/auth';
import { getDashboard } from '@/lib/services/reports';

// FR-18: dashboard operasional (angka pendapatan hanya untuk Admin)
export const GET = route(async (request) => {
    const user = await requireAuth(request);
    return ok(await getDashboard(user));
});
