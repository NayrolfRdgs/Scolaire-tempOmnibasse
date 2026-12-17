#!/usr/bin/env bash
# Lance le backend Omnibasse (et optionnellement le frontend).
# Usage:
#   ./run.sh                     # backend seul
#   ./run.sh --frontend          # backend + frontend (Vite dev server)
#   ./run.sh --build             # build frontend puis lance le backend
#   ./run.sh --host 0.0.0.0 --port 8000
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
HOST="0.0.0.0"
PORT="8000"
WITH_FRONTEND=0
BUILD_FRONTEND=0

for arg in "$@"; do
  case "$arg" in
    --frontend) WITH_FRONTEND=1 ;;
    --build)    BUILD_FRONTEND=1 ;;
    --host=*)   HOST="${arg#*=}" ;;
    --port=*)   PORT="${arg#*=}" ;;
    -h|--help)
      echo "Usage: ./run.sh [--frontend] [--build] [--host=0.0.0.0] [--port=8000]"
      echo "  --frontend   lance aussi le frontend Vite (npm run dev)"
      echo "  --build      build le frontend (npm run build) avant de lancer le backend"
      echo "  --host       adresse d'ecoute du backend (defaut: 0.0.0.0)"
      echo "  --port       port du backend (defaut: 8000)"
      exit 0
      ;;
    *) echo "Option inconnue: $arg"; exit 1 ;;
  esac
done

# Python du venv si present, sinon python3/python
if [ -x "$BACKEND/.venv/bin/python" ]; then
  PY="$BACKEND/.venv/bin/python"
elif command -v python3 >/dev/null 2>&1; then
  PY="python3"
else
  PY="python"
fi

cleanup() {
  echo ""
  echo "[INFO] Arret..."
  if [ -n "${FRONT_PID:-}" ]; then kill "$FRONT_PID" 2>/dev/null || true; fi
  if [ -n "${BACK_PID:-}" ]; then kill "$BACK_PID" 2>/dev/null || true; fi
}
trap cleanup INT TERM

if [ "$BUILD_FRONTEND" -eq 1 ]; then
  echo "[INFO] Build du frontend..."
  (cd "$FRONTEND" && npm run build)
fi

if [ "$WITH_FRONTEND" -eq 1 ]; then
  echo "[INFO] Lancement du frontend (Vite)..."
  (cd "$FRONTEND" && npm run dev -- --host) &
  FRONT_PID=$!
  echo "[INFO] Frontend PID: $FRONT_PID (http://<ip>:5173)"
fi

echo "[INFO] Lancement du backend sur http://${HOST}:${PORT}"
echo "[INFO] Docs API: http://${HOST}:${PORT}/docs"
cd "$BACKEND"
"$PY" -m uvicorn main:app --host "$HOST" --port "$PORT" &
BACK_PID=$!

wait "$BACK_PID"
