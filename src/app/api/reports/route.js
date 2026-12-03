import { ok, route } from '@/lib/http';
import { ADMIN_ONLY, requireAuth } from '@/lib/auth';
import { getReport } from '@/lib/services/reports';

// FR-19: laporan hunian dan pendapatan (Admin)
export const GET = route(async (request) => {
    await requireAuth(request, ADMIN_ONLY);
    return ok(await getReport(request.nextUrl.searchParams));
});
