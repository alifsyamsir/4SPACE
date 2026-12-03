import { ok, created, readJson, route } from '@/lib/http';
import { requireAuth } from '@/lib/auth';
import { createPayment, listPayments } from '@/lib/services/payments';

// FR-17: riwayat pembayaran dan refund
export const GET = route(async (request) => {
    await requireAuth(request);
    const { rows, meta } = await listPayments(request.nextUrl.searchParams);
    return ok(rows, undefined, meta);
});

// FR-16: catat pembayaran masuk
export const POST = route(async (request) => {
    const user = await requireAuth(request);
    const body = await readJson(request);
    return created(await createPayment(user, body), 'Pembayaran berhasil dicatat.');
});
