"""
GET /api/model/info       — Info model aktif
GET /api/model/versions   — List versi model
GET /api/model/{v}/metrics          — Metrics detail
GET /api/model/{v}/feature-importance — Feature importance
GET /api/model/{v}/confusion-matrix   — Confusion matrix
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.core.constants import DEFAULT_THRESHOLD, EXCEL_REFERENCE
from app.core.model_store import model_store

router = APIRouter()


class ActivateRequest(BaseModel):
    version: str


@router.get("/info")
async def model_info():
    """
    Informasi model aktif: versi, bobot, fitur, threshold, metrics.
    Sesuai kontrak di apiService.ts (ModelInfoResponse).
    """
    model = model_store.model
    if model is None:
        raise HTTPException(status_code=503, detail="Model belum dimuat")

    info = model.info()
    # Tambahkan field sesuai yang diharapkan frontend (apiService.ts ModelInfoResponse)
    return {
        "feature_count": info["feature_count"],
        "features":      info["features"],
        "weights": {
            "NB":  info["weights"]["NB"],
            "KNN": info["weights"]["KNN"],
            "DT":  info["weights"]["DT"],
        },
        "weights_raw": info.get("weights_raw", {}),
        "threshold":   info["threshold"],
        "version":     info["version"],
        "is_fitted":   info["is_fitted"],
        "training_info": info.get("training_info", {}),
        "metrics":       info.get("metrics"),
        "top_features":  info.get("top_features", []),
        "hparams":       getattr(model, "hparams", {}),
        # Referensi perhitungan.xlsx — hanya fallback bila model belum fitted.
        # Sumber tunggal: app.core.constants.EXCEL_REFERENCE.
        "excel_reference": {
            "test_set_size": EXCEL_REFERENCE["test_set_size"],
            "n_graduate":    EXCEL_REFERENCE["n_graduate"],
            "n_dropout":     EXCEL_REFERENCE["n_dropout"],
            "confusion_matrix": dict(EXCEL_REFERENCE["confusion_matrix"]),
            "accuracy":      EXCEL_REFERENCE["accuracy"],
            "weighted_f1":   EXCEL_REFERENCE["weighted_f1"],
            "recall_dropout": EXCEL_REFERENCE["recall_dropout"],
            "fnr":           EXCEL_REFERENCE["fnr"],
        },
    }


@router.get("/versions")
async def list_versions():
    """
    List semua file model .pkl beserta ringkasan metrik tiap versi.
    Dipakai FE untuk perbandingan + rollback tanpa menghapus versi lain.
    """
    from pathlib import Path
    from app.core.config import settings

    model_dir = Path(settings.MODEL_DIR)
    active_version = model_store.model.version if model_store.model else None
    versions = []
    if model_dir.exists():
        for f in sorted(model_dir.glob("*.pkl")):
            stat = f.stat()
            entry: dict = {
                "version": f.stem,
                "filename": f.name,
                "size_kb": round(stat.st_size / 1024, 1),
                "modified": stat.st_mtime,
                "is_active": f.stem == active_version,
            }
            try:
                from app.ml.awel_pso import AWELPSOModel
                m = AWELPSOModel.load(f)
                entry.update({
                    "is_fitted": m.is_fitted,
                    "threshold": m.threshold,
                    "weights": m.weights_dict if m.is_fitted else None,
                    "metrics": m.metrics.to_dict() if m.metrics else None,
                })
            except Exception as e:
                entry.update({"load_error": str(e)})
            versions.append(entry)
    # Versi aktif paling atas
    versions.sort(key=lambda v: (not v.get("is_active", False), v.get("version", "")))
    return {"versions": versions, "count": len(versions), "active_version": active_version}


@router.post("/activate")
async def activate_model(req: ActivateRequest):
    """
    Aktifkan (rollback/switch ke) versi model yang tersimpan.
    Tidak menghapus versi lain — hanya memindahkan pointer aktif.
    """
    try:
        model = model_store.activate_version(req.version)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal mengaktifkan versi '{req.version}': {e}")
    return {
        "activated": model.version,
        "is_fitted": model.is_fitted,
        "threshold": model.threshold,
        "weights": model.weights_dict if model.is_fitted else None,
        "metrics": model.metrics.to_dict() if model.metrics else None,
    }


@router.delete("/{version}")
async def delete_model_version(version: str):
    """
    Hapus file versi model .pkl jika bukan versi yang sedang aktif.
    """
    try:
        model_store.delete_version(version)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal menghapus versi '{version}': {e}")
    return {"message": f"Versi model '{version}' berhasil dihapus", "deleted_version": version}


@router.get("/{version}/metrics")
async def model_metrics(version: str):
    """
    Metrics detail untuk versi tertentu.
    Jika version == active model dan sudah fitted, return live metrics.
    """
    model = model_store.model
    if model is None:
        raise HTTPException(status_code=503, detail="Model belum dimuat")

    if model.version != version:
        raise HTTPException(status_code=404, detail=f"Model version '{version}' tidak dimuat. Active: {model.version}")

    if model.metrics is None:
        # Return reference metrics dari Excel
        cm = dict(EXCEL_REFERENCE["confusion_matrix"])
        return {
            "version": version,
            "source": "excel_reference",
            "note": "Model belum dievaluasi — menampilkan metrik referensi dari perhitungan.xlsx",
            "metrics": {
                "accuracy":          EXCEL_REFERENCE["accuracy"],
                "weighted_f1":       EXCEL_REFERENCE["weighted_f1"],
                "precision_dropout": EXCEL_REFERENCE["precision_dropout"],
                "recall_dropout":    EXCEL_REFERENCE["recall_dropout"],
                "f1_dropout":        EXCEL_REFERENCE["f1_dropout"],
                "precision_graduate": EXCEL_REFERENCE["precision_graduate"],
                "recall_graduate":   EXCEL_REFERENCE["recall_graduate"],
                "f1_graduate":       EXCEL_REFERENCE["f1_graduate"],
                "macro_f1":          EXCEL_REFERENCE["macro_f1"],
                "fnr":               EXCEL_REFERENCE["fnr"],
                "fpr":               EXCEL_REFERENCE["fpr"],
                "auc_roc":           EXCEL_REFERENCE["auc_roc"],
                "confusion_matrix":  cm,
                "dataset":           {"total": EXCEL_REFERENCE["test_set_size"], "graduate": EXCEL_REFERENCE["n_graduate"], "dropout": EXCEL_REFERENCE["n_dropout"]},
            },
        }

    return {
        "version": version,
        "source": "live",
        "metrics": model.metrics.to_dict(),
    }


@router.get("/{version}/feature-importance")
async def feature_importance(version: str, top_n: int = 20):
    """Top N feature importance dari Decision Tree base learner."""
    model = model_store.model
    if model is None or not model.is_fitted:
        raise HTTPException(status_code=503, detail="Model belum di-training")
    if model.version != version:
        raise HTTPException(status_code=404, detail=f"Version '{version}' tidak aktif")

    features = model.get_feature_importance_top(top_n)
    return {
        "version": version,
        "source":  "decision_tree",
        "features": features,
    }


@router.get("/{version}/confusion-matrix")
async def confusion_matrix_detail(version: str):
    """Confusion matrix dengan label lengkap."""
    model = model_store.model
    if model is None:
        raise HTTPException(status_code=503, detail="Model belum dimuat")
    if model.version != version:
        raise HTTPException(status_code=404, detail=f"Version '{version}' tidak aktif")

    if model.metrics:
        m = model.metrics
        return {
            "version": version,
            "source":  "live",
            "threshold": model.threshold,
            "confusion_matrix": {
                "tn": m.tn, "fp": m.fp, "fn": m.fn, "tp": m.tp,
                "labels": {
                    "tn": "Graduate → Graduate (benar)",
                    "fp": "Graduate → Dropout (salah, false alarm)",
                    "fn": "Dropout  → Graduate (salah, MISS — berbahaya)",
                    "tp": "Dropout  → Dropout  (benar)",
                },
            },
            "n_total":    m.n_total,
            "n_graduate": m.n_graduate,
            "n_dropout":  m.n_dropout,
        }
    # Default referensi Excel
    cm = dict(EXCEL_REFERENCE["confusion_matrix"])
    return {
        "version": version,
        "source":  "excel_reference",
        "threshold": DEFAULT_THRESHOLD,
        "confusion_matrix": {
            "tn": cm["tn"], "fp": cm["fp"], "fn": cm["fn"], "tp": cm["tp"],
            "labels": {
                "tn": "Graduate → Graduate (benar)",
                "fp": "Graduate → Dropout (salah, false alarm)",
                "fn": "Dropout  → Graduate (salah, MISS — berbahaya)",
                "tp": "Dropout  → Dropout  (benar)",
            },
        },
        "n_total": EXCEL_REFERENCE["test_set_size"], "n_graduate": EXCEL_REFERENCE["n_graduate"], "n_dropout": EXCEL_REFERENCE["n_dropout"],
    }
