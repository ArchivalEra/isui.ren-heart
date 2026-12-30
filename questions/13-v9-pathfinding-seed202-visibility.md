```json
{
  "status": "resolved",
  "settling": {
    "kind": "command",
    "steps": [
      {
        "argv": [
          "cargo",
          "test",
          "--manifest-path",
          "web-rust/Cargo.toml",
          "--release"
        ]
      },
      {
        "argv": [
          "cargo",
          "clippy",
          "--manifest-path",
          "web-rust/Cargo.toml",
          "--all-targets",
          "--",
          "-D",
          "warnings"
        ]
      },
      {
        "argv": [
          "cargo",
          "clippy",
          "--manifest-path",
          "web-rust/Cargo.toml",
          "--target",
          "wasm32-unknown-unknown",
          "--",
          "-D",
          "warnings"
        ]
      }
    ]
  }
}
```

# 13: v9 纪念碑谷寻路收尾（Seed 202 稳态遮挡与路径调优）

**背景**：已合入 v11 预测可见性引导图寻路（`run_dijkstra_all_zero_alloc` + `vis_eff` + `taboo_edge` + `M0` 预桥接，源自 `/home/archivalera/文档/part1.md` / `part2.md`）并修复了 4 处边界问题：（1）`DijkMode::Hard` 补强遮挡惩罚与 `taboo_edge` 权重；（2）`m0_pt` 按球当前 `x`/`z` 侧反向选端以强制经过 `e56`/`e57` 底面转盘；（3）`balls.rs` 非核心边跨边屈服改记当前边作 `taboo_edge`，并将 `anchor_frames` 脱困清路径从 `>= 70` 连清 20 帧改为 `== 75` 单次触发，同时在 `!hero_done` 期间暂缓重复触发非首乘 `M2`/`M3` 并缩短 `dispatch_hero_seam` 重试周期至 5 帧。`web-rust` 全部 13 条单测（含 3 种子 x 3,600 帧）与 `native` + `wasm32` clippy `-D warnings` 已全部零告警通过。
