# 08: 沿途灰白小品——塔身石牌花草、灰白水池火盆与掠过微晃

**背景**：已在 [`mesh.rs`](../web-rust/src/mesh.rs)、[`props.rs`](../web-rust/src/props.rs) 与 [`tower.rs`](../web-rust/src/tower.rs) 程序化生成全套严格无彩（`R=G=B`）高塔小品：零蓝色的灰银镜面石质水池与引水槽（随球落激发白色同心涟漪）、零橙黄的石火盆与跳动灰白多面体火焰、塔隙几何草簇、修剪球灌木、垂藤与无位图字体几何指示牌，并在球滚过或跳落时赋予弹簧阻尼风压微晃冲量（零睡莲、零花园杂色）。

**Settling:** `python3 -c "import subprocess,sys;r1=subprocess.run(['cargo','test','--manifest-path','web-rust/Cargo.toml','excited_props_converge']);r2=subprocess.run(['cargo','test','--manifest-path','web-rust/Cargo.toml','tower_geometry_uses_strict_achromatic']);sys.exit(0 if r1.returncode==0 and r2.returncode==0 else 1)"` -- rc=0 => 严格灰白小品、水池火盆生成与弹簧阻尼收敛均成立; rc!=0 => 灰阶纪律或阻尼稳态破坏

**Status:** resolved
