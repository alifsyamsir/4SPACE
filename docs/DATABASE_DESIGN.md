# Database Design: 4SPACE (Sistem Reservasi Hotel & Homestay)

| Informasi | Detail |
| :--- | :--- |
| **Proyek** | 4SPACE (Sistem Reservasi Hotel & Homestay) |
| **Acuan** | [PRD.md](./PRD.md) (Versi 2.0 Final) |
| **DBMS** | PostgreSQL |
| **Cakupan** | Arsitektur data, ERD, spesifikasi tabel & kamus data, normalisasi, logika domain, integritas, indexing, dan validasi final |

### Daftar Isi
1. [Prinsip dan Pendekatan Desain](#1-prinsip-dan-pendekatan-desain)
2. [Arsitektur Entitas, ERD, dan Relasi](#2-arsitektur-entitas-erd-dan-relasi)
3. [Spesifikasi Tabel, View, dan Kamus Data](#3-spesifikasi-tabel-view-dan-kamus-data)
4. [Normalisasi dan Integritas Struktural](#4-normalisasi-dan-integritas-struktural)
5. [Logika Domain: Reservasi, Harga, dan Pembayaran](#5-logika-domain-reservasi-harga-dan-pembayaran)
6. [Constraint, Transaction, dan Pencegahan Double Booking](#6-constraint-transaction-dan-pencegahan-double-booking)
7. [Autentikasi, Otorisasi, dan Perlindungan Data Historis](#7-autentikasi-otorisasi-dan-perlindungan-data-historis)
8. [Strategi Indexing](#8-strategi-indexing)
9. [Validasi Desain dan Keputusan Final DDL](#9-validasi-desain-dan-keputusan-final-ddl)

---

## 1. Prinsip dan Pendekatan Desain

Basis data 4SPACE dirancang sebagai skema relasional PostgreSQL dengan **7 tabel utama** dan **1 View** (`reservation_payment_summaries`). Desain ini mendukung seluruh kebutuhan fungsional (`FR-01` s.d. `FR-19`), aturan bisnis (`BR-01` s.d. `BR-21`), dan kebutuhan informasi (`INF-01` s.d. `INF-09`) pada PRD tanpa menambah kompleksitas yang tidak diperlukan.

Prinsip utama yang diterapkan:
- **Pemisahan master dan transaksi:** Data master (`users`, `guests`, `room_types`, `rooms`) dipisahkan dari data transaksi (`reservations`, `reservation_details`, `payments`) untuk menjaga konsistensi dan mencegah redundansi.
- **Standar tipe data PostgreSQL:**
  - Surrogate Primary Key menggunakan `BIGINT GENERATED ALWAYS AS IDENTITY`.
  - Nominal Rupiah (IDR) menggunakan `NUMERIC(12,0)` agar presisi tanpa galat floating-point (hingga Rp 999.999.999.999).
  - Tanggal kalender (`check_in_date`, `check_out_date`, `payment_date`) menggunakan `DATE`, sedangkan jejak waktu server menggunakan `TIMESTAMPTZ`.
  - Kolom kategori/status menggunakan `VARCHAR` dengan `CHECK` constraint agar fleksibel saat migrasi.
- **Akses terpusat:** Seluruh query baca dan tulis dijalankan dari Next.js Route Handlers menggunakan parameterized query dan transaksi atomik PostgreSQL.
- **Status pembayaran bebas duplikasi:** Status pelunasan (`belum_bayar`, `dp`, `lunas`) dan sisa tagihan dihitung melalui View `reservation_payment_summaries`, bukan disimpan sebagai kolom redundan (lihat Bagian 5.3).

---

## 2. Arsitektur Entitas, ERD, dan Relasi

### 2.1 Daftar Entitas

| No | Tabel | Kategori | Tanggung Jawab & Alasan Pemisahan |
| :---: | :--- | :---: | :--- |
| 1 | `users` | Master | Menyimpan kredensial (`bcrypt`), peran (`admin`/`resepsionis`), dan status keaktifan petugas; dipisahkan dari tamu agar jejak audit petugas tetap utuh saat akun dinonaktifkan (`BR-14`). |
| 2 | `guests` | Master | Sumber tunggal profil dan identitas unik tamu (`BR-01`); mencegah pengulangan dan inkonsistensi data kontak pada reservasi berulang. |
| 3 | `room_types` | Master | Mengelompokkan kategori kamar beserta kapasitas standar dan tarif per malam terkini; memungkinkan pembaruan tarif per kategori tanpa mengubah reservasi lama. |
| 4 | `rooms` | Master | Merepresentasikan setiap unit kamar fisik, lantai, dan status operasional (`tersedia`, `terisi`, `perawatan`); ketersediaan dan check-in/out beroperasi pada level unit fisik. |
| 5 | `reservations` | Transaksi | Header pemesanan yang mengikat satu tamu, satu petugas pencatat, rentang tanggal, total biaya, dan siklus status reservasi (`BR-07`, `BR-09`). |
| 6 | `reservation_details` | Transaksi | Tabel penghubung many-to-many antara `reservations` dan `rooms` untuk mendukung reservasi single maupun multi-room, sekaligus menyimpan snapshot tarif saat transaksi (`BR-08`). |
| 7 | `payments` | Transaksi | Mencatat kronologi arus kas pembayaran masuk (`pembayaran`) dan pengembalian dana (`refund`) dalam satu tabel keuangan melalui `transaction_type`, sehingga tidak memerlukan tabel `refunds` terpisah. |

### 2.2 Entity Relationship Diagram (ERD)

Notasi crow's foot dengan penanda kunci: `PK` (Primary Key), `FK` (Foreign Key), dan `UK` (Unique Key).

```mermaid
erDiagram
    guests ||--o{ reservations : "owns"
    users ||--o{ reservations : "creates"
    reservations ||--|{ reservation_details : "contains"
    room_types ||--o{ rooms : "categorizes"
    rooms ||--o{ reservation_details : "booked in"
    reservations ||--o{ payments : "has"
    users ||--o{ payments : "records"

    users {
        bigint id PK
        varchar full_name
        varchar username UK
        varchar password_hash
        varchar role
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    guests {
        bigint id PK
        varchar full_name
        varchar identity_number UK
        varchar phone
        varchar email "nullable"
        text address "nullable"
        timestamptz created_at
        timestamptz updated_at
    }

    room_types {
        bigint id PK
        varchar name UK
        text description "nullable"
        smallint capacity
        numeric price_per_night
        timestamptz created_at
        timestamptz updated_at
    }

    rooms {
        bigint id PK
        bigint room_type_id FK
        varchar room_number UK
        smallint floor
        varchar status
        timestamptz created_at
        timestamptz updated_at
    }

    reservations {
        bigint id PK
        varchar reservation_code UK
        bigint guest_id FK
        bigint created_by FK
        date check_in_date
        date check_out_date
        smallint guest_count
        varchar status
        numeric total_amount
        text notes "nullable"
        text cancellation_reason "nullable"
        timestamptz created_at
        timestamptz updated_at
    }

    reservation_details {
        bigint id PK
        bigint reservation_id FK "unique with room_id"
        bigint room_id FK "unique with reservation_id"
        numeric price_per_night "snapshot IDR"
        timestamptz created_at
    }

    payments {
        bigint id PK
        bigint reservation_id FK
        bigint recorded_by FK
        varchar transaction_type
        date payment_date
        numeric amount
        varchar payment_method
        text notes "nullable"
        timestamptz created_at
    }
```

### 2.3 Relasi, Cardinality, dan Referential Integrity

| Parent -> Child | Cardinality & Optionality | Foreign Key & Referential Action | Validasi Bisnis |
| :--- | :--- | :--- | :--- |
| `room_types` -> `rooms` | `1 : N` (0..N di parent, wajib 1 di child) | `rooms.room_type_id` -> `room_types.id` (`ON DELETE RESTRICT`) | Tipe kamar baru boleh belum memiliki unit; setiap kamar wajib memiliki satu tipe (`BR-02`, `BR-14`). |
| `guests` -> `reservations` | `1 : N` (0..N di parent, wajib 1 di child) | `reservations.guest_id` -> `guests.id` (`ON DELETE RESTRICT`) | Setiap reservasi dimiliki satu tamu (`BR-07`); tamu yang memiliki reservasi tidak dapat dihapus (`BR-12a`). |
| `users` -> `reservations` | `1 : N` (0..N di parent, wajib 1 di child) | `reservations.created_by` -> `users.id` (`ON DELETE RESTRICT`) | Setiap reservasi mencatat petugas pembuatnya (`BR-14`). |
| `users` -> `payments` | `1 : N` (0..N di parent, wajib 1 di child) | `payments.recorded_by` -> `users.id` (`ON DELETE RESTRICT`) | Mencatat petugas penerima pembayaran atau pemroses refund (`FR-16`, `FR-17`), karena petugas pelunasan dapat berbeda shift dari pembuat reservasi. |
| `reservations` -> `reservation_details` | `1 : N` (wajib 1..N di parent, wajib 1 di child) | `reservation_details.reservation_id` -> `reservations.id` (`ON DELETE CASCADE`) | Setiap reservasi wajib memuat minimal 1 kamar (`BR-07`); `CASCADE` mendukung hapus fisik reservasi `dipesan` tanpa pembayaran oleh Admin (`FR-12`, `BR-21`). |
| `rooms` -> `reservation_details` | `1 : N` (0..N di parent, wajib 1 di child) | `reservation_details.room_id` -> `rooms.id` (`ON DELETE RESTRICT`) | Kamar yang memiliki riwayat reservasi tidak dapat dihapus (`BR-14`). |
| `reservations` -> `payments` | `1 : N` (0..N di parent, wajib 1 di child) | `payments.reservation_id` -> `reservations.id` (`ON DELETE RESTRICT`) | Reservasi baru dapat memiliki 0 hingga banyak transaksi; `RESTRICT` mencegah hapus fisik reservasi yang sudah memiliki pembayaran (`BR-21`). |

Validasi konseptual relasi:
- **Tanpa relasi langsung `guests` -> `payments`:** Pembayaran terikat pada reservasi yang sudah merujuk ke `guests.id`; menambah `guest_id` di `payments` memicu transitive dependency.
- **Tanpa relasi langsung `room_types` -> `reservation_details`:** Informasi kategori kamar diperoleh melalui `reservation_details -> rooms -> room_types`, sedangkan tarif historis disimpan pada `reservation_details.price_per_night`.
- Seluruh Foreign Key menggunakan `ON UPDATE RESTRICT` karena surrogate key `id` bersifat immutable.

---

## 3. Spesifikasi Tabel, View, dan Kamus Data

Bagian ini menyatukan spesifikasi fisik tabel, constraint PostgreSQL, definisi field, dan contoh nilai sebagai acuan langsung implementasi DDL. Pada kolom Default, `IDENTITY` berarti `GENERATED ALWAYS AS IDENTITY`.

### 3.1 `users`

| Kolom | Tipe Data | Key | Null | Default | Keterangan & Contoh |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | `BIGINT` | `PK` | `NO` | `IDENTITY` | ID unik pengguna. Contoh: `1`. |
| `full_name` | `VARCHAR(100)` | - | `NO` | - | Nama lengkap petugas. Contoh: `'Rina Marlina'`. |
| `username` | `VARCHAR(50)` | `UK` | `NO` | - | Username unik untuk login. Contoh: `'rina.frontdesk'`. |
| `password_hash` | `VARCHAR(255)` | - | `NO` | - | Hash password `bcrypt`, tidak pernah dikirim ke client. Contoh: `'$2b$10$...'`. |
| `role` | `VARCHAR(20)` | - | `NO` | `'resepsionis'` | Peran akses (`admin`, `resepsionis`). Contoh: `'resepsionis'`. |
| `is_active` | `BOOLEAN` | - | `NO` | `TRUE` | Status keaktifan akun (`TRUE` = aktif, `FALSE` = nonaktif). Contoh: `TRUE`. |
| `created_at` | `TIMESTAMPTZ` | - | `NO` | `NOW()` | Waktu pembuatan akun. Contoh: `'2026-12-01 08:00:00+08'`. |
| `updated_at` | `TIMESTAMPTZ` | - | `NO` | `NOW()` | Waktu pembaruan terakhir akun. Contoh: `'2026-12-02 09:15:00+08'`. |

- **Constraints:** `pk_users (id)`, `uq_users_username (username)` (`BR-17`), `ck_users_role`: `role IN ('admin', 'resepsionis')`, `ck_users_username_not_blank`: `LENGTH(TRIM(username)) > 0`.

### 3.2 `guests`

| Kolom | Tipe Data | Key | Null | Default | Keterangan & Contoh |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | `BIGINT` | `PK` | `NO` | `IDENTITY` | ID unik tamu. Contoh: `12`. |
| `full_name` | `VARCHAR(120)` | - | `NO` | - | Nama lengkap sesuai identitas. Contoh: `'Budi Santoso'`. |
| `identity_number` | `VARCHAR(50)` | `UK` | `NO` | - | Nomor KTP/SIM/Paspor unik (`BR-01`). Contoh: `'3273011508950002'`. |
| `phone` | `VARCHAR(25)` | - | `NO` | - | Nomor telepon utama tamu. Contoh: `'081234567890'`. |
| `email` | `VARCHAR(120)` | - | `YES` | `NULL` | Alamat email opsional (format valid jika diisi). Contoh: `'budi@example.com'`. |
| `address` | `TEXT` | - | `YES` | `NULL` | Alamat domisili opsional. Contoh: `'Jl. Merdeka No. 14, Bandung'`. |
| `created_at` | `TIMESTAMPTZ` | - | `NO` | `NOW()` | Waktu pencatatan tamu. Contoh: `'2026-12-01 10:20:00+08'`. |
| `updated_at` | `TIMESTAMPTZ` | - | `NO` | `NOW()` | Waktu pembaruan terakhir tamu. Contoh: `'2026-12-01 10:20:00+08'`. |

- **Constraints:** `pk_guests (id)`, `uq_guests_identity_number (identity_number)` (`BR-01`), `ck_guests_required_not_blank`: `LENGTH(TRIM(full_name)) > 0 AND LENGTH(TRIM(identity_number)) > 0 AND LENGTH(TRIM(phone)) > 0`.

### 3.3 `room_types`

| Kolom | Tipe Data | Key | Null | Default | Keterangan & Contoh |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | `BIGINT` | `PK` | `NO` | `IDENTITY` | ID unik tipe kamar. Contoh: `2`. |
| `name` | `VARCHAR(80)` | `UK` | `NO` | - | Nama kategori kamar unik. Contoh: `'Deluxe'`. |
| `description` | `TEXT` | - | `YES` | `NULL` | Deskripsi singkat fasilitas opsional. Contoh: `'Kasur Queen, AC, TV, air panas'`. |
| `capacity` | `SMALLINT` | - | `NO` | - | Kapasitas maksimal tamu per kamar (`> 0`). Contoh: `2`. |
| `price_per_night` | `NUMERIC(12,0)` | - | `NO` | - | Tarif standar per malam terkini dalam IDR (`> 0`). Contoh: `450000`. |
| `created_at` | `TIMESTAMPTZ` | - | `NO` | `NOW()` | Waktu pembuatan tipe kamar. Contoh: `'2026-12-01 08:05:00+08'`. |
| `updated_at` | `TIMESTAMPTZ` | - | `NO` | `NOW()` | Waktu pembaruan terakhir tipe kamar. Contoh: `'2026-12-02 08:00:00+08'`. |

- **Constraints:** `pk_room_types (id)`, `uq_room_types_name (name)`, `ck_room_types_capacity`: `capacity > 0`, `ck_room_types_price`: `price_per_night > 0`.

### 3.4 `rooms`

| Kolom | Tipe Data | Key | Null | Default | Keterangan & Contoh |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | `BIGINT` | `PK` | `NO` | `IDENTITY` | ID unik unit kamar fisik. Contoh: `5`. |
| `room_type_id` | `BIGINT` | `FK` | `NO` | - | Referensi `room_types.id` (`BR-02`). Contoh: `2`. |
| `room_number` | `VARCHAR(20)` | `UK` | `NO` | - | Nomor/kode unik kamar fisik (`BR-02`). Contoh: `'201'`. |
| `floor` | `SMALLINT` | - | `NO` | `1` | Nomor lantai kamar (`>= 1`). Contoh: `2`. |
| `status` | `VARCHAR(20)` | - | `NO` | `'tersedia'` | Status operasional (`tersedia`, `terisi`, `perawatan`). Contoh: `'tersedia'`. |
| `created_at` | `TIMESTAMPTZ` | - | `NO` | `NOW()` | Waktu pendaftaran kamar. Contoh: `'2026-12-01 08:10:00+08'`. |
| `updated_at` | `TIMESTAMPTZ` | - | `NO` | `NOW()` | Waktu perubahan terakhir kamar. Contoh: `'2026-12-02 14:00:00+08'`. |

- **Constraints:** `pk_rooms (id)`, `fk_rooms_room_type` -> `room_types(id) ON DELETE RESTRICT ON UPDATE RESTRICT`, `uq_rooms_room_number (room_number)` (`BR-02`), `ck_rooms_status`: `status IN ('tersedia', 'terisi', 'perawatan')` (`BR-03`), `ck_rooms_floor`: `floor >= 1`.

### 3.5 `reservations`

| Kolom | Tipe Data | Key | Null | Default | Keterangan & Contoh |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | `BIGINT` | `PK` | `NO` | `IDENTITY` | ID unik reservasi. Contoh: `104`. |
| `reservation_code` | `VARCHAR(30)` | `UK` | `NO` | - | Kode referensi unik yang dihasilkan backend. Contoh: `'RSV-20261202-001'`. |
| `guest_id` | `BIGINT` | `FK` | `NO` | - | Referensi `guests.id` (pemilik reservasi). Contoh: `12`. |
| `created_by` | `BIGINT` | `FK` | `NO` | - | Referensi `users.id` (petugas pembuat). Contoh: `2`. |
| `check_in_date` | `DATE` | - | `NO` | - | Tanggal rencana check-in (reservasi baru `>= hari ini`, `BR-20`). Contoh: `'2026-12-05'`. |
| `check_out_date` | `DATE` | - | `NO` | - | Tanggal rencana check-out (`> check_in_date`, `BR-05`). Contoh: `'2026-12-07'`. |
| `guest_count` | `SMALLINT` | - | `NO` | - | Jumlah total tamu (`> 0` dan `<= total kapasitas`, `BR-06`). Contoh: `4`. |
| `status` | `VARCHAR(20)` | - | `NO` | `'dipesan'` | Siklus reservasi (`dipesan`, `check_in`, `selesai`, `dibatalkan`). Contoh: `'dipesan'`. |
| `total_amount` | `NUMERIC(12,0)` | - | `NO` | - | Total biaya seluruh kamar dalam IDR (`> 0`, `BR-08`). Contoh: `1600000`. |
| `notes` | `TEXT` | - | `YES` | `NULL` | Catatan operasional opsional. Contoh: `'Tiba pukul 15.00'`. |
| `cancellation_reason` | `TEXT` | - | `YES` | `NULL` | Alasan pembatalan opsional saat status `dibatalkan`. Contoh: `'Perubahan jadwal tamu'`. |
| `created_at` | `TIMESTAMPTZ` | - | `NO` | `NOW()` | Waktu pembuatan reservasi. Contoh: `'2026-12-02 10:00:00+08'`. |
| `updated_at` | `TIMESTAMPTZ` | - | `NO` | `NOW()` | Waktu pembaruan terakhir reservasi. Contoh: `'2026-12-02 10:30:00+08'`. |

- **Constraints:** `pk_reservations (id)`, `uq_reservations_code (reservation_code)`, `fk_reservations_guest` -> `guests(id) ON DELETE RESTRICT ON UPDATE RESTRICT`, `fk_reservations_created_by` -> `users(id) ON DELETE RESTRICT ON UPDATE RESTRICT`, `ck_reservations_dates`: `check_out_date > check_in_date` (`BR-05`), `ck_reservations_guest_count`: `guest_count > 0`, `ck_reservations_status`: `status IN ('dipesan', 'check_in', 'selesai', 'dibatalkan')` (`BR-09`), `ck_reservations_total_amount`: `total_amount > 0`.

### 3.6 `reservation_details`

| Kolom | Tipe Data | Key | Null | Default | Keterangan & Contoh |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | `BIGINT` | `PK` | `NO` | `IDENTITY` | ID unik baris detail reservasi. Contoh: `215`. |
| `reservation_id` | `BIGINT` | `FK` | `NO` | - | Referensi `reservations.id`. Contoh: `104`. |
| `room_id` | `BIGINT` | `FK` | `NO` | - | Referensi `rooms.id`. Contoh: `5`. |
| `price_per_night` | `NUMERIC(12,0)` | - | `NO` | - | Snapshot tarif kamar per malam saat pemesanan (`> 0`, `BR-08`). Contoh: `450000`. |
| `created_at` | `TIMESTAMPTZ` | - | `NO` | `NOW()` | Waktu pencatatan detail kamar. Contoh: `'2026-12-02 10:00:00+08'`. |

- **Constraints:** `pk_reservation_details (id)`, `fk_res_details_reservation` -> `reservations(id) ON DELETE CASCADE ON UPDATE RESTRICT`, `fk_res_details_room` -> `rooms(id) ON DELETE RESTRICT ON UPDATE RESTRICT`, `uq_res_details_reservation_room (reservation_id, room_id)`, `ck_res_details_price`: `price_per_night > 0`.
- **Atribut turunan (tidak disimpan sebagai kolom fisik):** Jumlah malam dihitung dari `(reservations.check_out_date - reservations.check_in_date)` dan subtotal per kamar dihitung dari `price_per_night * (check_out_date - check_in_date)` agar bebas redundansi.

### 3.7 `payments`

| Kolom | Tipe Data | Key | Null | Default | Keterangan & Contoh |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `id` | `BIGINT` | `PK` | `NO` | `IDENTITY` | ID unik transaksi keuangan. Contoh: `308`. |
| `reservation_id` | `BIGINT` | `FK` | `NO` | - | Referensi `reservations.id`. Contoh: `104`. |
| `recorded_by` | `BIGINT` | `FK` | `NO` | - | Referensi `users.id` (petugas pencatat). Contoh: `2`. |
| `transaction_type` | `VARCHAR(20)` | - | `NO` | `'pembayaran'` | Arah dana (`pembayaran` = masuk, `refund` = keluar). Contoh: `'pembayaran'`. |
| `payment_date` | `DATE` | - | `NO` | `CURRENT_DATE` | Tanggal penerimaan bayar atau pelaksanaan refund. Contoh: `'2026-12-02'`. |
| `amount` | `NUMERIC(12,0)` | - | `NO` | - | Nominal transaksi dalam IDR, selalu positif (`> 0`, `BR-11`). Contoh: `500000`. |
| `payment_method` | `VARCHAR(30)` | - | `NO` | - | Metode manual (`tunai`, `transfer_bank`, `qris_edc`). Contoh: `'transfer_bank'`. |
| `notes` | `TEXT` | - | `YES` | `NULL` | Keterangan opsional (referensi transfer atau pemicu refund). Contoh: `'DP 50% transfer BCA'`. |
| `created_at` | `TIMESTAMPTZ` | - | `NO` | `NOW()` | Waktu pencatatan transaksi oleh sistem. Contoh: `'2026-12-02 10:05:00+08'`. |

- **Constraints:** `pk_payments (id)`, `fk_payments_reservation` -> `reservations(id) ON DELETE RESTRICT ON UPDATE RESTRICT` (`BR-21`), `fk_payments_recorded_by` -> `users(id) ON DELETE RESTRICT ON UPDATE RESTRICT`, `ck_payments_type`: `transaction_type IN ('pembayaran', 'refund')`, `ck_payments_amount`: `amount > 0` (`BR-11`), `ck_payments_method`: `payment_method IN ('tunai', 'transfer_bank', 'qris_edc')`.

### 3.8 View `reservation_payment_summaries`

View ini menyajikan ringkasan keuangan setiap reservasi secara dinamis tanpa menyimpan data fisik redundan (`INF-02`, `INF-05`, `FR-10`, `FR-13`, `FR-14`):

| Kolom Output | Tipe Data | Formula |
| :--- | :--- | :--- |
| `reservation_id` | `BIGINT` | `reservations.id` |
| `total_amount` | `NUMERIC(12,0)` | `reservations.total_amount` |
| `total_paid` | `NUMERIC(12,0)` | `COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'pembayaran'), 0)` |
| `total_refunded` | `NUMERIC(12,0)` | `COALESCE(SUM(amount) FILTER (WHERE transaction_type = 'refund'), 0)` |
| `net_paid` | `NUMERIC(12,0)` | `total_paid - total_refunded` |
| `remaining_balance` | `NUMERIC(12,0)` | `total_amount - net_paid` |
| `payment_status` | `VARCHAR(20)` | `'belum_bayar'` (`net_paid <= 0`), `'dp'` (`0 < net_paid < total_amount`), `'lunas'` (`net_paid >= total_amount`) |

---

## 4. Normalisasi dan Integritas Struktural

Desain skema memenuhi kaidah normalisasi hingga **3NF** serta menghindari anomali insert, update, dan delete:

- **1NF (Atomik, tanpa repeating groups):** Pemesanan multi-kamar tidak disimpan sebagai daftar kamar terpisah koma pada `reservations`, melainkan baris atomik di `reservation_details`. Pembayaran bertahap (DP, cicilan, pelunasan, refund) disimpan sebagai baris transaksi terpisah pada `payments`.
- **2NF (Tanpa partial dependency):** Seluruh tabel memiliki surrogate Primary Key tunggal (`id`). Pada candidate key komposit `reservation_details (reservation_id, room_id)`, atribut `price_per_night` bergantung penuh pada pasangan reservasi dan kamar tersebut; atribut fisik kamar tetap di `rooms`, dan atribut jadwal tetap di `reservations`.
- **3NF (Tanpa transitive dependency):** `capacity` dan `price_per_night` diletakkan di `room_types` (bukan `rooms`), identitas/kontak tamu di `guests` (bukan `reservations`), serta nama petugas di `users` (bukan `reservations` atau `payments`).
- **Penghindaran anomali:**
  - *Update anomaly:* Perubahan nomor telepon tamu, tarif master tipe kamar, atau nama petugas cukup dilakukan pada satu baris di tabel masternya. Karena jumlah malam tidak disimpan di `reservation_details`, perubahan tanggal pada `reservations` tidak akan membuat data anak tidak sinkron.
  - *Insert anomaly:* Master `room_types`, `rooms`, dan `guests` dapat dicatat secara independen sebelum ada transaksi reservasi.
  - *Delete anomaly:* Penghapusan fisik reservasi `dipesan` tanpa pembayaran tidak menghilangkan master tamu/kamar, sementara `ON DELETE RESTRICT` mencegah penghapusan master yang masih terikat histori transaksi.

**Catatan atribut khusus (snapshot dan atribut turunan):**
- `reservation_details.price_per_night` bukan pelanggaran normalisasi karena bernilai historis pada saat transaksi disepakati, berbeda makna dengan `room_types.price_per_night` yang merupakan tarif aktif saat ini (`BR-08`).
- Jumlah malam (`check_out_date - check_in_date`) dan subtotal kamar (`price_per_night * jumlah_malam`) tidak disimpan di `reservation_details` agar bebas redundansi dan selalu konsisten dengan tanggal di `reservations`.
- `reservations.total_amount` dipertahankan sebagai nilai total transaksi pada header sesuai `BR-08` untuk efisiensi daftar reservasi dan kalkulasi sisa tagihan, dengan syarat selalu dihitung ulang secara atomik di dalam transaksi backend saat reservasi dibuat atau diubah.
- `payment_status` sengaja **tidak** didenormalisasi ke tabel fisik guna mencegah konflik sinkronisasi (lihat Bagian 5.3).

---

## 5. Logika Domain: Reservasi, Harga, dan Pembayaran

### 5.1 Status Kamar, Status Reservasi, dan Ketersediaan

Status operasional kamar (`rooms.status`) dan ketersediaan jadwal merupakan dua hal yang berbeda dan bekerja berdampingan:
- **`rooms.status`** mencerminkan kondisi fisik kamar saat ini: `tersedia`, `terisi`, atau `perawatan` (`BR-03`). Status `perawatan` diatur manual oleh Admin dan langsung mengecualikan kamar dari seluruh pencarian ketersediaan. Status `terisi` hanya diset saat check-in dan dikembalikan ke `tersedia` saat check-out (`BR-15`).
- **Ketersediaan berdasarkan rentang tanggal** ditentukan oleh ada tidaknya reservasi aktif (`reservations.status IN ('dipesan', 'check_in')`) yang bertabrakan dengan rentang pencarian. Dua rentang `[check_in_1, check_out_1)` dan `[check_in_2, check_out_2)` dianggap bertabrakan apabila `check_in_1 < check_out_2` dan `check_out_1 > check_in_2` (`BR-04`, `BR-16`). Dengan demikian, tanggal check-out tamu sebelumnya boleh sama dengan tanggal check-in tamu berikutnya pada kamar yang sama.

| Transisi Status Reservasi (`BR-15`) | Syarat Wajib | Efek pada `rooms.status` & `payments` |
| :--- | :--- | :--- |
| `(baru)` -> `dipesan` | Tanggal valid (`BR-05`, `BR-20`), kamar tidak `perawatan`, bebas overlap (`BR-04`), kapasitas cukup (`BR-06`). | `rooms.status` tidak berubah menjadi `terisi`; `payment_status` awal `belum_bayar`. |
| `dipesan` -> `check_in` | `payment_status IN ('dp', 'lunas')` (`BR-19`) dan seluruh kamar terkait berstatus `tersedia`. | Seluruh kamar terkait berubah menjadi `terisi`. |
| `check_in` -> `selesai` | `payment_status = 'lunas'` / `remaining_balance = 0` (`BR-19`). | Seluruh kamar terkait kembali menjadi `tersedia`; status bersifat final. |
| `dipesan` -> `dibatalkan` | Status masih `dipesan`; metode refund wajib diisi jika `net_paid > 0`. | Jika `net_paid > 0`, sistem mencatat `refund` penuh; kamar kembali bebas dipesan; status bersifat final. |

### 5.2 Reservasi Multi-Room dan Perhitungan Harga

Struktur header (`reservations`) dan line-item (`reservation_details`) menangani pemesanan 1 kamar maupun multi-kamar secara seragam:
1. Setiap kamar yang dipilih disimpan sebagai satu baris di `reservation_details` dengan batasan `UNIQUE (reservation_id, room_id)` agar kamar yang sama tidak terduplikasi dalam satu reservasi.
2. Saat reservasi dibuat (atau kamar baru ditambahkan saat edit), backend menyalin `room_types.price_per_night` terkini ke `reservation_details.price_per_night` sebagai **price snapshot**. Perubahan tarif tipe kamar di masa mendatang tidak memengaruhi reservasi lama (`BR-08`).
3. Jumlah malam dihitung dinamis dari `check_out_date - check_in_date` (minimal 1 malam, `BR-05`), tidak disimpan sebagai kolom redundan pada `reservation_details`.
4. Subtotal per kamar dihitung dari `price_per_night * (check_out_date - check_in_date)`, sedangkan `reservations.total_amount` diisi oleh backend dari akumulasi seluruh subtotal kamar dalam transaksi yang sama.
5. **Pengubahan reservasi (`FR-11`, `BR-18`):** Hanya diizinkan saat `reservations.status = 'dipesan'`. Dalam satu transaksi, backend memperbarui jadwal/jumlah tamu, mengganti baris `reservation_details` (mengecualikan `reservations.id` sendiri saat cek overlap), menghitung ulang `total_amount`, dan secara otomatis mencatat transaksi `refund` sebesar selisihnya jika `total_amount` baru lebih kecil dari `net_paid`.

### 5.3 Pembayaran, Refund, dan Status Pembayaran

Tabel `payments` mencatat seluruh aliran dana secara kronologis (append-only) dengan `amount > 0`:
- **DP, cicilan, dan pelunasan:** Dicatat sebagai satu atau lebih baris dengan `transaction_type = 'pembayaran'`. Nominal dibatasi `0 < amount <= remaining_balance` (`BR-11`).
- **Refund otomatis:** Dicatat oleh sistem dengan `transaction_type = 'refund'` saat pembatalan reservasi yang sudah dibayar (`FR-15`) atau pengurangan biaya saat ubah reservasi (`FR-11`). Histori pembayaran asli tidak dihapus atau dimodifikasi, sehingga laporan arus kas periode (`SUM(pembayaran) - SUM(refund)`) selalu dapat diaudit.

**Keputusan Desain Status Pembayaran (`payment_status`):**

| Aspek | Dihitung Dinamis via View *(Dipilih)* | Disimpan di `reservations.payment_status` |
| :--- | :--- | :--- |
| **Konsistensi** | Selalu 100% sinkron dengan `payments` dan `total_amount`; mustahil terjadi anomali status. | Rawan tidak sinkron jika ada endpoint yang lupa memperbarui kolom status. |
| **Normalisasi & Kode** | Memenuhi 3NF murni; backend tidak perlu logika sinkronisasi status berulang. | Denormalisasi atribut turunan; menambah kompleksitas di semua endpoint transaksi. |
| **Performa** | Sangat cepat pada skala hotel/homestay kecil (< 10 ms) dengan `idx_payments_reservation_id`. | Sedikit lebih cepat untuk filter langsung pada jutaan baris. |

*Konsekuensi:* Seluruh query daftar/filter status pembayaran serta validasi check-in dan check-out membaca `payment_status` dan `remaining_balance` dari View `reservation_payment_summaries` (atau agregasi langsung pada `payments` di dalam transaksi terkunci).

---

## 6. Constraint, Transaction, dan Pencegahan Double Booking

### 6.1 Pemetaan Lapisan Penegakan Integritas

| Aturan / Business Rule | Lapisan | Mekanisme Penegakan |
| :--- | :--- | :--- |
| Keunikan identitas tamu, nomor kamar, username, kode reservasi, pasangan `(reservation_id, room_id)` (`BR-01`, `BR-02`, `BR-17`) | **PostgreSQL Constraint** | `UNIQUE` constraint pada masing-masing tabel. |
| Validitas relasi & larangan hapus data berelasi (`BR-12a`, `BR-14`, `BR-21`) | **PostgreSQL Constraint** | `FOREIGN KEY ... ON DELETE RESTRICT` (kecuali `reservation_details.reservation_id` memakai `ON DELETE CASCADE`). |
| Check-out setelah check-in (`BR-05`) | **PostgreSQL Constraint** | `CHECK (check_out_date > check_in_date)` pada `reservations`. |
| Domain status/role/metode & nilai numerik positif (`BR-03`, `BR-09`, `BR-11`) | **PostgreSQL Constraint** | `CHECK` constraint (`amount > 0`, `capacity > 0`, `price_per_night > 0`, daftar nilai valid). |
| Perhitungan total biaya & snapshot tarif (`BR-08`) | **Transaction Logic** | Backend menyalin `room_types.price_per_night` ke `reservation_details.price_per_night` dan menghitung `reservations.total_amount` secara atomik dari `SUM(price_per_night * (check_out_date - check_in_date))`. |
| Check-in reservasi baru minimal hari ini (`BR-20`) | **Backend Application Logic** | Validasi tanggal pada endpoint buat/ubah reservasi (`check_in_date >= today`). |
| Autentikasi, otorisasi role, akun aktif, larangan nonaktif akun sendiri (`BR-13`, `BR-17`) | **Backend Application Logic** | Next.js Middleware + verifikasi sesi dan role di Route Handlers. |
| State machine status reservasi, syarat edit & hapus fisik (`BR-15`, `BR-18`, `BR-21`) | **Backend + Transaction Logic** | Validasi transisi pada baris reservasi yang dikunci dalam transaksi. |
| Kapasitas multi-kamar (`BR-06`) & larangan pesan kamar `perawatan` (`BR-03`) | **Transaction Logic** | Penguncian baris `rooms`, verifikasi `status <> 'perawatan'`, dan validasi `guest_count <= SUM(room_types.capacity)`. |
| Nominal bayar tidak melebihi sisa tagihan (`BR-11`) | **Transaction Logic** | Mengunci baris `reservations` (`FOR UPDATE`), menghitung `remaining_balance` terkini, lalu memvalidasi `0 < amount <= remaining_balance`. |
| Syarat bayar check-in/out & sinkronisasi status kamar (`BR-15`, `BR-19`) | **Transaction Logic** | Mengunci `reservations` dan seluruh `rooms` terkait (`FOR UPDATE`), memvalidasi `payment_status` dan kesiapan kamar, lalu memperbarui keduanya secara atomik. |
| Pencegahan double booking (`BR-04`, `BR-16`) | **Transaction Logic** | Row locking `rooms` terurut + pengecekan overlap reservasi aktif (Bagian 6.2). |

**Keterbatasan `CHECK` constraint PostgreSQL:**
- `CHECK` constraint hanya mengevaluasi satu baris pada tabel yang sama dan tidak dapat melakukan subquery lintas tabel, sehingga validasi kapasitas multi-kamar (`BR-06`), sisa tagihan (`BR-11`), status kamar (`BR-03`), dan overlap jadwal (`BR-04`) wajib ditegakkan pada lapisan transaksi.
- `BR-20` (`check_in_date >= CURRENT_DATE`) tidak boleh dipasang sebagai `CHECK` constraint karena PostgreSQL mengevaluasi ulang constraint pada setiap `UPDATE`; check-out di hari berikutnya maupun seeding data histori akan gagal.

### 6.2 Concurrency dan Pencegahan Double Booking

Pada isolasi default PostgreSQL (`READ COMMITTED`), pengecekan overlap dengan `SELECT` biasa rentan **race condition** jika dua petugas memesan kamar dan tanggal yang bertabrakan secara bersamaan.

**Alur transaksi anti-double-booking yang diterapkan:**
1. Mulai transaksi (`BEGIN`).
2. Kunci seluruh baris kamar target dalam urutan ID menaik untuk mencegah race condition sekaligus mencegah deadlock ketika dua transaksi memesan beberapa kamar secara bersamaan:
   `SELECT id, room_type_id, status FROM rooms WHERE id = ANY($roomIds) ORDER BY id FOR UPDATE`
3. Verifikasi seluruh kamar ditemukan, tidak ada yang berstatus `perawatan` (`BR-03`), dan total kapasitas memenuhi `guest_count` (`BR-06`).
4. Cek overlap pada `reservation_details` yang berelasi dengan `reservations` untuk `rd.room_id = ANY($roomIds)`, `r.status IN ('dipesan', 'check_in')`, dan `r.check_in_date < $newCheckOut AND r.check_out_date > $newCheckIn` (tambahkan `AND r.id <> $currentReservationId` saat edit).
5. Jika ditemukan konflik, lakukan `ROLLBACK` dan kembalikan error konflik (HTTP 409). Jika bebas konflik, simpan `reservations` dan `reservation_details` lalu `COMMIT`.

**Perbandingan dengan `EXCLUDE USING gist`:** PostgreSQL mendukung pencegahan overlap di level storage engine melalui `EXCLUDE USING gist` (`btree_gist` + `daterange`), tetapi memerlukan duplikasi rentang tanggal dan status aktif ke `reservation_details` beserta trigger sinkronisasi. Strategi `SELECT ... FOR UPDATE` pada `rooms` ditetapkan sebagai pendekatan utama karena cukup kuat untuk akses terpusat melalui Next.js Route Handlers sekaligus menjaga skema tetap 3NF tanpa ekstensi atau trigger tambahan.

---

## 7. Autentikasi, Otorisasi, dan Perlindungan Data Historis

### 7.1 Autentikasi dan Otorisasi
- Kredensial petugas disimpan pada `users` dengan `password_hash` berbasis `bcrypt` dan hanya diverifikasi di backend (nilai hash tidak pernah dikembalikan pada respon API).
- Autentikasi menggunakan token sesi bertanda tangan pada HTTP-only cookie tanpa tabel `sessions` di database, sehingga Next.js Middleware dapat memproteksi rute halaman dan rute khusus `admin` dengan cepat, sementara setiap Route Handler tetap memverifikasi sesi, peran (`admin`/`resepsionis`), serta status `users.is_active = TRUE` (`BR-13`, `BR-17`).

### 7.2 Perlindungan Data Historis
- **Pembatasan hapus fisik (`ON DELETE RESTRICT`):** Melindungi `room_types` yang memiliki kamar, `rooms` dan `guests` yang memiliki riwayat reservasi (`BR-12a`, `BR-14`), `users` yang pernah mencatat transaksi, serta `reservations` yang sudah memiliki baris di `payments` (`BR-21`).
- **Penonaktifan akun (`is_active = FALSE`):** Akun petugas tidak dihapus secara fisik agar referensi `created_by` dan `recorded_by` pada transaksi lama tetap valid. Admin juga dicegah oleh backend untuk menonaktifkan akun miliknya sendiri (`BR-17`).
- **Hapus fisik terbatas pada reservasi:** Hanya diizinkan untuk Admin pada reservasi berstatus `dipesan` tanpa transaksi pembayaran (`FR-12`, `BR-21`), dengan `ON DELETE CASCADE` pada `reservation_details`. Reservasi yang sudah `check_in`, `selesai`, `dibatalkan`, atau sudah dibayar tidak pernah dihapus.
- **Immutability harga dan pembayaran:** Snapshot `reservation_details.price_per_night` mengisolasi reservasi lama dari perubahan tarif (`BR-08`), dan pencatatan `refund` sebagai baris terpisah di `payments` menjaga rekam jejak kas tetap utuh.

---

## 8. Strategi Indexing

PostgreSQL otomatis membuat B-Tree index untuk seluruh `PRIMARY KEY` dan `UNIQUE` constraint (`users.username`, `guests.identity_number`, `room_types.name`, `rooms.room_number`, `reservations.reservation_code`, `reservation_details(reservation_id, room_id)`). Index tambahan difokuskan pada Foreign Key (yang tidak terindeks otomatis di PostgreSQL) serta pola pencarian, ketersediaan, dan pelaporan:

| No | Nama Index | Tabel & Kolom | Jenis | Query yang Didukung |
| :---: | :--- | :--- | :---: | :--- |
| 1 | `idx_rooms_room_type_id` | `rooms (room_type_id)` | B-Tree | Join `rooms -> room_types`, filter tipe kamar, dan cek `ON DELETE RESTRICT`. |
| 2 | `idx_rooms_status` | `rooms (status)` | B-Tree | Filter kamar non-perawatan dan metrik status kamar di Dashboard (`FR-18`). |
| 3 | `idx_guests_full_name_lower` | `guests (LOWER(full_name))` | B-Tree | Pencarian nama tamu case-insensitive (`FR-07`, `FR-10`). |
| 4 | `idx_guests_phone` | `guests (phone)` | B-Tree | Pencarian tamu berdasarkan nomor telepon (`FR-07`). |
| 5 | `idx_reservations_guest_id` | `reservations (guest_id)` | B-Tree | Riwayat reservasi pada detail tamu (`INF-03`) dan cek `ON DELETE RESTRICT` (`BR-12a`). |
| 6 | `idx_reservations_created_by` | `reservations (created_by)` | B-Tree | Relasi FK petugas pembuat dan audit riwayat petugas. |
| 7 | `idx_reservations_status_dates` | `reservations (status, check_in_date, check_out_date)` | Composite B-Tree | Cek overlap ketersediaan, jadwal check-in/out hari ini (`INF-09`), filter reservasi (`FR-10`), dan laporan hunian (`FR-19`). |
| 8 | `idx_res_details_room_id` | `reservation_details (room_id)` | B-Tree | Cek ketersediaan per `room_id` dan cek `ON DELETE RESTRICT` pada kamar. |
| 9 | `idx_payments_reservation_id` | `payments (reservation_id)` | B-Tree | Agregasi View `reservation_payment_summaries` dan riwayat pembayaran reservasi (`FR-10`, `FR-16`). |
| 10 | `idx_payments_date_type` | `payments (payment_date, transaction_type)` | Composite B-Tree | Filter riwayat pembayaran (`FR-17`) serta rekap arus kas bersih Dashboard (`FR-18`) dan Laporan (`FR-19`). |
| 11 | `idx_payments_recorded_by` | `payments (recorded_by)` | B-Tree | Relasi FK petugas pencatat transaksi keuangan. |

*Efisiensi:* Tidak dibuat index terpisah pada `reservation_details (reservation_id)` karena sudah menjadi prefix kolom pertama pada `uq_res_details_reservation_room (reservation_id, room_id)`. Kolom teks bebas (`description`, `address`, `notes`, `cancellation_reason`) dan kolom kardinalitas rendah yang jarang difilter terpisah (`floor`, `is_active`) tidak diindeks.

---

## 9. Validasi Desain dan Keputusan Final DDL

### 9.1 Ringkasan Validasi Desain

| Kriteria Validasi | Status | Ringkasan Pemenuhan |
| :--- | :---: | :--- |
| Dukungan penuh `FR-01` s.d. `FR-19` | Lolos | Seluruh modul autentikasi, master, ketersediaan, reservasi multi-room, pembayaran/refund, dan laporan terdukung oleh 7 tabel + 1 View. |
| Penegakan `BR-01` s.d. `BR-21` | Lolos | Seluruh aturan bisnis (termasuk `BR-01` s.d. `BR-13`) dipetakan tegas ke PostgreSQL constraint, backend logic, dan transaction logic (Bagian 6.1). |
| Ketepatan relasi & cardinality | Lolos | 7 relasi tervalidasi (termasuk `users -> payments`) tanpa relasi redundan. |
| Bebas redundansi berbahaya & tabel berlebih | Lolos | 3NF terpenuhi; `nights` & `subtotal` dihitung dinamis dari tanggal reservasi; `payment_status` dihitung via View; tidak ada tabel di luar cakupan PRD. |
| Reservasi multi-room & proteksi perubahan tarif | Lolos | Tabel `reservation_details` + snapshot `price_per_night` mengisolasi reservasi lama dari perubahan tarif (`BR-08`). |
| DP, pembayaran bertahap, lunas, dan refund | Lolos | Tabel `payments` dengan `transaction_type` (`pembayaran`/`refund`) + View `reservation_payment_summaries`. |
| Pencegahan double booking & kesederhanaan implementasi | Lolos | `SELECT ... FOR UPDATE ORDER BY id` pada `rooms` dalam transaksi mencegah race condition dan deadlock tanpa ekstensi rumit. |

### 9.2 Keputusan Final untuk Tahap SQL DDL

Seluruh keputusan teknis berikut telah ditetapkan sebagai acuan pembuatan SQL DDL dan migrasi PostgreSQL:

| Aspek | Keputusan Final |
| :--- | :--- |
| `reservation_details` | Menyimpan `(id, reservation_id, room_id, price_per_night, created_at)` tanpa kolom redundan `nights` dan `subtotal`. |
| Status pembayaran (`payment_status`) | Dihitung dinamis melalui PostgreSQL View `reservation_payment_summaries` (tanpa kolom fisik di `reservations` maupun `payments`). |
| Pencegahan double booking | Transaksi database + `SELECT ... FOR UPDATE ORDER BY id` pada `rooms` + pengecekan overlap reservasi aktif (tanpa `EXCLUDE USING gist`). |
| Strategi sesi autentikasi | Stateless signed HTTP-only cookie + Next.js Middleware + cek `users.is_active` di Route Handlers (tanpa tabel `sessions`). |
| Konvensi nama & nilai domain | Nama tabel dan kolom memakai bahasa Inggris `snake_case`; nilai status tetap bahasa Indonesia sesuai `BR-03`, `BR-09`, dan `BR-10` (`tersedia`/`terisi`/`perawatan`, `dipesan`/`check_in`/`selesai`/`dibatalkan`, `belum_bayar`/`dp`/`lunas`, `pembayaran`/`refund`). |
| Detail tipe kolom | Kolom status/kategori memakai `VARCHAR` + `CHECK` constraint; `payments.payment_method` memakai `'tunai'`, `'transfer_bank'`, `'qris_edc'`; `rooms.floor` memakai `SMALLINT` (`>= 1`, default `1`). |
