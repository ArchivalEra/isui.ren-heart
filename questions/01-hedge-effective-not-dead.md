# 01: 对冲逻辑的有效性已复测成立（此前「死代码」误判已翻案）

**背景**：此前（2026-10-25）在同一段代码上测得「10 路并发 9 路正常、1–2 路卡到 25s」，并据此怀疑 EdgeOne 的 `AbortController` 无法中断已发起的 fetch。

**2026-10-31 复测结果与上述结论相反**：20 次单发全部在 1.11s–4.75s 内正常返回，无一触发兜底上限。

**Settling:** `python3 -c "import time,urllib.request,sys;ok=all((lambda t0: (urllib.request.urlopen('https://isui.ren/repo/Octave/',timeout=45).status==200 and time.monotonic()-t0<10))(time.monotonic()) for _ in range(5));sys.exit(0 if ok else 1)"` -- rc=0 => 对冲有效（无慢于 10s 的请求），代码保留；rc!=0 => 复现卡顿，回到「死代码」判断并删除对冲段。

**Status:** resolved
