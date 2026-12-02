#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== 1/3 CSV histórico =="
python3 etl/fetch_history.py "$@"

echo "== 2/3 Sala situacional (2026) =="
if ! python3 etl/scrape_sala.py; then
  echo "AVISO: no se pudo leer la sala situacional; se usará data/raw/sala_2026.json"
fi

echo "== 3/3 Construcción del dataset =="
python3 etl/build.py
python3 etl/validate.py
