-- =============================================================================
-- 4SPACE: Sistem Reservasi Hotel & Homestay
-- PostgreSQL Development Seed Data
-- Acuan: docs/PRD.md (v2.0 Final), docs/DATABASE_DESIGN.md, database/schema.sql
-- =============================================================================
-- Karakteristik seed:
-- - Hanya untuk lingkungan development dan pengujian database (data fiktif).
-- - Idempotent & non-destruktif: aman dijalankan berulang kali tanpa menduplikasi
--   data seed maupun menghapus data development yang sudah ada.
-- - Tanggal reservasi dan pembayaran dihitung relatif terhadap CURRENT_DATE agar
--   skenario operasional (check-in/out hari ini, mendatang, dan histori) selalu
--   relevan kapan pun seed dijalankan.
--
-- Kredensial akun development (hash bcrypt cost 10):
-- - admin         / Admin123!    (role: admin, aktif)
-- - resepsionis1  / Resep123!    (role: resepsionis, aktif)
-- - resepsionis2  / Resep123!    (role: resepsionis, aktif)
-- - staf_nonaktif / Nonaktif123! (role: resepsionis, nonaktif - uji BR-13/BR-14)
-- - yuyu, nita, zahwa, nurhayu, anita, alim, alif, rayyan / Tamu123! (role: tamu, aktif)
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- BAGIAN 1: SEED DATA MASTER (users, room_types, rooms, guests)
-- -----------------------------------------------------------------------------

-- 1.1 Users (4 akun petugas)
INSERT INTO users (full_name, username, password_hash, role, is_active)
VALUES
    (
        'Admin 4SPACE',
        'admin',
        '$2a$10$td2KvYfPj.Yg5.0JQUx8Iu6DA75hIKR5KJ3TqKbKinJsiq.3oASmG',
        'admin',
        TRUE
    ),
    (
        'Alim',
        'resepsionis1',
        '$2a$10$6Os8jtVr1qX6RRqgiyQx1edRKSrOlHRwlMLG7WQZ.PtsTcSb0v3CG',
        'resepsionis',
        TRUE
    ),
    (
        'yeyan',
        'resepsionis2',
        '$2a$10$rDoAo1wAtFxLUqIG5.diJeiX26Xg63HUDnt9.lNxTIM.1a1X1V0TK',
        'resepsionis',
        TRUE
    ),
    (
        'syamsir',
        'staf_nonaktif',
        '$2a$10$a/3epo.Bfsy1An.LP9A3ruv/KAHrRWS9aV2iYOWjwVlVNmTNCWdf6',
        'resepsionis',
        FALSE
    ),
    -- 1.1b Users Tamu (8 akun sesuai data dummy guests, password: Tamu123!)
    (
        'yuyu gafar',
        'yuyu',
        '$2b$10$BxtPiZchR1VRsPtPKkFrTOavjMuHNuXUJW0dQmy2dMzTBk6DE94.y',
        'tamu',
        TRUE
    ),
    (
        'Nita H.',
        'nita',
        '$2b$10$BxtPiZchR1VRsPtPKkFrTOavjMuHNuXUJW0dQmy2dMzTBk6DE94.y',
        'tamu',
        TRUE
    ),
    (
        'Zahwa dwi putri',
        'zahwa',
        '$2b$10$BxtPiZchR1VRsPtPKkFrTOavjMuHNuXUJW0dQmy2dMzTBk6DE94.y',
        'tamu',
        TRUE
    ),
    (
        'Nurhayu Fiantika',
        'nurhayu',
        '$2b$10$BxtPiZchR1VRsPtPKkFrTOavjMuHNuXUJW0dQmy2dMzTBk6DE94.y',
        'tamu',
        TRUE
    ),
    (
        'Anita Aminarti',
        'anita',
        '$2b$10$BxtPiZchR1VRsPtPKkFrTOavjMuHNuXUJW0dQmy2dMzTBk6DE94.y',
        'tamu',
        TRUE
    ),
    (
        'Alim Naufal',
        'alim',
        '$2b$10$BxtPiZchR1VRsPtPKkFrTOavjMuHNuXUJW0dQmy2dMzTBk6DE94.y',
        'tamu',
        TRUE
    ),
    (
        'Alif Syamsir',
        'alif',
        '$2b$10$BxtPiZchR1VRsPtPKkFrTOavjMuHNuXUJW0dQmy2dMzTBk6DE94.y',
        'tamu',
        TRUE
    ),
    (
        'Rayyan Izdihar',
        'rayyan',
        '$2b$10$BxtPiZchR1VRsPtPKkFrTOavjMuHNuXUJW0dQmy2dMzTBk6DE94.y',
        'tamu',
        TRUE
    )
ON CONFLICT (username) DO NOTHING;

-- 1.2 Room Types (4 tipe kamar dengan variasi kapasitas & tarif)
INSERT INTO room_types (name, description, capacity, price_per_night)
VALUES
    (
        'Standard',
        'Kamar nyaman dengan ranjang Queen, AC, Wi-Fi, dan kamar mandi dalam.',
        2,
        300000
    ),
    (
        'Superior',
        'Kamar lebih luas dengan pilihan ranjang Twin/Queen, meja kerja, AC, TV, dan air panas.',
        2,
        400000
    ),
    (
        'Deluxe',
        'Kamar modern dengan balkon, sofa santai, AC, Smart TV, mini kulkas, dan air panas.',
        3,
        550000
    ),
    (
        'Family Suite',
        'Kamar keluarga dengan 2 ranjang Queen, ruang duduk terpisah, AC, Smart TV, dan air panas.',
        4,
        800000
    )
ON CONFLICT (name) DO NOTHING;

-- 1.3 Rooms (12 unit kamar di 3 lantai: 7 tersedia, 3 terisi, 2 perawatan)
-- Status 'terisi' hanya pada kamar dengan reservasi berstatus 'check_in' (102, 202, 301).
-- Status 'perawatan' (104, 204) tidak terlibat dalam reservasi aktif mana pun (BR-03).
-- Kamar 303 sengaja tanpa riwayat reservasi untuk uji hapus kamar oleh Admin (BR-14).
INSERT INTO rooms (room_type_id, room_number, floor, status)
SELECT rt.id, v.room_number, v.floor, v.status
FROM (
    VALUES
        ('Standard',     '101', 1, 'tersedia'),
        ('Standard',     '102', 1, 'terisi'),
        ('Standard',     '103', 1, 'tersedia'),
        ('Standard',     '104', 1, 'perawatan'),
        ('Superior',     '201', 2, 'tersedia'),
        ('Deluxe',       '202', 2, 'terisi'),
        ('Superior',     '203', 2, 'tersedia'),
        ('Deluxe',       '204', 2, 'perawatan'),
        ('Deluxe',       '205', 2, 'tersedia'),
        ('Family Suite', '301', 3, 'terisi'),
        ('Family Suite', '302', 3, 'tersedia'),
        ('Family Suite', '303', 3, 'tersedia')
) AS v(room_type_name, room_number, floor, status)
JOIN room_types rt
    ON rt.name = v.room_type_name
ON CONFLICT (room_number) DO NOTHING;

-- 1.4 Guests (8 tamu fiktif dengan prefiks identitas dummy 9901..., terhubung ke akun users role 'tamu')
-- Rayyan Izdihar sengaja belum memiliki reservasi (uji hapus tamu BR-12) dan email/alamat NULL.
INSERT INTO guests (user_id, full_name, identity_number, phone, email, address)
SELECT u.id, v.full_name, v.identity_number, v.phone, v.email, v.address
FROM (
    VALUES
        ('yuyu',    'yuyu gafar',       '9901010101900001', '081100000101', 'andi.saputra@example.test',    'Jl. Melati No. 10, Bandung'),
        ('nita',    'Nita H.',          '9901010202920002', '081100000102', 'siti.rahma@example.test',      'Jl. Kenanga No. 22, Semarang'),
        ('zahwa',   'Zahwa dwi putri',  '9901010303880003', '081100000103', 'bambang.nugroho@example.test', 'Jl. Diponegoro No. 5, Surabaya'),
        ('nurhayu', 'Nurhayu Fiantika', '9901010404950004', '081100000104', 'citra.lestari@example.test',   'Jl. Malioboro No. 88, Yogyakarta'),
        ('anita',   'Anita Aminarti',   '9901010505910005', '081100000105', 'eko.prasetyo@example.test',    'Jl. Ahmad Yani No. 17, Malang'),
        ('alim',    'Alim Naufal',      '9901010606930006', '081100000106', 'dewi.anggraini@example.test',  'Jl. Sudirman No. 41, Jakarta'),
        ('alif',    'Alif Syamsir',     '9901010707890007', '081100000107', 'fajar.hidayat@example.test',   'Jl. Gatot Subroto No. 9, Denpasar'),
        ('rayyan',  'Rayyan Izdihar',   '9901010808960008', '081100000108', NULL,                           NULL)
) AS v(username, full_name, identity_number, phone, email, address)
JOIN users u ON u.username = v.username
ON CONFLICT (identity_number) DO UPDATE
    SET user_id = EXCLUDED.user_id
    WHERE guests.user_id IS NULL;


-- -----------------------------------------------------------------------------
-- BAGIAN 2: SEED SIMULASI TRANSAKSI (reservations, reservation_details, payments)
-- -----------------------------------------------------------------------------

-- 2.1 Reservations (10 skenario: termasuk skenario booking tamu menunggu validasi & konfirmasi check-in/out)
INSERT INTO reservations (
    reservation_code,
    guest_id,
    created_by,
    check_in_date,
    check_out_date,
    guest_count,
    status,
    booking_validation_status,
    checkin_request_status,
    checkout_request_status,
    total_amount,
    notes,
    cancellation_reason
)
SELECT
    v.reservation_code,
    g.id,
    u.id,
    v.check_in_date,
    v.check_out_date,
    v.guest_count,
    v.status,
    v.booking_validation_status,
    v.checkin_request_status,
    v.checkout_request_status,
    v.total_amount,
    v.notes,
    v.cancellation_reason
FROM (
    VALUES
        -- Histori selesai, single-room, snapshot harga lama Superior Rp 380.000 (BR-08), dibuat staf nonaktif (BR-14)
        (
            'RSV-SEED-001',
            '9901010101900001',
            'staf_nonaktif',
            CURRENT_DATE - 14,
            CURRENT_DATE - 12,
            2,
            'selesai',
            'disetujui',
            'disetujui',
            'disetujui',
            760000::NUMERIC(12,0),
            'Histori selesai dengan tarif lama Superior Rp 380.000/malam.',
            NULL
        ),
        -- Histori selesai, multi-room beda tipe (101 Standard + 205 Deluxe), 3 malam, lunas 2x bayar
        (
            'RSV-SEED-002',
            '9901010707890007',
            'resepsionis2',
            CURRENT_DATE - 8,
            CURRENT_DATE - 5,
            4,
            'selesai',
            'disetujui',
            'disetujui',
            'disetujui',
            2550000::NUMERIC(12,0),
            'Rombongan keluarga, dua kamar beda tipe.',
            NULL
        ),
        -- Sedang check_in, single-room (102 terisi), bayar DP (uji syarat lunas sebelum check-out BR-19)
        (
            'RSV-SEED-003',
            '9901010202920002',
            'resepsionis1',
            CURRENT_DATE - 1,
            CURRENT_DATE + 1,
            2,
            'check_in',
            'disetujui',
            'disetujui',
            'belum_konfirmasi',
            600000::NUMERIC(12,0),
            'Tamu sudah check-in dengan DP, pelunasan saat check-out.',
            NULL
        ),
        -- Sedang check_in, multi-room (202 & 301 terisi), jadwal check-out HARI INI, sudah lunas, tamu mengajukan konfirmasi check-out
        (
            'RSV-SEED-004',
            '9901010303880003',
            'admin',
            CURRENT_DATE - 2,
            CURRENT_DATE,
            6,
            'check_in',
            'disetujui',
            'disetujui',
            'menunggu_validasi',
            2700000::NUMERIC(12,0),
            'Jadwal check-out hari ini, seluruh tagihan sudah lunas dan tamu konfirmasi check-out.',
            NULL
        ),
        -- Dipesan, jadwal check-in HARI INI, sudah DP, kamar 103 tersedia, tamu sudah konfirmasi check-in
        (
            'RSV-SEED-005',
            '9901010404950004',
            'resepsionis1',
            CURRENT_DATE,
            CURRENT_DATE + 2,
            1,
            'dipesan',
            'disetujui',
            'menunggu_validasi',
            'belum_konfirmasi',
            600000::NUMERIC(12,0),
            'Perkiraan tiba pukul 14.00, DP sudah diterima, tamu mengirim konfirmasi check-in.',
            NULL
        ),
        -- Dipesan, jadwal check-in HARI INI (INF-09), BELUM BAYAR (uji tolak Check-in BR-19 & hapus fisik Admin BR-21)
        (
            'RSV-SEED-006',
            '9901010505910005',
            'resepsionis2',
            CURRENT_DATE,
            CURRENT_DATE + 3,
            4,
            'dipesan',
            'disetujui',
            'belum_konfirmasi',
            'belum_konfirmasi',
            2400000::NUMERIC(12,0),
            'Belum ada pembayaran DP, konfirmasi ulang saat tamu tiba.',
            NULL
        ),
        -- Dipesan mendatang, multi-room (203 Superior + 205 Deluxe), kapasitas pas 5/5, lunas 2x bayar
        (
            'RSV-SEED-007',
            '9901010606930006',
            'resepsionis1',
            CURRENT_DATE + 3,
            CURRENT_DATE + 5,
            5,
            'dipesan',
            'disetujui',
            'belum_konfirmasi',
            'belum_konfirmasi',
            1900000::NUMERIC(12,0),
            'Reservasi multi-kamar mendatang, pembayaran sudah lunas.',
            NULL
        ),
        -- Dipesan mendatang, tamu berulang (yuyu), back-to-back di kamar 103 tepat di tanggal check-out RSV-SEED-005 (BR-16)
        (
            'RSV-SEED-008',
            '9901010101900001',
            'admin',
            CURRENT_DATE + 2,
            CURRENT_DATE + 4,
            2,
            'dipesan',
            'disetujui',
            'belum_konfirmasi',
            'belum_konfirmasi',
            600000::NUMERIC(12,0),
            'Tamu berulang; jadwal mulai tepat pada tanggal check-out tamu sebelumnya di kamar 103.',
            NULL
        ),
        -- Dibatalkan setelah sempat bayar DP -> diikuti transaksi refund penuh (FR-15); kamar 201 tetap bebas
        (
            'RSV-SEED-009',
            '9901010707890007',
            'resepsionis2',
            CURRENT_DATE + 2,
            CURRENT_DATE + 4,
            2,
            'dibatalkan',
            'disetujui',
            'belum_konfirmasi',
            'belum_konfirmasi',
            800000::NUMERIC(12,0),
            'Dibatalkan sebelum check-in dengan pengembalian DP penuh.',
            'Perubahan jadwal perjalanan dinas tamu'
        ),
        -- Booking mandiri oleh akun tamu (alim) yang menunggu validasi resepsionis (kamar 201)
        (
            'RSV-SEED-010',
            '9901010606930006',
            'alim',
            CURRENT_DATE + 5,
            CURRENT_DATE + 7,
            2,
            'dipesan',
            'menunggu',
            'belum_konfirmasi',
            'belum_konfirmasi',
            800000::NUMERIC(12,0),
            'Booking mandiri oleh tamu Alim Naufal, menunggu validasi resepsionis.',
            NULL
        )
) AS v(
    reservation_code,
    guest_identity,
    creator_username,
    check_in_date,
    check_out_date,
    guest_count,
    status,
    booking_validation_status,
    checkin_request_status,
    checkout_request_status,
    total_amount,
    notes,
    cancellation_reason
)
JOIN guests g
    ON g.identity_number = v.guest_identity
JOIN users u
    ON u.username = v.creator_username
ON CONFLICT (reservation_code) DO NOTHING;

-- 2.2 Reservation Details (12 baris kamar: 6 reservasi single-room + 3 reservasi multi-room)
INSERT INTO reservation_details (reservation_id, room_id, price_per_night)
SELECT r.id, rm.id, v.price_per_night
FROM (
    VALUES
        -- RSV-SEED-001: 2 malam x Rp 380.000 (snapshot tarif lama Superior) = Rp 760.000
        ('RSV-SEED-001', '201', 380000::NUMERIC(12,0)),
        -- RSV-SEED-002: 3 malam x (Rp 300.000 + Rp 550.000) = Rp 2.550.000
        ('RSV-SEED-002', '101', 300000::NUMERIC(12,0)),
        ('RSV-SEED-002', '205', 550000::NUMERIC(12,0)),
        -- RSV-SEED-003: 2 malam x Rp 300.000 = Rp 600.000
        ('RSV-SEED-003', '102', 300000::NUMERIC(12,0)),
        -- RSV-SEED-004: 2 malam x (Rp 550.000 + Rp 800.000) = Rp 2.700.000
        ('RSV-SEED-004', '202', 550000::NUMERIC(12,0)),
        ('RSV-SEED-004', '301', 800000::NUMERIC(12,0)),
        -- RSV-SEED-005: 2 malam x Rp 300.000 = Rp 600.000
        ('RSV-SEED-005', '103', 300000::NUMERIC(12,0)),
        -- RSV-SEED-006: 3 malam x Rp 800.000 = Rp 2.400.000
        ('RSV-SEED-006', '302', 800000::NUMERIC(12,0)),
        -- RSV-SEED-007: 2 malam x (Rp 400.000 + Rp 550.000) = Rp 1.900.000
        ('RSV-SEED-007', '203', 400000::NUMERIC(12,0)),
        ('RSV-SEED-007', '205', 550000::NUMERIC(12,0)),
        -- RSV-SEED-008: 2 malam x Rp 300.000 = Rp 600.000
        ('RSV-SEED-008', '103', 300000::NUMERIC(12,0)),
        -- RSV-SEED-009: 2 malam x Rp 400.000 = Rp 800.000
        ('RSV-SEED-009', '201', 400000::NUMERIC(12,0)),
        -- RSV-SEED-010: 2 malam x Rp 400.000 = Rp 800.000 (booking mandiri tamu)
        ('RSV-SEED-010', '201', 400000::NUMERIC(12,0))
) AS v(reservation_code, room_number, price_per_night)
JOIN reservations r
    ON r.reservation_code = v.reservation_code
JOIN rooms rm
    ON rm.room_number = v.room_number
ON CONFLICT (reservation_id, room_id) DO NOTHING;

-- 2.3 Payments (13 transaksi: 12 pembayaran masuk + 1 refund penuh)
-- RSV-SEED-006 sengaja tidak memiliki transaksi pembayaran (status 'belum_bayar').
-- Penjaga NOT EXISTS berdasarkan (reservation_id, notes) menjaga idempotensi tanpa mengubah schema.
INSERT INTO payments (
    reservation_id,
    recorded_by,
    transaction_type,
    validation_status,
    payment_date,
    amount,
    payment_method,
    notes
)
SELECT
    r.id,
    u.id,
    v.transaction_type,
    v.validation_status,
    v.payment_date,
    v.amount,
    v.payment_method,
    v.notes
FROM (
    VALUES
        -- RSV-SEED-001 (selesai, lunas langsung)
        ('RSV-SEED-001', 'resepsionis1', 'pembayaran', 'tervalidasi', CURRENT_DATE - 15,  760000::NUMERIC(12,0), 'transfer_bank', '[SEED-001-1] Pembayaran lunas transfer bank'),
        -- RSV-SEED-002 (selesai, 2x bayar beda petugas)
        ('RSV-SEED-002', 'resepsionis1', 'pembayaran', 'tervalidasi', CURRENT_DATE - 10, 1000000::NUMERIC(12,0), 'transfer_bank', '[SEED-002-1] Pembayaran DP transfer bank'),
        ('RSV-SEED-002', 'resepsionis2', 'pembayaran', 'tervalidasi', CURRENT_DATE - 5,  1550000::NUMERIC(12,0), 'qris_edc',      '[SEED-002-2] Pelunasan saat check-out via QRIS/EDC'),
        -- RSV-SEED-003 (check_in, status bayar dp, sisa Rp 300.000)
        ('RSV-SEED-003', 'resepsionis1', 'pembayaran', 'tervalidasi', CURRENT_DATE - 2,   300000::NUMERIC(12,0), 'tunai',         '[SEED-003-1] Pembayaran DP 50% tunai'),
        -- RSV-SEED-004 (check_in, 3x bayar bertahap -> lunas)
        ('RSV-SEED-004', 'resepsionis1', 'pembayaran', 'tervalidasi', CURRENT_DATE - 4,  1000000::NUMERIC(12,0), 'transfer_bank', '[SEED-004-1] Pembayaran DP tahap 1 transfer bank'),
        ('RSV-SEED-004', 'resepsionis2', 'pembayaran', 'tervalidasi', CURRENT_DATE - 2,   700000::NUMERIC(12,0), 'qris_edc',      '[SEED-004-2] Pembayaran cicilan tahap 2 via QRIS/EDC'),
        ('RSV-SEED-004', 'admin',        'pembayaran', 'tervalidasi', CURRENT_DATE - 1,  1000000::NUMERIC(12,0), 'tunai',         '[SEED-004-3] Pelunasan tahap 3 tunai'),
        -- RSV-SEED-005 (dipesan check-in hari ini, status bayar dp, sisa Rp 350.000)
        ('RSV-SEED-005', 'resepsionis1', 'pembayaran', 'tervalidasi', CURRENT_DATE - 1,   250000::NUMERIC(12,0), 'qris_edc',      '[SEED-005-1] Pembayaran DP via QRIS/EDC'),
        -- RSV-SEED-007 (dipesan mendatang multi-room, 2x bayar -> lunas)
        ('RSV-SEED-007', 'resepsionis1', 'pembayaran', 'tervalidasi', CURRENT_DATE - 1,  1000000::NUMERIC(12,0), 'transfer_bank', '[SEED-007-1] Pembayaran DP multi-kamar transfer bank'),
        ('RSV-SEED-007', 'resepsionis2', 'pembayaran', 'tervalidasi', CURRENT_DATE,       900000::NUMERIC(12,0), 'transfer_bank', '[SEED-007-2] Pelunasan multi-kamar transfer bank'),
        -- RSV-SEED-008 (dipesan mendatang back-to-back, status bayar dp, sisa Rp 400.000)
        ('RSV-SEED-008', 'admin',        'pembayaran', 'tervalidasi', CURRENT_DATE,       200000::NUMERIC(12,0), 'tunai',         '[SEED-008-1] Pembayaran DP tunai tamu berulang'),
        -- RSV-SEED-009 (dibatalkan: DP masuk + refund penuh -> net_paid 0, belum_bayar)
        ('RSV-SEED-009', 'resepsionis2', 'pembayaran', 'tervalidasi', CURRENT_DATE - 3,   400000::NUMERIC(12,0), 'transfer_bank', '[SEED-009-1] Pembayaran DP awal sebelum pembatalan'),
        ('RSV-SEED-009', 'admin',        'refund',     'tervalidasi', CURRENT_DATE - 1,   400000::NUMERIC(12,0), 'transfer_bank', '[SEED-009-2] Refund penuh otomatis pembatalan reservasi'),
        -- RSV-SEED-010 (pembayaran mandiri oleh tamu alim -> menunggu validasi resepsionis)
        ('RSV-SEED-010', 'alim',         'pembayaran', 'menunggu',    CURRENT_DATE,       400000::NUMERIC(12,0), 'transfer_bank', '[SEED-010-1] Pembayaran DP mandiri tamu via transfer bank')
) AS v(
    reservation_code,
    recorder_username,
    transaction_type,
    validation_status,
    payment_date,
    amount,
    payment_method,
    notes
)
JOIN reservations r
    ON r.reservation_code = v.reservation_code
JOIN users u
    ON u.username = v.recorder_username
WHERE NOT EXISTS (
    SELECT 1
    FROM payments p
    WHERE p.reservation_id = r.id
      AND p.notes = v.notes
);

COMMIT;
