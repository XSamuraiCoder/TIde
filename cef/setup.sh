#!/bin/bash
# Gets what TIde's CEF (Chromium) build on Linux is made from: Tauri's feat/cef branch (a Tauri with a Chromium Embedded
# Framework runtime in it) and the matching branch of Tauri's plugins, into cef-deps/ (src-tauri/Cargo.toml patches
# Tauri's crates to those folders). Both are pinned to a commit.
set -euo pipefail
cd "$(dirname "$0")/.."
TAURI=${TAURI_CEF_COMMIT:-9d1a5b176e337c8395362a4e7c99bac99b36a1d1}
PLUGINS=${PLUGINS_CEF_COMMIT:-835adce473e8f059f6ba84660dd07bcb19fb9030}
WINIT=3d7c7cd19d3c752f75762ceea535444e63bdf8de
mkdir -p cef-deps
fetch() { # <folder> <repository> <commit>
  if [ ! -d "cef-deps/$1/.git" ]; then git init -q "cef-deps/$1"; git -C "cef-deps/$1" remote add origin "$2"; fi
  git -C "cef-deps/$1" fetch -q --depth 1 origin "$3"
  git -C "cef-deps/$1" checkout -q -f FETCH_HEAD
}
fetch tauri https://github.com/tauri-apps/tauri "$TAURI"
fetch plugins https://github.com/tauri-apps/plugins-workspace "$PLUGINS"
# The branch they point winit-gtk4 at (master) is gone; its commit isn't.
sed -i "s#branch = \"master\"#rev = \"$WINIT\"#" cef-deps/tauri/Cargo.toml cef-deps/tauri/crates/tauri-runtime-cef/Cargo.toml
