import pg from 'pg';
import { ensureSchemaReady } from './schemaReady.js';

const { Pool, types } = pg;

// BIGINT (termasuk hasil COUNT) -> Number, NUMERIC (rupiah) -> Number,
// DATE -> string 'YYYY-MM-DD' agar tidak bergeser karena zona waktu.
types.setTypeParser(20, (value) => parseInt(value, 10));
types.setTypeParser(1700, (value) => Number(value));
types.setTypeParser(1082, (value) => value);

// Satu pool dipakai ulang (aman terhadap hot reload saat development).
const globalForPg = globalThis;

export const pool =
    globalForPg.__4spacePool ??
    new Pool({ connectionString: process.env.DATABASE_URL });

if (process.env.NODE_ENV !== 'production') {
    globalForPg.__4spacePool = pool;
}

export async function query(text, params) {
    await ensureSchemaReady(pool);
    return pool.query(text, params);
}

// Menjalankan fn(client) di dalam satu transaksi: COMMIT jika sukses, ROLLBACK jika error.
export async function withTransaction(fn) {
    await ensureSchemaReady(pool);
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await fn(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        try {
            await client.query('ROLLBACK');
        } catch {
            // abaikan kegagalan rollback, error asli yang dilempar
        }
        throw error;
    } finally {
        client.release();
    }
}
