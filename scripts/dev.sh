#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
FLEXAI_PYTHON="${FLEXAI_PYTHON:-$PWD/.venv/bin/python}"
if [ ! -x "$FLEXAI_PYTHON" ]; then
  echo 'Set up .venv first; see README.md.' >&2
  exit 1
fi
"$FLEXAI_PYTHON" -m alembic -c backend/alembic.ini upgrade head
"$FLEXAI_PYTHON" -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 &
FLEXAI_API_PID=$!
trap 'kill "$FLEXAI_API_PID" 2>/dev/null || true' EXIT INT TERM
cd frontend
npm run dev
