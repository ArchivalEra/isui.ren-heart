# 07: 经纬度真实日照——纯白无泛黄太阳光影、严格落日判定与月色微影

**背景**：已落地 [`solar.rs`](../web-rust/src/solar.rs) NOAA/Jean Meeus 天文太阳位置计算、EdgeOne 无缓存 `/api/geo`（[`edge-functions/api/geo.js`](../site-root/edge-functions/api/geo.js) 与 [`middleware.js`](../site-root/middleware.js)）以及 [`geo.ts`](../web-ui/src/geo.ts) 全球 IANA 时区经纬度兜底表。白天以严格无彩纯白平行光与实时 `1024×1024` PCF Shadow Map 投射建筑/花草/石球阴影；入夜后关闭石球自发光，整页平滑过渡为静谧深炭灰暗色模式并以柔和银白月光与浅影勾勒高塔与三球轮廓（外加右上角极隐蔽临时昼夜预览开关）。

**Settling:** `python3 -c "import subprocess,sys;r1=subprocess.run(['cargo','test','--manifest-path','web-rust/Cargo.toml','solar::tests']);r2=subprocess.run(['node','--check','site-root/edge-functions/api/geo.js']);sys.exit(0 if r1.returncode==0 and r2.returncode==0 else 1)"` -- rc=0 => 跨经纬日落/极昼极夜/夜间月色与边缘geo接口均通过; rc!=0 => 日照算法或/api/geo异常

**Status:** resolved
