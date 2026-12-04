# AGENTS.md · isui.ren-heart

Routing contract for agents working in `isui.ren-heart`. Behavioral rules live in [`PRINCIPLES.md`](PRINCIPLES.md); live measured state lives in [`STATE.md`](STATE.md); open and resolved questions live in [`questions/`](questions/); narrative history and retired designs live in [`HISTORY/`](HISTORY/).

## Truth Sources & Routing

- **Principles & machine criteria**: [`PRINCIPLES.md`](PRINCIPLES.md) (rendered from `zreflect/doc.py` + [`reflect-local/principles.json`](reflect-local/principles.json); replayed every commit by `zreflect/check_facts_replay.py`) and [`invariants.json`](invariants.json).
- **Live state & measured counts**: [`STATE.md`](STATE.md) and [`FACTS.json`](FACTS.json) (cite numbers as `[[key]]`; data layer in [`reflect-local/measure_deploy.py`](reflect-local/measure_deploy.py)).
- **Knobs, anchors & local extensions**: [`knobs.json`](knobs.json), [`ANCHORS.json`](ANCHORS.json), [`secrets.json`](secrets.json), and [`reflect-local/`](reflect-local/) (`hook.py`, `measure_deploy.py`, `check_repo_gates.py`, `principles.json`).
- **Open questions & retractions**: [`questions/`](questions/) (each unresolved file carries `**Status:**` and runnable `**Settling:**`).
- **History & retired designs**: [`HISTORY/`](HISTORY/) (`REFLECT_HISTORY_MODE: "folder"`, unscanned narrative archive including EdgeOne limits, `deploy` single-writer discipline, `/Mijo` path normalization, `static.isui.ren`, and archived designs).
- **Session continuation**: compute live git/question state with `python3 zreflect/next.py` (never write manual handoff files).

## Hard Rules

1. **Branch separation**: `main` holds sources; `deploy` is the build output branch shared across slots (heart owns `heart/` + `site-root` files only). Einfacht runs only on `main`.
2. **Sealed core**: `zreflect/` + `ruff.toml` are sealed (`zreflect/SEAL.json`, guarded by `ANCHORS.json`). Put repo extensions in `reflect-local/`. Never bypass `SEAL.json` or `ANCHORS.json`.
3. **Trilingual README batch**: `README.md`, `README.zh.md`, and `README.de.md` must stay structurally aligned and be updated in the same push batch (`check_readme_sync.py`).
4. **Pure-CSR & edge limits**: keep `/heart` pure client-side static (`web-ui/vite.config.ts` `base: "/heart/"`), keep `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` intact for `/repo/Octave/`, and never use regex character classes in `site-root/middleware.js` `config.matcher`.

## Verification Commands

```bash
python3 zreflect/trust.py --verify-seal
python3 zreflect/facts.py --check
python3 zreflect/registry.py --run commit
python3 zreflect/registry.py --run start-of-work
python3 zreflect/harness.py
python3 -m ruff check .
cd web-rust && cargo test && cargo clippy --all-targets -- -D warnings && cargo clippy --target wasm32-unknown-unknown -- -D warnings
node --check site-root/middleware.js
```
