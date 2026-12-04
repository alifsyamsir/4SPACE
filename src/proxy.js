import { NextResponse } from 'next/server';
import { COOKIE_NAME, verifySession } from '@/lib/token';

// Jalur API yang boleh diakses tanpa login.
const PUBLIC_API_PATHS = [
    '/api/auth/login',
    '/api/auth/logout',
    '/api/auth/register',
    '/api/public/hotel-overview',
];

// Jalur API khusus Admin (route handler tetap memeriksa ulang peran).
const ADMIN_API_PREFIXES = ['/api/users', '/api/reports'];

// Jalur API khusus staf operasional (Admin & Resepsionis).
const STAFF_API_PREFIXES = ['/api/dashboard', '/api/guests'];

// Jalur halaman terproteksi per peran.
const STAFF_PAGE_PREFIXES = [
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
const TAMU_PAGE_PREFIXES = ['/portal-tamu'];
const PROTECTED_PAGE_PREFIXES = [...STAFF_PAGE_PREFIXES, ...TAMU_PAGE_PREFIXES];

function matchesPrefix(pathname, prefixes) {
    return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function denyApi(status, message) {
    return NextResponse.json({ success: false, message }, { status });
}

// Next.js 16 memakai nama "proxy".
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

        if (
            matchesPrefix(pathname, STAFF_API_PREFIXES) &&
            !['admin', 'resepsionis'].includes(payload.role)
        ) {
            return denyApi(403, 'Akses khusus petugas operasional.');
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

        if (payload.role === 'tamu' && matchesPrefix(pathname, STAFF_PAGE_PREFIXES)) {
            return NextResponse.redirect(new URL('/portal-tamu', request.url));
        }

        if (payload.role !== 'tamu' && matchesPrefix(pathname, TAMU_PAGE_PREFIXES)) {
            return NextResponse.redirect(new URL('/dashboard', request.url));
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
        '/portal-tamu/:path*',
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
