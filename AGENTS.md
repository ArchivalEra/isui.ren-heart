# AGENTS.md · isui.ren-heart

Routing contract for agents working in `isui.ren-heart`.

## Truth Sources & Routing

- **Principles & machine criteria**: `zreflect/doc.py` `RULES` + [`reflect-local/principles.json`](reflect-local/principles.json) (replayed every commit by `zreflect/check_facts_replay.py`).
- **Live state & measured counts**: [`FACTS.json`](FACTS.json) (view via `python3 zreflect/facts.py show`; cite numbers as `[[key]]`; data layer in [`reflect-local/measure_deploy.py`](reflect-local/measure_deploy.py)).
- **Knobs, anchors & local extensions**: [`knobs.json`](knobs.json), [`ANCHORS.json`](ANCHORS.json), [`secrets.json`](secrets.json), and [`reflect-local/`](reflect-local/) (`hook.py`, `measure_deploy.py`, `check_repo_gates.py`, `principles.json`, `ruff.toml`).
- **Open questions & retractions**: [`questions/`](questions/) (byte-0 fenced JSON header with `status` and structured `settling`).
- **History & retired designs**: [`HISTORY/`](HISTORY/) (unscanned narrative archive including EdgeOne limits, `deploy` single-writer discipline, `/Mijo` path normalization, `static.isui.ren`, and archived designs).
- **Session continuation**: compute live git/question state with `python3 zreflect/next.py` (never write manual handoff files).

## Hard Rules

1. **Branch separation**: `main` holds sources; `deploy` is the build output branch shared across slots (heart owns `heart/` + `site-root` files only). Einfacht runs only on `main`.
2. **Sealed core**: `zreflect/` is sealed (`zreflect/SEAL.json`, guarded by `ANCHORS.json`). Put repo extensions and ruff config in `reflect-local/`. Never bypass `SEAL.json` or `ANCHORS.json`.
3. **Trilingual README batch**: `README.md`, `README.zh.md`, and `README.de.md` must stay structurally aligned and be updated in the same push batch (`check_readme_sync.py`).
4. **Pure-CSR & edge limits**: keep `/heart` pure client-side static (`web-ui/vite.config.ts` `base: "/heart/"`), keep `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` intact for `/repo/Octave/`, and never use regex character classes in `site-root/middleware.js` `config.matcher`.
5. **No manual `harness.py --run-all` before committing** when the pre-commit hook is wired (`reflect-local/hook.py` runs it automatically on `git commit`).

## Verification Commands

```bash
python3 zreflect/trust.py --verify-seal
python3 zreflect/harness.py --gates
python3 zreflect/harness.py --selftest-modules
python3 zreflect/harness.py --run-all
python3 zreflect/harness.py
python3 -m ruff check --config reflect-local/ruff.toml .
cd web-rust && cargo test && cargo clippy --all-targets -- -D warnings && cargo clippy --target wasm32-unknown-unknown -- -D warnings
node --check site-root/middleware.js
```
