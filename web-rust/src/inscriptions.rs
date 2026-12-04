//! Carved monochrome wall inscriptions across Shots (`© 2026 ArchivalEra · AGPL-3.0`,
//! `© PlumHelper`, `Source`), mesh generation, screen-quad projection, and pointer hit-testing.

use crate::math::{Mat4, Vec2, Vec3};
pub use crate::tower::{PlaqueSpec, PLAQUE_COUNT};

/// Vertex stride (`9 f32`s): `[px, py, pz, nx, ny, nz, u, v, id]`.
pub const PLAQUE_VERTEX_STRIDE: usize = 9;

fn plaque_corners(p: &PlaqueSpec) -> [Vec3; 4] {
    let hu = p.u_axis.scale(p.width * 0.5);
    let hv = p.v_axis.scale(p.height * 0.5);
    [
        p.center.minus(hu).minus(hv), // BL
        p.center.plus(hu).minus(hv), // BR
        p.center.plus(hu).plus(hv), // TR
        p.center.minus(hu).plus(hv), // TL
    ]
}

/// Builds a 2-triangle quad per plaque (`PLAQUE_COUNT * 6 * 9` floats).
pub fn build_plaque_verts(plaques: &[PlaqueSpec; PLAQUE_COUNT]) -> Vec<f32> {
    let mut out = Vec::with_capacity(PLAQUE_COUNT * 6 * PLAQUE_VERTEX_STRIDE);
    for p in plaques {
        let [bl, br, tr, tl] = plaque_corners(p);
        let id = f32::from(p.id);
        let push = |out: &mut Vec<f32>, pos: Vec3, u: f32, v: f32| {
            out.extend_from_slice(&[
                pos.x, pos.y, pos.z, p.normal.x, p.normal.y, p.normal.z, u, v, id,
            ]);
        };
        push(&mut out, bl, 0.0, 1.0);
        push(&mut out, br, 1.0, 1.0);
        push(&mut out, tr, 1.0, 0.0);
        push(&mut out, bl, 0.0, 1.0);
        push(&mut out, tr, 1.0, 0.0);
        push(&mut out, tl, 0.0, 0.0);
    }
    out
}

/// Projects plaques belonging to `active_shot` to CSS pixel boxes `[min_x, min_y, max_x, max_y, facing, id]`.
pub fn project_plaques(
    plaques: &[PlaqueSpec; PLAQUE_COUNT],
    active_shot: usize,
    vp: &Mat4,
    view_dir: Vec3,
    view_w: f32,
    view_h: f32,
) -> [f32; PLAQUE_COUNT * 6] {
    let mut out = [0.0f32; PLAQUE_COUNT * 6];
    for (idx, p) in plaques.iter().enumerate() {
        let on_shot = usize::from(p.shot_idx) == active_shot;
        let facing = if on_shot { p.normal.dot(view_dir) } else { 0.0 };
        let mut min_x = f32::INFINITY;
        let mut min_y = f32::INFINITY;
        let mut max_x = f32::NEG_INFINITY;
        let mut max_y = f32::NEG_INFINITY;
        for c in plaque_corners(p) {
            let ndc = vp.transform_ndc(c);
            let sx = (ndc.x * 0.5 + 0.5) * view_w;
            let sy = (0.5 - ndc.y * 0.5) * view_h;
            min_x = min_x.min(sx);
            min_y = min_y.min(sy);
            max_x = max_x.max(sx);
            max_y = max_y.max(sy);
        }
        let base = idx * 6;
        out[base] = min_x;
        out[base + 1] = min_y;
        out[base + 2] = max_x;
        out[base + 3] = max_y;
        out[base + 4] = if on_shot && facing > 0.12 { facing } else { 0.0 };
        out[base + 5] = f32::from(p.id);
    }
    out
}

/// Hit-tests a CSS pixel pointer `(sx, sy)` against currently visible front-facing plaques.
pub fn hit_test_plaque(
    screen_buf: &[f32; PLAQUE_COUNT * 6],
    pt: Vec2,
    pad_px: f32,
) -> Option<usize> {
    let mut best: Option<(usize, f32)> = None;
    for idx in 0..PLAQUE_COUNT {
        let b = idx * 6;
        let facing = screen_buf[b + 4];
        if facing <= 0.12 {
            continue;
        }
        let min_x = screen_buf[b] - pad_px;
        let min_y = screen_buf[b + 1] - pad_px;
        let max_x = screen_buf[b + 2] + pad_px;
        let max_y = screen_buf[b + 3] + pad_px;
        if pt.x >= min_x && pt.x <= max_x && pt.y >= min_y && pt.y <= max_y {
            let cx = 0.5 * (screen_buf[b] + screen_buf[b + 2]);
            let cy = 0.5 * (screen_buf[b + 1] + screen_buf[b + 3]);
            let d = pt.dist(Vec2::new(cx, cy));
            if best.is_none_or(|(_, bd)| d < bd) {
                best = Some((idx, d));
            }
        }
    }
    best.map(|(i, _)| i)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::math::build_ortho_view_proj;
    use crate::tower::DirectorWorld;

    #[test]
    fn projected_plaques_hit_test_cleanly_on_their_host_shots() {
        let world = DirectorWorld::build();
        let verts = build_plaque_verts(&world.plaques);
        assert_eq!(verts.len(), PLAQUE_COUNT * 6 * PLAQUE_VERTEX_STRIDE);

        for p in &world.plaques {
            let shot = &world.shots[usize::from(p.shot_idx)];
            let (vp, _) = build_ortho_view_proj(shot.camera, 1.5);
            let sbuf = project_plaques(
                &world.plaques,
                usize::from(p.shot_idx),
                &vp,
                shot.view_dir(),
                1200.0,
                800.0,
            );
            let b = usize::from(p.id) * 6;
            assert!(
                sbuf[b + 4] > 0.15,
                "plaque {} should face camera on shot {}",
                p.id,
                p.shot_idx
            );
            let cx = 0.5 * (sbuf[b] + sbuf[b + 2]);
            let cy = 0.5 * (sbuf[b + 1] + sbuf[b + 3]);
            assert_eq!(
                hit_test_plaque(&sbuf, Vec2::new(cx, cy), 4.0),
                Some(usize::from(p.id))
            );
        }
    }
}
