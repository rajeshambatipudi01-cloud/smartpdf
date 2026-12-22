#!/usr/bin/env bash
set -Eeuo pipefail

DISPLAY_NUM="${DISPLAY_NUM:-:1}"
VNC_PORT="${VNC_PORT:-5900}"
NOVNC_PORT="${NOVNC_PORT:-6080}"
GEOMETRY="${DESKTOP_GEOMETRY:-1440x900}"
DEPTH="${DESKTOP_DEPTH:-24}"

export DISPLAY="$DISPLAY_NUM"
mkdir -p /tmp/.X11-unix /run/dbus

# Keep the desktop services bound to loopback. Do not publish these ports
# directly to the internet; add an authenticated gateway before remote use.
Xvfb "$DISPLAY_NUM" -screen 0 "${GEOMETRY}x${DEPTH}" -nolisten tcp &
XVFB_PID=$!

for _ in $(seq 1 30); do
  if xdpyinfo -display "$DISPLAY_NUM" >/dev/null 2>&1; then break; fi
  sleep 1
done
xdpyinfo -display "$DISPLAY_NUM" >/dev/null

dbus-daemon --system --fork
dbus-launch --exit-with-session startxfce4 &
XFCE_PID=$!

x11vnc -display "$DISPLAY_NUM" -rfbport "$VNC_PORT" -localhost -forever -shared -nopw &
VNC_PID=$!

websockify --web=/usr/share/novnc 127.0.0.1:"$NOVNC_PORT" 127.0.0.1:"$VNC_PORT" &
WEBSOCKIFY_PID=$!

cleanup() {
  kill "$WEBSOCKIFY_PID" "$VNC_PID" "$XFCE_PID" "$XVFB_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM
wait "$WEBSOCKIFY_PID"
