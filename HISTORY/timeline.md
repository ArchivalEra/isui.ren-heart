# HISTORY — isui.ren-heart

Implementation decisions and the incidents that produced them. This is the
place for maintenance detail: **README is the product face** and describes what
the site is and how to run it, never how its pipelines are wired or which
mistake shaped them.

Read this before changing `deploy.yml`, `site-root/middleware.js`, or the
EdgeOne rule engine.

## Known limits (measured, not negotiable)

- **The deploy branch carries no Einfacht**: it is rebuilt as an orphan on every
  build, so any hooks installed there vanish on the next build.
- **The middleware hedge logic is retested and effective** (2026-10-31: 20/20
  requests fine, slowest 4.75s); the earlier "dead code" verdict was retracted,
  see `questions/01`.
- EdgeOne platform limits measured with tccli on 2026-11-17 (free plan):
  `AccessUrlRedirect` is unavailable; `Condition` has no functions (only
  `in ['literal', ...]` — no case folding, no regex, hence the 16 enumerated
  `/Mijo` spellings); `edgeone.json`'s static redirect runs before L7 rules and
  the middleware (its `Location` is relative, `Response.redirect` emits an
  absolute URL — the fastest way to tell who answered); the middleware matcher
  is not a regex, and a character class invalidates the whole config rather than
  just failing to match.

## The deploy branch has a single writer

`deploy` is a shared flat branch: several repositories each ship their own
subdirectory into it, and heart owns only the root.

The discipline — *every repository writes its own artefacts; heart writes
nothing but its own* — was earned twice:

- `--force` full-branch rebuilds were retired. The old implementation recreated
  the whole branch and relied on a hand-written `PRESERVE_SLOTS` list to rescue
  other repositories' directories. A missing entry meant permanent loss: it
  wiped `Bahnhof/` on 2026-08-22 and `repo/` on 2026-10-08.
- The replacement is an incremental push with `git pull --rebase` before
  pushing, and `git clean -ffdx` before the branch switch — the build leaves
  untracked artefacts (the wasm-bindgen tarball among them), and
  `git checkout deploy` refuses to overwrite them otherwise.

`/Mijo` is pulled by this workflow from
[ArchivalEra/Mijo](https://github.com/ArchivalEra/Mijo) rather than pushed by
Mijo. Not a permissions question — the dispatch token can write here — but
single-writer ownership: only heart writes the deploy branch, so repositories
never race. The fetched `site/` is staged in its own `/tmp/mijo-slot` and merged
in at the copy stage; anything placed under `/tmp/deploy-out` is wiped when that
directory is rebuilt.

## Path normalisation is load-bearing

`/Mijo` without a trailing slash used to answer 200 instead of redirecting, and
that silently emptied the page: `index.html` loads `app.js` and `catalogue.json`
through relative paths, so on `/Mijo` the browser resolves them against the
parent directory and both 404. The `<tbody>` starts empty and every row is built
by that script, so a missing `app.js` means zero rows on a 200 response — which
reads as "the site is broken" rather than "one resource is missing".

Uppercase spellings (`/MIJO`, `/MiJo`) 404'd outright: the static tree is
case-sensitive and only `/Mijo` exists.

The middleware therefore normalises every spelling that case-insensitively
equals `mijo`, with or without a trailing slash, to `/Mijo/`. Sub-paths pass
through, and the canonical path is not redirected, so there is no loop.

Two things made this harder than it looks, both worth remembering:

- **The matcher is not a regex.** It accepts literal paths and `:path*`
  wildcards. A character class like `[/Mm][Ii][Jj][Oo]` does not merely fail to
  match — it takes the entire config out, so the middleware silently stops
  running for every route. The symptom is that your redirects never appear and
  the static layer answers instead; a quick way to tell them apart is that
  `Response.redirect` emits an absolute URL while `edgeone.json` emits a
  relative one.
- **`edgeone.json` runs before the middleware**, so a stale static rule can
  pre-empt a correct handler. Its `/mijo` rule used to point at `/Mijo` — the
  exact URL that renders empty — which walked readers straight into the bug.

The platform limits behind both bullets (which rule actions the free plan
refuses, and what the `Condition` grammar accepts) are recorded as hard facts in
[`STATE.md`](STATE.md) under 已知边界 — read that before designing another
redirect, because they were measured with tccli and are not negotiable.

## static.isui.ren is a separate origin

An independent accelerated domain, served by the EdgeOne rule engine which
routes by path: site files come from `raw` on the `deploy-eo` branch, release
paths from `github.com` following the 302 to fetch the bytes.

The rule engine's pitfalls are deep: multiple rules **merge** rather than taking exclusive effect, so any higher-priority rule must explicitly declare every action it changes.

## 2026-11 to 2026-12 Evolution

- **Einfacht Trust v2 (`suite_seq=33`) & repo gates**: consolidated verification into sealed `zreflect/`, `reflect-local/` (`hook.py`, `measure_deploy.py`, `check_repo_gates.py`, `principles.json`), `invariants.json`, `FACTS.json`, and CI workflows (`gates.yml`, `readme-sync.yml`, `deploy.yml`).
- **Monument Valley WebGL2 engine (`web-rust/`, v11)**: pure C-ABI `wasm32-unknown-unknown` crate (`lib.rs`, `math.rs`, `mesh.rs`, `tower.rs`, `planner.rs`, `balls.rs`, `shaders.rs`) with rolled orthographic projection, non-slip `SO(3)` ceramic orbs, seam-aware planning, hitstop/shatter fractures, and `AGPL-3.0-only` licensing.
- **Frontend UI & compliance (`web-ui/`, `site-root/`)**: seamless `86dvh` sky horizon fade, non-dismissable Touhou-style Spell Card banners, hidden `stdin` directory shell without raw Markdown table traces, English-only user copy across `/heart/`, `404.html`, and `middleware.js` rendered HTML, and `Static-Contract l2` (`dist/licenses.json`) under the `< 1 MiB` (`gzip -9` / `zstd -19`) cap.
- **2026-12-06 · Retire `/MangoMesa/` blog and adopt standalone `/repo/` index**: retired `MangoMesa` / `Blog` slots (`301` -> `/heart/`, with `/MangoMesa/projects*` -> `/repo/`), replaced the old `/repo/` 302 redirect with a self-contained static showcase generator in `scripts/repo-index/` writing `deploy/repo/{index.html,snapshot.json}` without touching `repo/*/` mirrors, updated `/heart/` directory (`config.json` & `LlmShell.tsx`) and `site-root/404.html`, and disabled `Shirone-personalized` automatic deploy workflows.
