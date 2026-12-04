#!/usr/bin/env bash
# Build isui.ren/heart (pure Rust WASM + Preact UI) -> web-ui/dist/
# Pure CSR static output strictly constrained under 1 MiB (gzip -9 & zstd).
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$(cd .. && pwd)"

echo "==> 1/4 build pure WASM -> web-ui/src/wasm/heart.wasm"
"$ROOT/web-rust/build.sh"

echo "==> 2/4 vite build (Preact UI)"
cd "$ROOT/web-ui"
[ -d node_modules ] || npm ci --no-audit --no-fund
npm run build

echo "==> 3/4 emit & verify AGPL-3.0 / Static-Contract l2 licenses bundle"
node scripts/emit-rights.mjs
L2_TOOL="/mnt/hdd/zcode-projects/Static-Contract/tools/check-license-l2.py"
if [ -f "$L2_TOOL" ]; then
  python3 "$L2_TOOL" --base dist
fi

echo "==> 4/4 verify < 1 MiB compressed bundle cap"
python3 - <<'PY'
import gzip
import pathlib
import shutil
import subprocess
import sys

dist = pathlib.Path("dist")
files = sorted(p for p in dist.rglob("*") if p.is_file())
raw_total = 0
gzip_total = 0
tar_chunks = []

for f in files:
    data = f.read_bytes()
    raw_total += len(data)
    gzip_total += len(gzip.compress(data, compresslevel=9))
    tar_chunks.append(data)

zstd_bin = shutil.which("zstd")
if zstd_bin:
    proc = subprocess.run(
        [zstd_bin, "-19", "-c", "-"],
        input=b"".join(tar_chunks),
        capture_output=True,
        check=True,
    )
    zstd_total = len(proc.stdout)
else:
    zstd_total = gzip_total

cap = 1048576
print(
    f"dist files={len(files)} raw={raw_total}B "
    f"gzip9={gzip_total}B zstd={zstd_total}B (cap={cap}B)"
)
if gzip_total >= cap or zstd_total >= cap:
    print("ERROR: compressed dist/ bundle exceeds 1 MiB cap", file=sys.stderr)
    sys.exit(1)
PY
