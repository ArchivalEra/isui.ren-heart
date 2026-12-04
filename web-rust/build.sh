#!/usr/bin/env bash
# Build pure-Rust WASM animation core -> web-ui/src/wasm/heart.wasm
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"

cargo build --target wasm32-unknown-unknown --release
mkdir -p "$ROOT/web-ui/src/wasm"
cp target/wasm32-unknown-unknown/release/isui_ren_heart.wasm "$ROOT/web-ui/src/wasm/heart.wasm"

if command -v wasm-opt >/dev/null 2>&1; then
  wasm-opt -Oz "$ROOT/web-ui/src/wasm/heart.wasm" -o "$ROOT/web-ui/src/wasm/heart.wasm"
fi

ls -lh "$ROOT/web-ui/src/wasm/heart.wasm"
