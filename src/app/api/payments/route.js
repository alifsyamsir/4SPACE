import { ok, created, readJson, route } from '@/lib/http';
import { requireAuth } from '@/lib/auth';
import { createPayment, listPayments } from '@/lib/services/payments';

// FR-17: riwayat pembayaran dan refund (dibatasi milik tamu sendiri jika role = 'tamu')
export const GET = route(async (request) => {
    const user = await requireAuth(request);
    const { rows, meta } = await listPayments(request.nextUrl.searchParams, user);
    return ok(rows, undefined, meta);
});

// FR-16: catat pembayaran masuk (tamu -> 'menunggu' validasi; petugas -> 'tervalidasi')
export const POST = route(async (request) => {
    const user = await requireAuth(request);
    const body = await readJson(request);
    const data = await createPayment(user, body);
    const message =
        user.role === 'tamu'
            ? 'Pembayaran berhasil dikirim dan menunggu validasi resepsionis.'
            : 'Pembayaran berhasil dicatat.';
    return created(data, message);
});
