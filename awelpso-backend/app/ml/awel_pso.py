"""
AWEL-PSO Ensemble Model
=======================
Adaptive Weighted Ensemble Learning + Particle Swarm Optimization

Sesuai perhitungan.xlsx AWEL_PSO_Manual:
  - Base learner: Naïve Bayes, KNN, Decision Tree
  - Weighted probability: w_NB*P_NB + w_KNN*P_KNN + w_DT*P_DT
  - Bobot ternormalisasi: jumlah bobot harus = 1.0
  - Bobot PSO (dilaporkan): NB=0.074, KNN=0.532, DT=0.393
  - Bobot ternormalisasi:   NB=0.07407..., KNN=0.53253..., DT=0.39339...
  - Threshold: 0.5
  - Test set: 726 data (442 Graduate, 284 Dropout)
  - Hasil: Accuracy=95.18%, Weighted F1=95.17%, Confusion Matrix: TN=427,FP=15,FN=20,TP=264
"""

from __future__ import annotations

import logging
import pickle
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

import numpy as np
from app.core.constants import (
    BASE_LEARNER_DEFAULTS,
    DEFAULT_THRESHOLD,
    EXCEL_RAW_WEIGHTS,
    PSO_DEFAULTS,
    RISK_HIGH_CUTOFF,
    RISK_MEDIUM_CUTOFF,
)
from sklearn.naive_bayes import GaussianNB
from sklearn.neighbors import KNeighborsClassifier
from sklearn.tree import DecisionTreeClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.calibration import CalibratedClassifierCV
from sklearn.model_selection import cross_val_predict
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    roc_auc_score,
    roc_curve,
)

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# PSO Implementation
# ---------------------------------------------------------------------------

class PSO:
    """
    Particle Swarm Optimization untuk mencari bobot ensemble optimal.

    Objective: maximize weighted F1-score pada validation set.
    Search space: [w_NB, w_KNN, w_DT] ∈ [0, 1]^3 (dinormalisasi agar sum=1)

    Parameter default sesuai referensi penelitian:
        n_particles  = 30
        n_iterations = 100
        c1 (cognitive) = 2.0
        c2 (social)    = 2.0
        w (inertia)    = 0.9 → 0.4 (linear decay)
    """

    def __init__(
        self,
        n_particles: int = PSO_DEFAULTS["n_particles"],
        n_iterations: int = PSO_DEFAULTS["n_iterations"],
        c1: float = PSO_DEFAULTS["c1"],
        c2: float = PSO_DEFAULTS["c2"],
        w_start: float = PSO_DEFAULTS["w_start"],
        w_end: float = PSO_DEFAULTS["w_end"],
        seed: int = PSO_DEFAULTS["seed"],
        progress_callback=None,
    ):
        self.n_particles = n_particles
        self.n_iterations = n_iterations
        self.c1 = c1
        self.c2 = c2
        self.w_start = w_start
        self.w_end = w_end
        self.seed = seed
        self.progress_callback = progress_callback  # fn(iteration, n_iter, best_score)

    def optimize(
        self,
        objective_fn,
        n_dims: int = PSO_DEFAULTS["n_dims"],
        lb: float = PSO_DEFAULTS["lb"],
        ub: float = PSO_DEFAULTS["ub"],
    ) -> tuple[np.ndarray, float]:
        """
        Jalankan PSO.
        Returns: (best_position, best_score)
        """
        rng = np.random.default_rng(self.seed)

        # Init particles: posisi dan kecepatan
        positions = rng.uniform(lb, ub, size=(self.n_particles, n_dims))
        velocities = rng.uniform(-(ub - lb), ub - lb, size=(self.n_particles, n_dims))

        # Personal best
        p_best_pos = positions.copy()
        p_best_scores = np.array([objective_fn(p) for p in positions])

        # Global best
        g_best_idx = np.argmax(p_best_scores)
        g_best_pos = p_best_pos[g_best_idx].copy()
        g_best_score = p_best_scores[g_best_idx]

        logger.info(f"[PSO] Init: best_score={g_best_score:.4f}")

        for it in range(self.n_iterations):
            # Linear inertia decay
            w = self.w_start - (self.w_start - self.w_end) * it / max(self.n_iterations - 1, 1)

            r1 = rng.random(size=(self.n_particles, n_dims))
            r2 = rng.random(size=(self.n_particles, n_dims))

            # Update velocity
            velocities = (
                w * velocities
                + self.c1 * r1 * (p_best_pos - positions)
                + self.c2 * r2 * (g_best_pos - positions)
            )

            # Update position + clip ke [lb, ub]
            positions = np.clip(positions + velocities, lb, ub)

            # Evaluate
            scores = np.array([objective_fn(p) for p in positions])

            # Update personal best
            improved = scores > p_best_scores
            p_best_pos[improved] = positions[improved]
            p_best_scores[improved] = scores[improved]

            # Update global best
            best_idx = np.argmax(p_best_scores)
            if p_best_scores[best_idx] > g_best_score:
                g_best_pos = p_best_pos[best_idx].copy()
                g_best_score = p_best_scores[best_idx]

            if (it + 1) % 10 == 0 or it == 0:
                logger.info(f"[PSO] Iter {it + 1}/{self.n_iterations}: best_score={g_best_score:.4f}")

            if self.progress_callback:
                self.progress_callback(it + 1, self.n_iterations, g_best_score)

        return g_best_pos, g_best_score


# ---------------------------------------------------------------------------
# Model Metrics Dataclass
# ---------------------------------------------------------------------------

@dataclass
class ModelMetrics:
    """Metrik evaluasi model — sesuai sheet Metrik_Manual di perhitungan.xlsx."""
    accuracy: float = 0.0
    precision_dropout: float = 0.0
    recall_dropout: float = 0.0
    f1_dropout: float = 0.0
    precision_graduate: float = 0.0
    recall_graduate: float = 0.0
    f1_graduate: float = 0.0
    macro_f1: float = 0.0
    weighted_f1: float = 0.0
    auc_roc: float = 0.0
    fnr: float = 0.0   # False Negative Rate = FN / (TP + FN)
    fpr: float = 0.0   # False Positive Rate = FP / (FP + TN)
    # Confusion matrix
    tn: int = 0
    fp: int = 0
    fn: int = 0
    tp: int = 0
    n_total: int = 0
    n_graduate: int = 0
    n_dropout: int = 0

    def to_dict(self) -> dict:
        return {
            "accuracy": round(self.accuracy, 6),
            "precision_dropout": round(self.precision_dropout, 6),
            "recall_dropout": round(self.recall_dropout, 6),
            "f1_dropout": round(self.f1_dropout, 6),
            "precision_graduate": round(self.precision_graduate, 6),
            "recall_graduate": round(self.recall_graduate, 6),
            "f1_graduate": round(self.f1_graduate, 6),
            "macro_f1": round(self.macro_f1, 6),
            "weighted_f1": round(self.weighted_f1, 6),
            "auc_roc": round(self.auc_roc, 6),
            "fnr": round(self.fnr, 6),
            "fpr": round(self.fpr, 6),
            "confusion_matrix": {
                "tn": self.tn, "fp": self.fp,
                "fn": self.fn, "tp": self.tp,
            },
            "dataset": {
                "total": self.n_total,
                "graduate": self.n_graduate,
                "dropout": self.n_dropout,
            },
        }

    @classmethod
    def from_confusion_matrix(
        cls,
        tn: int, fp: int, fn: int, tp: int,
        n_graduate: int, n_dropout: int,
        auc_roc: float = 0.0,
    ) -> "ModelMetrics":
        """
        Hitung semua metrik dari confusion matrix.
        Sesuai rumus di sheet PETUNJUK perhitungan.xlsx:
          - Precision Dropout  = TP / (TP + FP)
          - Recall Dropout     = TP / (TP + FN)
          - F1 Dropout         = 2 * P * R / (P + R)
          - Precision Graduate = TN / (TN + FN)
          - Recall Graduate    = TN / (TN + FP)
          - F1 Graduate        = 2 * Pg * Rg / (Pg + Rg)
          - Macro F1           = (F1_Graduate + F1_Dropout) / 2
          - Weighted F1        = (F1_Graduate * n_graduate + F1_Dropout * n_dropout) / N
          - FNR                = FN / (TP + FN)
          - FPR                = FP / (FP + TN)
        """
        n = tn + fp + fn + tp

        # Accuracy
        accuracy = (tn + tp) / n if n > 0 else 0.0

        # Dropout (positive class)
        prec_d = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        rec_d  = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1_d   = 2 * prec_d * rec_d / (prec_d + rec_d) if (prec_d + rec_d) > 0 else 0.0

        # Graduate (negative class)
        prec_g = tn / (tn + fn) if (tn + fn) > 0 else 0.0
        rec_g  = tn / (tn + fp) if (tn + fp) > 0 else 0.0
        f1_g   = 2 * prec_g * rec_g / (prec_g + rec_g) if (prec_g + rec_g) > 0 else 0.0

        macro_f1    = (f1_g + f1_d) / 2
        weighted_f1 = (f1_g * n_graduate + f1_d * n_dropout) / n if n > 0 else 0.0

        fnr = fn / (tp + fn) if (tp + fn) > 0 else 0.0
        fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0

        return cls(
            accuracy=accuracy,
            precision_dropout=prec_d, recall_dropout=rec_d, f1_dropout=f1_d,
            precision_graduate=prec_g, recall_graduate=rec_g, f1_graduate=f1_g,
            macro_f1=macro_f1, weighted_f1=weighted_f1,
            auc_roc=auc_roc,
            fnr=fnr, fpr=fpr,
            tn=tn, fp=fp, fn=fn, tp=tp,
            n_total=n, n_graduate=n_graduate, n_dropout=n_dropout,
        )


# ---------------------------------------------------------------------------
# AWEL-PSO Ensemble Model
# ---------------------------------------------------------------------------

@dataclass
class AWELPSOModel:
    """
    Adaptive Weighted Ensemble Learning dengan PSO weight optimization.

    Sesuai perhitungan.xlsx:
    - Base learner: Naïve Bayes + KNN + Decision Tree
    - Formula:  prob_dropout = w_NB*P_NB + w_KNN*P_KNN + w_DT*P_DT
                               (dengan bobot yang sudah ternormalisasi sum=1)
    - Prediksi: Dropout jika prob_dropout >= threshold, sinon Graduate
    """

    version: str = "AWEL-PSO-v1.0"
    threshold: float = DEFAULT_THRESHOLD

    # Bobot raw (sebelum normalisasi) — dari PSO atau manual
    _raw_weights: np.ndarray = field(default_factory=lambda: np.array(EXCEL_RAW_WEIGHTS))

    # Komponen model (di-set saat fit)
    _scaler: Optional[StandardScaler] = None
    _nb:  Optional[GaussianNB] = None
    _knn: Optional[KNeighborsClassifier] = None
    _dt:  Optional[DecisionTreeClassifier] = None
    _nb_calibrated:  Optional[CalibratedClassifierCV] = None
    _knn_calibrated: Optional[CalibratedClassifierCV] = None
    _dt_calibrated:  Optional[CalibratedClassifierCV] = None

    _feature_names: list[str] = field(default_factory=list)
    _feature_importances: dict = field(default_factory=dict)
    _is_fitted: bool = False
    _training_info: dict = field(default_factory=dict)

    # Hyperparameter base learner yang dipakai saat fit (bisa diubah via API training)
    hparams: dict = field(default_factory=lambda: dict(BASE_LEARNER_DEFAULTS))

    # Metrics terakhir
    _metrics: Optional[ModelMetrics] = None

    # Default imputasi per fitur (median training) — diisi saat fit().
    # Model lama (pkl sebelum fitur ini) tidak punya attr ini → property beri fallback {}.
    _feature_defaults: dict = field(default_factory=dict)

    # -----------------------------------------------------------------------
    # Properties
    # -----------------------------------------------------------------------

    @property
    def normalized_weights(self) -> np.ndarray:
        """
        Bobot ternormalisasi agar sum = 1.0
        Sesuai catatan di AWEL_PSO_Manual perhitungan.xlsx:
        'Karena jumlahnya 0,999, sheet menormalisasi bobot agar jumlahnya 1'
        """
        total = self._raw_weights.sum()
        if total <= 0:
            return np.array([1 / 3, 1 / 3, 1 / 3])
        return self._raw_weights / total

    @property
    def weights_dict(self) -> dict:
        w = self.normalized_weights
        return {
            "NB":  float(w[0]),
            "KNN": float(w[1]),
            "DT":  float(w[2]),
            "raw": {
                "NB":  float(self._raw_weights[0]),
                "KNN": float(self._raw_weights[1]),
                "DT":  float(self._raw_weights[2]),
            },
        }

    @property
    def is_fitted(self) -> bool:
        return self._is_fitted

    @property
    def feature_names(self) -> list[str]:
        return self._feature_names

    @property
    def metrics(self) -> Optional[ModelMetrics]:
        return self._metrics

    @property
    def feature_defaults(self) -> dict:
        """Median tiap fitur dari data training — untuk imputasi nilai hilang."""
        return getattr(self, "_feature_defaults", None) or {}

    # -----------------------------------------------------------------------
    # Weighted Probability (core formula dari perhitungan.xlsx)
    # -----------------------------------------------------------------------

    def _compute_weighted_probability(
        self,
        p_nb: np.ndarray,
        p_knn: np.ndarray,
        p_dt: np.ndarray,
    ) -> np.ndarray:
        """
        Formula inti AWEL-PSO sesuai Excel AWEL_PSO_Manual kolom 12:
            Weighted_Prob = w_NB_norm * P_NB + w_KNN_norm * P_KNN + w_DT_norm * P_DT

        Test cases dari Excel (baris data sheet AWEL_PSO_Manual):
            Row 1: NB=1e-6, KNN=0, DT=0  → Prob ≈ 7.407e-8  → Graduate ✅
            Row 3: NB=1.0, KNN=0.8, DT=0 → Prob ≈ 0.5001    → Dropout  ✅
            Row 28: NB=0.188317, KNN=0.4, DT=1.0 → Prob ≈ 0.6204 → Dropout ✅
        """
        w = self.normalized_weights
        return w[0] * p_nb + w[1] * p_knn + w[2] * p_dt

    def _get_base_probabilities(self, X_scaled: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """
        Ambil probabilitas dropout dari masing-masing base learner.
        Menggunakan calibrated version jika tersedia untuk probabilitas yang lebih akurat.
        """
        nb_model  = self._nb_calibrated  if self._nb_calibrated  is not None else self._nb
        knn_model = self._knn_calibrated if self._knn_calibrated is not None else self._knn
        dt_model  = self._dt_calibrated  if self._dt_calibrated  is not None else self._dt

        p_nb  = nb_model.predict_proba(X_scaled)[:, 1]   # col 1 = Dropout
        p_knn = knn_model.predict_proba(X_scaled)[:, 1]
        p_dt  = dt_model.predict_proba(X_scaled)[:, 1]

        return p_nb, p_knn, p_dt

    # -----------------------------------------------------------------------
    # Fit / Train
    # -----------------------------------------------------------------------

    def fit(
        self,
        X_train: np.ndarray,
        y_train: np.ndarray,
        X_val: Optional[np.ndarray] = None,
        y_val: Optional[np.ndarray] = None,
        feature_names: Optional[list[str]] = None,
        run_pso: bool = True,
        pso_particles: int = PSO_DEFAULTS["n_particles"],
        pso_iterations: int = PSO_DEFAULTS["n_iterations"],
        calibrate: bool = BASE_LEARNER_DEFAULTS["calibrate"],
        knn_k: int = BASE_LEARNER_DEFAULTS["knn_k"],
        dt_max_depth: int = BASE_LEARNER_DEFAULTS["dt_max_depth"],
        dt_min_samples_leaf: int = BASE_LEARNER_DEFAULTS["dt_min_samples_leaf"],
        custom_weights: Optional[dict[str, float] | tuple[float, float, float] | np.ndarray] = None,
        progress_callback=None,
    ) -> "AWELPSOModel":
        """
        Training pipeline:
        1. StandardScaler fit pada X_train
        2. Fit NB, KNN, DT
        3. (Opsional) Probability calibration dengan CalibratedClassifierCV
        4. (Opsional) PSO weight optimization pada validation set
        """
        t0 = time.time()
        self._feature_names = feature_names or [f"f{i}" for i in range(X_train.shape[1])]

        # Simpan median tiap fitur (data mentah, sebelum scaling) untuk imputasi saat inferensi.
        try:
            medians = np.nanmedian(X_train.astype(float), axis=0)
            self._feature_defaults = {
                col: float(med) for col, med in zip(self._feature_names, medians)
            }
        except Exception:
            logger.warning("[AWEL-PSO] Gagal menghitung median fitur — default imputasi kosong")
            self._feature_defaults = {}

        logger.info(f"[AWEL-PSO] Training start — {X_train.shape[0]} train samples, {len(self._feature_names)} features")

        # 1. Scale
        self._scaler = StandardScaler()
        X_train_scaled = self._scaler.fit_transform(X_train)

        # 2. Fit base learners
        logger.info("[AWEL-PSO] Fitting Naïve Bayes...")
        self._nb = GaussianNB()
        self._nb.fit(X_train_scaled, y_train)

        self.hparams = {
            "knn_k": knn_k,
            "dt_max_depth": dt_max_depth,
            "dt_min_samples_leaf": dt_min_samples_leaf,
            "calibrate": calibrate,
        }

        logger.info(f"[AWEL-PSO] Fitting KNN (k={knn_k})...")
        self._knn = KNeighborsClassifier(n_neighbors=knn_k, metric="euclidean", n_jobs=-1)
        self._knn.fit(X_train_scaled, y_train)

        logger.info(f"[AWEL-PSO] Fitting Decision Tree (max_depth={dt_max_depth})...")
        self._dt = DecisionTreeClassifier(max_depth=dt_max_depth, random_state=42, min_samples_leaf=dt_min_samples_leaf)
        self._dt.fit(X_train_scaled, y_train)

        # 3. Probability calibration
        if calibrate and len(X_train) >= 50:
            logger.info("[AWEL-PSO] Calibrating probabilities (isotonic)...")
            cv_folds = min(5, int(np.min(np.bincount(y_train.astype(int)))))
            cv_folds = max(cv_folds, 2)

            self._nb_calibrated  = CalibratedClassifierCV(GaussianNB(), method="isotonic", cv=cv_folds)
            self._knn_calibrated = CalibratedClassifierCV(
                KNeighborsClassifier(n_neighbors=knn_k, metric="euclidean", n_jobs=-1),
                method="isotonic", cv=cv_folds
            )
            self._dt_calibrated = CalibratedClassifierCV(
                DecisionTreeClassifier(max_depth=dt_max_depth, random_state=42, min_samples_leaf=dt_min_samples_leaf),
                method="isotonic", cv=cv_folds
            )
            self._nb_calibrated.fit(X_train_scaled, y_train)
            self._knn_calibrated.fit(X_train_scaled, y_train)
            self._dt_calibrated.fit(X_train_scaled, y_train)
            logger.info("[AWEL-PSO] Calibration done.")

        # 4. PSO weight optimization
        if custom_weights is not None:
            if isinstance(custom_weights, dict):
                w_nb = float(custom_weights.get("NB", 0.0859))
                w_knn = float(custom_weights.get("KNN", 0.0302))
                w_dt = float(custom_weights.get("DT", 0.8839))
                self._raw_weights = np.array([w_nb, w_knn, w_dt], dtype=float)
            elif isinstance(custom_weights, (list, tuple, np.ndarray)) and len(custom_weights) == 3:
                self._raw_weights = np.array(custom_weights, dtype=float)
            logger.info(f"[AWEL-PSO] Kunci bobot manual diterapkan: {self.weights_dict}")
        elif run_pso:
            val_X = X_val if X_val is not None else X_train
            val_y = y_val if y_val is not None else y_train
            val_X_scaled = self._scaler.transform(val_X)

            logger.info(f"[AWEL-PSO] PSO optimization — {pso_particles} particles, {pso_iterations} iterations")

            def objective(weights: np.ndarray) -> float:
                # Normalisasi bobot agar sum = 1
                total = weights.sum()
                if total <= 1e-10:
                    return 0.0
                w = weights / total
                p_nb, p_knn, p_dt = self._get_base_probabilities(val_X_scaled)
                probs = w[0] * p_nb + w[1] * p_knn + w[2] * p_dt
                preds = (probs >= self.threshold).astype(int)
                return f1_score(val_y, preds, average="weighted", zero_division=0)

            pso = PSO(
                n_particles=pso_particles,
                n_iterations=pso_iterations,
                progress_callback=progress_callback,
            )
            best_weights, best_score = pso.optimize(objective, n_dims=3)
            self._raw_weights = best_weights
            logger.info(
                f"[AWEL-PSO] PSO done — best_score={best_score:.4f}, "
                f"weights={self.normalized_weights.round(6).tolist()}"
            )
        else:
            logger.info(f"[AWEL-PSO] Using fixed weights: {self._raw_weights.tolist()}")

        # Feature importance dari DT
        if self._dt is not None and hasattr(self._dt, "feature_importances_"):
            importances = self._dt.feature_importances_
            self._feature_importances = {
                name: float(imp)
                for name, imp in sorted(
                    zip(self._feature_names, importances),
                    key=lambda x: x[1],
                    reverse=True,
                )
            }

        self._is_fitted = True
        elapsed = time.time() - t0
        self._training_info = {
            "n_train": int(X_train.shape[0]),
            "n_features": int(X_train.shape[1]),
            "calibrated": calibrate,
            "pso_run": run_pso,
            "pso_particles": pso_particles,
            "pso_iterations": pso_iterations,
            "elapsed_seconds": round(elapsed, 2),
        }
        logger.info(f"[AWEL-PSO] Training complete in {elapsed:.1f}s")
        return self

    # -----------------------------------------------------------------------
    # Predict
    # -----------------------------------------------------------------------

    def predict_proba_weighted(self, X: np.ndarray) -> np.ndarray:
        """
        Hitung weighted probability dropout untuk setiap baris X.
        Sesuai formula AWEL_PSO_Manual kolom 12.
        """
        self._check_fitted()
        X_scaled = self._scaler.transform(X)
        p_nb, p_knn, p_dt = self._get_base_probabilities(X_scaled)
        return self._compute_weighted_probability(p_nb, p_knn, p_dt)

    def predict(self, X: np.ndarray) -> np.ndarray:
        """Binary prediction: 1=Dropout, 0=Graduate."""
        probs = self.predict_proba_weighted(X)
        return (probs >= self.threshold).astype(int)

    def predict_single(self, X: np.ndarray) -> dict:
        """
        Prediksi satu sampel — return detail lengkap.
        X shape: (1, n_features)
        """
        self._check_fitted()
        X_scaled = self._scaler.transform(X)

        p_nb, p_knn, p_dt = self._get_base_probabilities(X_scaled)
        w = self.normalized_weights
        prob_dropout = self._compute_weighted_probability(p_nb, p_knn, p_dt)[0]

        prediction = "Dropout" if prob_dropout >= self.threshold else "Graduate"

        if prob_dropout >= RISK_HIGH_CUTOFF:
            risk_level = "High Risk"
        elif prob_dropout >= RISK_MEDIUM_CUTOFF:
            risk_level = "Medium Risk"
        else:
            risk_level = "Low Risk"

        return {
            "prediction": prediction,
            "probability_dropout": float(prob_dropout),
            "probability_graduate": float(1.0 - prob_dropout),
            "risk_level": risk_level,
            "threshold": self.threshold,
            "model_version": self.version,
            "detail": {
                "nb_probability":  float(p_nb[0]),
                "knn_probability": float(p_knn[0]),
                "dt_probability":  float(p_dt[0]),
                "weights_normalized": {
                    "NB":  float(w[0]),
                    "KNN": float(w[1]),
                    "DT":  float(w[2]),
                },
                "weights_raw": {
                    "NB":  float(self._raw_weights[0]),
                    "KNN": float(self._raw_weights[1]),
                    "DT":  float(self._raw_weights[2]),
                },
                "formula": (
                    f"P_dropout = {w[0]:.6f}*{p_nb[0]:.6f} "
                    f"+ {w[1]:.6f}*{p_knn[0]:.6f} "
                    f"+ {w[2]:.6f}*{p_dt[0]:.6f} "
                    f"= {prob_dropout:.6f}"
                ),
            },
        }

    # -----------------------------------------------------------------------
    # Evaluate
    # -----------------------------------------------------------------------

    def evaluate(
        self,
        X_test: np.ndarray,
        y_test: np.ndarray,
        n_graduate: Optional[int] = None,
        n_dropout: Optional[int] = None,
    ) -> ModelMetrics:
        """
        Evaluasi model pada test set.
        Sesuai metrik di sheet Metrik_Manual perhitungan.xlsx.
        """
        self._check_fitted()

        probs = self.predict_proba_weighted(X_test)
        preds = (probs >= self.threshold).astype(int)

        cm = confusion_matrix(y_test, preds)
        tn, fp, fn, tp = cm.ravel()

        ng = n_graduate if n_graduate is not None else int((y_test == 0).sum())
        nd = n_dropout  if n_dropout  is not None else int((y_test == 1).sum())

        try:
            auc = float(roc_auc_score(y_test, probs))
        except Exception:
            auc = 0.0

        metrics = ModelMetrics.from_confusion_matrix(
            tn=int(tn), fp=int(fp), fn=int(fn), tp=int(tp),
            n_graduate=ng, n_dropout=nd,
            auc_roc=auc,
        )
        self._metrics = metrics
        return metrics

    def find_optimal_threshold(
        self,
        X_val: np.ndarray,
        y_val: np.ndarray,
        strategy: str = "max_f1",
    ) -> float:
        """
        Cari threshold optimal via ROC curve.
        strategy:
          - 'max_f1'     : threshold yang maximize F1 weighted
          - 'min_fnr'    : threshold yang minimize FNR (miss Dropout), dengan Precision ≥ 0.85
          - 'youden'     : Youden's J index (TPR - FPR)
        """
        probs = self.predict_proba_weighted(X_val)
        fpr, tpr, thresholds = roc_curve(y_val, probs)

        if strategy == "youden":
            best_idx = np.argmax(tpr - fpr)
            return float(thresholds[best_idx])

        elif strategy == "min_fnr":
            best_t = DEFAULT_THRESHOLD
            best_recall = 0.0
            for t in thresholds:
                preds = (probs >= t).astype(int)
                prec = precision_score(y_val, preds, zero_division=0)
                rec  = recall_score(y_val, preds, zero_division=0)
                if prec >= 0.85 and rec > best_recall:
                    best_recall = rec
                    best_t = float(t)
            return best_t

        else:  # max_f1
            best_f1 = 0.0
            best_t  = DEFAULT_THRESHOLD
            for t in thresholds:
                preds = (probs >= t).astype(int)
                f1 = f1_score(y_val, preds, average="weighted", zero_division=0)
                if f1 > best_f1:
                    best_f1 = f1
                    best_t  = float(t)
            return best_t

    def get_feature_importance_top(self, n: int = 20) -> list[dict]:
        """Return top N feature importance dari Decision Tree."""
        items = list(self._feature_importances.items())[:n]
        return [{"feature": k, "importance": v} for k, v in items]

    # -----------------------------------------------------------------------
    # Save / Load
    # -----------------------------------------------------------------------

    def save(self, path: str | Path) -> None:
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        with open(path, "wb") as f:
            pickle.dump(self, f)
        logger.info(f"[AWEL-PSO] Model saved to {path}")

    @classmethod
    def load(cls, path: str | Path) -> "AWELPSOModel":
        with open(path, "rb") as f:
            model = pickle.load(f)
        logger.info(f"[AWEL-PSO] Model loaded from {path}, version={model.version}")
        return model

    # -----------------------------------------------------------------------
    # Helper
    # -----------------------------------------------------------------------

    def _check_fitted(self):
        if not self._is_fitted:
            raise RuntimeError("Model belum di-training. Jalankan .fit() terlebih dahulu.")

    def info(self) -> dict:
        w = self.normalized_weights
        return {
            "version": self.version,
            "is_fitted": self._is_fitted,
            "feature_count": len(self._feature_names),
            "features": self._feature_names,
            "weights": {
                "NB": float(w[0]),
                "KNN": float(w[1]),
                "DT": float(w[2]),
            },
            "weights_raw": {
                "NB":  float(self._raw_weights[0]),
                "KNN": float(self._raw_weights[1]),
                "DT":  float(self._raw_weights[2]),
            },
            "threshold": self.threshold,
            "training_info": self._training_info,
            "metrics": self._metrics.to_dict() if self._metrics else None,
            "top_features": self.get_feature_importance_top(20),
        }


# ---------------------------------------------------------------------------
# Verify against Excel test cases
# ---------------------------------------------------------------------------

def verify_against_excel() -> bool:
    """
    Verifikasi formula weighted probability sesuai perhitungan.xlsx AWEL_PSO_Manual.
    Dijalankan saat startup untuk memastikan implementasi benar.

    Test cases dari Excel (baris 2-6 AWEL_PSO_Manual):
      No  | NB_Prob   | KNN_Prob | DT_Prob | Expected_Weighted | Expected_Label
      1   | 0.000001  | 0.0      | 0.0     | 7.407e-8          | Graduate
      2   | 0.0       | 0.0      | 0.0     | 0.0               | Graduate
      3   | 1.0       | 0.8      | 0.0     | 0.5001001         | Dropout
      4   | 0.0       | 0.0      | 0.0     | 0.0               | Graduate
      28  | 0.188317  | 0.4      | 1.0     | 0.6203558         | Dropout
      42  | 1.0       | 0.8      | 1.0     | 0.8934935         | Dropout
    """
    raw_weights = np.array(EXCEL_RAW_WEIGHTS)
    total = raw_weights.sum()  # = 0.999
    w = raw_weights / total    # = [0.07407..., 0.53253..., 0.39339...]

    test_cases = [
        (1e-6,     0.0, 0.0, 7.407407407e-8, "Graduate"),
        (0.0,      0.0, 0.0, 0.0,            "Graduate"),
        (1.0,      0.8, 0.0, 0.5001001001,   "Dropout"),
        (0.0,      0.0, 0.0, 0.0,            "Graduate"),
        (0.188317, 0.4, 1.0, 0.6203558138,   "Dropout"),
        (1.0,      0.8, 1.0, 0.8934934934,   "Dropout"),
    ]

    all_pass = True
    for i, (p_nb, p_knn, p_dt, exp_prob, exp_label) in enumerate(test_cases, 1):
        computed = w[0] * p_nb + w[1] * p_knn + w[2] * p_dt
        label    = "Dropout" if computed >= DEFAULT_THRESHOLD else "Graduate"
        diff     = abs(computed - exp_prob)
        ok       = diff < 1e-6 and label == exp_label
        if not ok:
            logger.error(f"[AWEL-PSO Verify] FAIL test {i}: computed={computed:.10f}, expected={exp_prob:.10f}, label={label} vs {exp_label}")
            all_pass = False
        else:
            logger.debug(f"[AWEL-PSO Verify] OK test {i}: {computed:.10f} → {label}")

    if all_pass:
        logger.info("[AWEL-PSO Verify] All Excel test cases PASSED ✅")
    else:
        logger.warning("[AWEL-PSO Verify] Some test cases FAILED ❌")

    return all_pass
