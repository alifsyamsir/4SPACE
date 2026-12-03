# Design System & Frontend UI Blueprint — 4SPACE

Dokumen ini menjadi panduan resmi implementasi antarmuka pengguna (*frontend*) **4SPACE (Sistem Manajemen Operasional Hotel & Homestay)**. Seluruh standar visual, komponen, tata letak halaman, serta aturan interaksi dirancang agar sinkron 100% dengan spesifikasi `PRD.md` dan kontrak REST API *backend*.

---

## 1. Filosofi Desain & Identitas Visual

4SPACE mengadopsi gaya **Modern Hospitality SaaS**: bersih, terang, terstruktur, dan ramah untuk operasional meja depan (*front-desk*). Desain ini mempertahankan struktur *layout* berbasis kartu dan hierarki metrik yang tegas, namun menghindari warna gelap ekstrem agar resepsionis maupun admin tetap nyaman membaca tabel panjang dan mengisi formulir reservasi sepanjang hari.

### 1.1 Palet Warna Utama (Tailwind CSS)

| Peran Elemen | Kelas Tailwind | Kode Hex | Penggunaan Spesifik |
| :--- | :--- | :--- | :--- |
| **Canvas Utama** | `bg-slate-50` | `#F8FAFC` | Latar belakang utama area kerja agar kartu putih menonjol. |
| **Surface / Kartu** | `bg-white` + `border-slate-200` | `#FFFFFF` | Wadah KPI card, tabel data, form, dan dialog modal. |
| **Sidebar Navigasi** | `bg-slate-900` | `#0F172A` | Jangkar navigasi sisi kiri dengan kontras tinggi (`text-slate-300`, aktif `bg-emerald-600 text-white`). |
| **Primary Action** | `bg-emerald-600` (`hover:bg-emerald-700`) | `#059669` | Tombol aksi utama (*Tambah Reservasi*, *Simpan*, *Check-in*). |
| **Secondary / Analitik** | `bg-indigo-600` (`hover:bg-indigo-700`) | `#4F46E5` | Aksen grafik tren, tab aktif, dan filter terapan. |
| **Teks Utama** | `text-slate-800` | `#1E293B` | Judul halaman, nilai metrik KPI, dan data utama tabel. |
| **Teks Sekunder** | `text-slate-500` | `#64748B` | Label input, subjudul, *placeholder*, dan metadata waktu. |
| **Destructive / Error** | `bg-rose-600` / `text-rose-600` | `#E11D48` | Tombol hapus, pembatalan reservasi, dan pesan validasi error. |

### 1.2 Tipografi & Format Angka

* **Font Utama:** `Inter` atau `Plus Jakarta Sans` (`font-sans`).
* **Kode Booking & ID:** Menggunakan `font-mono text-xs uppercase` agar mudah dipindai petugas.
* **Format Nominal & Angka:** Wajib menggunakan `tabular-nums` dan rata kanan (`text-right`) pada seluruh kolom harga kamar, total tagihan, DP, maupun refund agar digit satuan sejajar vertikal.

---

## 2. Sistem Warna Status (*Status Badges*)

Setiap enum status dari *backend* dipetakan langsung ke komponen `<StatusBadge />` berbentuk *pill* (`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset`):

### 2.1 Status Kamar (`rooms.status`)
* `tersedia` $\rightarrow$ `bg-emerald-50 text-emerald-700 ring-emerald-600/20` (Label: **Tersedia**)
* `terisi` $\rightarrow$ `bg-blue-50 text-blue-700 ring-blue-600/20` (Label: **Terisi**)
* `perawatan` $\rightarrow$ `bg-amber-50 text-amber-700 ring-amber-600/20` (Label: **Perawatan**)

### 2.2 Status Reservasi (`reservations.status`)
* `dipesan` $\rightarrow$ `bg-indigo-50 text-indigo-700 ring-indigo-600/20` (Label: **Dipesan**)
* `check_in` $\rightarrow$ `bg-emerald-50 text-emerald-700 ring-emerald-600/20` (Label: **Check-in**)
* `selesai` $\rightarrow$ `bg-slate-100 text-slate-700 ring-slate-500/20` (Label: **Selesai**)
* `dibatalkan` $\rightarrow$ `bg-rose-50 text-rose-700 ring-rose-600/20` (Label: **Dibatalkan**)

### 2.3 Status Pembayaran (`reservations.payment_status` / `payments.status`)
* `belum_bayar` $\rightarrow$ `bg-rose-50 text-rose-700 ring-rose-600/20` (Label: **Belum Bayar**)
* `dp` $\rightarrow$ `bg-amber-50 text-amber-700 ring-amber-600/20` (Label: **DP / Sebagian**)
* `lunas` $\rightarrow$ `bg-emerald-50 text-emerald-700 ring-emerald-600/20` (Label: **Lunas**)

---

## 3. Arsitektur Layout & Navigasi (Role-Based Access)

Aplikasi menggunakan kerangka *Authenticated Shell* yang terdiri dari **Sidebar Kiri (256px, *collapsible* di mobile)**, **Top Header (64px)**, dan **Main Content Container (`max-w-7xl mx-auto p-6`)**.

### 3.1 Struktur Menu Sidebar Berdasarkan Role

Frontend wajib membaca `user.role` dari endpoint profil/login (`admin` vs `resepsionis`) untuk merender menu secara kondisional:

| Kelompok Menu | Item Navigasi | Route | Akses `admin` | Akses `resepsionis` |
| :--- | :--- | :--- | :---: | :---: |
| **Utama** | Dashboard | `/dashboard` | Ya | Ya |
| **Operasional** | Reservasi | `/reservasi` | Ya | Ya |
| | Pembayaran | `/pembayaran` | Ya | Ya |
| | Data Tamu | `/tamu` | Ya | Ya |
| **Inventaris** | Daftar Kamar | `/kamar` | Ya | Ya |
| | Tipe Kamar | `/tipe-kamar` | Ya | Ya (Read-only UI) |
| **Manajemen** | Laporan Keuangan & Hunian | `/laporan` | Ya | **Disembunyikan** |
| | Manajemen Pengguna | `/pengguna` | Ya | **Disembunyikan** |

> **Catatan Sinkronisasi:** Jika user dengan role `resepsionis` mengakses `/laporan` atau `/pengguna` secara langsung melalui URL, *route guard* frontend harus mengarahkan kembali ke `/dashboard` dengan notifikasi akses ditolak.

---

## 4. Blueprint Halaman Utama (12 Halaman Sesuai PRD)

### 4.1 Halaman Autentikasi
1. **Login (`/login`):**
   * Layout terpusat (*split-card* atau kartu tunggal `max-w-md` di atas `bg-slate-50`).
   * Input `email` dan `password` dengan tombol *show/hide password*.
   * Menampilkan pesan error spesifik jika kredensial salah atau akun nonaktif (`is_active = false`).

### 4.2 Halaman Dashboard (`/dashboard`)
Mengadaptasi struktur 3 baris dari referensi desain:
* **Baris 1 — Grid Kartu KPI (4 Kolom pada Desktop):**
  1. *Tingkat Hunian Hari Ini* (Persentase + rasio kamar terisi/total).
  2. *Kamar Tersedia* (Jumlah kamar siap huni saat ini).
  3. *Aktivitas Hari Ini* (Jumlah jadwal Check-in & Check-out hari ini).
  4. *Pendapatan Bulan Ini* (**Hanya dirender jika `user.role === 'admin'`**; untuk `resepsionis`, grid menyesuaikan menjadi 3 kolom penuh).
* **Baris 2 — Visualisasi Ringkas (Grid 12 Kolom: 8 Kiri + 4 Kanan):**
  * *Kiri (8 Kolom):* Grafik Tren Hunian 7/30 Hari Terakhir (*Area/Bar Chart* warna `indigo-600`).
  * *Kanan (4 Kolom):* *Donut Chart* Distribusi Status Kamar (`Tersedia`, `Terisi`, `Perawatan`).
* **Baris 3 — Tabel Operasional Hari Ini (Full Width):**
  * Tab switcher: **Jadwal Check-in Hari Ini** | **Jadwal Check-out Hari Ini**.
  * Dilengkapi tombol aksi cepat langsung dari baris tabel (*Proses Check-in* / *Proses Check-out*).

### 4.3 Modul Reservasi
2. **Daftar Reservasi (`/reservasi`):**
   * *Filter Bar:* Pencarian kode booking/nama tamu, filter status reservasi, filter status bayar, dan rentang tanggal check-in.
   * *Tabel:* Kode Booking, Nama Tamu, Daftar Nomor Kamar, Tanggal Check-in/Check-out, Total Tagihan, Status Bayar, Status Reservasi, dan Menu Aksi.
3. **Buat Reservasi Baru (`/reservasi/baru`):**
   * *Kolom Kiri (Form Utama):* Pilih/Tambah Tamu Cepat, Tanggal Check-in & Check-out, Jumlah Tamu, Catatan Khusus.
   * *Kolom Kanan (Pemilihan Multi-Kamar & Ringkasan Biaya):* Checklist kamar yang tersedia pada rentang tanggal terpilih (*real-time availability check* dari API), rincian tarif per malam $\times$ jumlah malam, serta opsi input pembayaran awal (DP/Lunas) sekaligus.
4. **Detail & Edit Reservasi (`/reservasi/:id`):**
   * Menampilkan *timeline* status reservasi, daftar kamar yang dipesan, riwayat transaksi pembayaran, serta panel aksi operasional (*Edit Reservasi*, *Check-in*, *Check-out*, *Batalkan Reservasi*).

### 4.4 Modul Kamar & Tipe Kamar
5. **Manajemen Tipe Kamar (`/tipe-kamar`):**
   * Tampilan kartu/tabel berisi Nama Tipe, Kapasitas Maksimal, Harga Dasar per Malam, Fasilitas, dan Jumlah Kamar terkait. Tombol tambah/edit hanya aktif untuk `admin`.
6. **Manajemen Kamar (`/kamar`):**
   * Tampilan dapat dialihkan (*toggle*) antara **Grid Visual Kamar** (memudahkan resepsionis melihat status kamar per lantai secara cepat) dan **Tabel Data**.
   * Quick-action untuk mengubah status kamar ke `perawatan` atau kembali ke `tersedia`.

### 4.5 Modul Tamu & Pembayaran
7. **Manajemen Tamu (`/tamu` & `/tamu/:id`):**
   * Tabel direktori tamu (Nama Lengkap, NIK/Identitas, No. Telepon, Email, Total Menginap).
   * Halaman detail menampilkan profil tamu beserta riwayat seluruh reservasi yang pernah dilakukan.
8. **Riwayat & Input Pembayaran (`/pembayaran`):**
   * Tabel seluruh transaksi masuk dan keluar (refund), filter metode pembayaran (`tunai`, `transfer`, `qris`, `kartu`), dan tombol `+ Catat Pembayaran` yang terhubung ke kode reservasi aktif.

### 4.6 Modul Manajemen (Admin Only)
9. **Laporan Operasional & Keuangan (`/laporan`):**
   * Filter periode tanggal (`start_date` – `end_date`) + tombol **Export CSV/PDF**.
   * Ringkasan total pendapatan bersih, total refund, tingkat okupansi rata-rata, serta tabel rincian transaksi per periode.
10. **Manajemen Pengguna (`/pengguna`):**
    * CRUD akun staf (`admin` & `resepsionis`), pengaturan status aktif/nonaktif akun, dan reset password.

---

## 5. Sinkronisasi Kontrak API & Guardrails Interaksi

Untuk mencegah *error* transaksi dan menjaga integritas data dengan *backend*, antarmuka wajib menerapkan aturan berikut:

### 5.1 Penanganan Validasi Error Backend (HTTP 422)
Setiap formulir harus memetakan objek `errors` dari respons JSON *backend* langsung ke bawah masing-masing kolom input:
* Input yang bermasalah diberi kelas `border-rose-500 focus:ring-rose-500`.
* Pesan error ditampilkan dengan `<p className="mt-1 text-xs text-rose-600">{errors.field_name[0]}</p>`.

### 5.2 Guardrails Alur Transaksi Kritis

| Aksi Operasional | Aturan Validasi UI (*Frontend Guard*) | Perilaku Antarmuka |
| :--- | :--- | :--- |
| **Tombol Check-in** | Hanya aktif jika `status === 'dipesan'` DAN `payment_status !== 'belum_bayar'`. | Jika masih `belum_bayar`, tombol dinonaktifkan (`disabled`) dengan tooltip: *"Minimal pembayaran DP diperlukan sebelum check-in"*. |
| **Tombol Check-out** | Hanya aktif jika `status === 'check_in'` DAN `payment_status === 'lunas'`. | Jika status bayar masih `dp` atau `belum_bayar`, tampilkan tombol pintas **"Lunasi Tagihan"** sebelum mengizinkan *check-out*. |
| **Pembatalan Reservasi** | Tidak tersedia jika `status` sudah `selesai` atau `dibatalkan`. | Membuka **Modal Konfirmasi Pembatalan**: jika sudah ada dana masuk (`paid_amount > 0`), wajib menampilkan input pilihan `refund_method` dan nominal refund sebelum submit. |
| **Edit Reservasi (Turun Total Tagihan)** | Jika perubahan tanggal/kamar menyebabkan `new_total < paid_amount`. | Form edit otomatis memunculkan bagian **Pengembalian Dana Selisih (`refund_method`)** agar sinkron dengan validasi *backend*. |

---

## 6. Standar Komponen UI Reusable

Seluruh halaman dibangun menggunakan komponen dasar yang konsisten:
1. `<PageHeader title subtitle actions />` — Header standar setiap halaman.
2. `<StatusBadge type="room|reservation|payment" value />` — Pemetaan warna status otomatis.
3. `<DataTable columns data isLoading emptyMessage pagination />` — Tabel dengan *skeleton loader* saat *fetching* dan tampilan *empty state* yang informatif.
4. `<ConfirmDialog title description variant="danger|primary" onConfirm />` — Dialog konfirmasi untuk aksi krusial (hapus data, check-in, check-out, pembatalan).
5. `<CurrencyText amount />` — Pemformat otomatis ke format Rupiah (`Rp 1.250.000`) dengan perataan angka tabular.