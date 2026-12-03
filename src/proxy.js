import { NextResponse } from 'next/server';
import { COOKIE_NAME, verifySession } from '@/lib/token';

// Jalur API yang boleh diakses tanpa login.
const PUBLIC_PATHS = ['/api/auth/login', '/api/auth/logout'];

// Jalur API khusus Admin (route handler tetap memeriksa ulang peran).
const ADMIN_PREFIXES = ['/api/users', '/api/reports'];

function deny(status, message) {
    return NextResponse.json({ success: false, message }, { status });
}

// Next.js 16 memakai nama "proxy". Pada Next.js 15 ke bawah: ubah nama file menjadi
// middleware.js dan nama fungsi menjadi "middleware".
export async function proxy(request) {
    const { pathname } = request.nextUrl;
    if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();

    const payload = await verifySession(request.cookies.get(COOKIE_NAME)?.value);
    if (!payload) return deny(401, 'Sesi tidak valid. Silakan login kembali.');

    const adminOnly = ADMIN_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
    if (adminOnly && payload.role !== 'admin') {
        return deny(403, 'Anda tidak memiliki akses ke sumber daya ini.');
    }
    return NextResponse.next();
}

export const config = {
    matcher: ['/api/:path*'],
};
