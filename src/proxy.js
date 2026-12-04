import { NextResponse } from 'next/server';
import { COOKIE_NAME, verifySession } from '@/lib/token';

// Jalur API yang boleh diakses tanpa login.
const PUBLIC_API_PATHS = ['/api/auth/login', '/api/auth/logout', '/api/public/hotel-overview'];

// Jalur API khusus Admin (route handler tetap memeriksa ulang peran).
const ADMIN_API_PREFIXES = ['/api/users', '/api/reports'];

// Jalur halaman terproteksi dan khusus Admin.
const PROTECTED_PAGE_PREFIXES = [
    '/dashboard',
    '/ketersediaan',
    '/reservasi',
    '/pembayaran',
    '/tamu',
    '/kamar',
    '/tipe-kamar',
    '/laporan',
    '/pengguna',
];
const ADMIN_PAGE_PREFIXES = ['/laporan', '/pengguna'];

function matchesPrefix(pathname, prefixes) {
    return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function denyApi(status, message) {
    return NextResponse.json({ success: false, message }, { status });
}

// Next.js 16 memakai nama "proxy". Pada Next.js 15 ke bawah: ubah nama file menjadi
// middleware.js dan nama fungsi menjadi "middleware".
export async function proxy(request) {
    const { pathname } = request.nextUrl;
    const isApi = pathname.startsWith('/api/');

    if (isApi) {
        if (PUBLIC_API_PATHS.includes(pathname)) return NextResponse.next();

        const payload = await verifySession(request.cookies.get(COOKIE_NAME)?.value);
        if (!payload) return denyApi(401, 'Sesi tidak valid. Silakan login kembali.');

        if (matchesPrefix(pathname, ADMIN_API_PREFIXES) && payload.role !== 'admin') {
            return denyApi(403, 'Anda tidak memiliki akses ke sumber daya ini.');
        }
        return NextResponse.next();
    }

    if (matchesPrefix(pathname, PROTECTED_PAGE_PREFIXES)) {
        const payload = await verifySession(request.cookies.get(COOKIE_NAME)?.value);
        if (!payload) {
            const loginUrl = new URL('/login', request.url);
            loginUrl.searchParams.set('redirect', pathname);
            return NextResponse.redirect(loginUrl);
        }

        if (matchesPrefix(pathname, ADMIN_PAGE_PREFIXES) && payload.role !== 'admin') {
            const dashboardUrl = new URL('/dashboard', request.url);
            dashboardUrl.searchParams.set('error', 'forbidden');
            return NextResponse.redirect(dashboardUrl);
        }
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        '/api/:path*',
        '/dashboard/:path*',
        '/ketersediaan/:path*',
        '/reservasi/:path*',
        '/pembayaran/:path*',
        '/tamu/:path*',
        '/kamar/:path*',
        '/tipe-kamar/:path*',
        '/laporan/:path*',
        '/pengguna/:path*',
    ],
};
