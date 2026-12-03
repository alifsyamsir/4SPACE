import { SignJWT, jwtVerify } from 'jose';

export const COOKIE_NAME = 'session';
export const SESSION_SECONDS = 60 * 60 * 8; // 8 jam

function getSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET belum diatur di environment variable.');
    }
    return new TextEncoder().encode(secret);
}

export async function signSession(user) {
    return new SignJWT({ role: user.role, username: user.username })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(String(user.id))
        .setIssuedAt()
        .setExpirationTime(`${SESSION_SECONDS}s`)
        .sign(getSecret());
}

// Mengembalikan payload jika token valid, null jika tidak.
export async function verifySession(token) {
    if (!token) return null;
    const secret = getSecret();
    try {
        const { payload } = await jwtVerify(token, secret);
        return payload;
    } catch {
        return null;
    }
}
