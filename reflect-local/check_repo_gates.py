#!/usr/bin/env python3
"""Repo-specific contract gate for isui.ren-heart (`reflect-local/check_repo_gates.py`)."""
from __future__ import annotations

import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "zreflect"))
import knobs  # noqa: E402
from i18n import main_selftest_or  # noqa: E402

_REQUIRED_FILES = (
    "LICENSE",
    "site-root/404.html",
    "site-root/logo.svg",
    "site-root/logo.png",
    "site-root/middleware.js",
    "site-root/edge-functions/api/geo.js",
    "scripts/repo-index/build.mjs",
    "scripts/repo-index/inventory.mjs",
    "scripts/repo-index/render.mjs",
    "scripts/repo-index/curated.json",
    "scripts/repo-index/exclusions.txt",
    "scripts/repo-index/snapshot.json",
    "scripts/repo-index/test.mjs",
    "web-rust/Cargo.toml",
    "web-rust/src/lib.rs",
    "web-rust/src/tower.rs",
    "web-rust/src/solar.rs",
    "web-rust/src/props.rs",
    "web-rust/src/inscriptions.rs",
    "web-ui/index.html",
    "web-ui/scripts/emit-rights.mjs",
    "web-ui/src/geo.ts",
    "web-ui/src/webglStage.ts",
    "web-ui/src/WasmStage.tsx",
    "web-ui/src/Heart.tsx",
)

_RETIRED_FILES = (
    "web-rust/src/styles.css",
    "web-rust/src/draw.rs",
    "web-rust/src/scene.rs",
    "gates-selftest.sh",
    "right.json",
    "web-ui/right.dist.json",
    "web-ui/dist/rights.json",
    "web-ui/src/BallsCanvas.tsx",
    "web-ui/src/assets/logo.svg",
)

_SNIPPET_CHECKS = (
    (
        "site-root/middleware.js",
        (
            "Cross-Origin-Opener-Policy",
            "Cross-Origin-Embedder-Policy",
            '"/api/mp-ticket"',
            '"/api/activity"',
            '"/api/geo"',
            '"/Bahnhof/:path*"',
            '"/MangoMesa/:path*"',
            '"/repo/"',
            '"/tool"',
            '"/tool/:path*"',
            '"#directory"',
            "https://archivalera.github.io/Octave-UI/",
            "https://archivalera.github.io/isui.ren-tool/",
        ),
        ("[/Mm][Ii][Jj][Oo]",),
    ),
    (
        ".github/workflows/deploy.yml",
        ("ArchivalEra/Mijo", "scripts/repo-index/build.mjs", "git pull --rebase origin deploy"),
        ("git push --force", "git push -f"),
    ),
    (
        "web-ui/build.sh",
        ("1048576", "gzip", "zstd"),
        (),
    ),
    (
        "web-rust/Cargo.toml",
        ('license = "AGPL-3.0-only"',),
        ("wasm-bindgen", "web-sys"),
    ),
    (
        "web-ui/package.json",
        ('"license": "AGPL-3.0-only"',),
        (),
    ),
    (
        "AGENTS.md",
        (),
        ("reflect-hooks/", "Einfacht.env", "gates-selftest.sh", "zreflect/measure_deploy.py", "CONTEXT.md"),
    ),
    (
        "knobs.json",
        ('"REFLECT_FACTS": "FACTS.json"', '"REFLECT_HISTORY": "HISTORY"', '"REFLECT_SECRETS": "secrets.json"'),
        ("CONTEXT.md", "docs"),
    ),
)


def _read_json(path: str):
    try:
        with open(path, encoding="utf-8") as fh:
            return json.load(fh), None
    except (OSError, ValueError) as exc:
        return None, str(exc)


def _read_text(path: str) -> str | None:
    try:
        with open(path, encoding="utf-8") as fh:
            return fh.read()
    except OSError:
        return None


def _check_edgeone(root: str) -> list[str]:
    p = os.path.join(root, "site-root", "edgeone.json")
    data, err = _read_json(p)
    if err or not isinstance(data, dict):
        return [f"site-root/edgeone.json invalid: {err or 'not an object'}"]
    redirects = data.get("redirects")
    if not isinstance(redirects, list) or not redirects:
        return ["site-root/edgeone.json redirects must be a non-empty list"]
    pairs = {
        (r.get("source"), r.get("destination"), r.get("statusCode"))
        for r in redirects if isinstance(r, dict)
    }
    required = (
        ("/", "/heart/", 301),
        ("/mijo", "/Mijo/", 301),
        ("/MangoMesa", "/heart/", 301),
        ("/MangoMesa/projects", "/repo/", 301),
        ("/tool", "/tool/", 301),
    )
    return [
        f"site-root/edgeone.json missing {code} redirect {src!r} -> {dst!r}"
        for src, dst, code in required if (src, dst, code) not in pairs
    ]


def _check_site_item(i: int, item: object) -> list[str]:
    if not isinstance(item, dict) or not str(item.get("url") or "").startswith("https://"):
        return [f"web-ui/public/config.json sites[{i}] must be an object with https:// url"]
    url = str(item.get("url") or "").lower()
    title = str(item.get("title") or "").lower()
    if "tayori" in url or "tayori" in title:
        return [f"web-ui/public/config.json sites[{i}] contains retired tayori reference"]
    if url.rstrip("/").endswith("/bahnhof"):
        return [f"web-ui/public/config.json sites[{i}] must not link to retired /Bahnhof/"]
    if "/mangomesa" in url:
        return [f"web-ui/public/config.json sites[{i}] must not link to retired /MangoMesa/"]
    return []


def _check_webui_config(root: str) -> list[str]:
    p = os.path.join(root, "web-ui", "public", "config.json")
    data, err = _read_json(p)
    if err or not isinstance(data, dict):
        return [f"web-ui/public/config.json invalid: {err or 'not an object'}"]
    sites = data.get("sites")
    if not isinstance(sites, list) or not sites:
        return ["web-ui/public/config.json sites must be a non-empty list"]
    probs = [msg for i, item in enumerate(sites) for msg in _check_site_item(i, item)]
    raw = json.dumps(sites)
    for needle in ("/repo/", "/repo/Octave/", "/Mijo/"):
        if needle not in raw:
            probs.append(f"web-ui/public/config.json missing required link {needle}")
    vite_txt = _read_text(os.path.join(root, "web-ui", "vite.config.ts"))
    if vite_txt is None:
        return [*probs, "web-ui/vite.config.ts unreadable"]
    if 'base: "/heart/"' not in vite_txt:
        probs.append('web-ui/vite.config.ts missing base: "/heart/"')
    return probs


def _check_required_and_retired(root: str) -> list[str]:
    probs = [
        f"missing or empty required file: {rel}"
        for rel in _REQUIRED_FILES
        if not os.path.isfile(os.path.join(root, rel))
        or os.path.getsize(os.path.join(root, rel)) == 0
    ]
    probs.extend(
        f"retired file must stay deleted: {rel}"
        for rel in _RETIRED_FILES
        if os.path.exists(os.path.join(root, rel))
    )
    return probs


def _check_rights_compliance(root: str) -> list[str]:
    heart_txt = _read_text(os.path.join(root, "web-ui", "src", "Heart.tsx"))
    html_txt = _read_text(os.path.join(root, "web-ui", "index.html"))
    emit_txt = _read_text(os.path.join(root, "web-ui", "scripts", "emit-rights.mjs"))
    if heart_txt is None or html_txt is None or emit_txt is None:
        return []
    probs: list[str] = []
    if "AGPL-3.0" not in heart_txt or "https://github.com/ArchivalEra/isui.ren-heart" not in heart_txt:
        probs.append("web-ui/src/Heart.tsx missing AGPL-3.0 corresponding-source notice")
    if '"l2.1"' not in emit_txt or "licenses.json" not in emit_txt:
        probs.append("web-ui/scripts/emit-rights.mjs must emit Static-Contract l2.1 licenses.json")
    if "heart-logo" in heart_txt or "logo.svg" in heart_txt or "logo.svg" in html_txt:
        probs.append("retired center logo reference found in web-ui/src/Heart.tsx or index.html")
    return probs


def _check_snippets(root: str) -> list[str]:
    probs: list[str] = []
    for rel, must_have, must_not in _SNIPPET_CHECKS:
        txt = _read_text(os.path.join(root, rel))
        if txt is None:
            continue
        probs.extend(f"{rel} missing required snippet: {s}" for s in must_have if s not in txt)
        probs.extend(f"{rel} contains forbidden snippet: {s}" for s in must_not if s in txt)
    return probs


def check_repo(root: str) -> list[str]:
    """Run all pure-file contract checks under `root` and return failure descriptions."""
    if not root or not os.path.isdir(root):
        return ["repo root missing"]
    return (
        _check_edgeone(root)
        + _check_webui_config(root)
        + _check_required_and_retired(root)
        + _check_rights_compliance(root)
        + _check_snippets(root)
    )


def run(_argv=()) -> int:
    """Execute repo contract checks against current `GATE_REPO`."""
    probs = check_repo(knobs.repo_root())
    for err in probs:
        print(f"  - {err}", file=sys.stderr)
    if probs:
        print(f"check_repo_gates: {len(probs)} problem(s)", file=sys.stderr)
        return 1
    print("check_repo_gates: ok")
    return 0


def _seed_valid_repo(d: str) -> None:
    for sub in (
        "site-root/edge-functions/api",
        "scripts/repo-index",
        "web-ui/public",
        "web-ui/scripts",
        "web-ui/src",
        "web-rust/src",
    ):
        os.makedirs(os.path.join(d, sub), exist_ok=True)
    with open(os.path.join(d, "site-root", "edgeone.json"), "w", encoding="utf-8") as fh:
        json.dump({"redirects": [
            {"source": "/", "destination": "/heart/", "statusCode": 301},
            {"source": "/mijo", "destination": "/Mijo/", "statusCode": 301},
            {"source": "/MangoMesa", "destination": "/heart/", "statusCode": 301},
            {"source": "/MangoMesa/projects", "destination": "/repo/", "statusCode": 301},
            {"source": "/tool", "destination": "/tool/", "statusCode": 301},
        ]}, fh)
    with open(os.path.join(d, "web-ui", "public", "config.json"), "w", encoding="utf-8") as fh:
        json.dump({"sites": [
            {"title": "Repositories", "url": "https://isui.ren/repo/"},
            {"title": "Octave", "url": "https://isui.ren/repo/Octave/"},
            {"title": "Mijo", "url": "https://isui.ren/Mijo/"},
        ]}, fh)
    with open(os.path.join(d, "web-ui", "vite.config.ts"), "w", encoding="utf-8") as fh:
        fh.write('export default { base: "/heart/" };\n')
    for rel in _REQUIRED_FILES:
        if rel in ("web-ui/scripts/emit-rights.mjs", "web-ui/src/Heart.tsx",
                   "site-root/middleware.js", "web-rust/Cargo.toml"):
            continue
        with open(os.path.join(d, rel), "w", encoding="utf-8") as fh:
            fh.write("ok\n")
    with open(os.path.join(d, "site-root/middleware.js"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(_SNIPPET_CHECKS[0][1]) + "\n")
    with open(os.path.join(d, "web-rust/Cargo.toml"), "w", encoding="utf-8") as fh:
        fh.write('license = "AGPL-3.0-only"\n')
    with open(os.path.join(d, "web-ui", "scripts", "emit-rights.mjs"), "w", encoding="utf-8") as fh:
        fh.write('// schema: "l2.1" -> licenses.json\n')
    with open(os.path.join(d, "web-ui", "src", "Heart.tsx"), "w", encoding="utf-8") as fh:
        fh.write("// AGPL-3.0 https://github.com/ArchivalEra/isui.ren-heart\n")


def _cases():
    import tempfile  # noqa: PLC0415

    with tempfile.TemporaryDirectory() as d:
        _seed_valid_repo(d)
        ok_pass = check_repo(d) == []
        with open(os.path.join(d, "site-root", "edgeone.json"), "w", encoding="utf-8") as fh:
            fh.write("{bad json")
        bad_json = len(check_repo(d)) >= 1
        _seed_valid_repo(d)
        with open(os.path.join(d, "web-rust", "src", "styles.css"), "w", encoding="utf-8") as fh:
            fh.write("/* dead */\n")
        retired_rejected = len(check_repo(d)) >= 1
        empty_rejected = len(check_repo(os.path.join(d, "missing"))) >= 1
    return [
        ("repo_gates.valid_repo_passes", lambda: ok_pass),
        ("repo_gates.corrupt_edgeone_rejected", lambda: bad_json),
        ("repo_gates.retired_file_rejected", lambda: retired_rejected),
        ("repo_gates.missing_root_rejected", lambda: empty_rejected),
    ]


if __name__ == "__main__":
    sys.exit(main_selftest_or(sys.argv[1:], "check_repo_gates", _cases, run))
