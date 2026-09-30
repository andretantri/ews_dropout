"""
Script: seed model AWEL-PSO menggunakan data dari Supabase atau file CSV lokal.
Jalankan: python scripts/seed_model.py [--csv path/to/dataset.csv]
"""
import argparse
import logging
import sys
from pathlib import Path

# Tambahkan root dir ke path
sys.path.insert(0, str(Path(__file__).parent.parent))

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

from app.ml.awel_pso import AWELPSOModel, verify_against_excel
from app.ml.preprocessor import preprocess_dataset, FEATURE_COLUMNS

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)


def load_from_csv(csv_path: str) -> pd.DataFrame:
    """Load dataset CSV dengan separator semicolon (sesuai format yang sudah ada)."""
    df = pd.read_csv(csv_path, sep=";", decimal=",")
    logger.info(f"Loaded {len(df)} rows dari {csv_path}")
    return df


def load_from_supabase() -> pd.DataFrame:
    from app.core.config import settings
    from supabase import create_client

    client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
    
    all_rows = []
    page_size = 1000
    start = 0
    while True:
        resp = client.table("student_dataset").select("*").range(start, start + page_size - 1).execute()
        rows = resp.data or []
        if not rows:
            break
        all_rows.extend(rows)
        if len(rows) < page_size:
            break
        start += page_size

    df = pd.DataFrame(all_rows)
    logger.info(f"Loaded {len(df)} rows dari Supabase student_dataset")
    return df


def seed_model(
    df: pd.DataFrame,
    version: str = "AWEL-PSO-v1.0",
    pso_particles: int = 30,
    pso_iterations: int = 100,
    output_dir: str = "./models",
):
    """Training dan simpan model AWEL-PSO."""

    # 1. Verifikasi formula terhadap Excel test cases
    logger.info("Memverifikasi formula terhadap perhitungan.xlsx...")
    ok = verify_against_excel()
    if not ok:
        logger.error("Formula verification FAILED! Cek implementasi awel_pso.py")
        return

    # 2. Preprocess
    X, y, cols = preprocess_dataset(df)
    n_total   = len(y)
    n_dropout = int(y.sum())
    n_grad    = n_total - n_dropout
    logger.info(f"Dataset: {n_total} total, {n_dropout} Dropout, {n_grad} Graduate, {len(cols)} fitur")

    # 3. Split
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    X_tr, X_val, y_tr, y_val = train_test_split(
        X_train, y_train, test_size=0.2, random_state=42, stratify=y_train
    )
    logger.info(f"Train={len(y_tr)}, Val={len(y_val)}, Test={len(y_test)}")

    # 4. Fit model
    def pso_progress(it, n_iter, best_score):
        if it % 10 == 0:
            logger.info(f"  PSO {it}/{n_iter}: best_score={best_score:.4f}")

    model = AWELPSOModel(version=version)
    model.fit(
        X_train=X_tr, y_train=y_tr,
        X_val=X_val,  y_val=y_val,
        feature_names=cols,
        run_pso=True,
        pso_particles=pso_particles,
        pso_iterations=pso_iterations,
        calibrate=True,
        progress_callback=pso_progress,
    )

    # 5. Optimal threshold
    opt_t = model.find_optimal_threshold(X_val, y_val, strategy="max_f1")
    model.threshold = opt_t
    logger.info(f"Optimal threshold: {opt_t:.4f}")

    # 6. Evaluate
    n_test_grad    = int((y_test == 0).sum())
    n_test_dropout = int((y_test == 1).sum())
    metrics = model.evaluate(X_test, y_test, n_test_grad, n_test_dropout)

    logger.info("=" * 60)
    logger.info(f"HASIL EVALUASI AWEL-PSO {version}")
    logger.info("=" * 60)
    logger.info(f"  Accuracy      : {metrics.accuracy:.4f}  (ref Excel: 0.9518)")
    logger.info(f"  Weighted F1   : {metrics.weighted_f1:.4f}  (ref Excel: 0.9517)")
    logger.info(f"  Recall Dropout: {metrics.recall_dropout:.4f}  (ref Excel: 0.9296)")
    logger.info(f"  FNR           : {metrics.fnr:.4f}  (ref Excel: 0.0704)")
    logger.info(f"  Confusion Matrix: TN={metrics.tn}, FP={metrics.fp}, FN={metrics.fn}, TP={metrics.tp}")
    logger.info(f"  Bobot ternormalisasi: {model.normalized_weights.round(6).tolist()}")
    logger.info("=" * 60)

    # 7. Save
    Path(output_dir).mkdir(parents=True, exist_ok=True)
    save_path = Path(output_dir) / f"{version}.pkl"
    model.save(save_path)
    logger.info(f"Model disimpan ke {save_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed AWEL-PSO model")
    parser.add_argument("--csv",      type=str, default=None, help="Path ke file CSV dataset")
    parser.add_argument("--version",  type=str, default="AWEL-PSO-v1.0")
    parser.add_argument("--particles",type=int, default=30)
    parser.add_argument("--iterations",type=int, default=100)
    parser.add_argument("--output",   type=str, default="./models")
    args = parser.parse_args()

    if args.csv:
        df = load_from_csv(args.csv)
    else:
        try:
            from dotenv import load_dotenv
            load_dotenv()
            df = load_from_supabase()
        except Exception as e:
            logger.error(f"Gagal load dari Supabase: {e}")
            logger.info("Gunakan --csv untuk load dari file lokal")
            sys.exit(1)

    seed_model(df, args.version, args.particles, args.iterations, args.output)
