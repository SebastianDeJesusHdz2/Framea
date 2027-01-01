#!/bin/bash
set -euo pipefail
version=0.5.0
app=dist/Framea-$version-x86_64.AppImage
base=build/debian
mkdir -p "$base"/{control,root/opt/framea,root/usr/bin,root/usr/share/applications,root/usr/share/icons/hicolor/512x512/apps}
install -m755 "$app" "$base/root/opt/framea/Framea.AppImage"
cp framea.desktop "$base/root/usr/share/applications/"
cp icon.png "$base/root/usr/share/icons/hicolor/512x512/apps/framea.png"
cat >"$base/root/usr/bin/framea" <<'LAUNCH'
#!/bin/sh
exec /opt/framea/Framea.AppImage --user-data-dir="${XDG_CONFIG_HOME:-$HOME/.config}/framea" "$@"
LAUNCH
chmod 755 "$base/root/usr/bin/framea"
cat >"$base/control/control" <<CONTROL
Package: framea
Version: $version
Section: video
Priority: optional
Architecture: amd64
Maintainer: SebastianDeJesusHdz2 <142368994+SebastianDeJesusHdz2@users.noreply.github.com>
Description: Reproductor y laboratorio de análisis de vídeo local
CONTROL
echo 2.0 >"$base/debian-binary"
tar --owner=0 --group=0 -czf "$base/control.tar.gz" -C "$base/control" .
tar --owner=0 --group=0 -cf "$base/data.tar" -C "$base/root" .
ar rcs "dist/Framea-$version-amd64.deb" "$base"/{debian-binary,control.tar.gz,data.tar}
out=dist/Framea-$version-x86_64.run
cat scripts/install.sh >"$out"
tar -cf - icon.png framea.desktop -C "$base/root/opt/framea" Framea.AppImage >>"$out"
chmod +x "$out"
