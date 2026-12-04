pub mod balls;
pub mod math;
pub mod mesh;
pub mod planner;
pub mod shaders;
pub mod tower;

#[cfg(test)]
mod tests;

use core::cell::UnsafeCell;
use math::Vec3;
use tower::{MonumentWorld, MECH_COUNT, ORB_COUNT};

/// 336-byte #[repr(C)] decoupled uniform packet read directly from WASM linear memory (84 x f32).
/// 100% ABI-compatible across v7..v10:
/// - `vp` rows 0/1 feed `POST_FRAG_GLSL` Gooch/Vergne curvature basis `(cam_right, cam_up)`.
/// - `vdir` feeds `ARCH_FRAG_GLSL` & `POST_FRAG_GLSL` 4-phase Bofill/sky blending.
/// - `orb_phys_spheres` (never depth-lifted) + `orb_ghosts` (4.1R radius) + `orb_colors` feed C¹ AO/Bounce,
///   while `orb_depth_lift` feeds ONLY `ORB_VERT_GLSL`.
#[repr(C)]
#[derive(Clone, Copy)]
pub struct FramePacket {
    pub vp: [f32; 16],                   // 0..16   Rolled Orthographic VP (half_h = 8.20)
    pub vdir: [f32; 4],                  // 16..20  (vx, vy, vz, active_view_mask)
    pub mech_p: [f32; 4],                // 20..24  M0..M3 C² smootherstep progress p0..p3
    pub orb_phys_spheres: [[f32; 4]; 3], // 24..36  Physical orb centers (NEVER depth-lifted!) + r
    pub orb_ghosts: [[f32; 4]; 3],       // 36..48  Cross-seam C¹ AO/Bounce ghost centers + r_ghost
    pub orb_depth_lift: [f32; 4],        // 48..52  (lift_0, lift_1, lift_2, align_w) for ORB_VERT
    pub orb_quats: [[f32; 4]; 3],        // 52..64  SO(3) non-slip rolling quaternions
    pub orb_colors: [[f32; 4]; 3],       // 64..76  Macaron ceramic glaze RGB + group_id
    pub meta: [f32; 4],                  // 76..80  (time, target_view, last_plaque, rider_count)
    pub post_cfg: [f32; 4],              // 80..84  (ink_strength=0.58, ssaa_scale, seam_crossings, braid_swaps)
}

const _: () = assert!(core::mem::size_of::<FramePacket>() == 336);

impl FramePacket {
    const ZERO: Self = Self {
        vp: [0.0; 16],
        vdir: [0.0; 4],
        mech_p: [0.0; 4],
        orb_phys_spheres: [[0.0; 4]; 3],
        orb_ghosts: [[0.0; 4]; 3],
        orb_depth_lift: [0.0; 4],
        orb_quats: [[0.0, 0.0, 0.0, 1.0]; 3],
        orb_colors: [[0.0; 4]; 3],
        meta: [0.0; 4],
        post_cfg: [0.58, 1.5, 0.0, 0.0],
    };
}

struct RuntimeCell(UnsafeCell<Option<RuntimeState>>);
unsafe impl Sync for RuntimeCell {}

struct RuntimeState {
    world: MonumentWorld,
    packet: FramePacket,
    aspect: f32,
    orb_hits: [u8; ORB_COUNT],
    orb_cracks: [[Vec3; 3]; ORB_COUNT],
    orb_hitstop: f32,
}

static RUNTIME: RuntimeCell = RuntimeCell(UnsafeCell::new(None));

fn with_runtime<R>(f: impl FnOnce(&mut RuntimeState) -> R) -> R {
    // Safety: Single-threaded WASM32 / WASI ABI entry points.
    unsafe {
        let slot = &mut *RUNTIME.0.get();
        let rt = slot.get_or_insert_with(|| {
            let mut rt = RuntimeState {
                world: MonumentWorld::build(),
                packet: FramePacket::ZERO,
                aspect: 16.0 / 9.0,
                orb_hits: [0; ORB_COUNT],
                orb_cracks: [[Vec3::new(0.0, 1.0, 0.0); 3]; ORB_COUNT],
                orb_hitstop: 0.0,
            };
            rt.sync_packet();
            rt
        });
        f(rt)
    }
}

impl RuntimeState {
    fn sync_packet(&mut self) {
        let vp = self.world.cam.vp(self.aspect);
        let vd = self.world.cam.view_dir();
        let avm = self.world.cam.active_view_mask(&self.world.views);

        self.packet.vp = vp.m;
        self.packet.vdir = [vd.x, vd.y, vd.z, f32::from(avm)];
        for mi in 0..MECH_COUNT {
            self.packet.mech_p[mi] = self.world.mechs[mi].progress;
        }

        let mut riders = 0.0_f32;
        let mut max_align = 0.0_f32;
        let gids = [0.60_f32, 0.75, 0.90];
        for oi in 0..ORB_COUNT {
            let o = &self.world.orbs[oi];
            let shattered = self.orb_hits[oi] >= 3;
            let (lift, ghost, align_w) = self.world.compute_lift_and_ghost_for_point(o.pos, vd);
            max_align = max_align.max(align_w);

            self.packet.orb_phys_spheres[oi] = [
                o.pos.x,
                o.pos.y,
                o.pos.z,
                if shattered { 0.0 } else { o.radius },
            ];
            self.packet.orb_ghosts[oi] = if shattered { [0.0; 4] } else { ghost };
            self.packet.orb_depth_lift[oi] = lift;
            self.packet.orb_quats[oi] = o.rot.to_array();
            self.packet.orb_colors[oi] = [o.color[0], o.color[1], o.color[2], gids[oi]];
            if o.riding.is_some() && !shattered {
                riders += 1.0;
            }
        }
        self.packet.orb_depth_lift[3] = max_align;
        self.packet.meta = [
            self.world.time,
            self.world.cam.target_view as f32,
            self.world.last_tapped_plaque as f32,
            riders,
        ];
        self.packet.post_cfg = [
            0.58,
            self.world.ssaa_scale,
            self.world.seam_crossings as f32,
            self.world.braid_swaps as f32,
        ];
    }
}

fn shader_source_by_id(id: u32) -> &'static [u8] {
    match id {
        0 => shaders::ARCH_VERT_GLSL.as_bytes(),
        1 => shaders::ARCH_FRAG_GLSL.as_bytes(),
        2 => shaders::ORB_VERT_GLSL.as_bytes(),
        3 => shaders::ORB_FRAG_GLSL.as_bytes(),
        4 => shaders::POST_VERT_GLSL.as_bytes(),
        5 => shaders::POST_FRAG_GLSL.as_bytes(),
        _ => shaders::FXAA_FRAG_GLSL.as_bytes(),
    }
}

// === FLAT ZERO-GLUE C-ABI EXPORTS (WASM32 + WASI COMPATIBLE) ===

#[no_mangle]
pub extern "C" fn world_init(aspect: f32) {
    with_runtime(|rt| {
        rt.world = MonumentWorld::build();
        rt.aspect = aspect.max(0.25);
        rt.orb_hits = [0; ORB_COUNT];
        rt.orb_cracks = [[Vec3::new(0.0, 1.0, 0.0); 3]; ORB_COUNT];
        rt.orb_hitstop = 0.0;
        rt.sync_packet();
    });
}

#[no_mangle]
pub extern "C" fn world_set_aspect(aspect: f32) {
    with_runtime(|rt| {
        rt.aspect = aspect.max(0.25);
        rt.sync_packet();
    });
}

#[no_mangle]
pub extern "C" fn world_set_ssaa_scale(scale: f32) {
    with_runtime(|rt| {
        rt.world.ssaa_scale = scale.clamp(1.0, 2.5);
        rt.sync_packet();
    });
}

#[no_mangle]
pub extern "C" fn world_step(dt: f32) {
    with_runtime(|rt| {
        let eff_dt = if rt.orb_hitstop > 0.0 {
            rt.orb_hitstop = (rt.orb_hitstop - dt.max(0.0)).max(0.0);
            dt * 0.10
        } else {
            dt
        };
        rt.world.step(eff_dt);
        rt.sync_packet();
    });
}

#[no_mangle]
pub extern "C" fn world_set_view(view_idx: u32) {
    with_runtime(|rt| {
        rt.world.switch_view(view_idx as usize);
        rt.sync_packet();
    });
}

#[no_mangle]
pub extern "C" fn world_drag_orbit(d_az: f32, d_el: f32) {
    with_runtime(|rt| {
        rt.world.cam.drag_orbit(d_az, d_el);
        rt.sync_packet();
    });
}

#[no_mangle]
pub extern "C" fn world_toggle_mech(mech_idx: u32) {
    with_runtime(|rt| {
        rt.world.toggle_mech(mech_idx as usize);
        rt.sync_packet();
    });
}

#[no_mangle]
pub extern "C" fn world_tap_ndc(ndc_x: f32, ndc_y: f32, aspect: f32) -> i32 {
    with_runtime(|rt| {
        rt.aspect = aspect.max(0.25);
        let res = rt.world.tap_ndc(ndc_x, ndc_y, rt.aspect);
        rt.sync_packet();
        res
    })
}

/// Hit-test active ceramic orbs in NDC (roll-aware via `Mat4::extract_screen_basis`):
/// - `300 + oi` on crack (hits 1..2)
/// - `400 + oi` on shatter (hit 3)
/// - `-1` if no unshattered orb was hit
#[no_mangle]
pub extern "C" fn world_bonk_ndc(ndc_x: f32, ndc_y: f32, aspect: f32) -> i32 {
    with_runtime(|rt| {
        let aspect = aspect.max(0.25);
        rt.aspect = aspect;
        let vp = rt.world.cam.vp(aspect);
        let vd = rt.world.cam.view_dir();
        let (cam_right, cam_up) = vp.extract_screen_basis();

        let mut best: Option<(usize, f32, f32, f32)> = None;
        for oi in 0..ORB_COUNT {
            if rt.orb_hits[oi] >= 3 {
                continue;
            }
            let o = &rt.world.orbs[oi];
            let (lift, _, _) = rt.world.compute_lift_and_ghost_for_point(o.pos, vd);
            let center = o.pos.add(vd.scale(lift));
            let c_ndc = vp.project_ndc(center);
            let u_ndc = vp.project_ndc(center.add(cam_up.scale(o.radius)));
            let r_ndc_y = (u_ndc.y - c_ndc.y).abs().max(0.02);

            let dx_rel = ((ndc_x - c_ndc.x) * aspect) / r_ndc_y;
            let dy_rel = (ndc_y - c_ndc.y) / r_ndc_y;
            let d2 = dx_rel * dx_rel + dy_rel * dy_rel;
            if d2 <= 1.55 * 1.55 {
                let closer = best.is_none_or(|(_, bd2, _, _)| d2 < bd2);
                if closer {
                    best = Some((oi, d2, dx_rel, dy_rel));
                }
            }
        }

        let Some((oi, _, dx_rel, dy_rel)) = best else {
            return -1;
        };

        let clamp_len = (dx_rel * dx_rel + dy_rel * dy_rel).sqrt().max(1e-4);
        let (rx, ry) = if clamp_len > 0.96 {
            (dx_rel / clamp_len * 0.96, dy_rel / clamp_len * 0.96)
        } else {
            (dx_rel, dy_rel)
        };
        let rz = (1.0 - rx * rx - ry * ry).max(0.04).sqrt();
        let n_world = cam_right
            .scale(rx)
            .add(cam_up.scale(ry))
            .add(vd.scale(rz))
            .normalize();
        let n_local = rt.world.orbs[oi].rot.conjugate().rotate_vec3(n_world).normalize();

        let hit_idx = (rt.orb_hits[oi] as usize).min(2);
        rt.orb_cracks[oi][hit_idx] = n_local;
        rt.orb_hits[oi] = rt.orb_hits[oi].saturating_add(1);
        rt.orb_hitstop = 0.085;
        rt.sync_packet();

        if rt.orb_hits[oi] >= 3 {
            400 + (oi as i32)
        } else {
            300 + (oi as i32)
        }
    })
}

#[no_mangle]
pub extern "C" fn world_orb_hit_count(oi: u32) -> u32 {
    with_runtime(|rt| {
        let idx = oi as usize;
        if idx < ORB_COUNT {
            u32::from(rt.orb_hits[idx])
        } else {
            0
        }
    })
}

#[no_mangle]
pub extern "C" fn world_orb_hit_local(oi: u32, hit_idx: u32, axis: u32) -> f32 {
    with_runtime(|rt| {
        let o_idx = oi as usize;
        let h_idx = hit_idx as usize;
        if o_idx >= ORB_COUNT || h_idx >= 3 {
            return 0.0;
        }
        let v = rt.orb_cracks[o_idx][h_idx];
        match axis {
            0 => v.x,
            1 => v.y,
            _ => v.z,
        }
    })
}

#[no_mangle]
pub extern "C" fn world_reset_orbs() {
    with_runtime(|rt| {
        rt.orb_hits = [0; ORB_COUNT];
        rt.orb_cracks = [[Vec3::new(0.0, 1.0, 0.0); 3]; ORB_COUNT];
        rt.orb_hitstop = 0.0;
        rt.sync_packet();
    });
}

#[no_mangle]
pub extern "C" fn world_vbo_ptr() -> *const f32 {
    with_runtime(|rt| rt.world.vbo.as_ptr())
}

#[no_mangle]
pub extern "C" fn world_vbo_f32_len() -> usize {
    with_runtime(|rt| rt.world.vbo.len())
}

#[no_mangle]
pub extern "C" fn world_frame_packet_ptr() -> *const FramePacket {
    with_runtime(|rt| &rt.packet as *const FramePacket)
}

#[no_mangle]
pub extern "C" fn world_shader_ptr(id: u32) -> *const u8 {
    shader_source_by_id(id).as_ptr()
}

#[no_mangle]
pub extern "C" fn world_shader_len(id: u32) -> usize {
    shader_source_by_id(id).len()
}
