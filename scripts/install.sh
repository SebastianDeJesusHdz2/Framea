#!/bin/sh
set -eu
data="${XDG_DATA_HOME:-$HOME/.local/share}"
if [ "$#" -eq 1 ]; then
 target=$(realpath "$1")
 base=$(dirname "$0")/..
else
 mkdir -p "$data/framea"
 tmp=$(mktemp -d "$data/framea/install.XXXXXX")
 trap 'rm -rf "$tmp"' EXIT
 offset=$(awk '/^__PAYLOAD__$/ {print NR+1; exit}' "$0")
 tail -n +"$offset" "$0" |tar -xf - -C "$tmp"
 target="$data/framea/Framea.AppImage"
 chmod +x "$tmp/Framea.AppImage"
 mv "$tmp/Framea.AppImage" "$target"
 base="$tmp"
fi
test -x "$target"
install -Dm644 "$base/icon.png" "$data/icons/hicolor/512x512/apps/framea.png"
mkdir -p "$data/applications"
awk -v path="$target" '/^Exec=/{print "Exec=\"" path "\" %F";next}{print}' "$base/framea.desktop" >"$data/applications/framea.desktop"
if command -v update-desktop-database >/dev/null;then update-desktop-database "$data/applications";fi
echo "Instalado en $target"
exit 0
__PAYLOAD__
