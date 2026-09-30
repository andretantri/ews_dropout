"""
GET /api/health — Health check endpoint
"""
from fastapi import APIRouter
from app.core.model_store import model_store

router = APIRouter()


@router.get("/health")
async def health():
    """
    Health check — mengembalikan status server dan model.
    Diakses oleh frontend untuk verifikasi koneksi backend.
    """
    ms = model_store.status()
    return {
        "status": "ok",
        "model_loaded": ms.get("trained", False),
        "model_version": ms.get("version", "N/A"),
        "model_status": ms,
        "backend": "AWEL-PSO FastAPI v1.0",
    }
