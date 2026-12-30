```json
{
  "status": "resolved",
  "settling": {
    "kind": "command",
    "steps": [
      {
        "argv": [
          "python3",
          "-c",
          "import sys;sys.exit(0 if 'HEDGE_DELAY_MS' in open('site-root/middleware.js',encoding='utf-8').read() else 1)"
        ]
      }
    ]
  }
}
```

# 01: 中间件里的对冲请求此前误判无效，已由复测翻案结案

**What to build:** 确认 `site-root/middleware.js` 里的对冲逻辑（`HEDGE_DELAY_MS`）是否保留。

**实测证据（2026-10-25 → 2026-10-31 翻案）**：2026-10-25 曾误判 `AbortController` 无法中断 fetch；2026-10-31 复测 20/20 次全部 <5s 返回（见 `01-hedge-effective-not-dead.md` 及 `retractions.json` R-001），故对冲代码保留。
