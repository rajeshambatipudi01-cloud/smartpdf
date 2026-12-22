#!/usr/bin/env bash
set -Eeuo pipefail

PORT="${TERMINAL_PORT:-7681}"

if [[ "$(id -u)" -eq 0 ]]; then
  echo "Refusing to run the terminal as root."
  exit 1
fi

exec ttyd \
  --interface 0.0.0.0 \
  --port "$PORT" \
  --writable \
  /bin/bash -l
