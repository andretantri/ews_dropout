"""
POST /api/train          — Trigger training job
GET  /api/train/{job_id} — Status training job
GET  /api/train          — List semua jobs
"""
from fastapi import APIRouter, HTTPException
from app.ml.trainer import training_manager, JobStatus
from app.schemas.train import TrainRequest, TrainRecordsRequest, TrainResponse, JobStatusResponse
from app.core.config import settings

router = APIRouter()


@router.post("", response_model=TrainResponse)
async def trigger_training(req: TrainRequest):
    """
    Trigger training model AWEL-PSO baru.

    Pipeline:
    1. Load dataset dari Supabase student_dataset
    2. Preprocess (tanpa SMOTE, tanpa class weight — sesuai perhitungan.xlsx)
    3. Train-test split (stratified)
    4. Fit NB + KNN + DT (+ probability calibration)
    5. PSO weight optimization pada validation set
    6. Find optimal threshold via ROC curve
    7. Evaluate pada test set
    8. Simpan model .pkl
    """
    # Load dataset dari Supabase
    try:
        from supabase import create_client
        client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
        
        data_rows = []
        page_size = 1000
        start = 0
        while True:
            resp = client.table("student_dataset").select("*").range(start, start + page_size - 1).execute()
            rows = resp.data or []
            if not rows:
                break
            data_rows.extend(rows)
            if len(rows) < page_size:
                break
            start += page_size
    except Exception as e:
        raise HTTPException(
            status_code=503,
            detail=f"Gagal memuat dataset dari Supabase: {e}"
        )

    if not data_rows or len(data_rows) < 50:
        raise HTTPException(
            status_code=400,
            detail=f"Dataset terlalu kecil atau kosong ({len(data_rows) if data_rows else 0} baris). Minimum 50 baris."
        )

    job = training_manager.create_job(
        version_name=   req.version_name,
        pso_particles=  req.pso_particles,
        pso_iterations= req.pso_iterations,
        test_size=      req.test_size,
        calibrate=      req.calibrate,
        knn_k=          req.knn_k,
        dt_max_depth=   req.dt_max_depth,
        dt_min_samples_leaf=req.dt_min_samples_leaf,
        threshold_strategy=req.threshold_strategy,
        notes=          req.notes,
        run_pso=        req.run_pso,
        custom_weights= req.custom_weights,
        evaluation_dataset=req.evaluation_dataset,
    )

    # Jalankan di background thread
    training_manager.run_training_async(job, data_rows)

    return TrainResponse(
        job_id=       job.job_id,
        status=       job.status.value,
        message=      f"Training '{req.version_name}' dimulai dengan {len(data_rows)} data",
        version_name= req.version_name,
    )


@router.post("/records", response_model=TrainResponse)
async def trigger_training_records(req: TrainRecordsRequest):
    """
    Trigger training dari records yang dikirim client.
    Dipakai FE (datasheet MySQL lokal) bila Supabase tidak terjangkau.
    Pipeline split/evaluasi sama dengan POST /api/train.
    """
    data_rows = req.records
    if not data_rows or len(data_rows) < 50:
        raise HTTPException(
            status_code=400,
            detail=f"Dataset terlalu kecil atau kosong ({len(data_rows) if data_rows else 0} baris). Minimum 50 baris."
        )

    job = training_manager.create_job(
        version_name=   req.version_name,
        pso_particles=  req.pso_particles,
        pso_iterations= req.pso_iterations,
        test_size=      req.test_size,
        calibrate=      req.calibrate,
        knn_k=          req.knn_k,
        dt_max_depth=   req.dt_max_depth,
        dt_min_samples_leaf=req.dt_min_samples_leaf,
        threshold_strategy=req.threshold_strategy,
        notes=          req.notes,
        run_pso=        req.run_pso,
        custom_weights= req.custom_weights,
        evaluation_dataset=req.evaluation_dataset,
    )

    training_manager.run_training_async(job, data_rows)

    return TrainResponse(
        job_id=       job.job_id,
        status=       job.status.value,
        message=      f"Training '{req.version_name}' dimulai dengan {len(data_rows)} data (dari records)",
        version_name= req.version_name,
    )


@router.get("/{job_id}", response_model=JobStatusResponse)
async def get_job_status(job_id: str):
    """
    Polling status training job.
    Frontend harus poll endpoint ini setiap 2 detik untuk update progress.
    """
    job = training_manager.get_job(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' tidak ditemukan")

    return JobStatusResponse(**job.to_dict())


@router.get("")
async def list_jobs():
    """List semua training jobs (in-memory, tidak persisten)."""
    return {"jobs": training_manager.list_jobs()}
