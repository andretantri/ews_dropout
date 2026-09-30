#!/bin/bash
# AWEL-PSO Backend — Quick Start Script
# Usage: ./run.sh [dev|test|seed]

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
VENV="$SCRIPT_DIR/venv/bin"

# Aktivasi venv
if [ ! -f "$VENV/python" ]; then
  echo "❌ Virtual environment tidak ditemukan. Jalankan setup dulu:"
  echo "   python3.12 -m venv venv && venv/bin/pip install -r requirements.txt"
  exit 1
fi

CMD="${1:-dev}"

# Pastikan verifikasi SSL memakai CA bundle certifi dari venv
# (mencegah [SSL: CERTIFICATE_VERIFY_FAILED] bila CA store sistem bermasalah)
CERT_BUNDLE="$("$VENV/python" -m certifi 2>/dev/null || true)"
if [ -n "$CERT_BUNDLE" ] && [ -f "$CERT_BUNDLE" ]; then
  export SSL_CERT_FILE="$CERT_BUNDLE"
fi

case "$CMD" in
  dev)
    echo "🚀 Menjalankan AWEL-PSO Backend (development)..."
    cd "$SCRIPT_DIR"
    PORT="${APP_PORT:-8005}"
    "$VENV/uvicorn" main:app --reload --host 0.0.0.0 --port "$PORT"
    ;;
  test)
    echo "🧪 Menjalankan unit tests..."
    cd "$SCRIPT_DIR"
    "$VENV/python" -m pytest tests/ -v
    ;;
  seed)
    echo "🌱 Training model dari Supabase..."
    cd "$SCRIPT_DIR"
    "$VENV/python" scripts/seed_model.py "${@:2}"
    ;;
  seed-csv)
    CSV="$2"
    if [ -z "$CSV" ]; then
      echo "Usage: ./run.sh seed-csv /path/to/dataset.csv"
      exit 1
    fi
    echo "🌱 Training model dari CSV: $CSV"
    cd "$SCRIPT_DIR"
    "$VENV/python" scripts/seed_model.py --csv "$CSV"
    ;;
  verify)
    echo "✅ Verifikasi formula vs perhitungan.xlsx..."
    cd "$SCRIPT_DIR"
    "$VENV/python" -c "
from app.ml.awel_pso import verify_against_excel
import logging; logging.basicConfig(level=logging.INFO)
ok = verify_against_excel()
print('RESULT:', '✅ PASSED' if ok else '❌ FAILED')
"
    ;;
  *)
    echo "Usage: ./run.sh [dev|test|seed|seed-csv <path>|verify]"
    ;;
esac
