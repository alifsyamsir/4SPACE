import { ok, route } from '@/lib/http';
import { sessionCookieOptions } from '@/lib/auth';
import { COOKIE_NAME } from '@/lib/token';

// FR-02: logout (menghapus cookie sesi)
export const POST = route(async () => {
    const response = ok(null, 'Logout berhasil.');
    response.cookies.set(COOKIE_NAME, '', sessionCookieOptions(0));
    return response;
});
