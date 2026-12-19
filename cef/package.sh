#!/bin/bash
# Packs TIde's CEF (Chromium) build for Linux as a folder to unpack and run: the program next to Chromium's files.
#   cef/package.sh <tide binary> <CEF folder (from export-cef-dir)> <out folder> [icon]
set -euo pipefail
BIN=$(realpath "$1"); CEF=$(realpath "$2"); OUT=$3; ICON=${4:-}
rm -rf "$OUT"; mkdir -p "$OUT"
install -m 755 "$BIN" "$OUT/tide"
# Chromium's libraries, resources and locales; not what's only for building against it.
for item in "$CEF"/*; do
  case "$(basename "$item")" in include|cmake|CMakeLists.txt|libcef_dll|*.a|*.lib|archive.json|README.txt|LICENSE.txt) continue ;; esac
  cp -a "$item" "$OUT/"
done
[ -f "$OUT/chrome-sandbox" ] && chmod 755 "$OUT/chrome-sandbox"
strip --strip-unneeded "$OUT/tide" 2>/dev/null || true
[ -n "$ICON" ] && cp "$ICON" "$OUT/tide.png"
cp "$(dirname "$0")/../LICENSE" "$OUT/" 2>/dev/null || true
cat > "$OUT/tide.sh" <<'S'
#!/bin/sh
# Starts TIde. Chromium finds its files next to the program.
here=$(dirname "$(readlink -f "$0")")
# Chromium's sandbox needs the setuid helper next to it or unprivileged user namespaces (Ubuntu 24.04 turns those off for
# programs without an AppArmor profile). With neither it won't start, so say so and run without it.
if [ ! -u "$here/chrome-sandbox" ] && ! unshare -U true 2>/dev/null; then
  echo "tide.sh: this system allows neither Chromium's setuid sandbox helper nor user namespaces; running TIde without the sandbox." >&2
  echo "         To keep it: sudo chown root '$here/chrome-sandbox' && sudo chmod 4755 '$here/chrome-sandbox'" >&2
  export TIDE_NO_SANDBOX=1
fi
# tide.sh --install: add TIde (Chromium) to the application menu (its own entry, apart from the installed TIde).
if [ "${1:-}" = "--install" ]; then
  apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
  icons="${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/512x512/apps"
  mkdir -p "$apps" "$icons"
  [ -f "$here/tide.png" ] && cp "$here/tide.png" "$icons/tide-chromium.png"
  cat > "$apps/tide-chromium.desktop" <<D
[Desktop Entry]
Type=Application
Name=TIde (Chromium)
Comment=TIde on Chromium (experimental)
Exec=$here/tide.sh %F
Icon=tide-chromium
Terminal=false
Categories=Development;IDE;
StartupWMClass=tide
D
  echo "Added TIde (Chromium) to the application menu."
  exit 0
fi
exec "$here/tide" "$@"
S
chmod 755 "$OUT/tide.sh"
du -sh "$OUT"
