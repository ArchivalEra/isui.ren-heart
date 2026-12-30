"""Fact collector for isui.ren-heart (edge deployment + web-rust/web-ui source repo).

main = sources, deploy = orphan build output. Einfacht follows main only.
"""
from __future__ import annotations

import os
import re
import sys as _sys

_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_sys.path.insert(0, os.path.join(_ROOT, "zreflect"))
from facts import fact  # noqa: E402


def _lines(rel: str) -> int:
    """Return line count of `rel` under repo root, or -1 if unreadable."""
    try:
        with open(os.path.join(_ROOT, rel), encoding="utf-8", errors="replace") as fh:
            return sum(1 for _ in fh)
    except OSError:
        return -1


def _count_files(
    rel: str,
    suffixes: tuple[str, ...] | None = None,
    *,
    recursive: bool = False,
) -> int:
    """Count non-hidden files under `rel` (optionally recursive and filtered by suffix)."""
    base = os.path.join(_ROOT, rel)
    if not os.path.isdir(base):
        return -1
    skip = ("target", "node_modules", "dist", ".git", "__pycache__")
    total = 0
    for _dir, dirs, files in os.walk(base):
        dirs[:] = [d for d in dirs if d not in skip]
        for name in files:
            if name.startswith("."):
                continue
            if suffixes is None or name.endswith(suffixes):
                total += 1
        if not recursive:
            break
    return total


def _count_pattern(rel: str, pattern: str) -> int:
    """Count lines matching regex `pattern` in `rel`, or -1 if unreadable."""
    try:
        with open(os.path.join(_ROOT, rel), encoding="utf-8") as fh:
            return sum(1 for ln in fh if re.search(pattern, ln))
    except OSError:
        return -1


def measure() -> dict[str, dict]:
    """Collect all measured deploy-chain, edge, Rust, and UI shape facts."""
    return {
        "middleware_lines": fact(
            _lines("site-root/middleware.js"),
            steps=[{
                "argv": [
                    "python3", "-c",
                    "print(sum(1 for _ in open('site-root/middleware.js', encoding='utf-8', errors='replace')))",
                ],
            }],
        ),
        "middleware_routes": fact(
            _count_pattern("site-root/middleware.js", r'url\.pathname\s*===?\s*"'),
            steps=[{
                "argv": [
                    "python3", "-c",
                    "import re; print(sum(1 for ln in open('site-root/middleware.js', encoding='utf-8') if re.search(r'url\\.pathname\\s*===?\\s*\"', ln)))",
                ],
            }],
        ),
        "site_root_files": fact(
            _count_files("site-root"),
            steps=[{
                "argv": [
                    "python3", "-c",
                    "import os; print(sum(1 for n in os.listdir('site-root') if not n.startswith('.') and os.path.isfile(os.path.join('site-root', n))))",
                ],
            }],
        ),
        "edge_functions": fact(
            _count_files("site-root/edge-functions", (".js",), recursive=True),
            steps=[{
                "argv": [
                    "python3", "-c",
                    "import os; print(sum(1 for _,ds,fs in os.walk('site-root/edge-functions') if not ds.__setitem__(slice(None),[d for d in ds if d not in ('target','node_modules','dist','.git','__pycache__')]) for f in fs if not f.startswith('.') and f.endswith('.js')))",
                ],
            }],
        ),
        "rust_sources": fact(
            _count_files("web-rust/src", (".rs",), recursive=True),
            steps=[{
                "argv": [
                    "python3", "-c",
                    "import os; print(sum(1 for _,ds,fs in os.walk('web-rust/src') if not ds.__setitem__(slice(None),[d for d in ds if d not in ('target','node_modules','dist','.git','__pycache__')]) for f in fs if not f.startswith('.') and f.endswith('.rs')))",
                ],
            }],
        ),
        "webui_sources": fact(
            _count_files("web-ui/src", (".ts", ".tsx", ".css"), recursive=True),
            steps=[{
                "argv": [
                    "python3", "-c",
                    "import os; print(sum(1 for _,ds,fs in os.walk('web-ui/src') if not ds.__setitem__(slice(None),[d for d in ds if d not in ('target','node_modules','dist','.git','__pycache__')]) for f in fs if not f.startswith('.') and f.endswith(('.ts','.tsx','.css'))))",
                ],
            }],
        ),
    }
