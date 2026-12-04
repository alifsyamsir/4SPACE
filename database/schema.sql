-- =============================================================================
-- 4SPACE: Sistem Reservasi Hotel & Homestay
-- PostgreSQL Database Schema (DDL)
-- Acuan: docs/PRD.md (v2.0 Final), docs/DATABASE_DESIGN.md, docs/ERD.md
-- =============================================================================
-- Catatan arsitektur:
-- - Aturan lintas tabel/temporal (anti-overlap BR-04/BR-16, kapasitas multi-kamar
--   BR-06, kamar perawatan BR-03, batas sisa tagihan BR-11, check-in >= hari ini
--   BR-20, transisi status & syarat bayar BR-15/BR-19) ditegakkan di backend
--   dalam transaksi database (dengan SELECT ... FOR UPDATE ORDER BY id pada rooms).
-- - Kolom updated_at pada tabel yang memilikinya diperbarui oleh backend saat UPDATE.
-- - Autentikasi menggunakan stateless signed HTTP-only cookie tanpa tabel sessions.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. TABEL MASTER
-- -----------------------------------------------------------------------------

CREATE TABLE users (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    full_name VARCHAR(100) NOT NULL,
    username VARCHAR(50) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'resepsionis',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_users PRIMARY KEY (id),
    CONSTRAINT uq_users_username UNIQUE (username),
    CONSTRAINT ck_users_role CHECK (role IN ('admin', 'resepsionis', 'tamu')),
    CONSTRAINT ck_users_username_not_blank CHECK (LENGTH(TRIM(username)) > 0)
);

CREATE TABLE guests (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    user_id BIGINT NULL,
    full_name VARCHAR(120) NOT NULL,
    identity_number VARCHAR(50) NOT NULL,
    phone VARCHAR(25) NOT NULL,
    email VARCHAR(120) NULL,
    address TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_guests PRIMARY KEY (id),
    CONSTRAINT fk_guests_user FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE SET NULL
        ON UPDATE RESTRICT,
    CONSTRAINT uq_guests_user_id UNIQUE (user_id),
    CONSTRAINT uq_guests_identity_number UNIQUE (identity_number),
    CONSTRAINT ck_guests_required_not_blank CHECK (
        LENGTH(TRIM(full_name)) > 0
        AND LENGTH(TRIM(identity_number)) > 0
        AND LENGTH(TRIM(phone)) > 0
    )
);

CREATE TABLE room_types (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    name VARCHAR(80) NOT NULL,
    description TEXT NULL,
    capacity SMALLINT NOT NULL,
    price_per_night NUMERIC(12,0) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_room_types PRIMARY KEY (id),
    CONSTRAINT uq_room_types_name UNIQUE (name),
    CONSTRAINT ck_room_types_capacity CHECK (capacity > 0),
    CONSTRAINT ck_room_types_price CHECK (price_per_night > 0)
);

CREATE TABLE rooms (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    room_type_id BIGINT NOT NULL,
    room_number VARCHAR(20) NOT NULL,
    floor SMALLINT NOT NULL DEFAULT 1,
    status VARCHAR(20) NOT NULL DEFAULT 'tersedia',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_rooms PRIMARY KEY (id),
    CONSTRAINT fk_rooms_room_type FOREIGN KEY (room_type_id)
        REFERENCES room_types (id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,
    CONSTRAINT uq_rooms_room_number UNIQUE (room_number),
    CONSTRAINT ck_rooms_floor CHECK (floor >= 1),
    CONSTRAINT ck_rooms_status CHECK (status IN ('tersedia', 'terisi', 'perawatan'))
);


-- -----------------------------------------------------------------------------
-- 2. TABEL TRANSAKSI
-- -----------------------------------------------------------------------------

CREATE TABLE reservations (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    reservation_code VARCHAR(30) NOT NULL,
    guest_id BIGINT NOT NULL,
    created_by BIGINT NOT NULL,
    check_in_date DATE NOT NULL,
    check_out_date DATE NOT NULL,
    guest_count SMALLINT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'dipesan',
    booking_validation_status VARCHAR(20) NOT NULL DEFAULT 'disetujui',
    booking_validated_by BIGINT NULL,
    booking_validated_at TIMESTAMPTZ NULL,
    booking_validation_note TEXT NULL,
    checkin_request_status VARCHAR(20) NOT NULL DEFAULT 'belum_konfirmasi',
    checkin_requested_at TIMESTAMPTZ NULL,
    checkout_request_status VARCHAR(20) NOT NULL DEFAULT 'belum_konfirmasi',
    checkout_requested_at TIMESTAMPTZ NULL,
    total_amount NUMERIC(12,0) NOT NULL,
    notes TEXT NULL,
    cancellation_reason TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_reservations PRIMARY KEY (id),
    CONSTRAINT uq_reservations_code UNIQUE (reservation_code),
    CONSTRAINT fk_reservations_guest FOREIGN KEY (guest_id)
        REFERENCES guests (id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,
    CONSTRAINT fk_reservations_created_by FOREIGN KEY (created_by)
        REFERENCES users (id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,
    CONSTRAINT fk_reservations_booking_validated_by FOREIGN KEY (booking_validated_by)
        REFERENCES users (id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,
    CONSTRAINT ck_reservations_dates CHECK (check_out_date > check_in_date),
    CONSTRAINT ck_reservations_guest_count CHECK (guest_count > 0),
    CONSTRAINT ck_reservations_status CHECK (
        status IN ('dipesan', 'check_in', 'selesai', 'dibatalkan')
    ),
    CONSTRAINT ck_reservations_booking_validation_status CHECK (
        booking_validation_status IN ('menunggu', 'disetujui', 'ditolak')
    ),
    CONSTRAINT ck_reservations_checkin_request_status CHECK (
        checkin_request_status IN ('belum_konfirmasi', 'menunggu_validasi', 'disetujui', 'ditolak')
    ),
    CONSTRAINT ck_reservations_checkout_request_status CHECK (
        checkout_request_status IN ('belum_konfirmasi', 'menunggu_validasi', 'disetujui', 'ditolak')
    ),
    CONSTRAINT ck_reservations_total_amount CHECK (total_amount > 0)
);

-- Menyimpan snapshot price_per_night per kamar agar perubahan tarif tidak
-- memengaruhi reservasi lama (BR-08). Jumlah malam dan subtotal dihitung dinamis
-- dari tanggal pada tabel reservations.
CREATE TABLE reservation_details (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    reservation_id BIGINT NOT NULL,
    room_id BIGINT NOT NULL,
    price_per_night NUMERIC(12,0) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_reservation_details PRIMARY KEY (id),
    -- CASCADE hanya terpakai saat Admin menghapus fisik reservasi 'dipesan'
    -- yang belum memiliki transaksi pembayaran (BR-21).
    CONSTRAINT fk_res_details_reservation FOREIGN KEY (reservation_id)
        REFERENCES reservations (id)
        ON DELETE CASCADE
        ON UPDATE RESTRICT,
    CONSTRAINT fk_res_details_room FOREIGN KEY (room_id)
        REFERENCES rooms (id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,
    CONSTRAINT uq_res_details_reservation_room UNIQUE (reservation_id, room_id),
    CONSTRAINT ck_res_details_price CHECK (price_per_night > 0)
);

-- Mencatat pembayaran masuk ('pembayaran') dan pengembalian dana ('refund')
-- dengan nominal selalu positif; ON DELETE RESTRICT melindungi reservasi
-- berbayar dari penghapusan fisik (BR-21).
CREATE TABLE payments (
    id BIGINT GENERATED ALWAYS AS IDENTITY,
    reservation_id BIGINT NOT NULL,
    recorded_by BIGINT NOT NULL,
    transaction_type VARCHAR(20) NOT NULL DEFAULT 'pembayaran',
    validation_status VARCHAR(20) NOT NULL DEFAULT 'tervalidasi',
    validated_by BIGINT NULL,
    validated_at TIMESTAMPTZ NULL,
    validation_note TEXT NULL,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC(12,0) NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    notes TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_payments PRIMARY KEY (id),
    CONSTRAINT fk_payments_reservation FOREIGN KEY (reservation_id)
        REFERENCES reservations (id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,
    CONSTRAINT fk_payments_recorded_by FOREIGN KEY (recorded_by)
        REFERENCES users (id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,
    CONSTRAINT fk_payments_validated_by FOREIGN KEY (validated_by)
        REFERENCES users (id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,
    CONSTRAINT ck_payments_type CHECK (transaction_type IN ('pembayaran', 'refund')),
    CONSTRAINT ck_payments_validation_status CHECK (
        validation_status IN ('menunggu', 'tervalidasi', 'ditolak')
    ),
    CONSTRAINT ck_payments_amount CHECK (amount > 0),
    CONSTRAINT ck_payments_method CHECK (
        payment_method IN ('tunai', 'transfer_bank', 'qris_edc')
    )
);


-- -----------------------------------------------------------------------------
-- 3. INDEXES
-- PK dan UNIQUE constraints sudah otomatis terindeks B-Tree oleh PostgreSQL.
-- Index berikut mendukung FK joins, pencarian, cek ketersediaan, dan laporan.
-- -----------------------------------------------------------------------------

-- rooms: FK join ke room_types & filter status kamar (ketersediaan / dashboard)
CREATE INDEX idx_rooms_room_type_id
    ON rooms (room_type_id);

CREATE INDEX idx_rooms_status
    ON rooms (status);

-- guests: pencarian case-insensitive berdasarkan nama & pencarian nomor telepon
CREATE INDEX idx_guests_full_name_lower
    ON guests (LOWER(full_name));

CREATE INDEX idx_guests_phone
    ON guests (phone);

-- reservations: FK joins serta filter status & rentang tanggal (overlap, jadwal, laporan)
CREATE INDEX idx_reservations_guest_id
    ON reservations (guest_id);

CREATE INDEX idx_reservations_created_by
    ON reservations (created_by);

CREATE INDEX idx_reservations_status_dates
    ON reservations (status, check_in_date, check_out_date);

-- reservation_details: FK room_id untuk cek ketersediaan kamar
-- (reservation_id sudah terindeks sebagai prefix uq_res_details_reservation_room)
CREATE INDEX idx_res_details_room_id
    ON reservation_details (room_id);

-- payments: agregasi ringkasan bayar per reservasi, rekap arus kas periode, & FK petugas
CREATE INDEX idx_payments_reservation_id
    ON payments (reservation_id);

CREATE INDEX idx_payments_date_type
    ON payments (payment_date, transaction_type);

CREATE INDEX idx_payments_recorded_by
    ON payments (recorded_by);


-- -----------------------------------------------------------------------------
-- 4. VIEWS
-- Menghitung ringkasan pembayaran, sisa tagihan, dan payment_status secara
-- dinamis agar selalu sinkron dengan tabel payments dan reservations (BR-10).
-- -----------------------------------------------------------------------------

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
