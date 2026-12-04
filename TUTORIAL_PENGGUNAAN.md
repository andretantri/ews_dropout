# Tutorial Penggunaan Aplikasi AWEL-PSO

Tutorial ini menjelaskan cara menjalankan dan menggunakan Sistem Peringatan Dini Risiko Dropout Mahasiswa AWEL-PSO.

## 1. Persiapan Aplikasi

### Komponen yang harus berjalan

| Komponen | Lokasi | Alamat |
|---|---|---|
| MySQL 8 | Database lokal | `127.0.0.1:3306` |
| Backend FastAPI | `awelpso-backend/` | `http://localhost:8005` |
| Frontend Next.js | `awelpso/` | `http://localhost:4028` |

Prasyarat: Python 3.12, Node.js 20, npm 10, MySQL 8, dan Git.

### Menjalankan database

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS ews CHARACTER SET utf8mb4;"
mysql -u root -p ews < awelpso/scripts/mysql-schema.sql
```

### Menjalankan backend

```bash
cd awelpso-backend
python3.12 -m venv venv
venv/bin/pip install -r requirements.txt
cp .env.example .env
./run.sh dev
```

Pastikan backend dapat dibuka di `http://localhost:8005/docs`. Verifikasi kesehatan aplikasi melalui:

```bash
curl http://localhost:8005/api/health
```

File `awelpso-backend/.env` minimal harus berisi:

```env
APP_ENV=development
APP_HOST=0.0.0.0
APP_PORT=8005
CORS_ORIGINS=http://localhost:4028
MODEL_DIR=./models
ACTIVE_MODEL_VERSION=AWEL-PSO-v1.0
```

### Menjalankan frontend

Buka terminal baru:

```bash
cd awelpso
npm install
cp .env.example .env
npm run dev
```

Isi `awelpso/.env` dengan koneksi MySQL lokal:

```env
NEXT_PUBLIC_API_URL=http://localhost:8005
NEXT_PUBLIC_SITE_URL=http://localhost:4028
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=password_mysql
DB_NAME=ews
```

Frontend dapat dibuka melalui `http://localhost:4028`.

### Membuat akun awal

Dari terminal di folder `awelpso`, jalankan:

```bash
DB_HOST=127.0.0.1 DB_PORT=3306 DB_USER=root DB_PASSWORD=<password_mysql> DB_NAME=ews \
SEED_ADMIN_PASSWORD=<password_admin> \
SEED_DOSEN_PASSWORD=<password_dosen> \
SEED_PRODI_PASSWORD=<password_prodi> \
node scripts/seed-mysql.js
```

Akun awal:

| Peran | Email |
|---|---|
| Admin | `admin@politeknik.ac.id` |
| Dosen Wali | `dosenwall@politeknik.ac.id` |
| Program Studi | `prodi@politeknik.ac.id` |

Gunakan password yang telah ditentukan pada variabel seed. Untuk akun mahasiswa demo, tambahkan:

```bash
SEED_MAHASISWA_EMAIL=mahasiswa@politeknik.ac.id \
SEED_MAHASISWA_PASSWORD=<password_mahasiswa> \
SEED_MAHASISWA_NIM=<nim_mahasiswa> \
node scripts/seed-mysql.js
```

## 2. Login

1. Buka `http://localhost:4028/login`.
2. Masukkan email dan password akun.
3. Klik tombol login.
4. Sistem akan membuka halaman Dashboard sesuai hak akses akun.

Jika akses ditolak atau sesi berakhir, login kembali. Password awal sebaiknya segera diganti melalui fungsi akun yang tersedia.

## 3. Pembagian Hak Akses

| Peran | Akses utama |
|---|---|
| Admin | Semua fitur, pengguna, referensi, datasheet, audit log, dan model |
| Dosen Wali | Dashboard, mahasiswa bimbingan, datasheet, prediksi, riwayat, dan referensi |
| Program Studi | Dashboard, data mahasiswa prodi, datasheet, prediksi, dan referensi |
| Mahasiswa | Profil dan data prediksi milik sendiri |

## 4. Memahami Dashboard

Menu **Dashboard** menampilkan ringkasan:

- jumlah mahasiswa;
- distribusi risiko `Dropout`, `Medium Risk`, dan `Graduate`;
- tingkat intervensi;
- akurasi model;
- grafik risiko per program studi;
- tren risiko dalam beberapa bulan;
- aktivitas prediksi dan intervensi terbaru.

Gunakan Dashboard sebagai ringkasan awal, lalu buka Data Mahasiswa untuk tindakan lanjutan.

## 5. Mengelola Data Mahasiswa

Buka **Data Mahasiswa** pada sidebar.

Fitur yang tersedia:

- mencari mahasiswa berdasarkan NIM atau nama;
- menyaring berdasarkan risiko, program studi, angkatan, dan status intervensi;
- mengurutkan data;
- membuka detail mahasiswa;
- memulai prediksi ulang;
- mengekspor data ke CSV.

### Membuka detail mahasiswa

1. Klik nama atau tombol detail pada baris mahasiswa.
2. Tinjau ringkasan profil dan probabilitas risiko terkini.
3. Buka tab **Riwayat Prediksi** untuk melihat prediksi sebelumnya.
4. Buka tab **Intervensi** untuk melihat atau memperbarui tindak lanjut.

## 6. Melakukan Prediksi Satu Mahasiswa

1. Buka **Prediksi Baru** pada menu **Prediksi**.
2. Pilih tab **Prediksi Mandiri (Form)**.
3. Isi formulir enam tahap:

### Tahap 1 — Identitas

Masukkan NIM, nama, program studi, dan angkatan.

### Tahap 2 — Akademik

Masukkan IP semester 1 dan 2, jumlah SKS terdaftar atau MK lulus, beasiswa, serta status pembayaran UKT.

### Tahap 3 — Demografi

Masukkan jenis kelamin, usia masuk kuliah, status perkawinan, kewarganegaraan, dan waktu perkuliahan.

### Tahap 4 — Sosial Ekonomi

Masukkan pendidikan dan pekerjaan orang tua, status debitur, stabilitas hunian, tingkat pengangguran regional, inflasi, serta faktor sosial ekonomi lain yang tersedia.

### Tahap 5 — Psikologis

Berikan nilai motivasi belajar dan stres akademik pada skala 1–5. Pilih niat berhenti kuliah:

- `1` — Tidak pernah;
- `2` — Pernah sesekali;
- `3` — Sering.

Catatan dosen wali bersifat opsional.

### Tahap 6 — Tinjauan

Periksa kembali seluruh data. Tekan **Prediksi Risiko Dropout** untuk menjalankan model.

## 7. Membaca Hasil Prediksi

Halaman hasil menampilkan:

- status prediksi: **Dropout** atau **Graduate**;
- tingkat risiko: **High Risk**, **Medium Risk**, atau **Low Risk**;
- probabilitas dropout;
- kontribusi Naïve Bayes, KNN, dan Decision Tree;
- rekomendasi intervensi;
- versi model yang digunakan.

Arti tingkat risiko dapat disesuaikan dengan pengaturan threshold/referensi, tetapi acuan umumnya:

| Tingkat risiko | Probabilitas dropout |
|---|---|
| High Risk | `>= 70%` |
| Medium Risk | `40%` sampai `< 70%` |
| Low Risk | `< 40%` |

Hasil prediksi merupakan pendukung keputusan dan bukan diagnosis final.

## 8. Melakukan Prediksi Massal

1. Buka **Prediksi Baru**.
2. Pilih tab **Prediksi Batch (Excel / CSV)**.
3. Tekan **Download Template CSV**.
4. Isi kolom pada template CSV yang diunduh. Urutannya mengikuti faktor pada form prediksi mandiri:
   - identitas: `NIM`, `Nama`, `Program_Studi`, dan `Angkatan`;
   - demografi: `Jenis_Kelamin`, `Usia_Saat_Masuk`, `Status_Perkawinan`, `Jalur_Masuk`, `Waktu_Perkuliahan`, `Kewarganegaraan`, dan `Mahasiswa_Internasional`;
   - sosial ekonomi: `Pendidikan_Ibu`, `Pendidikan_Ayah`, `Pekerjaan_Ibu`, `Pekerjaan_Ayah`, `Stabilitas_Tempat_Tinggal`, `Kebutuhan_Dukungan_Akademik`, `Riwayat_Tunggakan_UKT`, `Kelancaran_Pembayaran_UKT`, dan `Status_Beasiswa`;
   - akademik semester 1: `Aktivitas_Evaluasi_Sem1`, `Mata_Kuliah_Lulus_Sem1`, `Nilai_Akademik_Sem1`, dan `Mata_Kuliah_Tanpa_Evaluasi_Sem1`;
   - akademik semester 2: `Aktivitas_Evaluasi_Sem2`, `Mata_Kuliah_Lulus_Sem2`, `Nilai_Akademik_Sem2`, dan `Mata_Kuliah_Tanpa_Evaluasi_Sem2`;
   - psikologis: `Motivasi_Belajar` dan `Stres_Akademik` menggunakan skala 1–5, sedangkan `Niat_Berhenti_Kuliah` menggunakan skala 1–3.

Gunakan format titik koma (`;`) atau koma (`,`) sesuai template. Nilai kode numerik mengikuti pilihan pada form, misalnya jenis kelamin `1` untuk laki-laki dan `0` untuk perempuan, serta beasiswa/tunggakan `1` untuk ya dan `0` untuk tidak.

Jumlah mata kuliah diambil dihitung otomatis dari aktivitas evaluasi dan mata kuliah tanpa evaluasi.
5. Unggah atau tarik file ke area upload.
6. Periksa data pada tabel pratinjau.
7. Tekan **Jalankan Prediksi**.
8. Hasil prediksi otomatis disimpan ke MySQL dan dapat dilihat di **History Prediksi**.
9. Gunakan **Export Hasil ke CSV** untuk menyimpan salinan hasil.

Batas pemrosesan batch maksimal 500 mahasiswa.

### Menghapus riwayat prediksi

1. Buka **History Prediksi**.
2. Tekan ikon hapus pada baris prediksi yang ingin dihapus dan konfirmasi tindakan.
3. Hanya entri riwayat yang dipilih yang dihapus; profil mahasiswa tetap ada. Ringkasan risiko mahasiswa diperbarui memakai prediksi terakhir yang masih tersimpan.

Admin dan Program Studi dapat menghapus semua riwayat yang terlihat oleh mereka. Dosen Wali hanya dapat menghapus riwayat mahasiswa bimbingannya.

## 9. Prediksi Ulang Cepat

Gunakan prediksi ulang ketika data dasar mahasiswa tidak berubah, tetapi IP atau faktor psikologis diperbarui.

1. Buka **Data Mahasiswa** atau detail mahasiswa.
2. Buka bagian **Prediksi Ulang Cepat**.
3. Masukkan IP semester 1 dan 2.
4. Masukkan MK lulus dan nilai motivasi, stres, serta niat berhenti.
5. Jalankan prediksi ulang.

Hasil prediksi baru disimpan pada riwayat prediksi mahasiswa.

## 10. Menambah dan Memantau Intervensi

1. Buka detail mahasiswa.
2. Pilih tab **Intervensi**.
3. Tekan **Tambah Intervensi**.
4. Lengkapi:
   - jenis intervensi;
   - tanggal;
   - status;
   - nama dosen/petugas;
   - catatan tindak lanjut.
5. Tekan **Simpan Intervensi**.

Status yang tersedia:

- `Belum Dilakukan`;
- `Proses`;
- `Selesai`.

Ubah status melalui pilihan pada daftar intervensi ketika tindak lanjut berkembang.

## 11. Mengelola Datasheet untuk Training

Buka **Datasheet** pada menu utama.

### Melihat dataset

Tab **Dataset PKL** menampilkan jumlah dan isi dataset yang tersinkronisasi.

### Mengimpor dataset

1. Pilih tab **Import Dataset**.
2. Tekan **Download Template CSV (75 Kolom)**.
3. Isi file dengan separator titik koma (`;`).
4. Unggah file melalui area drag-and-drop atau pemilih file.
5. Tekan **Mulai Import Dataset Riil**.

Kolom wajib dataset meliputi 75 atribut dan kolom akhir `Status_Mahasiswa` dengan nilai `Dropout` atau `Graduate`.

Kolom `Status_Mahasiswa` **wajib terisi** saat mengunggah datasheet untuk training. Nilai ini berfungsi sebagai label hasil yang sudah diketahui dan digunakan model sebagai target pembelajaran. Saat ini aplikasi belum mendeteksi status secara otomatis dari IP, semester, atau faktor lain.

Sebaiknya status diambil dari data akademik yang sudah final atau diperbarui oleh bagian akademik. Status prediksi untuk mahasiswa aktif perlu disiapkan secara manual oleh sistem kampus dan tidak boleh dianggap sebagai label data riwayat jika hasilnya belum benar-benar terjadi.

Pastikan data:

- tidak memiliki header yang berubah;
- menggunakan format angka yang konsisten;
- memiliki status mahasiswa pada setiap baris;
- tidak memiliki baris kosong di tengah dataset.

## 12. Melatih dan Mengelola Model AWEL-PSO

Menu ini hanya tersedia untuk akun **Admin**.

### Persiapan

Pastikan datasheet sudah terisi dan backend berjalan.

### Melatih model baru

1. Buka **Model AWEL-PSO**.
2. Tekan **Latih Model Baru (PSO)**.
3. Isi parameter:
   - nama versi;
   - jumlah partikel PSO;
   - jumlah iterasi PSO;
   - nilai K untuk KNN;
   - kedalaman maksimum Decision Tree;
   - strategi threshold;
   - mode bobot PSO atau bobot manual;
   - data evaluasi.
4. Mulai training.
5. Tunggu proses selesai. Halaman akan memperbarui model aktif dan metrik evaluasi.

### Memilih versi model

Pada bagian **Riwayat Versi Model**:

- pilih **Aktifkan** untuk menggunakan versi lama atau baru;
- pilih **Hapus** untuk menghapus versi yang tidak lagi diperlukan.

Setiap training menyimpan versi baru tanpa menimpa versi lama. Versi aktif dipakai untuk prediksi berikutnya.

## 13. Mengelola Referensi Data

Buka **Referensi Data**.

Peran yang dapat mengakses: **Admin**, **Dosen Wali**, dan **Program Studi**.

Referensi yang dapat dikelola meliputi:

- program studi;
- jenis intervensi;
- rekomendasi berdasarkan tingkat risiko;
- pengaturan threshold.

Perubahan referensi dapat memengaruhi tampilan rekomendasi dan klasifikasi risiko.

## 14. Mengelola Pengguna

Menu **Manajemen User** tersedia untuk **Admin**.

Gunakan fungsi ini untuk:

- menambah user;
- mengubah profil atau role;
- mengaktifkan atau menonaktifkan akun;
- menghubungkan mahasiswa dengan NIM;
- menghubungkan dosen dengan data bimbingan.

## 15. Audit Log

Menu **Audit Log** hanya tersedia untuk **Admin**.

Catatan yang tercatat antara lain:

- login dan logout;
- perubahan profil;
- prediksi;
- perubahan data penting.

Gunakan kolom pencarian dan filter jenis aktivitas untuk mencari aktivitas tertentu.

## 16. Pemeriksaan Sebelum Digunakan

```bash
curl http://localhost:8005/api/health
curl http://localhost:4028/login
```

Penjelasan ringkas:

- backend aktif jika `/api/health` menghasilkan status aplikasi dan model;
- frontend aktif jika halaman login dapat dibuka;
- database aktif jika data mahasiswa dan datasheet dapat dimuat.

## 17. Masalah Umum

| Gejala | Penyebab dan tindakan |
|---|---|
| Backend tidak dapat dibuka | Pastikan virtual environment dan dependensi sudah terpasang, lalu jalankan `./run.sh dev` |
| Frontend menampilkan error database | Periksa `DB_*` di `awelpso/.env` dan pastikan MySQL berjalan |
| Login gagal | Periksa email/password dan jalankan seed database bila akun belum dibuat |
| Prediksi gagal/401 | Login kembali dan pastikan cookie sesi belum kedaluwarsa |
| Model tidak tersedia | Latih model baru melalui menu **Model AWEL-PSO** |
| Import CSV gagal | Gunakan template resmi, separator `;`, serta pastikan format kolom sesuai |
| Port sudah digunakan | Hentikan proses pada port 4028 atau 8005, atau ubah konfigurasi port |

Panduan instalasi teknis lengkap terdapat di [REQUIREMENT.md](REQUIREMENT.md).
