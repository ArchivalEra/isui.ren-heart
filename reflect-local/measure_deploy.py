"""Fact collector for isui.ren-heart (edge deployment + web-rust/web-ui source repo).

main = sources, deploy = orphan build output. Einfacht follows main only.
"""

import os
import re
import sys as _sys

_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_sys.path.insert(0, os.path.join(_ROOT, "zreflect"))
from facts import fact  # noqa: E402
from gate import module_meta  # noqa: E402


def _lines(rel):
    """Return line count of `rel` under repo root, or -1 if unreadable."""
    try:
        with open(os.path.join(_ROOT, rel), encoding="utf-8", errors="replace") as fh:
            return sum(1 for _ in fh)
    except OSError:
        return -1


def _count_files(rel, suffixes=None, *, recursive=False):
    """Count non-hidden files under `rel` (optionally recursive and filtered by suffix)."""
    base = os.path.join(_ROOT, rel)
    if not os.path.isdir(base):
        return -1
    total = 0
    for _dir, dirs, files in os.walk(base):
        dirs[:] = [d for d in dirs if d not in ("target", "node_modules", "dist", ".git", "__pycache__")]
        for name in files:
            if name.startswith("."):
                continue
            if suffixes is None or name.endswith(suffixes):
                total += 1
        if not recursive:
            break
    return total


def _count_pattern(rel, pattern):
    """Count lines matching regex `pattern` in `rel`, or -1 if unreadable."""
    try:
        with open(os.path.join(_ROOT, rel), encoding="utf-8") as fh:
            return sum(1 for ln in fh if re.search(pattern, ln))
    except OSError:
        return -1


def measure():
    """Collect all measured deploy-chain, edge, Rust, and UI shape facts."""
    return {
        "middleware_lines": fact(
            _lines("site-root/middleware.js"),
            "wc -l < site-root/middleware.js",
            "site-root/middleware.js",
            "middleware.js line count (reverse proxy / cache / COOP-COEP / mp-ticket contracts)",
        ),
        "middleware_routes": fact(
            _count_pattern("site-root/middleware.js", r'url\.pathname\s*===?\s*"'),
            "grep -cE 'url\\.pathname[[:space:]]*===?[[:space:]]*\"' site-root/middleware.js",
            "site-root/middleware.js",
            "pathname-exact route branches in middleware.js",
        ),
        "site_root_files": fact(
            _count_files("site-root"),
            "test -d site-root && find site-root -maxdepth 1 -type f ! -name '.*' | wc -l",
            "site-root/",
            "site-root top-level files (404/logo/edgeone.json/middleware.js)",
        ),
        "edge_functions": fact(
            _count_files("site-root/edge-functions", (".js",), recursive=True),
            "test -d site-root/edge-functions && find site-root/edge-functions -name '*.js' | wc -l",
            "site-root/edge-functions/",
            "edge function files separate from middleware.js",
        ),
        "rust_sources": fact(
            _count_files("web-rust/src", (".rs",), recursive=True),
            "test -d web-rust/src && find web-rust/src -name '*.rs' | wc -l",
            "web-rust/src/",
            "Rust source files (pure C-ABI 3D Monument Valley WebGL2 engine)",
        ),
        "webui_sources": fact(
            _count_files("web-ui/src", (".ts", ".tsx", ".css"), recursive=True),
            "test -d web-ui/src && find web-ui/src -type f \\( -name '*.ts' -o -name '*.tsx' -o -name '*.css' \\) | wc -l",
            "web-ui/src/",
            "web-ui TypeScript/TSX/CSS source files",
        ),
    }


MODULE = module_meta(
    "isui.ren-heart data layer",
    "measure edge middleware, site-root, Rust wasm engine, and web-ui shape",
    selftest=False,
)
