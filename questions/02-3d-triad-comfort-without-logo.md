# 02: 动画总纲——去标志、八面严丝合缝视错觉巨塔、随球镜头与 1 MiB 压缩底盘

**背景**：已彻底去除中心黑标志（移除 `web-ui/src/assets/logo.svg` 与页面内全部 `logo.svg` 引用）并删除旧版 2.5D `draw.rs` / `scene.rs`。在 `web-rust/` 落地 6 层双网格 8 面纪念碑谷式纯灰阶巨塔（[`tower.rs`](../web-rust/src/tower.rs) + [`mesh.rs`](../web-rust/src/mesh.rs)）及 [`webglStage.ts`](../web-ui/src/webglStage.ts) 原生 WebGL2 双通道渲染器，支持 8 个锁定立面（45° 步进）垂直随球切换、全景俯瞰、三球焦点切换及去标志护栏；`web-ui/dist/` 全包在 `gzip -9` 与 `zstd` 下均稳定控制在 ~`73–80 KB`（远低于 `1 MiB`）。

**Settling:** `python3 -c "import subprocess,sys;r1=subprocess.run(['cargo','test','--manifest-path','web-rust/Cargo.toml','all_eight_optical_seams']);r2=subprocess.run(['python3','reflect-local/check_repo_gates.py']);sys.exit(0 if r1.returncode==0 and r2.returncode==0 else 1)"` -- rc=0 => 8面视错觉接缝对齐与去标志底盘均成立; rc!=0 => 接缝断言或仓库守卫失败

**Status:** resolved
