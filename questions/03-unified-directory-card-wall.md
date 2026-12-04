# 03: 网址指引——heart 与 Bahnhof 共退为不阻拦的同页卡片指引区

**背景**：原 `/heart` 首屏门禁阻拦访客进一步了解站点内容，而独立 `Bahnhof` 德铁时刻表大屏又带来过重的信息与视觉压迫感。现已完成同页整合：上方约 `70dvh` 保留动画安慰舞台，首屏底部自然露出目录抬头与卡片边缘，下方以重新设计的疏朗编辑风目录承载原 `Bahnhof` 站台与个人频道（取消 `tayori` 外链），并通过边缘重定向正式退役 `/Bahnhof/`。

**Settling:** `python3 -c "import subprocess,sys;r1=subprocess.run(['node','--check','site-root/middleware.js']);r2=subprocess.run(['python3','reflect-local/check_repo_gates.py']);r3=subprocess.run(['python3','zreflect/check_invariants.py']);sys.exit(0 if r1.returncode==0 and r2.returncode==0 and r3.returncode==0 else 1)"` -- rc=0 => 同页滚动指引布局、去 tayori 目录、/Bahnhof/ 退役重定向与仓库不变量全过; rc!=0 => 目录配置、边缘路由或守卫回归

**Status:** resolved
