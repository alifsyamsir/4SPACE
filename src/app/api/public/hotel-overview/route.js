import { ok, route } from '@/lib/http';
import { getPublicHotelOverview } from '@/lib/services/publicHotel';

export const dynamic = 'force-dynamic';

/**
 * Endpoint publik (tanpa login / mode guest) untuk informasi hotel,
 * daftar tipe kamar, kamar tersedia, dan tamu aktif secara realtime.
 */
export const GET = route(async (request) => {
    const data = await getPublicHotelOverview(request.nextUrl.searchParams);
    return ok(data);
});
