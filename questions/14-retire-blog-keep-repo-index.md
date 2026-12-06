# 14: 退役 MangoMesa 博客并将 /repo/ 索引页收编至 heart

**背景**：博客内容（`/MangoMesa/`）阅读量极低，为单站保留整套 `Shirone-personalized` 主题、内容同步仓与插件构建链的维护成本过高，实际对外长期使用的是 `/heart/`、`/Mijo/` 与 `/repo/` 镜像展示能力。

**收编方案（方案 A）**：
- 在 `scripts/repo-index/` 内置零第三方依赖的静态 `/repo/` 索引生成器（复用策展元数据、排除规则与降级快照，输出单文件 `index.html` 与 `snapshot.json`），部署阶段仅覆写 `repo/index.html` 与 `repo/snapshot.json`，完整保留 `repo/*/` 独立加速镜像目录；
- 在 `site-root/middleware.js` 与 `site-root/edgeone.json` 中正式退役 `/MangoMesa*` 与 `/Blog*`（`/MangoMesa/projects*` `301` 至 `/repo/`，其余 `301` 至 `/heart/`），`/repo` 归一到 `/repo/` 静态页直出；
- 同步更新 `site-root/404.html`、`/heart/` 目录配置（`web-ui/public/config.json` 与 `LlmShell.tsx`）及仓库不变量，并关闭 `Shirone-personalized` 自动部署触发器。

**Settling:** `python3 -c "import subprocess,sys;cmds=[['node','--check','site-root/middleware.js'],['node','--test','scripts/repo-index/test.mjs'],['python3','reflect-local/check_repo_gates.py'],['python3','zreflect/check_invariants.py']];sys.exit(0 if all(subprocess.run(c).returncode==0 for c in cmds) else 1)"` -- rc=0 => 边缘中间件、/repo/ 静态生成器单测、仓库守卫与不变量全部通过; rc!=0 => /repo/ 构造、退役重定向或守卫回归

**Status:** resolved
