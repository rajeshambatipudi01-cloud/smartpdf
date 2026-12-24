#!/usr/bin/env bash
set -euo pipefail

cd /workspaces/smartpdf

COMPOSE="docker-compose.office.yml"

echo "=== Discovering Docker services ==="
SERVICES=$(docker compose -f "$COMPOSE" config --services)

API_SERVICE=$(printf '%s\n' "$SERVICES" | grep -x 'office-api' || true)
DOC_SERVICE=$(printf '%s\n' "$SERVICES" | grep -Ei 'onlyoffice|documentserver' | head -1 || true)

if [ -z "$API_SERVICE" ] || [ -z "$DOC_SERVICE" ]; then
  echo "ERROR: Could not identify Office API and ONLYOFFICE services."
  printf '%s\n' "$SERVICES"
  exit 1
fi

echo "=== Starting Office API and ONLYOFFICE ==="
docker compose -f "$COMPOSE" up -d "$API_SERVICE" "$DOC_SERVICE"

echo "=== Waiting for Office API ==="
for i in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:3001/api/health >/dev/null; then
    echo "Office API healthy."
    break
  fi
  if [ "$i" -eq 60 ]; then
    echo "ERROR: Office API health check timed out."
    docker compose -f "$COMPOSE" logs --tail=40 "$API_SERVICE"
    exit 1
  fi
  sleep 2
done

echo "=== Checking ONLYOFFICE ==="
for i in $(seq 1 60); do
  if curl -fsS http://127.0.0.1:8080/web-apps/apps/api/documents/api.js >/dev/null; then
    echo "ONLYOFFICE healthy."
    break
  fi
  if [ "$i" -eq 60 ]; then
    echo "ERROR: ONLYOFFICE health check timed out."
    docker compose -f "$COMPOSE" logs --tail=40 "$DOC_SERVICE"
    exit 1
  fi
  sleep 2
done

echo "=== Starting SmartPDF frontend on port 5173 ==="
cd /workspaces/smartpdf/frontend

if curl -fsS http://127.0.0.1:5173/smartpdf/ >/dev/null; then
  echo "Frontend already responding on port 5173."
else
  if ss -ltn | grep -q ':5173 '; then
    echo "ERROR: Port 5173 is occupied by an unexpected process."
    exit 1
  fi

  nohup npm run dev -- --host 0.0.0.0 --port 5173 --strictPort \
    > /tmp/smartpdf-vite.log 2>&1 &

  echo $! > /tmp/smartpdf-vite.pid

  for i in $(seq 1 45); do
    if curl -fsS http://127.0.0.1:5173/smartpdf/ >/dev/null; then
      echo "Frontend healthy."
      break
    fi
    if [ "$i" -eq 45 ]; then
      echo "ERROR: Frontend failed to start."
      tail -60 /tmp/smartpdf-vite.log
      exit 1
    fi
    sleep 2
  done
fi

echo
echo "=== SMARTPDF SERVICE STATUS ==="
curl -fsS http://127.0.0.1:3001/api/health
echo
echo "ONLYOFFICE: HTTP $(curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/web-apps/apps/api/documents/api.js)"
echo "FRONTEND: HTTP $(curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:5173/smartpdf/)"
echo "SmartPDF startup completed."
