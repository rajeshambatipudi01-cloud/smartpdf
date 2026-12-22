# Base image only: deployment must wrap this image with an authenticated session gateway.
FROM kalilinux/kali-rolling

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       ca-certificates curl dbus-x11 firefox-esr \
       kali-desktop-xfce xfce4-terminal novnc websockify x11vnc xvfb xauth \
       jadx apktool file unzip zip \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# Intentionally no EXPOSE and no startup command here.
# Do not run this image as a public desktop service. Add a reviewed,
# non-root entrypoint and private gateway integration before deployment.
