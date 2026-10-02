"""Training schemas."""
from pydantic import BaseModel, Field
from typing import Optional


class TrainRequest(BaseModel):
    version_name:   str   = Field("AWEL-PSO-v1.1", description="Nama versi model baru, e.g. 'AWEL-PSO-v1.1'")
    notes:          str   = Field("", description="Catatan training")
    test_size:      float = Field(0.2, ge=0.1, le=0.4, description="Proporsi test set")
    pso_particles:  int   = Field(30,  ge=5,   le=200, description="Jumlah partikel PSO")
    pso_iterations: int   = Field(100, ge=10,  le=500, description="Iterasi PSO")
    calibrate:      bool  = Field(True, description="Kalibrasi probabilitas base learner")
    knn_k:          int   = Field(5, ge=1, le=50, description="K tetangga KNN")
    dt_max_depth:   int   = Field(8, ge=1, le=30, description="Kedalaman maksimum Decision Tree")
    dt_min_samples_leaf: int = Field(5, ge=1, le=50, description="Minimum sampel per leaf DT")
    threshold_strategy: str = Field("max_f1", description="Strategi threshold optimal: max_f1 | youden | min_fnr")
    run_pso:        bool  = Field(True, description="Jalankan optimasi PSO atau kunci bobot manual")
    custom_weights: Optional[dict[str, float]] = Field(None, description="Bobot manual: {'NB': float, 'KNN': float, 'DT': float}")
    evaluation_dataset: str = Field("benchmark_726", description="Dataset evaluasi: benchmark_726 (sesuai laporan 95.18%) | split_random")


class TrainRecordsRequest(TrainRequest):
    """Training dari records yang dikirim client (datasheet MySQL via FE)."""
    records: list[dict] = Field(..., min_length=50, description="Baris dataset (min 50)")


class TrainResponse(BaseModel):
    job_id:       str
    status:       str
    message:      str
    version_name: str


class JobStatusResponse(BaseModel):
    job_id:          str
    status:          str
    progress:        int
    message:         str
    metrics:         Optional[dict] = None
    weights:         Optional[dict] = None
    error:           Optional[str]  = None
    elapsed_seconds: Optional[float] = None
