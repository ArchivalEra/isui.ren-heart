```json
{
  "status": "resolved",
  "settling": {
    "kind": "command",
    "steps": [
      {
        "argv": [
          "python3",
          "reflect-local/check_repo_gates.py"
        ]
      },
      {
        "argv": [
          "bash",
          "web-ui/build.sh"
        ]
      }
    ]
  }
}
```

# 05: 开源合规度——AGPL-3.0 对应源码告知、包元数据与 Static-Contract `l2.1` 校验

**背景**：仓库根目录 [`LICENSE`](../LICENSE) 采用 **GNU Affero General Public License v3.0（`AGPL-3.0-only`）**。随着 `zreflect/check_right.py` 与旧版 `l1.0`（`rights.json` / `right.json`）退役，现已对齐 `Static-Contract` 的 **`l2.1`（`licenses.json`）** 契约并按以下三层落地：
- [`web-rust/Cargo.toml`](../web-rust/Cargo.toml)、[`web-ui/package.json`](../web-ui/package.json) 与三语 README 均声明 `AGPL-3.0-only` 与源码仓地址（由 [`invariants.json`](../invariants.json) 守卫）；
- [`web-ui/scripts/emit-rights.mjs`](../web-ui/scripts/emit-rights.mjs) 与 [`web-ui/build.sh`](../web-ui/build.sh) 在构建阶段检查所有运行时依赖（`@gondel/core`、`preact`）SPDX 兼容与版权原文，钉死当前 `git HEAD` 不可变 commit 源码链接，生成 `dist/LICENSE`、`dist/THIRD_PARTY_LICENSES.txt` 与符合 `l2.1` 闭合键白名单的 `dist/licenses.json` 并调用 `Static-Contract/tools/check-license-l2.py --base dist` 逐项验签（L1–L8 零豁免）；
- [`web-ui/src/Heart.tsx`](../web-ui/src/Heart.tsx) 与 [`web-ui/src/LlmShell.tsx`](../web-ui/src/LlmShell.tsx) 保留 `AGPL-3.0-only`、Corresponding Source 与 `licenses.json` 入口（由 [`invariants.json`](../invariants.json) 与 [`reflect-local/check_repo_gates.py`](../reflect-local/check_repo_gates.py) 守卫）。
