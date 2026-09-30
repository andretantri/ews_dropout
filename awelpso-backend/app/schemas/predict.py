"""
Pydantic schemas untuk request/response prediction.
"""
from __future__ import annotations
from typing import Optional
from pydantic import BaseModel, Field


class PredictionRequest(BaseModel):
    """
    Input fitur untuk prediksi dropout satu mahasiswa.
    Semua kolom sesuai dengan student_dataset Supabase (34 fitur utama).
    """
    # Metadata mahasiswa (tidak dipakai model, untuk logging/simpan ke DB)
    student_nim:    Optional[str] = Field(None, description="NIM mahasiswa")
    student_nama:   Optional[str] = Field(None, description="Nama mahasiswa")
    student_id:     Optional[str] = Field(None, description="UUID mahasiswa di tabel students")
    save_to_db:     bool = Field(False, description="Simpan hasil prediksi ke tabel predictions Supabase")

    # ── Demographics & Enrollment (19 fitur) ─────────────────────────────
    status_perkawinan:                  Optional[float] = Field(None, ge=0)
    jalur_masuk_perguruan_tinggi:       Optional[float] = Field(None, ge=0)
    prioritas_pilihan_program_studi:    Optional[float] = Field(None, ge=0)
    program_studi:                      Optional[float] = Field(None, ge=0)
    waktu_perkuliahan:                  Optional[float] = Field(None, ge=0)
    pendidikan_terakhir:                Optional[float] = Field(None, ge=0)
    kewarganegaraan:                    Optional[float] = Field(None, ge=0)
    pendidikan_ibu:                     Optional[float] = Field(None, ge=0)
    pendidikan_ayah:                    Optional[float] = Field(None, ge=0)
    pekerjaan_ibu:                      Optional[float] = Field(None, ge=0)
    pekerjaan_ayah:                     Optional[float] = Field(None, ge=0)
    stabilitas_tempat_tinggal:          Optional[float] = Field(None, ge=0)
    kebutuhan_dukungan_akademik_khusus: Optional[float] = Field(None, ge=0)
    riwayat_tunggakan_ukt:              Optional[float] = Field(None, ge=0)
    kelancaran_pembayaran_ukt:          Optional[float] = Field(None, ge=0)
    jenis_kelamin:                      Optional[float] = Field(None, ge=0)
    status_beasiswa:                    Optional[float] = Field(None, ge=0)
    usia_saat_masuk_kuliah:             Optional[float] = Field(None, ge=0)
    mahasiswa_internasional:            Optional[float] = Field(None, ge=0)

    # ── Semester 1 Academic (6 fitur) ────────────────────────────────────
    sks_rekognisi_semester_1:           Optional[float] = Field(None, ge=0)
    mata_kuliah_diambil_semester_1:     Optional[float] = Field(None, ge=0)
    aktivitas_evaluasi_semester_1:      Optional[float] = Field(None, ge=0)
    mata_kuliah_lulus_semester_1:       Optional[float] = Field(None, ge=0)
    nilai_akademik_semester_1:          Optional[float] = Field(None, ge=0)
    mata_kuliah_tanpa_evaluasi_semester_1: Optional[float] = Field(None, ge=0)

    # ── Semester 2 Academic (6 fitur) ────────────────────────────────────
    sks_rekognisi_semester_2:           Optional[float] = Field(None, ge=0)
    mata_kuliah_diambil_semester_2:     Optional[float] = Field(None, ge=0)
    aktivitas_evaluasi_semester_2:      Optional[float] = Field(None, ge=0)
    mata_kuliah_lulus_semester_2:       Optional[float] = Field(None, ge=0)
    nilai_akademik_semester_2:          Optional[float] = Field(None, ge=0)
    mata_kuliah_tanpa_evaluasi_semester_2: Optional[float] = Field(None, ge=0)

    # ── Psychological Scores (3 fitur) ───────────────────────────────────
    motivasi_belajar:                   Optional[float] = Field(None, ge=0, le=5)
    stres_akademik:                     Optional[float] = Field(None, ge=0, le=5)
    niat_berhenti_kuliah:               Optional[float] = Field(None, ge=0, le=5)

    def to_feature_dict(self) -> dict:
        """Return dict hanya fitur (exclude metadata fields). None = hilang (diimputasi median)."""
        exclude = {"student_nim", "student_nama", "student_id", "save_to_db"}
        return {
            k: v
            for k, v in self.model_dump().items()
            if k not in exclude
        }


class PredictionDetail(BaseModel):
    nb_probability:       float
    knn_probability:      float
    dt_probability:       float
    weights_normalized:   dict
    weights_raw:          dict
    formula:              str


class PredictionResponse(BaseModel):
    prediction:           str    # "Dropout" | "Graduate"
    probability_dropout:  float  # 0.0 - 1.0
    probability_graduate: float
    risk_level:           str    # "High Risk" | "Medium Risk" | "Low Risk"
    threshold:            float
    recommendation:       list[str]
    model_version:        str
    detail:               PredictionDetail
    student_nim:          Optional[str] = None
    student_nama:         Optional[str] = None
    saved_prediction_id:  Optional[str] = None  # UUID di tabel predictions


class BatchPredictionRequest(BaseModel):
    records: list[PredictionRequest] = Field(..., min_length=1, max_length=500)


class BatchPredictionResponse(BaseModel):
    total:   int
    results: list[PredictionResponse]
    summary: dict  # high_risk, medium_risk, low_risk counts
