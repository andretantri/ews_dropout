"""
AWEL-PSO shared constants — single source of truth.

Semua bobot default, threshold, hyperparameter, dan metrik referensi Excel
terpusat di sini. Jangan duplikat literal di modul lain — import dari sini.
"""
from __future__ import annotations

# Bobot raw PSO dari perhitungan.xlsx (sebelum normalisasi, sum=0.999)
EXCEL_RAW_WEIGHTS: tuple[float, float, float] = (0.074, 0.532, 0.393)

# Threshold klasifikasi Dropout vs Graduate
DEFAULT_THRESHOLD: float = 0.5

# Batas risk level pada probabilitas dropout (skala 0..1)
RISK_HIGH_CUTOFF: float = 0.70
RISK_MEDIUM_CUTOFF: float = 0.40

# Default PSO
PSO_DEFAULTS: dict = {
    "n_particles": 30,
    "n_iterations": 100,
    "c1": 2.0,
    "c2": 2.0,
    "w_start": 0.9,
    "w_end": 0.4,
    "seed": 42,
    "lb": 0.001,
    "ub": 1.0,
    "n_dims": 3,
}

# Default base learner
BASE_LEARNER_DEFAULTS: dict = {
    "knn_k": 5,
    "dt_max_depth": 8,
    "dt_min_samples_leaf": 5,
    "calibrate": True,
}

# Metrik referensi perhitungan.xlsx (test set 726: 442 Graduate, 284 Dropout)
# Ditampilkan HANYA bila model belum fitted, dengan source="excel_reference".
EXCEL_REFERENCE: dict = {
    "test_set_size": 726,
    "n_graduate": 442,
    "n_dropout": 284,
    "confusion_matrix": {"tn": 427, "fp": 15, "fn": 20, "tp": 264},
    "accuracy": 0.9518,
    "weighted_f1": 0.9517,
    "precision_dropout": 0.9462,
    "recall_dropout": 0.9296,
    "f1_dropout": 0.9378,
    "precision_graduate": 0.9553,
    "recall_graduate": 0.9661,
    "f1_graduate": 0.9606,
    "macro_f1": 0.9492,
    "fnr": 0.0704,
    "fpr": 0.0339,
    "auc_roc": None,
}
