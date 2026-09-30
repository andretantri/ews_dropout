# REQUIREMENT.md — Syarat & Cara Menjalankan AWEL-PSO EWS Dropout

Sistem terdiri dari 3 komponen yang **semuanya wajib jalan**:

| Komponen | Teknologi | Port | Direktori |
|---|---|---|---|
| Database | MySQL 8.x (`ews`) | 3306 | — |
| Backend | FastAPI (Python 3.12 + venv) | 8005 | `awelpso-backend/` |
| Frontend | Next.js 15 (Node 20) | 4028 | `awelpso/` |

Urutan start: **MySQL → Backend → Frontend**.

---

## 1. Prasyarat

- **OS**: macOS / Linux (skrip memakai `bash`; Windows gunakan WSL/Git-Bash).
- **Python 3.12** (`python3.12 --version`). Backend dikunci di 3.12 (lihat `requirements.txt`: `numpy==2.1.1`, `scikit-learn==1.5.2`).
- **Node.js 20 + npm 10** (`node --version` → v20.x).
- **MySQL 8.x** server + client CLI (`mysql --version`). Database dibuat manual (lihat §3).
- **Git** untuk clone.

Yang **tidak perlu**: Supabase aktif (opsional — hanya dipakai endpoint training lama `/api/train`; training utama lewat MySQL, lihat §6), akun cloud apa pun untuk mode lokal.

---

## 2. Setup Backend (`awelpso-backend/`)

```bash
cd awelpso-backend
python3.12 -m venv venv
venv/bin/pip install --upgrade pip
venv/bin/pip install -r requirements.txt   # fastapi, uvicorn, sklearn, numpy, pandas, dsb (pin eksak)
cp .env.example .env                        # lalu isi (lihat §5)
```

Jalankan:

```bash
./run.sh dev        # uvicorn main:app --reload, http://localhost:8005
./run.sh test       # pytest tests/  (harus 15 passed)
./run.sh verify     # cek formula vs perhitungan.xlsx
```

> `run.sh` memakai `venv/bin/python -m certifi` bila ada untuk CA bundle SSL.
> Tanpa `venv/` yang benar skrip berhenti dengan pesan error eksplisit.

---

## 3. Setup MySQL + Seed

```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS ews CHARACTER SET utf8mb4;"
mysql -u root -p ews < awelpso/scripts/mysql-schema.sql
```

Isi data awal (user + referensi prodi/intervensi/rekomendasi/pengaturan):

```bash
cd awelpso
DB_HOST=127.0.0.1 DB_PORT=3306 DB_USER=root DB_PASSWORD=<pwd> DB_NAME=ews \
SEED_ADMIN_PASSWORD=<kuat> SEED_DOSEN_PASSWORD=<kuat> SEED_PRODI_PASSWORD=<kuat> \
node scripts/seed-mysql.js
```

Opsional akun mahasiswa demo (ditaut ke NIM yang sudah ada di `students`):

```bash
SEED_MAHASISWA_EMAIL=mahasiswa@politeknik.ac.id SEED_MAHASISWA_PASSWORD=<kuat> \
SEED_MAHASISWA_NIM=<10 digit> node scripts/seed-mysql.js   # digabung dengan env di atas
```

> Semua password seed **wajib via env** — tidak ada default di kode.
> Ganti password setelah login pertama, terutama di production.

Skema lengkap ada di `awelpso/scripts/mysql-schema.sql`
(`students` + `dosen_id`, `user_profiles` + `student_nim`, `predictions`,
`interventions`, `ref_*`, `app_settings`, `audit_log`, `student_dataset`).

---

## 4. Setup Frontend (`awelpso/`)

```bash
cd awelpso
npm install            # Next 15.5.18, React 19, mysql2, dsb.
cp .env.example .env   # lalu isi (lihat §5)
npm run dev            # next dev -p 4028 → http://localhost:4028
npm run type-check     # tsc --noEmit (harus bersih)
```

> Jangan commit `.env` (sudah di `.gitignore`).

---

## 5. Environment Variables

### Backend (`awelpso-backend/.env`)

| Var | Wajib | Keterangan |
|---|---|---|
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | Opsional | Hanya untuk `POST /api/train` (legacy) & `seed_model.py` dari Supabase. Tanpa ini training tetap bisa via UI (MySQL). |
| `SUPABASE_JWT_SECRET` | Opsional | Placeholder bila tidak pakai Supabase Auth. |
| `APP_ENV` | Ya | `development` (reload aktif) / `production`. |
| `APP_HOST` / `APP_PORT` | Ya | Default `0.0.0.0` / `8005`. `run.sh` memakai `${APP_PORT:-8005}`. |
| `CORS_ORIGINS` | Ya | Pisahkan koma; wajib memuat origin FE (`http://localhost:4028`). |
| `MODEL_DIR` | Ya | `./models` (di-ignore git). |
| `ACTIVE_MODEL_VERSION` | Ya | Fallback bila `models/active_version.txt` belum ada. |

### Frontend (`awelpso/.env`)

| Var | Wajib | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Ya (prod) | URL backend, mis. `http://localhost:8005`. Dev fallback ke localhost bila kosong; **production throw bila kosong**. |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Bila pakai Supabase client | Sudah dirotasi dari key lama yang sempat ter-commit — isi dengan key **baru**. |
| `NEXT_PUBLIC_SITE_URL` | Tidak | URL publik FE. |
| `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | Ya | Koneksi MySQL pool server-side. **Tanpa fallback** — throw bila kosong. |
| `SEED_*_PASSWORD` (+ `SEED_MAHASISWA_*`) | Saat seed | Hanya dipakai `scripts/seed-mysql.js`. |

---

## 6. Training Model Pertama (fresh clone)

`models/` di-ignore git, jadi clone baru **belum punya model**:

1. Pastikan MySQL terisi datasheet (`student_dataset`; import via menu Datasheet atau CSV).
2. Login sebagai Admin → **Model AWEL-PSO → Latih Model Baru (PSO)**.
   Alur: FE (`/api/db/train`) paging seluruh datasheet MySQL → BE
   (`/api/train/records`) → split stratified `test_size` (default 0.2) →
   20% train jadi validasi PSO → kalibrasi → threshold optimal → evaluasi → `.pkl` baru.
3. Versi baru otomatis aktif & persist (`models/active_version.txt`).
   Versi lama tidak tertimpa — rollback via tabel **Riwayat Versi Model → Aktifkan**.

Alternatif CLI (butuh Supabase/CSV):

```bash
./run.sh seed                 # dari Supabase student_dataset
./run.sh seed-csv data.csv    # CSV: separator `;`, desimal `,`
```

---

## 7. Verifikasi Instalasi

```bash
curl http://localhost:8005/api/health            # {"status":"ok","model_loaded":true,...}
curl http://localhost:4028/login                 # 200
curl http://localhost:4028/                      # 307 → /login (tanpa cookie)
venv/bin/python -m pytest tests/ -q              # backend: 15 passed (dari awelpso-backend/)
npm run type-check                                # frontend: bersih (dari awelpso/)
```

Login awal (password sesuai seed lokal): `admin@…`, `dosenwall@…`,
`prodi@…`, `mahasiswa@…` + domain `@politeknik.ac.id`.

---

## 8. Troubleshooting

| Gejala | Penyebab umum → aksi |
|---|---|
| FE `NEXT_PUBLIC_API_URL belum di-set di production` | Isi `NEXT_PUBLIC_API_URL` di env production, rebuild. |
| `DB_HOST belum di-set` / 500 di `/api/db/*` | `.env` FE belum lengkap; MySQL belum jalan (`mysqladmin ping`). |
| `Access denied for user` | User/password MySQL salah; `GRANT ALL ON ews.*`. |
| Training 503 `Gagal memuat dataset dari Supabase` | Endpoint legacy butuh key Supabase — pakai tombol training UI (jalur MySQL), bukan `POST /api/train` mentah. |
| Prediksi 401 `Belum login` | Cookie sesi hilang — login ulang. Sesi = cookie httpOnly `awelpso_user` (server) + `localStorage` (client). |
| Model kembali ke versi lama setelah restart | Cek `models/active_version.txt`; setiap save/training menimpanya secara otomatis. |
| Port bentrok (4028/8005/3306) | `lsof -ti tcp:<port> \| xargs kill`, atau ubah `APP_PORT` / `next dev -p`. |
| `uvicorn` reload terus | `run.sh dev` watch direktori — jangan simpan file eksperimen di `app/`. |
| Skrip migrasi `migrate-supabase-to-mysql.py` | Butuh `pip install pymysql` + env `SUPABASE_*`/`DB_*` (one-off, tidak untuk runtime). |

## 9. Catatan Production

- Rotasi semua key Supabase (key lama pernah ter-commit) + password seed yang kuat.
- `npm run build && npm run serve` untuk FE (script `start` repo ini masih mode dev).
- `APP_ENV=production`, `CORS_ORIGINS` = domain FE saja, MySQL user non-root dengan hak minimal.
- Backup rutin: database `ews` + direktori `models/`.
