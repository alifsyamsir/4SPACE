# 4SPACE — Sistem Reservasi Hotel & Homestay

**4SPACE** adalah aplikasi web reservasi dan operasional hotel/homestay berskala kecil yang melayani **Guest (pengunjung baca-saja)**, **Tamu terdaftar** (booking kamar, pembayaran, konfirmasi *check-in*/*check-out*), **Resepsionis** (validasi booking, pembayaran, dan *check-in*/*check-out*), serta **Admin** (manajemen penuh, pengguna, dan laporan).

> **Catatan:** Pengunjung tanpa akun dapat melihat landing informasi hotel & ketersediaan di `/` secara *read-only*, sedangkan akun **Tamu** dapat mendaftar mandiri melalui `/register`.

---

## Daftar Isi

- [1. Fitur Utama](#1-fitur-utama)
- [2. Peran Pengguna & Hak Akses](#2-peran-pengguna--hak-akses)
- [3. Arsitektur Frontend](#3-arsitektur-frontend)
- [4. Arsitektur Backend & Basis Data](#4-arsitektur-backend--basis-data)
- [5. Simulasi Penginstalan & Menjalankan Web](#5-simulasi-penginstalan--menjalankan-web)
- [6. Akun & Skenario Simulasi (`seed.sql`)](#6-akun--skenario-simulasi-seedsql)
- [7. Troubleshooting Umum](#7-troubleshooting-umum)

---

## 1. Fitur Utama

### Portal Pengunjung / Mode Guest (`/`, `/guest` — Read-Only Tanpa Login)
- Dapat diakses oleh pengunjung yang belum memiliki akun langsung di `/` atau melalui tombol **"Masuk sebagai Pengunjung (Guest)"** pada halaman `/login`.
- Menampilkan informasi profil hotel, lokasi, jam *check-in*/*check-out*, kontak resepsionis, fasilitas utama, katalog tipe kamar, status kamar tersedia & seluruh unit kamar, serta daftar tamu yang sedang menginap (*check-in* aktif) secara **realtime** (auto-refresh setiap 10 detik + tombol segarkan manual).
- Bersifat **hanya membaca (*read-only*)** dan melindungi privasi tamu (tidak menampilkan nomor identitas, telepon, email, alamat, maupun rincian tagihan).
- Setiap tombol **Reservasi** pada mode Guest langsung mengarahkan pengunjung ke halaman `/login?redirect=/reservasi/baru`.

### Portal Tamu Terdaftar (`/portal-tamu` & `/register` — Role `tamu`)
- Pengunjung dapat membuat akun tamu baru secara mandiri di `/register` (`POST /api/auth/register`) atau masuk dengan akun tamu yang sudah terdaftar.
- **Hak Akses Role `tamu`:**
  - Mengajukan **booking kamar** baru (status validasi booking awal: `menunggu`).
  - Melakukan **pembayaran** atas reservasi miliknya sendiri (status validasi pembayaran awal: `menunggu`).
  - Mengirim **konfirmasi check-in** dan **konfirmasi check-out** kepada resepsionis.
  - Melihat riwayat reservasi & pembayaran miliknya sendiri serta membatalkan booking berstatus `dipesan`.
- **Validasi oleh Resepsionis (dan Admin):**
  - Resepsionis memvalidasi **booking kamar** (`Setujui` / `Tolak`), **pembayaran** (`Validasi` / `Tolak`), serta **konfirmasi check-in** dan **konfirmasi check-out** langsung dari panel *Antrean Validasi Resepsionis* di `/dashboard`, `/reservasi/[id]`, maupun `/pembayaran`.

### Autentikasi & Keamanan Sesi
- Login menggunakan **username** dan **password** yang di-hash dengan `bcryptjs`.
- Sesi menggunakan **stateless signed JWT** (`jose`, HS256) yang disimpan di **HTTP-only cookie** (`session`) dengan masa berlaku 8 jam.
- Akun berstatus nonaktif (`is_active = false`) otomatis ditolak saat login maupun saat melakukan request API.

### Dashboard Operasional Harian (`/dashboard`)
- **KPI Ringkas:** Tingkat hunian hari ini (%), jumlah kamar tersedia, jadwal aktivitas *check-in* dan *check-out* hari ini, serta **pendapatan bersih bulan ini** (khusus Admin).
- **Visualisasi SVG Kustom:** Grafik tren hunian/pendapatan 7 hari terakhir dan *donut chart* distribusi status kamar (`Tersedia`, `Terisi`, `Perawatan`).
- **Jadwal Hari Ini:** Daftar tamu yang dijadwalkan *check-in* maupun *check-out* pada tanggal berjalan beserta tombol aksi cepat.

### Cek Ketersediaan Kamar (`/ketersediaan`)
- Pencarian kamar kosong berdasarkan rentang tanggal `check_in_date` dan `check_out_date`.
- Filter opsional berdasarkan tipe kamar dan kapasitas minimum tamu.
- Validasi otomatis untuk mencegah bentrok jadwal (*overlap*): dua rentang bertabrakan jika `check_in_baru < check_out_lama` dan `check_out_baru > check_in_lama`, sehingga tamu baru tetap bisa *check-in* tepat di tanggal *check-out* tamu sebelumnya.
- Kamar berstatus `perawatan` otomatis dikecualikan dari hasil ketersediaan.

### Manajemen Reservasi (`/reservasi`)
- **Multi-Kamar dalam Satu Transaksi:** Mendukung pemesanan lebih dari satu kamar (bahkan berbeda tipe) dalam satu kode reservasi unik (`RSV-...`).
- **Price Snapshot:** Harga per malam disimpan ke tabel `reservation_details` saat reservasi dibuat/diubah agar perubahan tarif master tidak memengaruhi tagihan reservasi lama.
- **Validasi Kapasitas & Anti-Overlap Atomik:** Diperiksa ulang di backend dalam transaksi PostgreSQL dengan penguncian baris (`SELECT ... FOR UPDATE`).
- **Operasional Siklus Reservasi:**
  - **Ubah Reservasi (`/reservasi/[id]/edit`):** Hanya diizinkan selama status masih `dipesan`.
  - **Check-in:** Wajib sudah memiliki pembayaran minimal berstatus `dp` atau `lunas`; otomatis mengubah status kamar menjadi `terisi`.
  - **Check-out:** Wajib berstatus pembayaran `lunas`; otomatis mengembalikan status kamar menjadi `tersedia`.
  - **Pembatalan:** Hanya untuk status `dipesan`; jika sudah ada pembayaran masuk bersih, sistem otomatis mencatat transaksi `refund` penuh.
  - **Hapus Fisik (Khusus Admin):** Hanya diizinkan untuk reservasi berstatus `dipesan` yang belum memiliki riwayat transaksi pembayaran sama sekali.

### Manajemen Pembayaran & Refund (`/pembayaran`)
- Pencatatan pembayaran bertahap (DP, cicilan, pelunasan) dengan metode `tunai`, `transfer_bank`, atau `qris_edc`.
- Perhitungan `total_paid`, `total_refunded`, `net_paid`, `remaining_balance`, dan `payment_status` (`belum_bayar`, `dp`, `lunas`) dihitung secara dinamis oleh database view `reservation_payment_summaries`.
- Pembayaran tidak boleh melebihi sisa tagihan.

### Manajemen Tamu (`/tamu`)
- CRUD data tamu (nama lengkap, nomor identitas unik, nomor telepon, email, alamat) dan pencarian cepat.
- Halaman detail tamu (`/tamu/[id]`) menampilkan seluruh riwayat reservasi tamu terkait.
- Tamu yang sudah memiliki riwayat reservasi tidak dapat dihapus.

### Manajemen Kamar & Tipe Kamar (`/kamar`, `/tipe-kamar`)
- Daftar kamar (nomor kamar, lantai, tipe, status `tersedia`/`terisi`/`perawatan`) dan master tipe kamar (nama, deskripsi, kapasitas, tarif per malam).
- **Resepsionis** hanya memiliki akses lihat (*read-only*); **Admin** dapat menambah, mengubah, dan menghapus (selama tidak melanggar relasi data).

### Laporan & Manajemen Pengguna (Khusus Admin)
- **Laporan (`/laporan`):** Rekap tingkat hunian dan arus kas bersih (`total pembayaran masuk - total refund`) berdasarkan rentang tanggal serta filter tipe kamar.
- **Manajemen Pengguna (`/pengguna`):** Kelola akun `admin` dan `resepsionis`, ubah kata sandi, dan aktif/nonaktifkan akun (Admin tidak dapat menonaktifkan akun miliknya sendiri).

---

## 2. Peran Pengguna & Hak Akses

| Modul / Fitur | Admin | Resepsionis |
| :--- | :---: | :---: |
| Login & Logout | Ya | Ya |
| Dashboard Operasional | Ya (lengkap dengan metrik pendapatan) | Ya (tanpa angka pendapatan) |
| Cek Ketersediaan Kamar | Ya | Ya |
| Data Tamu (Lihat, Tambah, Ubah, Hapus jika tanpa reservasi) | Ya | Ya |
| Reservasi (Lihat, Buat, Ubah, Batalkan, Check-in/Out) | Ya | Ya |
| Hapus Fisik Reservasi (`dipesan` tanpa pembayaran) | Ya | Tidak |
| Pembayaran & Riwayat Refund | Ya | Ya |
| Tipe Kamar & Daftar Kamar (Lihat) | Ya | Ya |
| Tipe Kamar & Daftar Kamar (Tambah, Ubah, Hapus) | Ya | Tidak |
| Laporan Keuangan & Hunian (`/laporan`) | Ya | Tidak |
| Manajemen Akun Pengguna (`/pengguna`) | Ya | Tidak |

---

## 3. Arsitektur Frontend

Frontend dibangun menggunakan **Next.js 16 (App Router)**, **React 19**, dan **Tailwind CSS v4** dengan gaya antarmuka *Modern Hospitality SaaS* (cerah, kontras tinggi di sidebar, ramah operasional *front desk*).

### Struktur Direktori Frontend (`src/`)
- **Halaman Publik & Root:**
  - `src/app/page.js` & `src/components/guest/GuestLandingClient.jsx` — Landing page publik (Mode Guest / Read-Only) untuk profil hotel, katalog tipe kamar, ketersediaan kamar, dan daftar tamu aktif secara realtime.
  - `src/app/guest/page.js` — Mengarahkan (`/guest`) ke `/`.
  - `src/app/login/page.js` — Halaman login petugas beserta tombol masuk ke mode Guest (`/`).
  - `src/app/layout.js` & `src/app/globals.css` — Root layout (`lang="id"`), pembungkus `ToastProvider` & `AuthProvider`, serta konfigurasi Tailwind CSS v4.
- **Halaman Internal Terproteksi (`src/app/(app)/`):**
  - `layout.js` — Membungkus seluruh halaman internal dengan `RouteGuard` dan `SidebarLayout`.
  - `dashboard/page.js` — Dashboard KPI, grafik, dan jadwal hari ini.
  - `ketersediaan/page.js` — Pencarian kamar kosong per rentang tanggal.
  - `reservasi/page.js` — Daftar, filter, dan pencarian reservasi.
  - `reservasi/baru/page.js` — Formulir pembuatan reservasi baru (multi-kamar).
  - `reservasi/[id]/page.js` — Detail reservasi, aksi check-in/check-out/batal/hapus, dan riwayat pembayaran.
  - `reservasi/[id]/edit/page.js` — Formulir ubah reservasi berstatus `dipesan`.
  - `pembayaran/page.js` — Daftar transaksi pembayaran & refund.
  - `tamu/page.js` & `tamu/[id]/page.js` — Daftar tamu dan detail profil + riwayat reservasi.
  - `kamar/page.js` & `tipe-kamar/page.js` — Inventaris kamar dan kategori tipe kamar.
  - `laporan/page.js` — Laporan hunian & pendapatan (khusus Admin).
  - `pengguna/page.js` — Manajemen akun staf (khusus Admin).
- **Komponen & Utilitas UI (`src/components/` & `src/lib/api/`):**
  - `components/layout/SidebarLayout.jsx` — Kerangka sidebar navigasi kondisional berdasarkan `user.role` dan header responsif.
  - `components/providers/AuthProvider.jsx` — Context autentikasi, sinkronisasi sesi (`/api/auth/me`), serta interceptor respons `401` dan `403`.
  - `components/auth/RouteGuard.jsx` — Penjaga rute sisi klien (*Role-Based Access Control*).
  - `components/dashboard/DashboardCharts.jsx` — Komponen grafik tren dan donut chart berbasis SVG murni.
  - `components/payments/PaymentModal.jsx` — Modal pencatatan pembayaran baru.
  - `components/ui/*` — Komponen reusable: `DataTable`, `Modal`, `ConfirmDialog`, `FormField`, `PageHeader`, `StatusBadge`, `CurrencyText`, `ToastProvider`.
  - `lib/api/client.js` & `lib/api/endpoints.js` — HTTP client `fetch` terpusat dan kontrak endpoint REST API.

---

## 4. Arsitektur Backend & Basis Data

Backend berjalan langsung di atas **Next.js Route Handlers** (`src/app/api/*`) tanpa server terpisah, dengan pemisahan logika bisnis ke *service layer* (`src/lib/services/*`) dan koneksi **PostgreSQL** menggunakan library `pg`.

### Lapisan Keamanan & Request Lifecycle
1. **Edge/Request Proxy (`src/proxy.js`):**
   Menggunakan konvensi `proxy` pada Next.js 16 untuk memverifikasi cookie `session` sebelum permintaan diteruskan ke halaman terproteksi (`/dashboard`, `/reservasi`, `/laporan`, `/pengguna`, dll.) maupun endpoint `/api/*` (kecuali `/api/auth/login` dan `/api/auth/logout`). Rute `/laporan`, `/pengguna`, `/api/users/*`, dan `/api/reports/*` dibatasi khusus untuk role `admin`.
2. **Validasi Ulang di Route Handler (`src/lib/auth.js`):**
   Setiap endpoint memanggil `requireAuth(request, roles)` yang membaca ulang status `is_active` dan `role` pengguna langsung dari tabel `users` di PostgreSQL.
3. **Database Pool & Transaksi (`src/lib/db.js`):**
   Menggunakan `pg.Pool` (dengan parser tipe `BIGINT` -> Number, `NUMERIC` -> Number, dan `DATE` -> string `YYYY-MM-DD` agar bebas pergeseran zona waktu) serta helper `withTransaction(fn)` untuk operasi atomik (`BEGIN` / `COMMIT` / `ROLLBACK`).
4. **Penanganan Error & Validasi (`src/lib/http.js`, `src/lib/validators.js`, `src/lib/dates.js`):**
   Mengembalikan format JSON konsisten (`{ success, message, data, meta, errors }`), menerjemahkan pelanggaran constraint PostgreSQL (`23505`, `23503`, `23514`) menjadi status HTTP `409`/`422`, dan memakai zona waktu properti dari `APP_TIMEZONE` (default `Asia/Makassar`).

### Daftar Endpoint REST API (`src/app/api/`)

| Kelompok | Method & Endpoint | Deskripsi |
| :--- | :--- | :--- |
| **Publik (Guest)** | `GET /api/public/hotel-overview` | Informasi hotel, tipe kamar, kamar tersedia, & tamu aktif realtime (tanpa login) |
| **Auth** | `POST /api/auth/login` | Login petugas dan set HTTP-only cookie sesi |
| | `POST /api/auth/logout` | Hapus cookie sesi |
| | `GET /api/auth/me` | Ambil profil pengguna yang sedang login |
| **Dashboard** | `GET /api/dashboard` | Metrik harian, status kamar, jadwal hari ini (+ pendapatan untuk Admin) |
| **Ketersediaan** | `GET /api/availability` | Cek kamar tersedia pada rentang tanggal tertentu |
| **Reservasi** | `GET /api/reservations` / `POST /api/reservations` | Daftar/filter reservasi & buat reservasi baru |
| | `GET` / `PUT` / `DELETE /api/reservations/[id]` | Detail, ubah (`dipesan`), atau hapus fisik (Admin) |
| | `POST /api/reservations/[id]/check-in` | Proses check-in tamu |
| | `POST /api/reservations/[id]/check-out` | Proses check-out tamu |
| | `POST /api/reservations/[id]/cancel` | Batalkan reservasi (+ refund otomatis bila ada bayar) |
| **Pembayaran** | `GET /api/payments` / `POST /api/payments` | Riwayat transaksi pembayaran & catat pembayaran baru |
| **Tamu** | `GET` / `POST /api/guests` | Daftar/cari tamu & tambah tamu baru |
| | `GET` / `PUT` / `DELETE /api/guests/[id]` | Detail (beserta riwayat reservasi), ubah, atau hapus tamu |
| **Kamar** | `GET` / `POST /api/rooms` | Daftar kamar & tambah kamar (Admin) |
| | `GET` / `PUT` / `DELETE /api/rooms/[id]` | Detail, ubah, atau hapus kamar (Admin) |
| **Tipe Kamar** | `GET` / `POST /api/room-types` | Daftar tipe kamar & tambah tipe kamar (Admin) |
| | `GET` / `PUT` / `DELETE /api/room-types/[id]` | Detail, ubah, atau hapus tipe kamar (Admin) |
| **Pengguna** | `GET` / `POST /api/users` | Daftar & tambah akun staf (khusus Admin) |
| | `GET` / `PUT /api/users/[id]` | Detail & ubah akun/status aktif staf (khusus Admin) |
| **Laporan** | `GET /api/reports` | Laporan tingkat hunian & arus kas bersih (khusus Admin) |

### Skema Basis Data (`database/schema.sql`)
- **Tabel Master:** `users`, `guests`, `room_types`, `rooms`
- **Tabel Transaksi:** `reservations`, `reservation_details`, `payments`
- **View:** `reservation_payment_summaries` (menghitung total bayar, total refund, net paid, sisa tagihan, dan `payment_status`)

Dokumentasi desain lebih lanjut tersedia di folder `docs/` (`PRD.md`, `DATABASE_DESIGN.md`, `ERD.md`, `design.md`).

---

## 5. Simulasi Penginstalan & Menjalankan Web

Berikut panduan langkah demi langkah untuk menjalankan **4SPACE** di lingkungan lokal (*local development*).

### Prasyarat Sistem
Pastikan perangkat Anda sudah terpasang:
1. **Node.js** (disarankan **v20 LTS** atau lebih baru) dan **npm**.
2. **PostgreSQL** (misalnya versi 15, 16, atau 17) beserta utilitas CLI `psql` (atau pgAdmin / DBeaver).
3. **Git** (opsional, jika melakukan clone repositori).

Cek versi Node.js, npm, dan psql di terminal:
```bash
node -v
npm -v
psql --version
```

---

### Langkah 1: Masuk ke Direktori Proyek
Jika meng-clone dari repositori:
```bash
git clone <url-repositori-anda>
cd 4SPACE
```
*(Jika kode sudah berada di folder lokal, langsung buka terminal di folder root proyek yang berisi `package.json`.)*

---

### Langkah 2: Instal Dependensi Node.js
```bash
npm install
```
Perintah ini akan menginstal `next`, `react`, `react-dom`, `pg`, `bcryptjs`, `jose`, `tailwindcss`, dan dependensi lainnya sesuai `package.json`.

---

### Langkah 3: Buat Database PostgreSQL & Jalankan Skema + Seed

1. **Buat database baru** (misalnya bernama `db_4space`) melalui terminal `psql`:
   ```bash
   psql -U postgres -c "CREATE DATABASE db_4space;"
   ```
   *(Masukkan password user `postgres` Anda jika diminta. Jika menggunakan pgAdmin, buat database kosong bernama `db_4space` melalui UI.)*

2. **Impor struktur tabel, index, dan view (`database/schema.sql`):**
   ```bash
   psql -U postgres -d db_4space -f database/schema.sql
   ```

3. **Impor data simulasi (`database/seed.sql`):**
   ```bash
   psql -U postgres -d db_4space -f database/seed.sql
   ```
   > `seed.sql` bersifat **idempotent** (aman dijalankan ulang tanpa menduplikasi data). Tanggal pada data reservasi dan pembayaran dihitung relatif terhadap `CURRENT_DATE` agar skenario jadwal hari ini selalu relevan kapan pun seed dijalankan.

---

### Langkah 4: Konfigurasi Environment Variables

Salin file `.env.example` menjadi `.env`:

- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **Linux / macOS / Git Bash:**
  ```bash
  cp .env.example .env
  ```

Buka file `.env` dan sesuaikan isinya:
```env
# Application
NODE_ENV=development
APP_URL=http://localhost:3000
APP_TIMEZONE=Asia/Makassar

# PostgreSQL Connection
DATABASE_URL=postgresql://postgres:PASSWORD_POSTGRES_ANDA@localhost:5432/db_4space

# Authentication (wajib diisi teks acak minimal 32 karakter)
JWT_SECRET=ganti_dengan_string_acak_yang_panjangnya_minimal_32_karakter
```

Anda dapat membuat `JWT_SECRET` acak secara cepat menggunakan Node.js di terminal:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

### Langkah 5: Jalankan Aplikasi Web

#### Mode Development (Disarankan untuk Pengembangan & Pengujian)
```bash
npm run dev
```

#### Atau Simulasi Mode Production
```bash
npm run build
npm run start
```

Setelah server berjalan, buka browser dan akses:
```text
http://localhost:3000
```
Aplikasi otomatis mengarahkan ke `/login` jika belum ada sesi aktif, lalu ke `/dashboard` setelah login berhasil.

### Script NPM Tambahan
| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server development Next.js |
| `npm run build` | Membangun bundle produksi Next.js |
| `npm run start` | Menjalankan hasil build produksi |
| `npm run lint` | Menjalankan pemeriksaan ESLint |

---

## 6. Akun & Skenario Simulasi (`seed.sql`)

Setelah menjalankan `database/seed.sql`, Anda dapat langsung menguji seluruh fitur menggunakan akun dan data simulasi berikut:

### Daftar Akun Login

#### Akun Petugas Internal
| Username | Password | Role | Status | Kegunaan Pengujian |
| :--- | :--- | :--- | :--- | :--- |
| `admin` | `Admin123!` | `admin` | Aktif | Akses penuh semua modul, termasuk `/laporan`, `/pengguna`, dan hapus fisik |
| `resepsionis1` | `Resep123!` | `resepsionis` | Aktif | Pengujian operasional front-desk, validasi tamu, & pembatasan akses Admin |
| `resepsionis2` | `Resep123!` | `resepsionis` | Aktif | Akun resepsionis alternatif untuk jejak petugas |
| `staf_nonaktif` | `Nonaktif123!` | `resepsionis` | **Nonaktif** | Menguji penolakan login untuk akun nonaktif |

#### Akun Tamu (Terhubung ke Data Dummy `guests`, Password: `Tamu123!`)
| Username | Password | Nama Tamu | Role | Keterangan Data Dummy |
| :--- | :--- | :--- | :--- | :--- |
| `yuyu` | `Tamu123!` | yuyu gafar | `tamu` | Histori `RSV-SEED-001` & reservasi mendatang `RSV-SEED-008` |
| `nita` | `Tamu123!` | Nita H. | `tamu` | Sedang `check_in` (`RSV-SEED-003`, status bayar `dp`) |
| `zahwa` | `Tamu123!` | Zahwa dwi putri | `tamu` | Sedang `check_in` (`RSV-SEED-004`, `lunas`, konfirmasi check-out menunggu validasi) |
| `nurhayu` | `Tamu123!` | Nurhayu Fiantika | `tamu` | `RSV-SEED-005` (`dipesan`, DP tervalidasi, konfirmasi check-in menunggu validasi) |
| `anita` | `Tamu123!` | Anita Aminarti | `tamu` | `RSV-SEED-006` (`dipesan`, `belum_bayar`) |
| `alim` | `Tamu123!` | Alim Naufal | `tamu` | `RSV-SEED-007` (`lunas`) & `RSV-SEED-010` (booking & pembayaran DP menunggu validasi) |
| `alif` | `Tamu123!` | Alif Syamsir | `tamu` | Histori `RSV-SEED-002` & `RSV-SEED-009` (`dibatalkan` + refund) |
| `rayyan` | `Tamu123!` | Rayyan Izdihar | `tamu` | Belum memiliki reservasi (siap uji booking pertama / hapus tamu) |

### Ringkasan Data Simulasi yang Tersedia
- **4 Tipe Kamar:** `Standard` (Rp 300.000, kap. 2), `Superior` (Rp 400.000, kap. 2), `Deluxe` (Rp 550.000, kap. 3), `Family Suite` (Rp 800.000, kap. 4).
- **12 Unit Kamar (Lantai 1–3):** 7 `tersedia`, 3 `terisi` (kamar `102`, `202`, `301`), dan 2 `perawatan` (kamar `104`, `204`). Kamar `303` belum memiliki riwayat reservasi (siap untuk uji hapus kamar oleh Admin).
- **8 Data Tamu:** 7 tamu memiliki riwayat reservasi dan 1 tamu (`Rayyan Izdihar`) tanpa reservasi (siap untuk uji hapus tamu).
- **9 Skenario Reservasi (`RSV-SEED-001` s.d. `RSV-SEED-009`):**
  - `RSV-SEED-003` (`check_in`, status bayar `dp`) — uji pelunasan sebelum *check-out*.
  - `RSV-SEED-004` (`check_in`, multi-kamar `202` & `301`, jadwal *check-out* **hari ini**, `lunas`) — siap uji tombol **Check-out**.
  - `RSV-SEED-005` (`dipesan`, jadwal *check-in* **hari ini**, status bayar `dp`) — siap uji tombol **Check-in**.
  - `RSV-SEED-006` (`dipesan`, jadwal *check-in* **hari ini**, `belum_bayar`) — uji penolakan *check-in* sebelum DP dan uji hapus fisik oleh Admin.
  - `RSV-SEED-008` (`dipesan`, kamar `103` *back-to-back* tepat di tanggal *check-out* `RSV-SEED-005`) — uji aturan *anti-overlap*.
  - `RSV-SEED-009` (`dibatalkan`) — contoh reservasi batal dengan transaksi `refund` penuh.

---

## 7. Troubleshooting Umum

- **`JWT_SECRET belum diatur di environment variable.`**
  Pastikan file `.env` sudah dibuat di root proyek dan variabel `JWT_SECRET` sudah terisi (minimal 32 karakter), lalu restart server `npm run dev`.
- **Error koneksi PostgreSQL (`ECONNREFUSED` atau `password authentication failed`)**
  Pastikan service PostgreSQL aktif di komputer Anda, port sesuai (`5432`), dan kredensial serta nama database pada `DATABASE_URL` di `.env` sudah benar.
- **Error `relation "..." does not exist` saat membuka web**
  Pastikan `database/schema.sql` sudah dijalankan pada database yang sama dengan yang tertulis di `DATABASE_URL`.
- **Login gagal padahal username dan password benar**
  Pastikan `database/seed.sql` sudah berhasil diimpor dan akun tidak berstatus `is_active = false` (seperti `staf_nonaktif`).
