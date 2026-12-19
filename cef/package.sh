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
exec "$here/tide" "$@"
S
chmod 755 "$OUT/tide.sh"
du -sh "$OUT"
