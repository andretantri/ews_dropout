"""
AWEL-PSO Backend — FastAPI Application Entry Point
Early Warning System Dropout Mahasiswa Politeknik Negeri
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.constants import DEFAULT_THRESHOLD, EXCEL_RAW_WEIGHTS, EXCEL_REFERENCE
from app.core.model_store import model_store
from app.api import health, predict, model, train


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load model on startup, cleanup on shutdown."""
    print(f"[AWEL-PSO] Starting backend — env={settings.APP_ENV}")
    model_store.load_active_model()
    yield
    print("[AWEL-PSO] Shutting down...")


app = FastAPI(
    title="AWEL-PSO Backend",
    description=(
        "Early Warning System Dropout Mahasiswa — "
        "Adaptive Weighted Ensemble Learning + Particle Swarm Optimization\n\n"
        "Model ensemble: Naïve Bayes + KNN + Decision Tree. "
        f"Bobot default dari perhitungan.xlsx (w_NB={EXCEL_RAW_WEIGHTS[0]}, "
        f"w_KNN={EXCEL_RAW_WEIGHTS[1]}, w_DT={EXCEL_RAW_WEIGHTS[2]}, ternormalisasi; "
        f"threshold={DEFAULT_THRESHOLD}). "
        f"Referensi awal: Accuracy={EXCEL_REFERENCE['accuracy']*100:.2f}%, "
        f"Weighted F1={EXCEL_REFERENCE['weighted_f1']*100:.2f}% pada test set "
        f"{EXCEL_REFERENCE['test_set_size']} data. "
        "Metrik live tersedia via GET /api/model/{version}/metrics (source=live bila sudah training)."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(health.router, prefix="/api", tags=["Health"])
app.include_router(predict.router, prefix="/api", tags=["Prediction"])
app.include_router(model.router, prefix="/api/model", tags=["Model"])
app.include_router(train.router, prefix="/api/train", tags=["Training"])


@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    return JSONResponse(
        status_code=500,
        content={"error": str(exc), "type": type(exc).__name__},
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host=settings.APP_HOST,
        port=settings.APP_PORT,
        reload=settings.APP_ENV == "development",
    )
