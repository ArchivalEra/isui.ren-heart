```json
{
  "status": "ready-for-human",
  "settling": {
    "kind": "none",
    "first_deliverable": "选定提交聚合链路与仓库范围并落地产物或边缘代理后，补充可复跑的构建/接口健康校验并确认 UI 展示清晰无噪音，随后将本问转为 resolved"
  }
}
```

# 04: 开发动态——用近十个开源仓库的提交记录取代公告板与 Linear

**背景**：不引入陌生的 Linear 看板、不跨仓取缔 GitHub Issue，也不维护容易停更烂尾的人工公告；首页第三块以轻量开源提交记录呈现“这个作坊还在生长”的真实心跳，而内部跨近十个仓库的开发排期与问题收口配合 GitHub Projects（v2）与各仓内 Einfacht `questions/` 协同推进。

**待决策事项**：
- 纳入展示的开源仓库清单、排序/过滤规则与单仓展示条数（确保温和不吵，不重演时刻表压迫感）；
- 数据链路取舍（构建期 Actions 定时汇总生成静态 JSON vs 边缘 Worker/Function 短缓存代理，避开浏览器直连 `api.github.com` 限流）；
- 第三块在页面中的位置与和网址指引卡片之间的呈现关系。
