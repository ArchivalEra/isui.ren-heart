```json
{
  "status": "resolved",
  "settling": {
    "kind": "command",
    "steps": [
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

# 11: 隐藏打字机光标终端与 LLM 吐 Token 式 Markdown 表格

**背景**：彻底撤掉原本“政务大厅”风格的 `CardWall` 卡片墙与搜索框，由 **Gondel + Preact TSX** 驱动的隐藏终端（LLM Shell）接管站点目录展示。

**已敲定方向**：
- 全页唯一一行打字机随机文案末尾的闪烁竖线即真实输入光标（桌面端支持直接键入，移动端点击可唤起数字键盘）；
- 输入错误密码时吐出：`恭喜发现假彩蛋`；
- 输入正确三位数字后，像大模型吐 token 一样流式生成包含全站入口与频道的 **Markdown 表格**（可点击跳转，支持 `localStorage` 记忆已解锁状态与重玩/兜底入口）；
- **唯独一行随机文案内容**：具体文案池待与用户共同敲定。
