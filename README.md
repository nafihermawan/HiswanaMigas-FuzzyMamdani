# Hiswana Migas - Fuzzy Mamdani Decision Support System

Aplikasi web Sistem Pendukung Keputusan (SPK) untuk Hiswana Migas dengan metode Fuzzy Mamdani dan Holt's Double Exponential Smoothing.

## Teknologi

- **Backend**: Node.js (Express)
- **Tampilan**: EJS (server-side render) + Bootstrap, jQuery, DataTables, Chart.js
- **Database**: SQLite (1 file lokal, `data/hismawa.db`, lewat `node:sqlite` bawaan Node)
- **Autentikasi**: sesi Express + bcrypt

Tidak perlu Docker, Apache, atau server MySQL.

## Prasyarat

- Node.js 22 atau lebih baru

## Cara Menjalankan

```bash
npm install
npm start
```

Lalu buka http://localhost:3000

- **Login default**: username `admin`, password `admin`

Mode pengembangan (auto reload):

```bash
npm run dev
```

Menjalankan unit test (Holt's & Fuzzy):

```bash
npm test
```

## Database

- Database SQLite dibuat otomatis di `data/hismawa.db` saat pertama kali dijalankan.
- Isi awal diambil dari `hismawa_migas.sql` (tabel `admin`, `kab`, `pasokan`, `persediaan`, `hasil_eponensial`, `hasil_fuzzy`).
- Dua nilai anomali pada data asli 2016–2017 sudah dikoreksi: pasokan Kulonprogo Desember 2017 (1.042.680 → 282.040, rata-rata Jan–Nov 2017) dan persediaan Kulonprogo Februari 2017 (98.500 → 17.165, rata-rata Jan & Mar 2017). Untuk DB lama, jalankan: `node scripts/perbaiki-anomali.js`.
- Password `admin` dari dump lama otomatis di-hash dengan bcrypt saat seed.
- Untuk mengulang seed dari awal: hapus `data/hismawa.db` lalu jalankan `npm start` lagi.

## Data Simulasi (Opsional)

Data tahun 2018–2025 yang dibuat lewat script adalah **SIMULASI**, bukan data riil.
Di aplikasi, tahun simulasi diberi tanda **simulasi** pada daftar Data Permintaan/Persediaan, Beranda, dan Hasil Peramalan.

```bash
node scripts/generate-simulasi.js          # buat/segarkan simulasi 2018-2025
node scripts/generate-simulasi.js --hapus  # hapus data simulasi
```

## Impor Data Riil (CSV)

Kalau mendapat data riil dari Hiswana Migas, bisa diimpor lewat CSV (mengganti baris dengan kabupaten+tahun yang sama):

```bash
node scripts/impor-data.js pasokan data_permintaan.csv
node scripts/impor-data.js persediaan data_persediaan.csv
```

Header CSV: `nama_kab,tahun,jan,feb,mar,apr,mei,jun,jul,agu,sep,okt,nov,des`

## Hasil Fuzzy

Hasil perhitungan Fuzzy bisa disimpan lewat tombol **Simpan hasil** di panel hasil, lalu dilihat/dihapus di menu **Hasil Fuzzy** (`?halaman=hasilfuzzy`).

## Catatan Metodologi

- **Holt's** memodelkan level dan tren bulanan saja (tanpa komponen musiman). MAPE utama dihitung dari data yang dipakai (in-sample); aplikasi juga menampilkan **validasi hold-out** (model dilatih tanpa tahun terakhir lalu diuji pada tahun aktual itu).
- Pencarian alpha/gamma terbaik bisa memakai kriteria **MAPE data (in-sample)** atau **MAPE uji (hold-out)** melalui pilihan "Cari berdasarkan" di form Holt's.
- **Fuzzy Mamdani** adalah sistem aturan (implikasi min, agregasi max, defuzzifikasi centroid), bukan model statistik. Nilai batas bisa diisi manual (pakar) atau diambil lewat tombol **Isi saran**.
- **Integrasi Holt's → Fuzzy**: tombol saran mengisi `X` dari rata-rata ramalan permintaan bulanan tahun berikutnya, `C1–C3` dari rentang ramalan, `A1–A3` dan `B1–B3` dari persentil 10/50/90 data bulanan, serta `Y` dari persediaan bulan Desember terakhir. Sumber ramalannya bisa **Hitung otomatis** (α/γ terbaik saat itu) atau salah satu **hasil tersimpan** di Hasil Double Exponensial.

## Struktur Project

- `server.js`: entry point Express, sesi, login, dan routing halaman
- `lib/`: koneksi database, skema, seed, helper (format angka/tanggal), validasi, perhitungan (`holt.js`, `fuzzy.js`)
- `pages/`: handler tiap halaman (CRUD, Holt's, Fuzzy, hasil, grafik)
- `views/`: template EJS (layout admin, login, halaman)
- `tests/`: unit test perhitungan Holt's dan Fuzzy (`node --test`)
- `css/`, `js/`, `images/`, `fonts/`: aset frontend
- `hismawa_migas.sql`: dump data awal

## Catatan

- Port default `3000`, bisa diubah lewat env `PORT`.
- Untuk produksi, set `SESSION_SECRET` ke nilai acak.
