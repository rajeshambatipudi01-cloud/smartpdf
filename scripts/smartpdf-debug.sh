#!/usr/bin/env bash

REPORT="/tmp/smartpdf-debug-report.txt"

{
  echo "========== SMARTPDF DIAGNOSTICS =========="
  date

  echo ""
  echo "========== SERVICES =========="
  docker ps --format "table {{.Names}}\t{{.Status}}"

  echo ""
  echo "========== API HEALTH =========="
  curl -s http://localhost:3001/api/health

  echo ""
  echo "========== ONLYOFFICE HEALTH =========="
  curl -s http://localhost:8080/healthcheck

  echo ""
  echo "========== BACKEND SAVE CALLBACK =========="
  sed -n '235,305p' office-server/src/server.js

  echo ""
  echo "========== FRONTEND EDITOR =========="
  sed -n '480,530p' frontend/src/OfficeEditorWorkspace.tsx

  echo ""
  echo "========== GIT STATUS =========="
  git status --short

} > "$REPORT" 2>&1

echo "Report created: $REPORT"
