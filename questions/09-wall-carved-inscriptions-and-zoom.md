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
          "projected_plaques_hit_test"
        ]
      },
      {
        "argv": [
          "cargo",
          "test",
          "--manifest-path",
          "web-rust/Cargo.toml",
          "engine_lifecycle_switches_faces"
        ]
      }
    ]
  }
}
```

# 09: 墙面石刻铭文、镜头放大系统与 3D 墙刻 Source 超链接

**背景**：已在 [`inscriptions.rs`](../web-rust/src/inscriptions.rs)、[`webglStage.ts`](../web-ui/src/webglStage.ts) 与 [`Heart.tsx`](../web-ui/src/Heart.tsx) 落地 3 块嵌入塔身的灰阶阴刻石碑：`© 2026 ArchivalEra · AGPL-3.0`（底层基座）、`© PlumHelper`（中高层协作壁龛）及可点击 `Source` 过梁（入口门楣，指向源码仓）。启动期由 Canvas 2D 生成 `R8`/RGBA 凹凸纹理产生真实昼夜斜影雕刻质感；点击墙刻面平滑推近放大特写、空白/`Esc` 退回，并用投影边界同步语义化 `<a>` 链接层贴合 `Source` 石面。
