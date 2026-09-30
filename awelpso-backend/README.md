AWEL-PSO Backend — Early Warning System Dropout Mahasiswa
=========================================================

Backend FastAPI Python untuk AWEL-PSO (Adaptive Weighted Ensemble Learning + Particle Swarm Optimization).
Model ensemble: Naïve Bayes + KNN + Decision Tree, dioptimalkan dengan PSO.

## Struktur Direktori

```
awelpso-backend/
├── main.py                      # FastAPI entry point
├── requirements.txt
├── .env.example                 # Copy ke .env dan isi
├── app/
│   ├── api/
│   │   ├── health.py            # GET /api/health
│   │   ├── predict.py           # POST /api/predict, /api/predict/batch
│   │   ├── model.py             # GET /api/model/info, /versions, /{v}/metrics
│   │   └── train.py             # POST /api/train, GET /api/train/{job_id}
│   ├── core/
│   │   ├── config.py            # Settings dari .env
│   │   └── model_store.py       # Singleton model di memory
│   ├── ml/
│   │   ├── awel_pso.py          # Core AWEL-PSO engine (sesuai perhitungan.xlsx)
│   │   ├── preprocessor.py      # Feature preprocessing pipeline
│   │   └── trainer.py           # Background training job manager
│   └── schemas/
│       ├── predict.py           # Pydantic schemas prediksi
│       └── train.py             # Pydantic schemas training
├── scripts/
│   └── seed_model.py            # Script training + simpan model
├── tests/
│   └── test_awel_pso.py         # Unit tests (verifikasi vs Excel)
└── models/                      # Direktori model .pkl
    └── AWEL-PSO-v1.0.pkl        # (dibuat saat training)
```

## Setup

### 1. Setup Python Environment

```bash
# Python 3.12 direkomendasikan (3.14 belum support numpy)
brew install python@3.12

# Buat virtual environment
python3.12 -m venv venv
source venv/bin/activate  # Linux/Mac
# atau: venv\Scripts\activate  # Windows

# Install dependencies
pip install -r requirements.txt
```

### 2. Konfigurasi

```bash
cp .env.example .env
# Edit .env dengan URL dan key Supabase kamu
```

### 3. Training Model (pilih salah satu)

```bash
# Dari Supabase (pastikan .env sudah dikonfigurasi)
python scripts/seed_model.py

# Dari file CSV lokal
python scripts/seed_model.py --csv /path/to/dataset.csv

# Dengan parameter custom
python scripts/seed_model.py --csv dataset.csv --particles 50 --iterations 200 --version AWEL-PSO-v1.1
```

### 4. Jalankan Server

```bash
# Development
uvicorn main:app --reload --port 8000

# atau
python main.py
```

### 5. Jalankan Unit Tests

```bash
pytest tests/ -v
```

## API Endpoints

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/api/health` | Status server + model |
| GET | `/api/model/info` | Info model aktif (bobot, fitur, threshold) |
| GET | `/api/model/versions` | List versi model tersimpan |
| GET | `/api/model/{v}/metrics` | Metrics detail suatu versi |
| GET | `/api/model/{v}/confusion-matrix` | Confusion matrix |
| GET | `/api/model/{v}/feature-importance` | Feature importance (DT) |
| POST | `/api/predict` | Prediksi satu mahasiswa |
| POST | `/api/predict/batch` | Prediksi batch (≤500 mahasiswa) |
| POST | `/api/train` | Trigger training model baru |
| GET | `/api/train/{job_id}` | Status training job (polling) |
| GET | `/api/train` | List semua training jobs |

### Contoh Request Prediksi

```bash
curl -X POST http://localhost:8000/api/predict \
  -H "Content-Type: application/json" \
  -d '{
    "student_nim": "2021310001",
    "student_nama": "Rizky Firmansyah",
    "jenis_kelamin": 1,
    "usia_saat_masuk_kuliah": 18,
    "status_beasiswa": 0,
    "riwayat_tunggakan_ukt": 1,
    "nilai_akademik_semester_1": 1.85,
    "nilai_akademik_semester_2": 2.10,
    "motivasi_belajar": 2.5,
    "stres_akademik": 3.8,
    "niat_berhenti_kuliah": 3.2
  }'
```

### Contoh Response

```json
{
  "prediction": "Dropout",
  "probability_dropout": 0.8839,
  "probability_graduate": 0.1161,
  "risk_level": "High Risk",
  "threshold": 0.5,
  "recommendation": [
    "Konseling akademik segera dengan dosen wali",
    "Monitoring intensif dosen wali — minimal 2x per bulan",
    "Koordinasi dengan bagian kemahasiswaan untuk evaluasi kondisi keuangan"
  ],
  "model_version": "AWEL-PSO-v1.0",
  "detail": {
    "nb_probability": 0.972,
    "knn_probability": 0.8,
    "dt_probability": 0.9,
    "weights_normalized": {"NB": 0.074074, "KNN": 0.532532, "DT": 0.393393},
    "weights_raw": {"NB": 0.074, "KNN": 0.532, "DT": 0.393},
    "formula": "P_dropout = 0.074074*0.972 + 0.532532*0.8 + 0.393393*0.9 = 0.8839"
  }
}
```

## Formula AWEL-PSO (sesuai perhitungan.xlsx)

```
P_dropout = w_NB_norm * P_NB + w_KNN_norm * P_KNN + w_DT_norm * P_DT

Di mana bobot ternormalisasi:
  w_NB_norm  = 0.074 / 0.999 = 0.074074074...
  w_KNN_norm = 0.532 / 0.999 = 0.532532532...
  w_DT_norm  = 0.393 / 0.999 = 0.393393393...

Prediksi: Dropout jika P_dropout >= threshold (default: 0.5)

Risk Level:
  High Risk   : P_dropout >= 0.70
  Medium Risk : 0.40 <= P_dropout < 0.70
  Low Risk    : P_dropout < 0.40
```

## Referensi Performa (dari perhitungan.xlsx)

| Metrik | AWEL-PSO | AWEL Manual | Ensemble Voting |
|--------|----------|-------------|-----------------|
| Accuracy | **95.18%** | 94.90% | 94.49% |
| Weighted F1 | **95.17%** | 94.90% | 94.47% |
| Recall Dropout | **92.96%** | 92.61% | 91.20% |
| FN (missed) | **20** | 21 | 25 |

Confusion Matrix AWEL-PSO (test set 726 data):
- TN=427, FP=15, FN=20, TP=264
