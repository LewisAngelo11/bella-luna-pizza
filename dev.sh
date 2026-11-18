#!/usr/bin/env bash
# Arranca Bella Luna Pizza en desarrollo (servidor HTTP local).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

PORT="${PORT:-8080}"
HOST="${HOST:-127.0.0.1}"
URL="http://${HOST}:${PORT}"

if ! command -v python3 >/dev/null 2>&1; then
  echo "Error: se necesita python3 para servir el proyecto en local." >&2
  exit 1
fi

if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "El puerto $PORT ya está en uso." >&2
  echo "Libéralo o usa otro: PORT=8081 ./dev.sh" >&2
  exit 1
fi

open_browser() {
  sleep 0.6
  if command -v open >/dev/null 2>&1; then
    open "$URL" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$URL" >/dev/null 2>&1 || true
  fi
}

echo "Bella Luna Pizza — modo desarrollo"
echo "Sirviendo $ROOT"
echo "Abre: $URL"
echo "Ctrl+C para detener."
echo

open_browser &
exec python3 -m http.server "$PORT" --bind "$HOST"
