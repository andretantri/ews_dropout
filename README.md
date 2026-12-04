# AWEL-PSO — Early Warning System Risiko Dropout Mahasiswa

Sistem prediksi dropout mahasiswa vokasi berbasis **AWEL-PSO**
(*Adaptive Weighted Ensemble Learning + Particle Swarm Optimization*):
ensemble Naïve Bayes + KNN + Decision Tree dengan bobot ensemble yang
dioptimalkan via PSO. Hasil prediksi menjadi dasar intervensi dini oleh
dosen wali.

## Arsitektur

```
┌──────────────┐      ┌───────────────┐      ┌──────────────┐
│  Frontend    │─────▶│   Backend     │      │    MySQL     │
│  Next.js 15  │◀─────│   FastAPI     │◀────▶│    `ews`     │
│  :4028       │ REST │   :8005       │      │    :3306     │
└──────────────┘      └───────────────┘      └──────────────┘
       │                      │                      │
       └──────────┬───────────┴──────────────────────┘
                  ▼
        [ REQUIREMENT.md ] ← mulai dari sini
```

| Direktori | Isi |
|---|---|
| `awelpso/` | Frontend Next.js 15 + TypeScript + Tailwind (dashboard, form prediksi, manajemen data/model/user, audit). |
| `awelpso-backend/` | Backend FastAPI: engine AWEL-PSO, API prediksi/training/model, registry versi model. |
| `REQUIREMENT.md` | **Panduan instalasi lengkap**: prasyarat (Python 3.12 venv, Node 20, MySQL 8), env vars, seed, training pertama, troubleshooting. |
| `TUTORIAL_PENGGUNAAN.md` | Tutorial penggunaan aplikasi: login, dashboard, prediksi, datasheet, intervensi, model, dan manajemen. |

## Fitur Utama

- **Prediksi dropout** — form multi-langkah (identitas, akademik, demografi, sosial-ekonomi, psikologis) + batch CSV, hasil probabilitas + risk level + rekomendasi intervensi.
- **Prediksi ulang cepat** — dari halaman detail mahasiswa, cukup ubah IP & faktor psikologis.
- **Dashboard live** — distribusi risiko, risiko per prodi, tren 6 bulan, notifikasi High Risk belum intervensi.
- **Training model (PSO)** — dari datasheet MySQL, split stratified, kalibrasi, threshold optimal; **versi lama tidak tertimpa** + rollback satu klik (*Riwayat Versi Model*).
- **Hak akses role** — `Admin` (penuh + audit), `Program Studi`, `Dosen Wali` (hanya mahasiswa bimbingan), `Mahasiswa` (hanya data sendiri). Ditegakkan server via sesi + tercatat di **Audit Log**.
- **Manajemen** — data mahasiswa, intervensi, referensi (prodi/jenis/rekomendasi/threshold), user, audit log.

## Quickstart (lokal)

Detail penuh di [REQUIREMENT.md](REQUIREMENT.md). Ringkasnya:

```bash
# 1. MySQL
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS ews CHARACTER SET utf8mb4;"
mysql -u root -p ews < awelpso/scripts/mysql-schema.sql

# 2. Backend
cd awelpso-backend
python3.12 -m venv venv && venv/bin/pip install -r requirements.txt
cp .env.example .env
./run.sh dev            # http://localhost:8005

# 3. Seed (tab baru, dari root repo)
cd awelpso
DB_HOST=127.0.0.1 DB_PORT=3306 DB_USER=root DB_PASSWORD=<pwd> DB_NAME=ews \
SEED_ADMIN_PASSWORD=<kuat> SEED_DOSEN_PASSWORD=<kuat> SEED_PRODI_PASSWORD=<kuat> \
node scripts/seed-mysql.js

# 4. Frontend
npm install && cp .env.example .env   # lengkapi DB_* & NEXT_PUBLIC_API_URL
npm run dev            # http://localhost:4028
```

Login awal memakai password seed masing-masing:
`admin@`, `dosenwall@`, `prodi@`, `mahasiswa@` + `@politeknik.ac.id`.
Clone baru belum punya file model (`models/` di-ignore) — latih pertama
via **Model AWEL-PSO → Latih Model Baru** setelah datasheet terisi.

## Verifikasi

```bash
curl http://localhost:8005/api/health            # {"status":"ok",...}
(cd awelpso-backend && venv/bin/python -m pytest tests/ -q)  # 15 passed
(cd awelpso && npm run type-check)               # tsc bersih
```

## Catatan Keamanan

- Jangan commit `.env` (sudah di-ignore). Key Supabase lama yang sempat
  ter-commit sudah diganti placeholder — **rotasi di dashboard** lalu isi ulang.
- Password seed hanya via environment; ganti setelah login pertama.
- Sesi memakai cookie httpOnly + pembatasan role di API; audit login/profil/prediksi tercatat untuk admin.
