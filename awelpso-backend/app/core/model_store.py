"""
Model Store — singleton untuk load/save model AWEL-PSO.
"""
from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import Optional

import numpy as np

from app.core.config import settings
from app.core.constants import EXCEL_RAW_WEIGHTS
from app.ml.awel_pso import AWELPSOModel, verify_against_excel

logger = logging.getLogger(__name__)


class ModelStore:
    """Singleton: hold model yang sedang aktif di memory."""

    def __init__(self):
        self._model: Optional[AWELPSOModel] = None
        self._model_path: Optional[Path] = None

    @property
    def model(self) -> Optional[AWELPSOModel]:
        return self._model

    @property
    def is_loaded(self) -> bool:
        return self._model is not None and self._model.is_fitted

    def load_active_model(self) -> bool:
        """
        Load model dari disk. Jika tidak ada, buat model default
        dengan bobot PSO dari perhitungan.xlsx.
        Versi aktif dibaca dari models/active_version.txt bila ada
        (ditulis setiap save_model), sonst dari settings.
        """
        model_dir = Path(settings.MODEL_DIR)
        model_dir.mkdir(parents=True, exist_ok=True)

        version = settings.ACTIVE_MODEL_VERSION
        pointer = model_dir / "active_version.txt"
        try:
            if pointer.exists():
                pinned = pointer.read_text(encoding="utf-8").strip()
                if pinned:
                    version = pinned
        except Exception:
            pass

        model_path = model_dir / f"{version}.pkl"

        if model_path.exists():
            try:
                self._model = AWELPSOModel.load(model_path)
                self._model_path = model_path
                logger.info(f"[ModelStore] Loaded model from {model_path}")
                verify_against_excel()
                return True
            except Exception as e:
                logger.error(f"[ModelStore] Failed to load model: {e}")

        # Model belum ada — init dengan bobot dari perhitungan.xlsx
        logger.info(
            "[ModelStore] Model file not found — creating placeholder with "
            f"Excel-verified weights (NB={EXCEL_RAW_WEIGHTS[0]}, "
            f"KNN={EXCEL_RAW_WEIGHTS[1]}, DT={EXCEL_RAW_WEIGHTS[2]})"
        )
        self._model = AWELPSOModel(version=version)
        # Bobot PSO dari perhitungan.xlsx (akan ternormalisasi saat dipakai)
        self._model._raw_weights = np.array(EXCEL_RAW_WEIGHTS)
        # Model belum trained, is_fitted = False
        verify_against_excel()
        return False

    def save_model(self, model: AWELPSOModel, version: str) -> Path:
        model_dir = Path(settings.MODEL_DIR)
        model_dir.mkdir(parents=True, exist_ok=True)
        path = model_dir / f"{version}.pkl"
        model.save(path)
        self._model = model
        self._model_path = path
        # Tandai sebagai versi aktif agar bertahan setelah restart.
        try:
            (model_dir / "active_version.txt").write_text(version, encoding="utf-8")
        except Exception:
            pass
        logger.info(f"[ModelStore] Model {version} saved to {path}")
        return path

    def activate_version(self, version: str) -> AWELPSOModel:
        """
        Rollback/switch ke versi model lama tanpa menghapus yang lain.
        File .pkl tiap versi tetap tersimpan — hanya pointer aktif yang pindah.
        """
        model_dir = Path(settings.MODEL_DIR)
        model_path = model_dir / f"{version}.pkl"
        if not model_path.exists():
            raise FileNotFoundError(f"File model '{version}.pkl' tidak ditemukan")
        model = AWELPSOModel.load(model_path)
        self._model = model
        self._model_path = model_path
        try:
            (model_dir / "active_version.txt").write_text(version, encoding="utf-8")
        except Exception:
            pass
        logger.info(f"[ModelStore] Activated model version {version}")
        return model

    def delete_version(self, version: str) -> None:
        """Hapus file versi model .pkl jika bukan versi yang sedang aktif."""
        if self._model and self._model.version == version:
            raise ValueError(f"Tidak dapat menghapus versi '{version}' karena sedang aktif.")
        model_dir = Path(settings.MODEL_DIR)
        model_path = model_dir / f"{version}.pkl"
        if not model_path.exists():
            raise FileNotFoundError(f"Versi model '{version}.pkl' tidak ditemukan.")
        model_path.unlink()
        logger.info(f"[ModelStore] Deleted model version {version}")

    def get_model_or_raise(self) -> AWELPSOModel:
        if self._model is None:
            raise RuntimeError("Model belum dimuat. Jalankan training terlebih dahulu.")
        if not self._model.is_fitted:
            raise RuntimeError(
                "Model belum di-training. Jalankan POST /api/train untuk melatih model."
            )
        return self._model

    def status(self) -> dict:
        if self._model is None:
            return {"loaded": False, "trained": False}
        return {
            "loaded": True,
            "trained": self._model.is_fitted,
            "version": self._model.version,
            "model_path": str(self._model_path) if self._model_path else None,
            "hparams": getattr(self._model, "hparams", {}),
            "threshold": self._model.threshold,
            "weights": self._model.weights_dict if self._model.is_fitted else {
                "note": "Model belum di-training — menggunakan bobot dari perhitungan.xlsx",
                "raw": {"NB": EXCEL_RAW_WEIGHTS[0], "KNN": EXCEL_RAW_WEIGHTS[1], "DT": EXCEL_RAW_WEIGHTS[2]},
            },
        }


# Singleton instance
model_store = ModelStore()
