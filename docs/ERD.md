# Entity Relationship Diagram (ERD) Final
## 4SPACE: Sistem Reservasi Hotel & Homestay

| Informasi | Detail |
| :--- | :--- |
| **Proyek** | 4SPACE (Sistem Reservasi Hotel & Homestay) |
| **Acuan** | [PRD.md](./PRD.md) (v2.0 Final) dan [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) |
| **Format Diagram** | Mermaid Crow's Foot (sumber mandiri yang dapat diedit: [erd.mmd](./erd.mmd)) |
| **Status** | Final (tersinkronisasi penuh dengan `PRD.md` dan `DATABASE_DESIGN.md`) |


## 1. ERD Final 4SPACE (Notasi Crow's Foot)

Diagram berikut identik dengan file sumber yang dapat diedit pada [erd.mmd](./erd.mmd). Penanda: `PK` = Primary Key, `FK` = Foreign Key, `UK` = Unique Key, `"nullable"` = boleh bernilai `NULL` (atribut lainnya `NOT NULL`).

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

---

## 3. Ringkasan Relasi Antarentitas

| No | Relasi (Parent -> Child) | Notasi | Kardinalitas | Optionality | Foreign Key & Aturan Hapus | Dasar Aturan Bisnis |
| :---: | :--- | :---: | :---: | :--- | :--- | :--- |
| 1 | `room_types` -> `rooms` | `\|\|--o{` | `1 : N` | Parent opsional (`0..N`), Child wajib (`1`) | `rooms.room_type_id` -> `room_types.id` (`ON DELETE RESTRICT`) | Setiap kamar wajib memiliki satu tipe kamar (`BR-02`); tipe kamar yang masih memiliki kamar tidak dapat dihapus (`BR-14`). |
| 2 | `guests` -> `reservations` | `\|\|--o{` | `1 : N` | Parent opsional (`0..N`), Child wajib (`1`) | `reservations.guest_id` -> `guests.id` (`ON DELETE RESTRICT`) | Satu reservasi dimiliki tepat satu tamu (`BR-07`); tamu yang masih memiliki reservasi tidak dapat dihapus (`BR-12`). |
| 3 | `users` -> `reservations` | `\|\|--o{` | `1 : N` | Parent opsional (`0..N`), Child wajib (`1`) | `reservations.created_by` -> `users.id` (`ON DELETE RESTRICT`) | Mencatat petugas pembuat reservasi; akun petugas dinonaktifkan via `is_active`, bukan dihapus (`BR-14`). |
| 4 | `users` -> `payments` | `\|\|--o{` | `1 : N` | Parent opsional (`0..N`), Child wajib (`1`) | `payments.recorded_by` -> `users.id` (`ON DELETE RESTRICT`) | Mencatat petugas penerima pembayaran atau pemroses refund (`FR-16`, `FR-17`). |
| 5 | `reservations` -> `reservation_details` | `\|\|--\|{` | `1 : N` | Parent wajib minimal 1 (`1..N`), Child wajib (`1`) | `reservation_details.reservation_id` -> `reservations.id` (`ON DELETE CASCADE`) | Pola header-detail mendukung reservasi 1 maupun banyak kamar (`BR-07`). `CASCADE` hanya terpakai pada hapus fisik reservasi `dipesan` tanpa pembayaran oleh Admin (`FR-12`, `BR-21`). |
| 6 | `rooms` -> `reservation_details` | `\|\|--o{` | `1 : N` | Parent opsional (`0..N`), Child wajib (`1`) | `reservation_details.room_id` -> `rooms.id` (`ON DELETE RESTRICT`) | Menyelesaikan relasi `M:N` reservasi-kamar; pasangan `(reservation_id, room_id)` unik; kamar berriwayat reservasi tidak dapat dihapus (`BR-14`). |
| 7 | `reservations` -> `payments` | `\|\|--o{` | `1 : N` | Parent opsional (`0..N`), Child wajib (`1`) | `payments.reservation_id` -> `reservations.id` (`ON DELETE RESTRICT`) | Mendukung 0 (belum bayar), 1 (lunas langsung), atau banyak transaksi (DP, cicilan, refund). `RESTRICT` melindungi reservasi berbayar dari penghapusan fisik (`BR-21`). |

---

## 4. Batas Tanggung Jawab ERD vs Logika Implementasi

ERD merepresentasikan struktur data dan integritas referensial. Aturan operasional berikut **tidak** dimodelkan sebagai relasi tambahan di ERD, melainkan ditegakkan pada lapisan constraint SQL, View, dan transaksi backend:

- **Nilai domain status & transaksi:** `rooms.status` (`tersedia`, `terisi`, `perawatan`), `reservations.status` (`dipesan`, `check_in`, `selesai`, `dibatalkan`), `payments.transaction_type` (`pembayaran`, `refund`), `payments.payment_method` (`tunai`, `transfer_bank`, `qris_edc`), dan `users.role` (`admin`, `resepsionis`) ditegakkan dengan `CHECK` constraint.
- **Aturan tanggal & anti-overlap (`BR-04`, `BR-05`, `BR-16`, `BR-20`):** `check_out_date > check_in_date` ditegakkan dengan `CHECK` constraint; `check_in_date >= hari ini` pada reservasi baru divalidasi di backend; pencegahan double booking ditangani di dalam transaksi database dengan `SELECT ... FOR UPDATE ORDER BY id` pada `rooms` diikuti pengecekan irisan tanggal reservasi aktif.
- **Kapasitas multi-kamar (`BR-06`) & kamar perawatan (`BR-03`):** Divalidasi di dalam transaksi pembuatan/pengubahan reservasi terhadap `SUM(room_types.capacity)` dan `rooms.status <> 'perawatan'`.
- **Perhitungan malam, subtotal, & status pembayaran (`BR-08`, `BR-10`, `BR-11`):** Jumlah malam (`check_out_date - check_in_date`) dan subtotal kamar (`price_per_night * jumlah_malam`) dihitung dinamis; `reservations.total_amount` dihitung atomik di backend; status pembayaran (`belum_bayar`, `dp`, `lunas`) dan `remaining_balance` dihitung melalui PostgreSQL View `reservation_payment_summaries`.
- **Transisi status & syarat pembayaran (`BR-15`, `BR-19`):** Check-in (minimal `dp`/`lunas`, kamar -> `terisi`), check-out (wajib `lunas`, kamar -> `tersedia`), pembatalan (auto-refund jika `net_paid > 0`), dan edit reservasi (`dipesan`, auto-refund jika biaya turun di bawah `net_paid`) dijalankan secara atomik dalam transaksi backend.

---

## 5. Catatan Desain untuk Tahap SQL DDL

Seluruh keputusan teknis telah diselaraskan antara ERD ini dan `DATABASE_DESIGN.md` sebagai acuan langsung pembuatan script PostgreSQL DDL:

- **Tipe kunci & nominal:** Primary key memakai `BIGINT GENERATED ALWAYS AS IDENTITY`; nominal uang memakai `NUMERIC(12,0)` dengan `CHECK (> 0)`; lantai kamar (`rooms.floor`) memakai `SMALLINT` (`>= 1`, default `1`).
- **Tipe kolom status & nilai domain:** Memakai `VARCHAR` + `CHECK` constraint dengan nilai status berbahasa Indonesia sesuai `BR-03`, `BR-09`, dan `BR-10` (`tersedia`/`terisi`/`perawatan`, `dipesan`/`check_in`/`selesai`/`dibatalkan`, `belum_bayar`/`dp`/`lunas`, `pembayaran`/`refund`, `tunai`/`transfer_bank`/`qris_edc`).
- **Constraint & View wajib:** Pasangan `UNIQUE (reservation_id, room_id)` pada `reservation_details`; PostgreSQL View `reservation_payment_summaries` untuk `payment_status` dan `remaining_balance` (tanpa kolom fisik `payment_status`); tidak menambahkan tabel `sessions` maupun `EXCLUDE USING gist`.
- **Indexing & timestamp:** Seluruh Foreign Key (kecuali `reservation_details.reservation_id` yang sudah menjadi prefix `UNIQUE`) dibuatkan index B-Tree sesuai Bagian 8 pada `DATABASE_DESIGN.md`; kolom `updated_at` pada 5 tabel (`users`, `guests`, `room_types`, `rooms`, `reservations`) diperbarui konsisten saat `UPDATE`.
