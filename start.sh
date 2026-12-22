#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

HOST="0.0.0.0"
PORT="${LINGOSTUDIO_PORT:-8765}"

if [[ ! -d ".venv" ]]; then
  echo "Fehler: .venv nicht gefunden. Bitte zuerst 'uv venv --python 3.12' ausführen."
  exit 1
fi

# Build frontend if missing or if --build is passed
if [[ "${1:-}" == "--build" ]] || [[ ! -f "frontend/dist/index.html" ]]; then
  echo "Baue Frontend (React + Vite)..."
  (cd frontend && npm run build)
fi

TS_IP=""
TS_HOST=""
if command -v tailscale >/dev/null 2>&1; then
  TS_IP="$(tailscale ip -4 2>/dev/null | head -n1 || true)"
  TS_HOST="$(tailscale status --json 2>/dev/null | python3 -c "import sys,json; print((json.load(sys.stdin).get('Self',{}).get('DNSName') or '').rstrip('.'))" 2>/dev/null || true)"
fi

echo "========================================================"
echo "  LingoStudio — Russisch (A0 → B1) wird gestartet"
echo "--------------------------------------------------------"
echo "  Lokal:              http://localhost:${PORT}"
if [[ -n "$TS_HOST" ]]; then
  echo "  Tailscale (DNS):    http://${TS_HOST}:${PORT}"
fi
if [[ -n "$TS_IP" ]]; then
  echo "  Tailscale (IP):     http://${TS_IP}:${PORT}"
fi
echo "========================================================"

exec "$PROJECT_DIR/.venv/bin/uvicorn" backend.main:app --host "$HOST" --port "$PORT"
