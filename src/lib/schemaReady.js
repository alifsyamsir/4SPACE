const TAMU_PASSWORD_HASH = '$2b$10$BxtPiZchR1VRsPtPKkFrTOavjMuHNuXUJW0dQmy2dMzTBk6DE94.y';

const DUMMY_TAMU_ACCOUNTS = [
    ['yuyu', 'yuyu gafar', '9901010101900001'],
    ['nita', 'Nita H.', '9901010202920002'],
    ['zahwa', 'Zahwa dwi putri', '9901010303880003'],
    ['nurhayu', 'Nurhayu Fiantika', '9901010404950004'],
    ['anita', 'Anita Aminarti', '9901010505910005'],
    ['alim', 'Alim Naufal', '9901010606930006'],
    ['alif', 'Alif Syamsir', '9901010707890007'],
    ['rayyan', 'Rayyan Izdihar', '9901010808960008'],
];

const globalForSchema = globalThis;

async function runSchemaMigration(pool) {
    const client = await pool.connect();
    try {
        // 1. Perluas role users agar mendukung 'tamu'
        await client.query(`
            ALTER TABLE users DROP CONSTRAINT IF EXISTS ck_users_role;
            ALTER TABLE users ADD CONSTRAINT ck_users_role CHECK (role IN ('admin', 'resepsionis', 'tamu'));
        `);

        // 2. Hubungkan guests ke users (user_id)
        await client.query(`
            ALTER TABLE guests ADD COLUMN IF NOT EXISTS user_id BIGINT NULL;
        `);
        await client.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'fk_guests_user'
                ) THEN
                    ALTER TABLE guests
                        ADD CONSTRAINT fk_guests_user FOREIGN KEY (user_id)
                        REFERENCES users (id) ON DELETE SET NULL ON UPDATE RESTRICT;
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'uq_guests_user_id'
                ) THEN
                    ALTER TABLE guests ADD CONSTRAINT uq_guests_user_id UNIQUE (user_id);
                END IF;
            END $$;
        `);

        // 3. Kolom validasi booking & konfirmasi check-in/check-out di reservations
        await client.query(`
            ALTER TABLE reservations
                ADD COLUMN IF NOT EXISTS booking_validation_status VARCHAR(20) NOT NULL DEFAULT 'disetujui',
                ADD COLUMN IF NOT EXISTS booking_validated_by BIGINT NULL,
                ADD COLUMN IF NOT EXISTS booking_validated_at TIMESTAMPTZ NULL,
                ADD COLUMN IF NOT EXISTS booking_validation_note TEXT NULL,
                ADD COLUMN IF NOT EXISTS checkin_request_status VARCHAR(20) NOT NULL DEFAULT 'belum_konfirmasi',
                ADD COLUMN IF NOT EXISTS checkin_requested_at TIMESTAMPTZ NULL,
                ADD COLUMN IF NOT EXISTS checkout_request_status VARCHAR(20) NOT NULL DEFAULT 'belum_konfirmasi',
                ADD COLUMN IF NOT EXISTS checkout_requested_at TIMESTAMPTZ NULL;
        `);
        await client.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'fk_reservations_booking_validated_by'
                ) THEN
                    ALTER TABLE reservations
                        ADD CONSTRAINT fk_reservations_booking_validated_by FOREIGN KEY (booking_validated_by)
                        REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT;
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'ck_reservations_booking_validation_status'
                ) THEN
                    ALTER TABLE reservations
                        ADD CONSTRAINT ck_reservations_booking_validation_status
                        CHECK (booking_validation_status IN ('menunggu', 'disetujui', 'ditolak'));
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'ck_reservations_checkin_request_status'
                ) THEN
                    ALTER TABLE reservations
                        ADD CONSTRAINT ck_reservations_checkin_request_status
                        CHECK (checkin_request_status IN ('belum_konfirmasi', 'menunggu_validasi', 'disetujui', 'ditolak'));
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'ck_reservations_checkout_request_status'
                ) THEN
                    ALTER TABLE reservations
                        ADD CONSTRAINT ck_reservations_checkout_request_status
                        CHECK (checkout_request_status IN ('belum_konfirmasi', 'menunggu_validasi', 'disetujui', 'ditolak'));
                END IF;
            END $$;
        `);

        // 4. Kolom validasi pembayaran di payments
        await client.query(`
            ALTER TABLE payments
                ADD COLUMN IF NOT EXISTS validation_status VARCHAR(20) NOT NULL DEFAULT 'tervalidasi',
                ADD COLUMN IF NOT EXISTS validated_by BIGINT NULL,
                ADD COLUMN IF NOT EXISTS validated_at TIMESTAMPTZ NULL,
                ADD COLUMN IF NOT EXISTS validation_note TEXT NULL;
        `);
        await client.query(`
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'fk_payments_validated_by'
                ) THEN
                    ALTER TABLE payments
                        ADD CONSTRAINT fk_payments_validated_by FOREIGN KEY (validated_by)
                        REFERENCES users (id) ON DELETE RESTRICT ON UPDATE RESTRICT;
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM pg_constraint WHERE conname = 'ck_payments_validation_status'
                ) THEN
                    ALTER TABLE payments
                        ADD CONSTRAINT ck_payments_validation_status
                        CHECK (validation_status IN ('menunggu', 'tervalidasi', 'ditolak'));
                END IF;
            END $$;
        `);

        // 5. Perbarui view reservation_payment_summaries agar hanya menghitung pembayaran tervalidasi
        await client.query(`
            DROP VIEW IF EXISTS reservation_payment_summaries;
            CREATE VIEW reservation_payment_summaries AS
            WITH payment_totals AS (
                SELECT
                    r.id AS reservation_id,
                    r.total_amount,
                    COALESCE(
                        SUM(p.amount) FILTER (WHERE p.transaction_type = 'pembayaran' AND p.validation_status = 'tervalidasi'),
                        0
                    )::NUMERIC(12,0) AS total_paid,
                    COALESCE(
                        SUM(p.amount) FILTER (WHERE p.transaction_type = 'pembayaran' AND p.validation_status = 'menunggu'),
                        0
                    )::NUMERIC(12,0) AS pending_payment_amount,
                    COALESCE(
                        SUM(p.amount) FILTER (WHERE p.transaction_type = 'refund'),
                        0
                    )::NUMERIC(12,0) AS total_refunded
                FROM reservations r
                LEFT JOIN payments p
                    ON p.reservation_id = r.id
                GROUP BY r.id, r.total_amount
            )
            SELECT
                reservation_id,
                total_amount,
                total_paid,
                pending_payment_amount,
                total_refunded,
                (total_paid - total_refunded)::NUMERIC(12,0) AS net_paid,
                (total_amount - (total_paid - total_refunded))::NUMERIC(12,0) AS remaining_balance,
                CASE
                    WHEN (total_paid - total_refunded) <= 0 THEN 'belum_bayar'
                    WHEN (total_paid - total_refunded) < total_amount THEN 'dp'
                    ELSE 'lunas'
                END::VARCHAR(20) AS payment_status
            FROM payment_totals;
        `);

        // 6. Sinkronkan 8 akun dummy role 'tamu' (password: Tamu123!) ke data guests yang ada
        for (const [username, fullName, identityNumber] of DUMMY_TAMU_ACCOUNTS) {
            await client.query(
                `INSERT INTO users (full_name, username, password_hash, role, is_active)
                 VALUES ($1, $2, $3, 'tamu', TRUE)
                 ON CONFLICT (username) DO NOTHING`,
                [fullName, username, TAMU_PASSWORD_HASH]
            );
            await client.query(
                `UPDATE guests g
                 SET user_id = u.id
                 FROM users u
                 WHERE u.username = $1
                   AND g.identity_number = $2
                   AND g.user_id IS NULL`,
                [username, identityNumber]
            );
        }
    } finally {
        client.release();
    }
}

export function ensureSchemaReady(pool) {
    if (!globalForSchema.__4spaceSchemaReadyPromise) {
        globalForSchema.__4spaceSchemaReadyPromise = runSchemaMigration(pool).catch((err) => {
            globalForSchema.__4spaceSchemaReadyPromise = null;
            throw err;
        });
    }
    return globalForSchema.__4spaceSchemaReadyPromise;
}
