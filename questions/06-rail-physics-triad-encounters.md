# 06: 轨道约束物理——刚体石质重量感、绝不偏离路线与偶遇冒同色爱心

**背景**：已在 [`balls.rs`](../web-rust/src/balls.rs) 删除旧版无约束弹簧轨迹并重写刚体石质 1D 轨道流形 $P(s)$ 状态机：三颗球始终维持 `scale_lock = 1.0` 刚体球形（零压扁或橡胶形变），沿高塔 36 节点廊道/阶梯/旋转桥运动，具备斜坡重力加减速、上下台阶抛物线短落与低弹性恢复系数（`0.22`）稳落、真 3D 四元数滚转、视角门控 `OpticalSeam` 通行、多楼层独立漫游，以及相遇减速小跳并各自冒出同色 3D 爱心粒子（冷却 `10s`）。

**Settling:** `python3 -c "import subprocess,sys;r1=subprocess.run(['cargo','test','--manifest-path','web-rust/Cargo.toml','rigid_stone_orbs']);r2=subprocess.run(['cargo','test','--manifest-path','web-rust/Cargo.toml','encounter_emits']);sys.exit(0 if r1.returncode==0 and r2.returncode==0 else 1)"` -- rc=0 => 刚体石球轨道无形变无NaN与偶遇同色爱心单测全过; rc!=0 => 轨道物理或偶遇逻辑回归

**Status:** resolved
