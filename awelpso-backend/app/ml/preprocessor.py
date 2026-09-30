"""
Preprocessor — transformasi dataset mentah ke feature matrix
sesuai kolom student_dataset di Supabase.
"""
from __future__ import annotations

import logging
from typing import Optional
import numpy as np
import pandas as pd

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Daftar 34 fitur utama yang digunakan model
# (sesuai kolom di student_dataset / perhitungan.xlsx)
# ---------------------------------------------------------------------------

FEATURE_COLUMNS: list[str] = [
    # Demographics & Enrollment (19 fitur)
    "status_perkawinan",
    "jalur_masuk_perguruan_tinggi",
    "prioritas_pilihan_program_studi",
    "program_studi",
    "waktu_perkuliahan",
    "pendidikan_terakhir",
    "kewarganegaraan",
    "pendidikan_ibu",
    "pendidikan_ayah",
    "pekerjaan_ibu",
    "pekerjaan_ayah",
    "stabilitas_tempat_tinggal",
    "kebutuhan_dukungan_akademik_khusus",
    "riwayat_tunggakan_ukt",
    "kelancaran_pembayaran_ukt",
    "jenis_kelamin",
    "status_beasiswa",
    "usia_saat_masuk_kuliah",
    "mahasiswa_internasional",
    # Semester 1 Academic (6 fitur)
    "sks_rekognisi_semester_1",
    "mata_kuliah_diambil_semester_1",
    "aktivitas_evaluasi_semester_1",
    "mata_kuliah_lulus_semester_1",
    "nilai_akademik_semester_1",
    "mata_kuliah_tanpa_evaluasi_semester_1",
    # Semester 2 Academic (6 fitur)
    "sks_rekognisi_semester_2",
    "mata_kuliah_diambil_semester_2",
    "aktivitas_evaluasi_semester_2",
    "mata_kuliah_lulus_semester_2",
    "nilai_akademik_semester_2",
    "mata_kuliah_tanpa_evaluasi_semester_2",
    # Psychological Scores (3 fitur agregat)
    "motivasi_belajar",
    "stres_akademik",
    "niat_berhenti_kuliah",
]

# Mapping label target
TARGET_COLUMN = "status_mahasiswa"
LABEL_MAP = {"Graduate": 0, "Dropout": 1}
LABEL_REVERSE = {0: "Graduate", 1: "Dropout"}


def preprocess_dataset(
    df: pd.DataFrame,
    feature_cols: Optional[list[str]] = None,
    fill_strategy: str = "median",
) -> tuple[np.ndarray, np.ndarray, list[str]]:
    """
    Preprocess DataFrame dari student_dataset.
    Pipeline: tanpa SMOTE, tanpa class weight (sesuai perhitungan.xlsx PETUNJUK).

    Returns:
        X     — feature matrix (n_samples, n_features)
        y     — label array   (n_samples,)  1=Dropout, 0=Graduate
        cols  — list nama fitur yang dipakai
    """
    cols = feature_cols or FEATURE_COLUMNS

    # Pastikan semua kolom ada
    missing = [c for c in cols if c not in df.columns]
    if missing:
        logger.warning(f"Kolom tidak ditemukan di dataset: {missing}")
        cols = [c for c in cols if c in df.columns]

    X_df = df[cols].copy()

    # Fill missing values
    if fill_strategy == "median":
        X_df = X_df.fillna(X_df.median(numeric_only=True))
    elif fill_strategy == "mean":
        X_df = X_df.fillna(X_df.mean(numeric_only=True))
    else:
        X_df = X_df.fillna(0)

    # Label
    y = df[TARGET_COLUMN].map(LABEL_MAP).values.astype(int)

    X = X_df.values.astype(float)
    return X, y, cols


def preprocess_single(
    data: dict,
    feature_cols: Optional[list[str]] = None,
    defaults: Optional[dict] = None,
) -> np.ndarray:
    """
    Preprocess satu record dari prediction request body.
    Nilai yang hilang (None) diimputasi dari `defaults` (median training),
    bukan 0 — karena 0 adalah kode kategori tak dikenal untuk fitur kode.
    Mengembalikan array shape (1, n_features) untuk di-predict.
    """
    cols = feature_cols or FEATURE_COLUMNS
    row = []
    for col in cols:
        val = data.get(col, None)
        if val is None:
            val = defaults.get(col, 0) if defaults else 0
        row.append(float(val))
    return np.array([row])


def preprocess_batch(
    records: list[dict],
    feature_cols: Optional[list[str]] = None,
    defaults: Optional[dict] = None,
) -> np.ndarray:
    """Preprocess multiple records."""
    return np.vstack([preprocess_single(r, feature_cols, defaults) for r in records])


def get_label(y_int: int) -> str:
    return LABEL_REVERSE.get(y_int, "Graduate")


def get_recommendations(risk_level: str, prob: float, features: dict) -> list[str]:
    """
    Generate rekomendasi intervensi berdasarkan risk level dan fitur dominan.
    """
    recs = []

    if risk_level == "High Risk":
        recs += [
            "Konseling akademik segera dengan dosen wali (dalam 1-2 hari kerja)",
            "Monitoring intensif dosen wali — minimal 2x per bulan",
            "Evaluasi beban SKS dan pertimbangkan pengurangan semester ini",
            "Pendampingan psikologis oleh konselor kampus",
        ]
    elif risk_level == "Medium Risk":
        recs += [
            "Jadwalkan pertemuan rutin dengan dosen wali — 1x per bulan",
            "Pantau perkembangan akademik semester berjalan",
        ]
    else:
        recs += [
            "Mahasiswa dalam kondisi aman — pertahankan performa akademik",
            "Monitoring berkala setiap akhir semester",
        ]

    # Rekomendasi berbasis fitur
    beasiswa = features.get("status_beasiswa", 0)
    tunggakan = features.get("riwayat_tunggakan_ukt", 0)
    niat = features.get("niat_berhenti_kuliah", 0)
    stres = features.get("stres_akademik", 0)
    motivasi = features.get("motivasi_belajar", 0)
    nilai_sem1 = features.get("nilai_akademik_semester_1", 0)
    nilai_sem2 = features.get("nilai_akademik_semester_2", 0)

    if tunggakan and int(tunggakan) == 1:
        recs.append("Koordinasi dengan bagian kemahasiswaan untuk evaluasi kondisi keuangan dan keringanan UKT")
    if not beasiswa or int(beasiswa) == 0:
        if risk_level in ("High Risk", "Medium Risk"):
            recs.append("Cek kelayakan dan ajukan beasiswa tersedia (BBP-PPA, KIP-Kuliah, beasiswa institusi)")
    if niat and float(niat) >= 3:
        recs.append("Intervensi khusus niat berhenti kuliah — konseling motivasi dan tujuan karir")
    if stres and float(stres) >= 4:
        recs.append("Program manajemen stres akademik — rujuk ke konselor psikologis kampus")
    if motivasi and float(motivasi) <= 2:
        recs.append("Program peningkatan motivasi — mentoring oleh alumni berprestasi")
    if (nilai_sem1 and float(nilai_sem1) < 2.0) or (nilai_sem2 and float(nilai_sem2) < 2.0):
        recs.append("Bimbingan akademik tambahan untuk mata kuliah dengan nilai rendah")

    return recs[:8]  # maksimal 8 rekomendasi
