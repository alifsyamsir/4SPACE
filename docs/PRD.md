# Product Requirements Document (PRD)
## 4SPACE: Sistem Reservasi Hotel & Homestay

| Informasi | Detail |
| :--- | :--- |
| **Nama Proyek** | 4SPACE (Sistem Reservasi Hotel & Homestay) |
| **Versi Dokumen** | 2.0 (Final) |
| **Konteks** | Proyek Mata Kuliah Basis Data dan Web Programming |
| **Stack Teknologi** | Next.js (App Router), React, Tailwind CSS, PostgreSQL, Next.js Route Handlers, Next.js Middleware, `bcrypt` |

### Daftar Isi
- [A. Product Overview](#a-product-overview)
- [B. Scope & Limitations](#b-scope--limitations)
- [C. User Roles & Permissions](#c-user-roles--permissions)
- [D. Functional Requirements](#d-functional-requirements)
- [E. Non-Functional Requirements](#e-non-functional-requirements)
- [F. Business Rules](#f-business-rules)
- [G. User Workflow](#g-user-workflow)
- [H. Information Requirements](#h-information-requirements)
- [I. Data Requirements](#i-data-requirements)
- [J. System Pages](#j-system-pages)
- [K. MVP Prioritization](#k-mvp-prioritization)

---

## A. Product Overview

### Deskripsi Sistem
**4SPACE** adalah aplikasi web operasional internal untuk membantu hotel atau homestay berskala kecil dalam mengelola data tamu, tipe kamar, kamar, reservasi (termasuk pemesanan lebih dari satu kamar dalam satu transaksi), pembayaran manual dan pengembalian dana (refund), proses check-in dan check-out, serta pelaporan tingkat hunian dan pendapatan. Seluruh operasi dilakukan melalui antarmuka web oleh petugas internal, sedangkan penyimpanan dan integritas data ditangani secara terpusat di PostgreSQL melalui Next.js Route Handlers.

### Latar Belakang Permasalahan
Pengelolaan operasional pada banyak hotel dan homestay berskala kecil masih bergantung pada pencatatan manual melalui pesan singkat, telepon, atau buku catatan. Kondisi ini menimbulkan empat masalah utama:

| Permasalahan | Dampak Operasional |
| :--- | :--- |
| Data tamu dan reservasi dicatat manual dan tersebar | Data mudah hilang, tercatat ganda, atau mengalami kesalahan penulisan. |
| Ketersediaan kamar tidak terpantau secara terpusat | Risiko reservasi ganda (double booking) pada kamar dan rentang tanggal yang sama. |
| Status pembayaran dan sisa tagihan tidak terorganisasi | Tagihan berisiko terlewat dan rekapitulasi pembayaran memakan waktu. |
| Tidak tersedia ringkasan informasi operasional | Pengelola kesulitan memantau tingkat hunian dan pendapatan secara cepat. |

### Solusi yang Ditawarkan
- Pengecekan ketersediaan kamar otomatis berdasarkan rentang tanggal agar kamar yang sedang dipesan, terisi, atau dalam perawatan tidak dapat dipesan ulang.
- Pencatatan reservasi multi-kamar dalam satu transaksi dengan perhitungan biaya otomatis dan penyimpanan harga saat pemesanan (price snapshot).
- Pelacakan pembayaran bertahap (DP hingga lunas), sisa tagihan, serta pencatatan pengembalian dana (refund) secara transparan.
- Pengelolaan siklus status kamar dan reservasi secara terintegrasi saat check-in, check-out, dan pembatalan.
- Dashboard operasional dan laporan ringkasan hunian serta pendapatan berdasarkan periode dan tipe kamar.

### Tujuan Sistem
1. Menyediakan spesifikasi kebutuhan dan aturan bisnis yang konsisten untuk sistem reservasi hotel atau homestay.
2. Merancang dan mengimplementasikan basis data relasional PostgreSQL yang terstruktur serta terhubung ke aplikasi web melalui backend API Next.js Route Handlers.
3. Menyediakan operasi pengelolaan data dengan validasi input di frontend dan backend serta proteksi rute berbasis peran menggunakan Next.js Middleware.
4. Membantu pengelola mencegah reservasi ganda, memastikan kelunasan tagihan sebelum check-out, dan mengevaluasi performa hunian serta pendapatan.

### Target Pengguna
1. **Admin (Pengelola/Pemilik):** Mengelola konfigurasi master data (pengguna, tipe kamar, kamar), mengawasi seluruh data operasional, serta memantau laporan hunian dan pendapatan.
2. **Resepsionis (Petugas Front Desk):** Melayani operasional harian, meliputi pencatatan tamu, pembuatan dan pengelolaan reservasi, check-in, check-out, dan pencatatan pembayaran.

Tamu tidak menggunakan aplikasi ini secara langsung; seluruh data tamu dan reservasi dimasukkan oleh petugas.

---

## B. Scope & Limitations

### Fitur yang Termasuk dalam Sistem (In Scope)
- **Autentikasi & Keamanan:** Login dan logout dengan hashing password menggunakan `bcrypt`, proteksi rute menggunakan Next.js Middleware, serta validasi peran pada Next.js Route Handlers.
- **Manajemen Pengguna:** Pengelolaan akun petugas oleh Admin (termasuk status `aktif` dan `nonaktif`).
- **Manajemen Tamu:** Pengelolaan data tamu (CRUD, pencarian, dan riwayat reservasi).
- **Manajemen Tipe Kamar & Kamar:** Pengelolaan kategori kamar, unit kamar fisik, dan status operasional kamar.
- **Ketersediaan Kamar:** Pengecekan ketersediaan kamar berdasarkan rentang tanggal check-in dan check-out.
- **Manajemen Reservasi:** Pembuatan, pengubahan, pembatalan, pencarian, dan kode reservasi unik otomatis beserta detail reservasi yang mendukung lebih dari satu kamar per reservasi.
- **Perhitungan Biaya:** Perhitungan otomatis jumlah malam, subtotal per kamar, dan total biaya reservasi dengan snapshot harga.
- **Pembayaran & Refund:** Pencatatan pembayaran manual (DP/cicilan hingga lunas), perhitungan sisa tagihan, status pembayaran otomatis, serta pencatatan transaksi refund saat pembatalan atau pengurangan biaya reservasi.
- **Check-in & Check-out:** Proses check-in dan check-out yang terhubung dengan validasi pelunasan dan pembaruan status kamar secara atomik.
- **Dashboard & Laporan:** Dashboard operasional harian sesuai peran serta laporan tingkat hunian dan pendapatan (khusus Admin) berdasarkan periode dan tipe kamar.
- **Jejak Petugas & Validasi:** Pencatatan otomatis petugas pada setiap reservasi dan transaksi pembayaran, serta validasi input pada frontend dan backend dengan pesan kesalahan yang jelas.

### Fitur yang Tidak Termasuk (Out of Scope)
- Portal pemesanan mandiri untuk tamu (self-service booking) atau registrasi akun tamu.
- Integrasi payment gateway, transfer otomatis, QRIS dinamis, atau verifikasi mutasi bank otomatis.
- Aplikasi mobile native (Android/iOS).
- Integrasi channel manager atau OTA pihak ketiga (seperti Traveloka, Booking.com, Tiket.com).
- Tarif dinamis musiman, promo/voucher diskon, pajak berlapis, atau biaya layanan tambahan (restoran, laundry, extra bed).
- Pengelolaan jadwal housekeeping, inventaris barang kamar, atau sistem akuntansi lengkap.
- Pengiriman notifikasi otomatis melalui WhatsApp, SMS, atau email.

### Batasan Sistem
- **Stack Teknologi:** Wajib menggunakan Next.js (App Router), React, Tailwind CSS, PostgreSQL, Next.js Route Handlers, Next.js Middleware, dan `bcrypt`.
- **Akses Database:** Seluruh akses ke database PostgreSQL dilakukan melalui backend (Next.js Route Handlers / server-side logic), tidak pernah langsung dari client.
- **Skala Properti:** Dirancang untuk satu properti hotel atau homestay berskala kecil (bukan multi-cabang).
- **Mata Uang & Satuan:** Menggunakan Rupiah (IDR) dan perhitungan sewa berbasis per malam.

### Asumsi
- Properti menggunakan satu zona waktu lokal yang seragam.
- Satu reservasi memiliki satu rentang tanggal check-in dan check-out yang berlaku sama untuk seluruh kamar dalam reservasi tersebut.
- Pencatatan pembayaran manual dan pengembalian dana (refund) dianggap sah setelah petugas menerima atau menyerahkan dana secara langsung maupun memverifikasi bukti transfer di luar sistem.
- Akun Admin awal serta data histori untuk demonstrasi laporan disediakan melalui proses inisialisasi data (seeding).

---

## C. User Roles & Permissions

### Deskripsi Role

| Role | Tanggung Jawab Utama | Batasan Akses |
| :--- | :--- | :--- |
| **Admin** | Mengelola akun pengguna, mengatur data master tipe kamar dan kamar, mengawasi seluruh data operasional (tamu, reservasi, pembayaran), serta mengakses dashboard penuh dan laporan tingkat hunian serta pendapatan. | Tidak dapat menonaktifkan akun miliknya sendiri yang sedang digunakan login. |
| **Resepsionis** | Melayani operasional harian front desk: mengelola data tamu, memeriksa ketersediaan kamar, membuat/mengubah/membatalkan reservasi, memproses check-in dan check-out, mencatat pembayaran, serta memantau dashboard operasional harian. | Tidak dapat mengakses manajemen akun pengguna, tidak dapat menambah/mengubah/menghapus tipe kamar dan kamar, tidak dapat menghapus reservasi secara fisik, serta tidak dapat melihat angka pendapatan di dashboard maupun halaman laporan. |

### Permission Matrix

Keterangan: `Ya` = diizinkan, `Tidak` = ditolak melalui Next.js Middleware, UI, dan API backend, `Lihat` = hanya baca.

| Modul & Fitur | Admin | Resepsionis | Keterangan |
| :--- | :---: | :---: | :--- |
| Login & Logout | Ya | Ya | Berlaku untuk seluruh akun aktif (`BR-13`). |
| Manajemen Akun Pengguna (Lihat, Tambah, Ubah, Nonaktifkan) | Ya | Tidak | Khusus Admin; tidak dapat menonaktifkan akun sendiri (`BR-17`). |
| Tipe Kamar: Lihat daftar & detail | Ya | Lihat | Resepsionis perlu melihat kapasitas dan tarif saat operasional. |
| Tipe Kamar: Tambah, Ubah, Hapus | Ya | Tidak | Penghapusan dibatasi jika masih memiliki kamar (`BR-14`). |
| Kamar: Lihat daftar & status | Ya | Lihat | Resepsionis perlu memantau kamar tersedia/terisi/perawatan. |
| Kamar: Tambah, Ubah data/perawatan, Hapus | Ya | Tidak | Status `terisi`/`tersedia` saat menginap diperbarui otomatis oleh check-in/out. |
| Data Tamu: Lihat, Cari, Tambah, Ubah | Ya | Ya | Operasional harian. |
| Data Tamu: Hapus | Ya | Ya | Hanya diizinkan jika tamu belum memiliki reservasi (`BR-12`). |
| Cek Ketersediaan Kamar | Ya | Ya | Digunakan sebelum dan saat membuat/mengubah reservasi. |
| Reservasi: Lihat, Cari, Buat, Ubah | Ya | Ya | Pengubahan hanya untuk status `dipesan` (`BR-18`). |
| Reservasi: Batalkan | Ya | Ya | Hanya status `dipesan`; otomatis mencatat refund jika ada pembayaran (`BR-11`, `BR-15`). |
| Reservasi: Hapus fisik | Ya | Tidak | Hanya untuk status `dipesan` tanpa catatan pembayaran (`BR-21`). |
| Operasional Check-in & Check-out | Ya | Ya | Check-in wajib minimal `dp`/`lunas`; check-out wajib `lunas` (`BR-19`). |
| Pembayaran: Lihat riwayat & Catat pembayaran | Ya | Ya | Mencatat pembayaran masuk (DP/pelunasan) dan melihat riwayat refund. |
| Dashboard Operasional Harian | Ya | Ya | Admin melihat seluruh metrik termasuk pendapatan; Resepsionis tanpa angka pendapatan. |
| Laporan Tingkat Hunian & Pendapatan | Ya | Tidak | Khusus Admin. |

---

## D. Functional Requirements

### Ringkasan Modul

| Kode | Modul | Requirement |
| :---: | :--- | :--- |
| `AUTH` | Autentikasi | `FR-01`, `FR-02` |
| `USER` | Manajemen Pengguna | `FR-03`, `FR-04` |
| `ROOMTYPE` | Manajemen Tipe Kamar | `FR-05` |
| `ROOM` | Manajemen Kamar | `FR-06` |
| `GUEST` | Manajemen Tamu | `FR-07` |
| `AVAIL` | Pengecekan Ketersediaan Kamar | `FR-08` |
| `RESV` | Manajemen Reservasi & Detail Reservasi | `FR-09`, `FR-10`, `FR-11`, `FR-12` |
| `OPS` | Operasional Check-in, Check-out, & Pembatalan | `FR-13`, `FR-14`, `FR-15` |
| `PAY` | Manajemen Pembayaran | `FR-16`, `FR-17` |
| `REPORT` | Dashboard & Laporan | `FR-18`, `FR-19` |

### Modul 1: Autentikasi (`AUTH`)

#### FR-01: Login Pengguna
Memverifikasi identitas petugas sebelum memberikan akses ke aplikasi.
- **Aktor:** Admin, Resepsionis (belum terautentikasi).
- **Input:** `username`, `password`.
- **Proses Sistem:**
  1. Sistem memvalidasi kedua kolom terisi.
  2. Backend mencari akun berdasarkan `username`, memeriksa status akun adalah `aktif`, lalu mencocokkan `password` dengan hash menggunakan `bcrypt`.
  3. Jika valid, backend membuat token sesi terautentikasi yang disimpan pada HTTP-only cookie berisi identitas dan role pengguna.
- **Output:** Pengalihan ke halaman Dashboard sesuai role, atau pesan kesalahan kredensial tidak valid.
- **Validasi:** Input tidak kosong; akun terdaftar dan berstatus `aktif`; pesan error tidak membocorkan bagian mana yang salah.
- **Acceptance Criteria:**
  - Pengguna aktif dengan kredensial valid berhasil masuk dan diarahkan ke Dashboard.
  - Pengguna dengan kredensial salah atau akun nonaktif ditolak dengan pesan error jelas.
  - Next.js Middleware mengarahkan pengguna tanpa sesi valid ke `/login` untuk halaman terproteksi, dan Route Handler mengembalikan status 401/403 untuk akses API tidak sah (`BR-13`).

#### FR-02: Logout Pengguna
Mengakhiri sesi pengguna yang sedang login.
- **Aktor:** Admin, Resepsionis.
- **Input:** Aksi klik tombol keluar (logout).
- **Proses Sistem:** Backend menghapus cookie sesi autentikasi pengguna.
- **Output:** Pengalihan ke halaman Login.
- **Validasi:** Berlaku untuk sesi aktif.
- **Acceptance Criteria:** Setelah logout, akses ulang ke halaman internal maupun endpoint API terproteksi ditolak oleh Next.js Middleware dan Route Handlers.

### Modul 2: Manajemen Pengguna (`USER`)

#### FR-03: Melihat dan Mencari Daftar Pengguna
Menampilkan daftar seluruh akun petugas beserta peran dan status aktifnya.
- **Aktor:** Admin.
- **Input:** Kata kunci pencarian (nama atau username), filter peran, filter status aktif (opsional).
- **Proses Sistem:** Backend mengambil daftar pengguna tanpa menyertakan kolom hash password.
- **Output:** Tabel pengguna berisi nama, username, peran, dan status akun (`aktif`/`nonaktif`).
- **Validasi:** Dibatasi khusus Admin di Next.js Middleware dan Route Handler.
- **Acceptance Criteria:** Admin dapat melihat dan memfilter seluruh akun petugas; Resepsionis ditolak saat mencoba mengakses halaman atau API pengguna.

#### FR-04: Menambah, Mengubah, dan Menonaktifkan Pengguna
Memungkinkan Admin membuat akun baru, mengubah nama/peran/password, serta mengubah status akun menjadi `aktif` atau `nonaktif`.
- **Aktor:** Admin.
- **Input:** Nama lengkap, username, password (wajib saat tambah, opsional saat ubah), peran (`admin` atau `resepsionis`), status (`aktif` atau `nonaktif`).
- **Proses Sistem:**
  1. Memvalidasi keunikan `username` (`BR-17`).
  2. Melakukan hashing password menggunakan `bcrypt` di sisi backend sebelum disimpan.
  3. Menyimpan akun baru atau memperbarui data akun pada database.
- **Output:** Konfirmasi keberhasilan dan pembaruan daftar pengguna.
- **Validasi:** Username unik dan tidak kosong; panjang password minimal 8 karakter; peran hanya `admin` atau `resepsionis`; Admin tidak dapat menonaktifkan akun dirinya sendiri (`BR-17`).
- **Acceptance Criteria:**
  - Akun baru dapat langsung login sesuai perannya.
  - Username duplikat ditolak dengan pesan spesifik.
  - Akun yang dinonaktifkan tidak dapat login lagi, sementara riwayat transaksi yang pernah dicatat oleh petugas tersebut tetap utuh (`BR-14`).

### Modul 3: Manajemen Tipe Kamar (`ROOMTYPE`)

#### FR-05: Pengelolaan Data Tipe Kamar (CRUD)
Memungkinkan Admin mengelola kategori kamar (seperti Standard, Deluxe, Family) beserta kapasitas dan tarif per malam.
- **Aktor:** Admin (CRUD penuh), Resepsionis (lihat).
- **Input:** Nama tipe kamar, deskripsi (opsional), kapasitas maksimal tamu, harga per malam.
- **Proses Sistem:**
  1. Memvalidasi data masukan dan keunikan nama tipe kamar.
  2. Menyimpan, memperbarui, atau menghapus data tipe kamar.
  3. Perubahan tarif hanya memperbarui tarif master dan tidak mengubah harga pada detail reservasi yang sudah ada (`BR-08`).
- **Output:** Daftar tipe kamar terbaru dan notifikasi status aksi.
- **Validasi:** Nama tipe wajib diisi dan unik; kapasitas berupa bilangan bulat lebih dari 0; harga per malam lebih dari 0; tipe kamar yang masih memiliki kamar terkait tidak boleh dihapus (`BR-14`).
- **Acceptance Criteria:**
  - Admin dapat menambah, mengubah, dan menghapus tipe kamar yang belum digunakan oleh kamar mana pun.
  - Perubahan harga tipe kamar tidak mengubah total biaya reservasi lama.
  - Upaya menghapus tipe kamar yang masih terhubung dengan kamar ditolak dengan pesan jelas.

### Modul 4: Manajemen Kamar (`ROOM`)

#### FR-06: Pengelolaan Data Kamar dan Status Perawatan (CRUD)
Memungkinkan Admin mengelola unit kamar fisik, mengaitkannya dengan tipe kamar, serta mengatur status `perawatan` atau `tersedia`.
- **Aktor:** Admin (CRUD penuh), Resepsionis (lihat dan filter).
- **Input:** Nomor kamar, tipe kamar, lantai, status kamar (`tersedia` atau `perawatan` untuk pengaturan manual).
- **Proses Sistem:**
  1. Memvalidasi keunikan nomor kamar (`BR-02`) dan validitas tipe kamar.
  2. Menyimpan data kamar baru atau perubahan data kamar.
  3. Mencegah perubahan manual ke `perawatan` apabila kamar sedang berstatus `terisi`, dan mencegah penghapusan kamar yang sudah memiliki riwayat reservasi (`BR-14`).
- **Output:** Daftar kamar beserta tipe, kapasitas, tarif, lantai, dan status terkini.
- **Validasi:** Nomor kamar wajib dan unik (`BR-02`); status termasuk dalam nilai yang diizinkan (`BR-03`); kamar dengan riwayat reservasi tidak dapat dihapus (`BR-14`).
- **Acceptance Criteria:**
  - Nomor kamar duplikat selalu ditolak.
  - Kamar berstatus `perawatan` tidak muncul pada pengecekan ketersediaan (`BR-03`).
  - Status `terisi` hanya diatur melalui proses check-in dan kembali ke `tersedia` melalui check-out (`BR-15`).

### Modul 5: Manajemen Tamu (`GUEST`)

#### FR-07: Pengelolaan Data Tamu (CRUD dan Pencarian)
Memungkinkan petugas mencatat tamu baru, mencari tamu lama, melihat profil dan riwayat reservasi tamu, mengubah data, serta menghapus tamu yang belum memiliki reservasi.
- **Aktor:** Admin, Resepsionis.
- **Input:** Nama lengkap, nomor identitas (KTP/SIM/Paspor), nomor telepon, email (opsional), alamat (opsional); kata kunci pencarian (nama, nomor identitas, atau nomor telepon).
- **Proses Sistem:**
  1. Memeriksa keunikan nomor identitas saat tambah maupun ubah (`BR-01`).
  2. Menyimpan atau memperbarui data tamu.
  3. Sebelum menghapus, memeriksa apakah tamu masih memiliki data reservasi (`BR-12`).
- **Output:** Daftar tamu, halaman detail tamu beserta riwayat reservasinya, atau pesan konfirmasi/error.
- **Validasi:** Nama, nomor identitas, dan nomor telepon wajib diisi; nomor identitas unik (`BR-01`); format email valid jika diisi; penghapusan ditolak jika tamu memiliki reservasi (`BR-12`).
- **Acceptance Criteria:**
  - Pencarian cepat berdasarkan nama, nomor identitas, atau nomor telepon berjalan akurat.
  - Pendaftaran nomor identitas ganda ditolak di backend.
  - Penghapusan tamu yang memiliki riwayat reservasi ditolak dengan pesan penjelasan.

### Modul 6: Pengecekan Ketersediaan Kamar (`AVAIL`)

#### FR-08: Pengecekan Ketersediaan Kamar Berdasarkan Rentang Tanggal
Menampilkan daftar unit kamar yang bebas dipesan pada rentang tanggal check-in dan check-out tertentu.
- **Aktor:** Admin, Resepsionis.
- **Input:** Tanggal check-in, tanggal check-out, filter tipe kamar (opsional), filter kapasitas minimal (opsional).
- **Proses Sistem:**
  1. Memvalidasi `tanggal_check_out > tanggal_check_in` (`BR-05`) dan `tanggal_check_in >= hari ini` untuk pembuatan reservasi baru (`BR-20`).
  2. Mengambil seluruh kamar yang tidak berstatus `perawatan` (`BR-03`).
  3. Mengecualikan kamar yang sudah tercantum pada detail reservasi berstatus `dipesan` atau `check_in` dengan rentang tanggal bertabrakan (`BR-04`, `BR-16`).
  4. Menghitung jumlah malam serta menampilkan tarif per malam dan estimasi subtotal tiap kamar.
- **Output:** Daftar kamar tersedia beserta tipe, lantai, kapasitas, harga per malam, dan estimasi subtotal.
- **Validasi:** Rentang tanggal valid (`BR-05`, `BR-20`).
- **Acceptance Criteria:**
  - Kamar yang bertabrakan dengan reservasi aktif tidak ditampilkan.
  - Kamar dengan tanggal check-out reservasi sebelumnya sama dengan tanggal check-in pencarian baru tetap tampil sebagai tersedia (`BR-16`).
  - Kamar berstatus `perawatan` tidak muncul dalam daftar tersedia.

### Modul 7: Manajemen Reservasi & Detail Reservasi (`RESV`)

#### FR-09: Membuat Reservasi Baru (Single atau Multi-Kamar)
Memungkinkan petugas membuat reservasi untuk satu tamu dengan satu atau beberapa kamar sekaligus, disertai perhitungan biaya otomatis.
- **Aktor:** Admin, Resepsionis.
- **Input:** ID tamu, tanggal check-in, tanggal check-out, jumlah tamu, daftar ID kamar terpilih (minimal 1 kamar), catatan (opsional).
- **Proses Sistem:**
  1. Memvalidasi tamu, rentang tanggal (`BR-05`, `BR-20`), dan daftar kamar (minimal 1 kamar, tanpa duplikasi).
  2. Dalam satu database transaction, memeriksa ulang ketersediaan seluruh kamar terpilih (`BR-03`, `BR-04`, `BR-16`) untuk mencegah konflik bersamaan.
  3. Memastikan `jumlah_tamu <= total kapasitas seluruh kamar terpilih` (`BR-06`).
  4. Menghitung `jumlah_malam`, mengambil tarif terkini masing-masing kamar, menghitung `subtotal = harga_per_malam * jumlah_malam`, dan menjumlahkan `total_biaya` (`BR-08`).
  5. Menghasilkan kode reservasi unik, mencatat petugas pembuat, menyimpan reservasi dengan status `dipesan` (`BR-09`) dan status pembayaran `belum_bayar` (`BR-10`), serta menyimpan seluruh detail reservasi dengan snapshot harga (`BR-08`).
- **Output:** Halaman detail reservasi yang baru dibuat beserta kode reservasi, rincian kamar, dan total biaya.
- **Validasi:** Memenuhi `BR-03` hingga `BR-08`, `BR-16`, dan `BR-20`.
- **Acceptance Criteria:**
  - Satu reservasi dapat menyimpan satu atau beberapa kamar untuk satu tamu.
  - Perhitungan total biaya dilakukan secara otoritatif di backend.
  - Jika salah satu kamar sudah dipesan petugas lain pada saat bersamaan, transaksi dibatalkan (rollback) dan pesan konflik ditampilkan.

#### FR-10: Melihat Daftar, Pencarian, dan Detail Reservasi
Menampilkan seluruh daftar reservasi dengan pencarian dan filter, serta halaman detail operasional satu reservasi.
- **Aktor:** Admin, Resepsionis.
- **Input:** Kata kunci pencarian (kode reservasi atau nama tamu), filter status reservasi, filter status pembayaran, filter rentang tanggal.
- **Proses Sistem:** Backend mengambil data reservasi beserta tamu, daftar nomor kamar, total biaya, total pembayaran bersih, sisa tagihan, status reservasi, dan status pembayaran.
- **Output:** Tabel daftar reservasi dan halaman detail reservasi (profil tamu, rincian kamar & subtotal, riwayat pembayaran & refund, serta tombol aksi yang sesuai status dan peran).
- **Validasi:** Pengguna terautentikasi (`BR-13`).
- **Acceptance Criteria:**
  - Total biaya, total pembayaran bersih, dan sisa tagihan tampil akurat di daftar maupun detail reservasi.
  - Tombol aksi yang tampil selalu menyesuaikan status reservasi, status pembayaran, dan peran petugas.

#### FR-11: Mengubah Data Reservasi (dan Penyesuaian Refund Otomatis)
Memungkinkan petugas mengubah tanggal, jumlah tamu, atau kamar pada reservasi berstatus `dipesan`, termasuk penyesuaian refund otomatis jika total biaya baru lebih kecil dari dana yang sudah dibayarkan.
- **Aktor:** Admin, Resepsionis.
- **Input:** Tanggal check-in, tanggal check-out, jumlah tamu, daftar kamar baru, serta metode refund (wajib diisi jika `total_biaya_baru < total_pembayaran_bersih`).
- **Proses Sistem:**
  1. Memastikan status reservasi masih `dipesan` (`BR-18`).
  2. Memvalidasi rentang tanggal (`BR-05`, `BR-20`), ketersediaan kamar baru dengan mengecualikan reservasi yang sedang diubah (`BR-04`, `BR-16`), serta kapasitas (`BR-06`).
  3. Menghitung ulang subtotal setiap kamar dan `total_biaya_baru` (`BR-08`) dalam satu transaksi database.
  4. Jika `total_biaya_baru < total_pembayaran_bersih`, sistem otomatis mencatat transaksi pembayaran bertipe `refund` sebesar selisih (`total_pembayaran_bersih - total_biaya_baru`) menggunakan metode refund yang dipilih, lalu menetapkan status pembayaran menjadi `lunas` (`BR-10`, `BR-11`).
  5. Jika `total_biaya_baru >= total_pembayaran_bersih`, sistem menyinkronkan ulang status pembayaran (`belum_bayar`, `dp`, atau `lunas`) berdasarkan total pembayaran bersih terhadap `total_biaya_baru`.
- **Output:** Detail reservasi yang telah diperbarui beserta catatan refund baru (jika terjadi kelebihan bayar).
- **Validasi:** Hanya untuk status `dipesan`; memenuhi `BR-03` s.d. `BR-08`, `BR-11`, `BR-18`, dan `BR-20`.
- **Acceptance Criteria:**
  - Reservasi berstatus `check_in`, `selesai`, atau `dibatalkan` tidak dapat diubah.
  - Pengurangan durasi atau jumlah kamar yang menyebabkan kelebihan bayar otomatis menghasilkan transaksi `refund` sebesar selisihnya dan menjaga sisa tagihan tepat nol (`lunas`).

#### FR-12: Menghapus Reservasi Secara Fisik (Khusus Admin)
Memungkinkan Admin menghapus data reservasi yang salah input apabila belum check-in dan belum pernah memiliki transaksi pembayaran.
- **Aktor:** Admin.
- **Input:** ID reservasi dan konfirmasi hapus.
- **Proses Sistem:** Memastikan status reservasi adalah `dipesan` dan tidak memiliki satu pun catatan pembayaran, lalu menghapus detail reservasi dan header reservasi dalam satu transaksi.
- **Output:** Reservasi terhapus dan kamar kembali tersedia.
- **Validasi:** Khusus Admin; ditolak jika status bukan `dipesan` atau sudah ada transaksi pembayaran (`BR-12`, `BR-21`).
- **Acceptance Criteria:** Reservasi yang sudah `check_in`, `selesai`, `dibatalkan`, atau sudah dibayar tidak dapat dihapus secara fisik.

### Modul 8: Operasional Check-in, Check-out, dan Pembatalan (`OPS`)

#### FR-13: Proses Check-in
Mencatat kedatangan tamu dan mengubah kamar terkait menjadi terisi.
- **Aktor:** Admin, Resepsionis.
- **Input:** ID reservasi dan konfirmasi aksi check-in.
- **Proses Sistem:**
  1. Memastikan status reservasi adalah `dipesan` (`BR-15`).
  2. Memastikan status pembayaran reservasi minimal `dp` atau `lunas` (`BR-19`).
  3. Memastikan seluruh kamar terkait berstatus `tersedia` (tidak sedang `terisi` atau `perawatan`).
  4. Dalam satu transaksi database, mengubah status reservasi menjadi `check_in` dan status seluruh kamar terkait menjadi `terisi`.
- **Output:** Status reservasi menjadi `check_in` dan seluruh kamar terkait berstatus `terisi`.
- **Validasi:** Status reservasi `dipesan`; status pembayaran `dp` atau `lunas` (`BR-19`); seluruh kamar terkait berstatus `tersedia`.
- **Acceptance Criteria:**
  - Check-in ditolak apabila status pembayaran masih `belum_bayar`, disertai pesan untuk mencatat DP atau pelunasan terlebih dahulu.
  - Check-in ditolak apabila ada kamar yang masih `terisi` atau `perawatan`.
  - Setelah check-in berhasil, status kamar di halaman Manajemen Kamar langsung berubah menjadi `terisi`.

#### FR-14: Proses Check-out
Menyelesaikan masa inap tamu dan mengembalikan status kamar menjadi tersedia.
- **Aktor:** Admin, Resepsionis.
- **Input:** ID reservasi dan konfirmasi aksi check-out.
- **Proses Sistem:**
  1. Memastikan status reservasi adalah `check_in` (`BR-15`).
  2. Memastikan status pembayaran reservasi adalah `lunas` dan sisa tagihan sama dengan nol (`BR-19`).
  3. Dalam satu transaksi database, mengubah status reservasi menjadi `selesai` dan status seluruh kamar terkait kembali menjadi `tersedia`.
- **Output:** Status reservasi menjadi `selesai` dan seluruh kamar terkait berstatus `tersedia`.
- **Validasi:** Status reservasi `check_in`; status pembayaran wajib `lunas` (`BR-19`).
- **Acceptance Criteria:**
  - Check-out ditolak apabila masih terdapat sisa tagihan (status `dp`), disertai nominal sisa tagihan yang harus dilunasi.
  - Setelah check-out berhasil, status reservasi bersifat final (`selesai`) dan kamar otomatis kembali `tersedia`.

#### FR-15: Pembatalan Reservasi (dengan Pencatatan Refund)
Membatalkan reservasi yang belum check-in sehingga kamar kembali bebas, sekaligus mencatat pengembalian dana (refund) apabila reservasi sudah memiliki pembayaran.
- **Aktor:** Admin, Resepsionis.
- **Input:** ID reservasi, alasan pembatalan (opsional), metode pengembalian dana (wajib jika total pembayaran bersih lebih dari 0), dan konfirmasi pembatalan.
- **Proses Sistem:**
  1. Memastikan status reservasi masih `dipesan` (`BR-15`).
  2. Dalam satu transaksi database, memeriksa total pembayaran bersih pada reservasi tersebut.
  3. Jika total pembayaran bersih lebih dari 0, sistem otomatis mencatat transaksi bertipe `refund` sebesar total pembayaran bersih tersebut dengan metode pengembalian yang dipilih, dan memperbarui status pembayaran menjadi `belum_bayar` (saldo bersih 0).
  4. Mengubah status reservasi menjadi `dibatalkan`.
- **Output:** Status reservasi menjadi `dibatalkan`, riwayat refund tercatat (jika ada dana masuk sebelumnya), dan kamar pada rentang tanggal tersebut kembali tersedia.
- **Validasi:** Hanya diizinkan untuk status `dipesan` (`BR-15`); metode refund wajib dipilih jika terdapat pembayaran masuk sebelumnya.
- **Acceptance Criteria:**
  - Reservasi berstatus `check_in`, `selesai`, atau `dibatalkan` tidak dapat dibatalkan.
  - Pembatalan reservasi yang sudah dibayar DP/lunas langsung menghasilkan transaksi `refund` sebesar total pembayaran bersih sehingga arus kas laporan tetap akurat.
  - Kamar terkait langsung tampil tersedia kembali pada pengecekan ketersediaan.

### Modul 9: Manajemen Pembayaran (`PAY`)

#### FR-16: Mencatat Pembayaran Manual dan Sinkronisasi Status Pembayaran
Mencatat penerimaan pembayaran (DP, cicilan, atau pelunasan) secara manual oleh petugas.
- **Aktor:** Admin, Resepsionis.
- **Input:** ID reservasi, tanggal bayar, jumlah bayar, metode pembayaran (Tunai, Transfer Bank, QRIS/EDC), catatan pembayaran (opsional).
- **Proses Sistem:**
  1. Memastikan reservasi berstatus `dipesan` atau `check_in` dan belum berstatus `lunas`.
  2. Menghitung `total_pembayaran_bersih = total(pembayaran) - total(refund)` dan `sisa_tagihan = total_biaya - total_pembayaran_bersih`.
  3. Memvalidasi `0 < jumlah_bayar <= sisa_tagihan` (`BR-11`).
  4. Dalam satu transaksi database, menyimpan transaksi bertipe `pembayaran`, mencatat petugas penerima, menghitung ulang `total_pembayaran_bersih`, dan memperbarui status pembayaran menjadi `lunas` atau `dp` (`BR-10`).
- **Output:** Riwayat pembayaran terbaru, total pembayaran bersih, sisa tagihan terbaru, dan status pembayaran terbaru.
- **Validasi:** Jumlah bayar angka positif tidak melebihi sisa tagihan (`BR-11`); metode pembayaran wajib dipilih; tanggal bayar valid.
- **Acceptance Criteria:**
  - Pembayaran sebagian mengubah status dari `belum_bayar` menjadi `dp` dan memperbarui sisa tagihan.
  - Pembayaran penuh mengubah status menjadi `lunas` dan menonaktifkan input pembayaran baru.
  - Nominal 0, negatif, atau melebihi sisa tagihan ditolak di frontend dan backend.

#### FR-17: Melihat Riwayat Pembayaran dan Refund
Menampilkan daftar seluruh transaksi keuangan (pembayaran masuk dan refund) baik pada detail reservasi maupun pada halaman rekap pembayaran.
- **Aktor:** Admin, Resepsionis.
- **Input:** Filter rentang tanggal transaksi, tipe transaksi (`pembayaran` / `refund`), metode pembayaran, atau pencarian kode reservasi/nama tamu.
- **Proses Sistem:** Backend mengambil daftar transaksi pembayaran yang berelasi dengan reservasi, tamu, dan petugas pencatat.
- **Output:** Tabel riwayat transaksi lengkap dengan tipe transaksi (`pembayaran`/`refund`), tanggal, kode reservasi, tamu, nominal, metode, dan petugas.
- **Validasi:** Pengguna terautentikasi (`BR-13`).
- **Acceptance Criteria:** Seluruh transaksi pembayaran masuk maupun refund dari pembatalan/pengubahan reservasi tampil secara kronologis dan konsisten.

### Modul 10: Dashboard dan Laporan (`REPORT`)

#### FR-18: Dashboard Ringkasan Operasional
Menampilkan ringkasan kondisi properti dan aktivitas reservasi harian setelah petugas login.
- **Aktor:** Admin (metrik lengkap termasuk pendapatan), Resepsionis (metrik operasional harian tanpa pendapatan).
- **Input:** Default kondisi hari ini dan bulan berjalan.
- **Proses Sistem:** Backend menghitung jumlah kamar berdasarkan status (`tersedia`, `terisi`, `perawatan`), jumlah reservasi per status, tingkat hunian hari ini, daftar jadwal check-in dan check-out hari ini, serta ringkasan arus kas bersih bulan berjalan khusus untuk Admin.
- **Output:** Kartu ringkasan metrik dan daftar jadwal check-in/check-out hari ini.
- **Validasi:** Data pendapatan hanya dikirim oleh backend apabila pengguna berstatus `admin`.
- **Acceptance Criteria:**
  - Metrik dashboard langsung berubah secara akurat setelah transaksi reservasi, check-in, check-out, pembayaran, atau pembatalan dilakukan.
  - Respon API dashboard untuk Resepsionis tidak menyertakan angka pendapatan.

#### FR-19: Laporan Tingkat Hunian dan Pendapatan
Menyajikan laporan rekap tingkat hunian serta pendapatan berdasarkan rentang periode dan per tipe kamar bagi pengelola.
- **Aktor:** Admin.
- **Input:** Tanggal mulai periode, tanggal akhir periode, filter tipe kamar (opsional).
- **Proses Sistem:**
  1. Memvalidasi tanggal akhir tidak mendahului tanggal mulai.
  2. Menghitung tingkat hunian periode (persentase kamar-malam terpakai terhadap total kapasitas kamar-malam aktif di luar kamar `perawatan`).
  3. Menghitung **pendapatan per periode (arus kas bersih)**: `SUM(jumlah_bayar bertipe pembayaran) - SUM(jumlah_bayar bertipe refund)` berdasarkan rentang `tanggal_bayar`.
  4. Menghitung **pendapatan per tipe kamar**: `SUM(subtotal)` pada detail reservasi untuk reservasi yang berstatus `selesai` (atau `lunas` yang tidak dibatalkan) dalam periode terkait, dikelompokkan berdasarkan tipe kamar.
  5. Menghitung jumlah reservasi berdasarkan status dalam periode tersebut.
- **Output:** Ringkasan tingkat hunian, total pendapatan periode (arus kas bersih), rincian pembayaran masuk dan total refund, tabel pendapatan per tipe kamar, serta label penjelasan basis perhitungan pada UI.
- **Validasi:** Khusus Admin (ditegakkan di Next.js Middleware dan Route Handler); rentang tanggal valid.
- **Acceptance Criteria:**
  - Perubahan filter periode memperbarui seluruh angka hunian dan pendapatan secara akurat.
  - Transaksi refund otomatis mengurangi total pendapatan arus kas bersih pada periode tanggal refund tersebut.
  - Perbandingan kontribusi pendapatan per tipe kamar tampil jelas dalam satu tabel.

---

## E. Non-Functional Requirements

| Aspek | Kebutuhan Non-Fungsional |
| :--- | :--- |
| **Security** | Password wajib di-hash menggunakan `bcrypt` sebelum disimpan ke PostgreSQL. Autentikasi menggunakan sesi aman berbasis HTTP-only cookie. Proteksi rute halaman dan pembatasan akses rute khusus Admin ditegakkan melalui **Next.js Middleware**, sedangkan setiap **Next.js Route Handler** wajib memverifikasi ulang sesi dan peran pengguna (defense-in-depth). Seluruh query PostgreSQL menggunakan parameterized query untuk mencegah SQL injection, dan kredensial database disimpan di environment variable server tanpa pernah terekspos ke client. |
| **Data Integrity** | Operasi yang melibatkan lebih dari satu tabel atau rentan kondisi balap (buat reservasi, ubah reservasi, check-in, check-out, pembatalan beserta refund, catat pembayaran) wajib berjalan di dalam transaksi database (`BEGIN ... COMMIT / ROLLBACK`). Validasi aturan bisnis kritis ditegakkan di backend dan didukung constraint relasional di PostgreSQL. |
| **Usability** | Antarmuka menggunakan bahasa Indonesia yang konsisten dengan istilah operasional hotel (Tamu, Tipe Kamar, Kamar, Reservasi, Check-in, Check-out, Pembayaran, Refund). Formulir menyediakan label jelas, validasi per kolom, serta dialog konfirmasi untuk aksi krusial (check-in, check-out, pembatalan, penghapusan). |
| **Performance** | Dirancang realistis untuk hotel/homestay kecil (5 hingga 50 kamar, ratusan hingga ribuan reservasi per tahun, 1 hingga 5 petugas aktif bersamaan). Operasi CRUD dan pengecekan ketersediaan selesai di bawah 1 detik pada lingkungan lokal maupun deployment standar. Daftar reservasi, tamu, dan pembayaran mendukung paginasi agar performa tetap terjaga. |
| **Maintainability** | Struktur proyek Next.js memisahkan komponen UI, Next.js Middleware, Route Handlers (HTTP layer), service/business logic, validator input, dan layer akses database PostgreSQL agar mudah dipahami, diuji, dan dipelihara. |
| **Responsive Design** | Tampilan dioptimalkan untuk layar desktop/laptop meja resepsionis sekaligus tetap nyaman digunakan pada tablet dan layar sempit, dengan kontainer scroll horizontal untuk tabel data lebar agar tidak merusak tata letak. |
| **Reliability** | Setiap halaman data memiliki tampilan keadaan memuat (loading state), data kosong (empty state), dan pesan kesalahan (error state). Kegagalan di tengah proses transaksi selalu melakukan rollback penuh agar tidak meninggalkan data parsial atau status kamar yang tidak sinkron. |

---

## F. Business Rules

| Kode | Kategori | Aturan Bisnis |
| :---: | :--- | :--- |
| `BR-01` | Data Tamu | Setiap tamu memiliki nomor identitas yang unik dan tidak boleh tercatat dua kali. |
| `BR-12a` | Data Tamu | Tamu yang masih memiliki data reservasi tidak dapat dihapus. |
| `BR-02` | Tipe Kamar & Kamar | Setiap kamar memiliki nomor yang unik dan termasuk dalam satu tipe kamar. |
| `BR-03` | Tipe Kamar & Kamar | Status kamar hanya `tersedia`, `terisi`, atau `perawatan`. Kamar yang sedang `perawatan` tidak dapat dipesan. |
| `BR-14` | Tipe Kamar & Kamar | Tipe kamar yang masih memiliki kamar terkait, serta kamar yang sudah memiliki riwayat reservasi, tidak dapat dihapus secara permanen (`RESTRICT`). Akun pengguna tidak dihapus jika memiliki riwayat transaksi, melainkan diubah statusnya menjadi `nonaktif`. |
| `BR-04` | Ketersediaan Kamar | Satu kamar tidak boleh dipesan oleh dua reservasi aktif pada tanggal yang bertabrakan. |
| `BR-16` | Ketersediaan Kamar | Dua rentang tanggal dianggap bertabrakan apabila `check_in_baru < check_out_lama` dan `check_out_baru > check_in_lama` pada reservasi berstatus aktif (`dipesan` atau `check_in`). Tanggal check-out tamu sebelumnya diperbolehkan sama dengan tanggal check-in tamu berikutnya pada kamar yang sama. |
| `BR-05` | Reservasi & Detail | Tanggal check-out harus setelah tanggal check-in (minimal menginap 1 malam). |
| `BR-06` | Reservasi & Detail | Jumlah tamu tidak boleh melebihi kapasitas kamar yang dipesan. Untuk reservasi multi-kamar, jumlah tamu tidak boleh melebihi total kapasitas seluruh kamar dalam reservasi tersebut. |
| `BR-07` | Reservasi & Detail | Satu reservasi dapat berisi lebih dari satu kamar, tetapi hanya dimiliki oleh satu tamu. |
| `BR-09` | Reservasi & Detail | Status reservasi hanya `dipesan`, `check_in`, `selesai`, atau `dibatalkan`. |
| `BR-12b` | Reservasi & Detail | Reservasi yang sudah `check_in` tidak dapat dihapus. |
| `BR-18` | Reservasi & Detail | Pengubahan data reservasi (tanggal, jumlah tamu, atau kamar) hanya diizinkan saat status reservasi masih `dipesan`, disertai pemeriksaan ulang ketersediaan, kapasitas, perhitungan biaya, serta pencatatan transaksi `refund` otomatis apabila total biaya baru lebih kecil daripada total pembayaran bersih yang telah masuk. |
| `BR-20` | Reservasi & Detail | Tanggal check-in untuk reservasi baru minimal adalah hari ini (tidak boleh tanggal di masa lalu). |
| `BR-21` | Reservasi & Detail | Penghapusan reservasi secara fisik hanya diperbolehkan bagi Admin pada reservasi berstatus `dipesan` yang belum memiliki satu pun catatan pembayaran. |
| `BR-08` | Harga | Total biaya adalah jumlah dari harga per malam dikali jumlah malam untuk seluruh kamar dalam reservasi. Harga per malam disimpan pada detail reservasi saat pemesanan agar perubahan tarif tipe kamar di kemudian hari tidak memengaruhi reservasi lama. |
| `BR-10` | Pembayaran & Refund | Status pembayaran reservasi hanya `belum_bayar`, `dp`, atau `lunas`, dihitung dari total pembayaran bersih (`total pembayaran masuk - total refund`). Status menjadi `lunas` jika total pembayaran bersih mencapai total biaya, `dp` jika lebih dari nol dan kurang dari total biaya, serta `belum_bayar` jika total pembayaran bersih sama dengan nol. |
| `BR-11` | Pembayaran & Refund | Jumlah pembayaran masuk harus lebih dari nol dan tidak boleh melebihi sisa tagihan. Transaksi bertipe `refund` hanya dibuat secara otomatis oleh sistem saat pembatalan reservasi yang sudah memiliki pembayaran (sebesar seluruh total pembayaran bersih) atau saat pengubahan reservasi menurunkan total biaya di bawah total pembayaran bersih (sebesar selisih kelebihannya). |
| `BR-15` | Operasional | Transisi status reservasi bersifat terarah: `dipesan` -> `check_in` (kamar menjadi `terisi`), `check_in` -> `selesai` (kamar kembali `tersedia`), dan `dipesan` -> `dibatalkan` (memicu `refund` jika sudah ada pembayaran). Status `selesai` dan `dibatalkan` bersifat final. |
| `BR-19` | Operasional | Proses `check_in` hanya diizinkan apabila status pembayaran reservasi minimal `dp` atau `lunas` (tidak boleh `belum_bayar`). Proses `check_out` (`selesai`) hanya diizinkan apabila status pembayaran reservasi adalah `lunas` (sisa tagihan sama dengan nol). |
| `BR-13` | Akses & Akun | Hanya pengguna yang sudah login dan berstatus aktif yang dapat menggunakan sistem. |
| `BR-17` | Akses & Akun | Setiap akun pengguna memiliki `username` yang unik, password disimpan dalam bentuk hash `bcrypt`, dan Admin tidak dapat menonaktifkan akun dirinya sendiri yang sedang digunakan login. |

---

## G. User Workflow

### Diagram Siklus Hidup Reservasi

```mermaid
stateDiagram-v2
    [*] --> dipesan: Buat Reservasi (status bayar: belum_bayar)
    dipesan --> dipesan: Catat Pembayaran / Ubah Reservasi (auto-refund jika lebih bayar)
    dipesan --> dibatalkan: Batalkan Reservasi (auto-refund jika sudah bayar)
    dipesan --> check_in: Check-in (syarat: dp/lunas, kamar -> terisi)
    check_in --> check_in: Catat Pelunasan
    check_in --> selesai: Check-out (syarat: lunas, kamar -> tersedia)
    selesai --> [*]
    dibatalkan --> [*]
```

### 1. Login
1. Petugas membuka aplikasi; Next.js Middleware mendeteksi belum ada sesi aktif dan mengarahkan ke `/login`.
2. Petugas memasukkan `username` dan `password`, lalu menekan tombol masuk.
3. Backend memverifikasi status akun aktif serta mencocokkan password dengan hash `bcrypt`, lalu membuat HTTP-only cookie sesi.
4. Sistem mengarahkan petugas ke halaman Dashboard sesuai rolenya.

**Kondisi Alternatif / Error:**
- Kolom kosong: validasi frontend mencegah pengiriman dan menampilkan pesan wajib diisi.
- Kredensial salah atau akun nonaktif: backend mengembalikan error autentikasi tanpa membocorkan detail akun.

### 2. Registrasi atau Input Data Tamu
1. Petugas membuka menu Data Tamu (atau mencari tamu langsung pada form pembuatan reservasi).
2. Petugas mencari berdasarkan nama atau nomor identitas untuk memastikan tamu belum terdaftar.
3. Jika belum terdaftar, petugas membuka form Tambah Tamu lalu mengisi nama, nomor identitas, nomor telepon, email, dan alamat.
4. Backend memeriksa keunikan nomor identitas (`BR-01`) lalu menyimpan data tamu.

**Kondisi Alternatif / Error:**
- Nomor identitas sudah terdaftar: sistem menolak dan menampilkan informasi bahwa tamu tersebut sudah ada.
- Format kontak tidak valid atau kolom wajib kosong: sistem menampilkan pesan kesalahan pada kolom terkait.

### 3. Membuat Reservasi, Memilih Kamar Berdasarkan Ketersediaan, dan Menghitung Total Biaya

**Tahap A: Penentuan Tamu dan Jadwal**
1. Petugas membuka halaman Buat Reservasi.
2. Petugas memilih tamu terdaftar (atau mendaftarkan tamu baru terlebih dahulu).
3. Petugas memasukkan tanggal check-in, tanggal check-out, dan jumlah tamu.

**Tahap B: Pemilihan Kamar Berdasarkan Ketersediaan**
4. Sistem memanggil endpoint pengecekan ketersediaan di backend berdasarkan tanggal check-in dan check-out.
5. Sistem menampilkan daftar kamar tersedia (non-perawatan dan bebas overlap, sesuai `BR-03`, `BR-04`, `BR-16`), lengkap dengan tipe, kapasitas, dan tarif per malam.
6. Petugas memilih satu atau beberapa kamar sesuai kebutuhan tamu (`BR-07`).

**Tahap C: Perhitungan Total Biaya dan Penyimpanan**
7. Antarmuka menampilkan ringkasan perhitungan: jumlah malam, subtotal per kamar (`harga_per_malam x jumlah_malam`), total kapasitas kamar terpilih, dan total biaya.
8. Petugas menekan tombol Simpan Reservasi.
9. Backend menjalankan verifikasi ulang ketersediaan kamar, validasi kapasitas (`BR-06`), dan perhitungan ulang subtotal serta total biaya secara otoritatif (`BR-08`) di dalam transaksi database.
10. Sistem menyimpan reservasi dengan status `dipesan` dan status pembayaran `belum_bayar`, lalu mengarahkan ke halaman Detail Reservasi.

**Kondisi Alternatif / Error:**
- Tanggal check-in di masa lalu (`BR-20`) atau tanggal check-out <= tanggal check-in (`BR-05`): pencarian kamar ditolak dengan pesan error tanggal.
- Tidak ada kamar tersedia: sistem menampilkan kondisi kosong (empty state) dan menyarankan pemilihan tanggal lain.
- Jumlah tamu melebihi total kapasitas kamar terpilih (`BR-06`): penyimpanan ditolak dengan informasi kekurangan kapasitas.
- Konflik bersamaan (race condition): kamar baru saja dipesan petugas lain; backend melakukan rollback dan meminta pemilihan kamar ulang.

### 4. Mencatat Pembayaran
1. Petugas membuka Detail Reservasi yang status pembayarannya `belum_bayar` atau `dp`.
2. Sistem menampilkan total biaya, total pembayaran bersih, dan sisa tagihan.
3. Petugas mengisi form Catat Pembayaran (tanggal bayar, jumlah bayar, metode pembayaran, catatan opsional) lalu menyimpan.
4. Backend memvalidasi `0 < jumlah_bayar <= sisa_tagihan` (`BR-11`), menyimpan transaksi bertipe `pembayaran`, lalu memperbarui status pembayaran menjadi `dp` atau `lunas` (`BR-10`).

**Kondisi Alternatif / Error:**
- Nominal 0, negatif, atau melebihi sisa tagihan: sistem menolak dan menampilkan batas maksimal sesuai sisa tagihan.
- Reservasi sudah `lunas`, `selesai`, atau `dibatalkan`: form pembayaran dinonaktifkan dan backend menolak permintaan.

### 5. Mengubah Reservasi
1. Petugas membuka Detail Reservasi berstatus `dipesan` lalu memilih Ubah Reservasi.
2. Petugas memperbarui tanggal, jumlah tamu, atau kamar pilihan, kemudian meninjau selisih biaya baru terhadap total pembayaran bersih yang sudah masuk.
3. Jika `total_biaya_baru < total_pembayaran_bersih`, form menampilkan nominal kelebihan bayar yang akan dikembalikan dan meminta petugas memilih metode pengembalian dana (refund).
4. Backend memverifikasi ketersediaan dan kapasitas dalam transaksi database, memperbarui detail reservasi dan total biaya, mencatat transaksi `refund` otomatis (jika ada kelebihan bayar), serta menyinkronkan status pembayaran.

**Kondisi Alternatif / Error:**
- Status reservasi bukan `dipesan`: perubahan ditolak (`BR-18`).
- Metode refund belum dipilih saat terjadi kelebihan bayar: penyimpanan ditolak.

### 6. Check-in
1. Saat tamu tiba, petugas mencari reservasi berdasarkan kode reservasi atau nama tamu lalu membuka Detail Reservasi.
2. Petugas memastikan status pembayaran sudah minimal `dp` atau `lunas`. Jika masih `belum_bayar`, petugas mencatat pembayaran DP/pelunasan terlebih dahulu melalui Alur 4.
3. Petugas menekan tombol Proses Check-in dan mengonfirmasi dialog.
4. Backend memverifikasi status reservasi (`dipesan`), syarat pembayaran (`dp`/`lunas`), dan status seluruh kamar (`tersedia`), lalu mengubah status reservasi menjadi `check_in` dan kamar terkait menjadi `terisi` dalam satu transaksi.

**Kondisi Alternatif / Error:**
- Status pembayaran masih `belum_bayar`: sistem menolak check-in dan meminta pencatatan DP/pelunasan terlebih dahulu (`BR-19`).
- Ada kamar yang masih `terisi` atau `perawatan`: sistem menolak check-in dan menyebutkan nomor kamar yang belum siap.

### 7. Check-out
1. Saat tamu selesai menginap, petugas membuka Detail Reservasi berstatus `check_in`.
2. Petugas memeriksa sisa tagihan. Jika status pembayaran masih `dp`, petugas mencatat pelunasan terlebih dahulu melalui Alur 4 hingga status menjadi `lunas`.
3. Petugas menekan tombol Proses Check-out dan mengonfirmasi dialog.
4. Backend memverifikasi status reservasi (`check_in`) dan status pembayaran (`lunas`), lalu mengubah status reservasi menjadi `selesai` dan seluruh kamar terkait kembali menjadi `tersedia` dalam satu transaksi.

**Kondisi Alternatif / Error:**
- Status pembayaran belum `lunas` (masih ada sisa tagihan): sistem menolak check-out dan menampilkan nominal sisa tagihan (`BR-19`).

### 8. Pembatalan Reservasi
1. Petugas membuka Detail Reservasi berstatus `dipesan` dan menekan tombol Batalkan Reservasi.
2. Jika reservasi sudah memiliki pembayaran masuk (total pembayaran bersih > 0), dialog konfirmasi menampilkan nominal yang akan dikembalikan (refund) dan meminta petugas memilih metode pengembalian dana serta mengisi alasan pembatalan (opsional).
3. Petugas mengonfirmasi pembatalan.
4. Dalam satu transaksi database, backend mencatat transaksi bertipe `refund` sebesar seluruh total pembayaran bersih (jika > 0), memperbarui status pembayaran menjadi `belum_bayar`, dan mengubah status reservasi menjadi `dibatalkan`.

**Kondisi Alternatif / Error:**
- Reservasi sudah `check_in`, `selesai`, atau `dibatalkan`: aksi pembatalan tidak tersedia dan ditolak backend (`BR-15`).
- Metode refund tidak diisi padahal sudah ada pembayaran masuk: pembatalan ditolak hingga metode refund ditentukan.

---

## H. Information Requirements

| Kode | Informasi | Komponen Utama | Kegunaan |
| :---: | :--- | :--- | :--- |
| `INF-01` | Daftar kamar tersedia berdasarkan rentang tanggal | Kamar aktif (non-perawatan) yang bebas overlap, beserta tipe, lantai, kapasitas, tarif/malam, dan estimasi subtotal. | Memilih kamar saat membuat atau mengubah reservasi. |
| `INF-02` | Daftar reservasi | Kode reservasi, nama tamu, daftar nomor kamar, tanggal check-in/check-out, status reservasi, status pembayaran, dan sisa tagihan. | Memantau dan mencari reservasi operasional. |
| `INF-03` | Profil tamu & riwayat reservasi | Identitas, kontak, alamat, dan daftar reservasi yang pernah dimiliki tamu. | Mempercepat verifikasi tamu berulang tanpa input ulang. |
| `INF-04` | Ringkasan jumlah reservasi berdasarkan status | Jumlah reservasi pada status `dipesan`, `check_in`, `selesai`, dan `dibatalkan`. | Memantau distribusi aktivitas reservasi. |
| `INF-05` | Status pembayaran, riwayat transaksi, dan sisa tagihan | Total biaya, total pembayaran masuk, total refund, total pembayaran bersih, sisa tagihan, status (`belum_bayar`/`dp`/`lunas`), dan daftar transaksi. | Memastikan syarat pembayaran check-in/check-out terpenuhi dan riwayat dana tercatat transparan. |
| `INF-06` | Ringkasan tingkat hunian (occupancy) | Jumlah kamar per status (`tersedia`, `terisi`, `perawatan`) dan persentase tingkat hunian harian maupun per periode. | Mengevaluasi pemanfaatan kapasitas kamar properti. |
| `INF-07` | Pendapatan berdasarkan periode (arus kas bersih) | Total pembayaran masuk, total refund, dan total pendapatan bersih pada rentang tanggal transaksi terpilih. | Evaluasi arus kas pendapatan properti oleh Admin. |
| `INF-08` | Pendapatan berdasarkan tipe kamar | Total `subtotal` dan jumlah pemesanan/malam per tipe kamar dari reservasi selesai/lunas dalam periode terpilih. | Mengetahui kontribusi pendapatan dan minat tiap tipe kamar. |
| `INF-09` | Jadwal check-in dan check-out hari ini | Daftar reservasi `dipesan` dengan tanggal check-in hari ini dan reservasi `check_in` dengan tanggal check-out hari ini. | Memprioritaskan pelayanan meja resepsionis harian. |

---

## I. Data Requirements

Bagian ini mendefinisikan kebutuhan data secara konseptual sebagai acuan tahap perancangan basis data (ERD dan skema PostgreSQL).

### 1. Pengguna (`Pengguna`)
Menyimpan akun petugas, kredensial aman, peran akses, dan status keaktifan akun.

| Atribut | Tujuan Penyimpanan |
| :--- | :--- |
| Nama lengkap | Identitas petugas yang tampil di sistem dan catatan transaksi. |
| Username | Pengenal unik untuk login. |
| Password (hash `bcrypt`) | Kredensial autentikasi terenkripsi satu arah. |
| Peran / Role | Hak akses (`admin` atau `resepsionis`). |
| Status aktif | Menandai akun `aktif` atau `nonaktif` tanpa menghilangkan jejak transaksi lama. |
| Waktu dibuat | Pencatatan waktu pendaftaran akun. |

### 2. Tamu (`Tamu`)
Menyimpan identitas dan kontak tamu secara terpusat untuk menghindari duplikasi.

| Atribut | Tujuan Penyimpanan |
| :--- | :--- |
| Nama lengkap | Nama resmi tamu sesuai identitas. |
| Nomor identitas | Pengenal unik (KTP/SIM/Paspor) untuk mencegah pencatatan ganda (`BR-01`). |
| Nomor telepon | Kontak utama tamu. |
| Email | Kontak tambahan (opsional). |
| Alamat | Data domisili tamu (opsional). |
| Waktu dibuat | Pencatatan waktu registrasi data tamu. |

### 3. Tipe Kamar (`Tipe Kamar`)
Mengelompokkan kamar berdasarkan kategori, kapasitas maksimal, dan tarif standar per malam.

| Atribut | Tujuan Penyimpanan |
| :--- | :--- |
| Nama tipe | Nama kategori unik (misalnya Standard, Deluxe, Family). |
| Deskripsi | Keterangan singkat fasilitas tipe kamar (opsional). |
| Kapasitas | Jumlah maksimal tamu untuk satu unit kamar pada tipe tersebut. |
| Harga per malam | Tarif sewa standar per malam saat ini. |

### 4. Kamar (`Kamar`)
Menyimpan daftar unit kamar fisik beserta kondisi operasionalnya.

| Atribut | Tujuan Penyimpanan |
| :--- | :--- |
| Nomor kamar | Pengenal unik setiap unit kamar fisik (misalnya 101, 102, 201). |
| Relasi ke Tipe Kamar | Menentukan kategori, kapasitas, dan tarif dasar kamar. |
| Lantai | Lokasi lantai kamar. |
| Status kamar | Status operasional terkini (`tersedia`, `terisi`, atau `perawatan`). |

### 5. Reservasi (`Reservasi`)
Menyimpan header transaksi pemesanan kamar yang dimiliki satu tamu pada satu rentang tanggal.

| Atribut | Tujuan Penyimpanan |
| :--- | :--- |
| Kode reservasi | Kode referensi unik yang mudah dicari (misalnya `RSV-20261202-001`). |
| Relasi ke Tamu | Pemilik reservasi. |
| Relasi ke Pengguna/Petugas | Petugas pembuat reservasi. |
| Tanggal check-in | Tanggal mulai menginap. |
| Tanggal check-out | Tanggal selesai menginap. |
| Jumlah tamu | Total tamu yang menginap pada reservasi ini. |
| Status reservasi | Tahapan siklus reservasi (`dipesan`, `check_in`, `selesai`, `dibatalkan`). |
| Total biaya | Akumulasi subtotal seluruh kamar dalam reservasi. |
| Status pembayaran | Status pelunasan terkini pada tingkat reservasi (`belum_bayar`, `dp`, `lunas`). |
| Catatan / alasan pembatalan | Keterangan tambahan operasional atau alasan pembatalan (opsional). |
| Waktu dibuat & diperbarui | Jejak waktu transaksi. |

### 6. Detail Reservasi (`Detail Reservasi`)
Menyimpan daftar kamar yang dipesan dalam satu reservasi beserta snapshot harga per malam.

| Atribut | Tujuan Penyimpanan |
| :--- | :--- |
| Relasi ke Reservasi | Menautkan rincian kamar ke reservasi induk. |
| Relasi ke Kamar | Unit kamar spesifik yang dipesan. |
| Harga per malam (snapshot) | Tarif kamar saat pemesanan agar perubahan harga master tidak memengaruhi transaksi lama (`BR-08`). |
| Jumlah malam | Selisih malam antara tanggal check-out dan check-in. |
| Subtotal | Hasil perkalian harga per malam dengan jumlah malam. |

### 7. Pembayaran (`Pembayaran`)
Mencatat setiap transaksi uang masuk (DP, cicilan, pelunasan) dan pengembalian dana (refund) secara kronologis.

| Atribut | Tujuan Penyimpanan |
| :--- | :--- |
| Relasi ke Reservasi | Transaksi reservasi terkait. |
| Tipe transaksi | Membedakan uang masuk (`pembayaran`) dan pengembalian dana (`refund`). |
| Tanggal transaksi | Tanggal penerimaan pembayaran atau pelaksanaan refund. |
| Jumlah | Nominal transaksi (selalu bernilai positif; arah dana ditentukan oleh tipe transaksi). |
| Metode pembayaran | Cara transaksi manual (Tunai, Transfer Bank, QRIS/EDC). |
| Relasi ke Pengguna/Petugas | Petugas yang mencatat transaksi. |
| Catatan transaksi | Keterangan tambahan seperti nomor referensi transfer atau pemicu refund (opsional). |

---

## J. System Pages

| Halaman & Rute | Akses | Tujuan & Informasi Utama | Aksi Utama |
| :--- | :---: | :--- | :--- |
| **Login** (`/login`) | Publik | Autentikasi petugas sebelum masuk aplikasi; menampilkan form login dan pesan kesalahan. | Masuk ke sistem. |
| **Dashboard** (`/dashboard`) | Admin, Resepsionis | Ringkasan operasional harian: status kamar, jumlah reservasi per status, tingkat hunian hari ini, jadwal check-in/out hari ini, dan pendapatan bulan berjalan (khusus Admin). | Akses cepat buat reservasi, cek ketersediaan, dan buka detail reservasi hari ini. |
| **Cek Ketersediaan** (`/ketersediaan`) | Admin, Resepsionis | Mencari kamar kosong berdasarkan rentang tanggal; menampilkan filter tipe kamar serta daftar kamar tersedia beserta kapasitas dan tarif. | Cari kamar tersedia; lanjut buat reservasi dengan tanggal dan kamar terpilih. |
| **Daftar Reservasi** (`/reservasi`) | Admin, Resepsionis | Memantau seluruh reservasi dalam tabel berisi kode, tamu, kamar, jadwal, status reservasi, status bayar, dan sisa tagihan. | Cari, filter, buka detail reservasi, buat reservasi baru. |
| **Buat / Ubah Reservasi** (`/reservasi/baru`, `/reservasi/[id]/edit`) | Admin, Resepsionis | Formulir pembuatan atau pengubahan reservasi `dipesan`: pilih tamu, jadwal, jumlah tamu, multi-pilih kamar tersedia, ringkasan kapasitas, total biaya, dan info refund (jika lebih bayar saat ubah). | Tambah tamu cepat, pilih beberapa kamar, simpan reservasi/perubahan. |
| **Detail Reservasi** (`/reservasi/[id]`) | Admin, Resepsionis | Pusat pengelolaan satu reservasi: profil tamu, jadwal, daftar kamar & subtotal, total biaya, pembayaran bersih, sisa tagihan, riwayat pembayaran & refund, serta status reservasi. | Ubah reservasi, catat pembayaran, check-in, check-out, batalkan (plus refund jika sudah bayar), hapus fisik (Admin jika memenuhi syarat). |
| **Daftar Pembayaran** (`/pembayaran`) | Admin, Resepsionis | Rekap seluruh transaksi pembayaran masuk dan refund berisi tanggal, tipe transaksi, kode reservasi, tamu, nominal, metode, dan petugas. | Cari, filter periode/tipe/metode, buka detail reservasi terkait. |
| **Manajemen Tamu** (`/tamu`, `/tamu/[id]`) | Admin, Resepsionis | Pengelolaan data master tamu; halaman detail menampilkan profil tamu beserta daftar riwayat reservasinya. | Cari, tambah, ubah, hapus tamu (jika belum memiliki reservasi). |
| **Manajemen Tipe Kamar** (`/tipe-kamar`) | Admin (CRUD), Resepsionis (Lihat) | Pengelolaan kategori kamar: nama tipe, deskripsi, kapasitas, harga per malam, dan jumlah kamar. | Tambah, ubah, hapus tipe kamar (Admin). |
| **Manajemen Kamar** (`/kamar`) | Admin (CRUD), Resepsionis (Lihat) | Pengelolaan unit kamar fisik: nomor kamar, tipe, lantai, tarif, dan status terkini (`tersedia`/`terisi`/`perawatan`). | Filter status/tipe; tambah, ubah, atur status perawatan, hapus kamar tanpa riwayat (Admin). |
| **Laporan Hunian & Pendapatan** (`/laporan`) | Admin | Evaluasi pengelola: persentase tingkat hunian, pendapatan periode (pembayaran masuk, refund, arus kas bersih), pendapatan per tipe kamar, dan ringkasan status reservasi. | Ubah rentang periode, filter tipe kamar, tinjau rincian pendukung. |
| **Manajemen Pengguna** (`/pengguna`) | Admin | Pengelolaan akun petugas: daftar nama, username, peran, dan status aktif. | Tambah, ubah, reset password, aktifkan/nonaktifkan akun. |

---

## K. MVP Prioritization

### Must Have *(Wajib Selesai untuk MVP & Demo)*
1. Autentikasi login/logout dengan `bcrypt`, cookie sesi aman, proteksi rute melalui Next.js Middleware, dan validasi role di Route Handlers (`FR-01`, `FR-02`).
2. Manajemen akun pengguna oleh Admin (`FR-03`, `FR-04`).
3. Manajemen tipe kamar dan kamar beserta status operasional (`FR-05`, `FR-06`).
4. Manajemen data tamu dengan validasi nomor identitas unik (`FR-07`).
5. Pengecekan ketersediaan kamar anti-overlap berdasarkan rentang tanggal (`FR-08`).
6. Pembuatan reservasi (single dan multi-kamar) dengan perhitungan biaya otomatis, snapshot harga, serta pencarian/detail reservasi (`FR-09`, `FR-10`).
7. Pencatatan pembayaran manual (DP/pelunasan), perhitungan sisa tagihan, status pembayaran otomatis, serta riwayat pembayaran dan refund (`FR-16`, `FR-17`).
8. Proses check-in (syarat minimal `dp`/`lunas`), check-out (syarat `lunas`), dan pembatalan reservasi beserta pencatatan `refund` otomatis (`FR-13`, `FR-14`, `FR-15`).
9. Dashboard operasional sesuai peran dan laporan tingkat hunian serta pendapatan periode dan per tipe kamar untuk Admin (`FR-18`, `FR-19`).
10. Validasi input frontend dan backend dengan pesan error jelas.

### Should Have *(Disarankan Setelah Fitur Inti Stabil)*
1. Pengubahan reservasi berstatus `dipesan` lengkap dengan perhitungan ulang dan auto-refund saat kelebihan bayar (`FR-11`).
2. Penghapusan fisik reservasi salah input khusus Admin (`FR-12`).
3. Daftar jadwal check-in dan check-out hari ini pada Dashboard (`INF-09`).
4. Riwayat reservasi pada halaman detail tamu (`INF-03`).
5. Filter lanjutan dan paginasi pada tabel reservasi, tamu, dan pembayaran.

### Could Have *(Nilai Tambah Opsional)*
1. Tampilan cetak sederhana (print-friendly) untuk bukti reservasi/kuitansi pembayaran dan laporan melalui fungsi cetak browser.
2. Ekspor data laporan ke format CSV.
3. Visualisasi grafik batang sederhana untuk perbandingan pendapatan per tipe kamar.

### Out of Scope
1. Portal pemesanan mandiri untuk tamu dan aplikasi mobile native.
2. Integrasi payment gateway, OTA/channel manager, dan notifikasi otomatis (WhatsApp/SMS/email).
3. Tarif dinamis musiman, diskon/voucher, layanan tambahan, dan dukungan multi-properti.
