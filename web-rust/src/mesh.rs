use crate::math::{smoothstep, Vec3, HALF_PI};
use std::f32::consts::{FRAC_PI_4, PI, TAU};

/// 12-float aligned static VBO vertex layout (48 bytes = 3 x vec4):
/// loc 0: a_pos (vec3) = [x, y, z]
/// loc 1: a_nrm (vec3) = [nx, ny, nz]
/// loc 2: a_mat (vec4) = [luma, kind, mech_id (-1 static, 0..3 hero mechs), baked_ao]
/// loc 3: a_uv  (vec2) = [uv_x, uv_y] (isolated Plaque SDF [-1,1]^2 / waterfall / mist tip)
pub const VERTEX_STRIDE_F32: usize = 12;

pub const KIND_STONE: f32 = 0.0;
pub const KIND_ORNAMENT: f32 = 1.0;
pub const KIND_PLAQUE_0: f32 = 2.0;
pub const KIND_PLAQUE_1: f32 = 2.1;
pub const KIND_PLAQUE_2: f32 = 2.2;
pub const KIND_WATER: f32 = 3.0;
pub const KIND_WATERFALL: f32 = 6.0;
pub const KIND_BRONZE: f32 = 7.0;

/// Meschers primitive-level seam-zone AO clearing radius (zero Gouraud Mach bands).
pub const SEAM_AO_CLEAR_RADIUS: f32 = 1.40;

#[derive(Clone, Copy, Debug)]
pub struct SolidBox {
    pub min: Vec3,
    pub max: Vec3,
    pub luma: f32,
    pub mech_id: i8,
}

impl SolidBox {
    pub const fn new(min: Vec3, max: Vec3, luma: f32, mech_id: i8) -> Self {
        Self { min, max, luma, mech_id }
    }

    pub fn volume(&self) -> f32 {
        let d = self.max.sub(self.min).max(Vec3::ZERO);
        d.x * d.y * d.z
    }

    pub fn min_dim(&self) -> f32 {
        let d = self.max.sub(self.min);
        d.x.min(d.y).min(d.z)
    }

    pub fn touches(&self, other_min: Vec3, other_max: Vec3, tol: f32) -> bool {
        self.min.x <= other_max.x + tol
            && other_min.x <= self.max.x + tol
            && self.min.y <= other_max.y + tol
            && other_min.y <= self.max.y + tol
            && self.min.z <= other_max.z + tol
            && other_min.z <= self.max.z + tol
    }

    pub fn signed_dist(&self, p: Vec3) -> f32 {
        let q = Vec3::new(
            (self.min.x - p.x).max(0.0).max(p.x - self.max.x),
            (self.min.y - p.y).max(0.0).max(p.y - self.max.y),
            (self.min.z - p.z).max(0.0).max(p.z - self.max.z),
        );
        let out = q.len();
        if out > 0.0 {
            out
        } else {
            let dx = (p.x - self.min.x).min(self.max.x - p.x);
            let dy = (p.y - self.min.y).min(self.max.y - p.y);
            let dz = (p.z - self.min.z).min(self.max.z - p.z);
            -dx.min(dy).min(dz)
        }
    }

    pub fn ray_hit(&self, ro: Vec3, rd: Vec3) -> Option<f32> {
        ray_aabb_hit(ro, rd, self.min, self.max)
    }
}

/// Exact Y-axis oriented bounding box (Hero Mech 0 TurntableY, centered at (0, 0.15, 0) for T=0.70).
#[derive(Clone, Copy, Debug)]
pub struct SolidObbY {
    pub center: Vec3,
    pub half: Vec3,
    pub yaw: f32,
}

impl SolidObbY {
    pub fn signed_dist(&self, p: Vec3) -> f32 {
        let rel = p.sub(self.center);
        let (s, c) = self.yaw.sin_cos();
        let lx = c * rel.x - s * rel.z;
        let lz = s * rel.x + c * rel.z;
        let dx = (lx.abs() - self.half.x).max(0.0);
        let dy = (rel.y.abs() - self.half.y).max(0.0);
        let dz = (lz.abs() - self.half.z).max(0.0);
        if dx == 0.0 && dy == 0.0 && dz == 0.0 {
            -(self.half.x - lx.abs())
                .min(self.half.y - rel.y.abs())
                .min(self.half.z - lz.abs())
        } else {
            (dx * dx + dy * dy + dz * dz).sqrt()
        }
    }

    pub fn ray_hit(&self, ro: Vec3, rd: Vec3) -> Option<f32> {
        let rel = ro.sub(self.center);
        let (s, c) = self.yaw.sin_cos();
        let lro = Vec3::new(c * rel.x - s * rel.z, rel.y, s * rel.x + c * rel.z);
        let lrd = Vec3::new(c * rd.x - s * rd.z, rd.y, s * rd.x + c * rd.z);
        ray_aabb_hit(lro, lrd, self.half.neg(), self.half)
    }

    pub fn bounding_box(&self) -> (Vec3, Vec3) {
        let (s, c) = self.yaw.sin_cos();
        let ex = c.abs() * self.half.x + s.abs() * self.half.z;
        let ez = s.abs() * self.half.x + c.abs() * self.half.z;
        let h = Vec3::new(ex, self.half.y, ez);
        (self.center.sub(h), self.center.add(h))
    }
}

/// Monolithic smooth stone ramp (zero step sawtooth triangles, thick = 0.55 u).
#[derive(Clone, Copy, Debug)]
pub struct SolidRamp {
    pub p0: Vec3,
    pub p1: Vec3,
    pub hw: f32,
    pub thick: f32,
    pub luma: f32,
    pub mech_id: i8,
    pub dir: Vec3,
    pub side: Vec3,
    pub up_nrm: Vec3,
    pub length: f32,
}

impl SolidRamp {
    pub fn new(p0: Vec3, p1: Vec3, hw: f32, thick: f32, luma: f32, mech_id: i8) -> Self {
        let d = p1.sub(p0);
        let length = d.len().max(1e-5);
        let dir = d.scale(1.0 / length);
        let h = Vec3::new(d.x, 0.0, d.z).normalize();
        let side = Vec3::Y.cross(h).normalize();
        let mut up_nrm = side.cross(dir).normalize();
        if up_nrm.y < 0.0 {
            up_nrm = up_nrm.neg();
        }
        Self { p0, p1, hw, thick, luma, mech_id, dir, side, up_nrm, length }
    }

    pub fn volume(&self) -> f32 {
        self.length * (2.0 * self.hw) * self.thick
    }

    pub fn min_dim(&self) -> f32 {
        self.length.min(2.0 * self.hw).min(self.thick)
    }

    pub fn bounding_box(&self) -> (Vec3, Vec3) {
        let mut bmin = Vec3::new(1e9, 1e9, 1e9);
        let mut bmax = Vec3::new(-1e9, -1e9, -1e9);
        for base in [self.p0, self.p1] {
            for s in [-self.hw, self.hw] {
                for t in [0.0, -self.thick] {
                    let pt = base.add(self.side.scale(s)).add(self.up_nrm.scale(t));
                    bmin = bmin.min(pt);
                    bmax = bmax.max(pt);
                }
            }
        }
        (bmin, bmax)
    }

    pub fn signed_dist(&self, p: Vec3) -> f32 {
        let rel = p.sub(self.p0);
        let u = rel.dot(self.dir);
        let v = rel.dot(self.up_nrm);
        let w = rel.dot(self.side);
        let du = (-u).max(0.0).max(u - self.length);
        let dv = (-self.thick - v).max(0.0).max(v);
        let dw = (w.abs() - self.hw).max(0.0);
        if du == 0.0 && dv == 0.0 && dw == 0.0 {
            -u.min(self.length - u)
                .min(v + self.thick)
                .min(-v)
                .min(self.hw - w.abs())
        } else {
            (du * du + dv * dv + dw * dw).sqrt()
        }
    }

    pub fn ray_hit(&self, ro: Vec3, rd: Vec3) -> Option<f32> {
        let rel = ro.sub(self.p0);
        let lro = Vec3::new(rel.dot(self.dir), rel.dot(self.up_nrm), rel.dot(self.side));
        let lrd = Vec3::new(rd.dot(self.dir), rd.dot(self.up_nrm), rd.dot(self.side));
        ray_aabb_hit(
            lro,
            lrd,
            Vec3::new(0.0, -self.thick, -self.hw),
            Vec3::new(self.length, 0.0, self.hw),
        )
    }
}

/// Verified v10 sculptural bounding box descriptor (used for Suite 2 & Suite 6 occlusion audits).
#[derive(Clone, Copy, Debug)]
pub struct OrnBoxSpec {
    pub name: &'static str,
    pub min: Vec3,
    pub max: Vec3,
}

/// Verified v10 skybridge arch cutout descriptor (`axis_is_z`: true => opening along X, false => along Z).
#[derive(Clone, Copy, Debug)]
pub struct OrnArchSpec {
    pub name: &'static str,
    pub min: Vec3,
    pub max: Vec3,
    pub axis_is_z: bool,
    pub arch_center: f32,
    pub y0: f32,
    pub radius: f32,
}

impl OrnArchSpec {
    pub fn ray_hit(&self, ro: Vec3, rd: Vec3) -> bool {
        if ray_aabb_hit(ro, rd, self.min, self.max).is_none() {
            return false;
        }
        let eps = 1e-4_f32;
        let mut tn = -1e9_f32;
        let mut tx = 1e9_f32;
        for (o, d, lo, hi) in [
            (ro.x, rd.x, self.min.x, self.max.x),
            (ro.y, rd.y, self.min.y, self.max.y),
            (ro.z, rd.z, self.min.z, self.max.z),
        ] {
            if d.abs() >= 1e-9 {
                let mut t1 = (lo - o) / d;
                let mut t2 = (hi - o) / d;
                if t1 > t2 {
                    core::mem::swap(&mut t1, &mut t2);
                }
                tn = tn.max(t1);
                tx = tx.min(t2);
            }
        }
        let t_start = tn.max(eps);
        for k in 0..=16 {
            let t = t_start + (tx - t_start) * (k as f32 / 16.0);
            let p = ro.add(rd.scale(t));
            let c_coord = if self.axis_is_z { p.x } else { p.z };
            let dc = c_coord - self.arch_center;
            let dy = p.y - self.y0;
            let in_hole = dc.abs() < self.radius && (dy <= 0.0 || dc * dc + dy * dy < self.radius * self.radius);
            if !in_hole {
                return true;
            }
        }
        false
    }
}

/// All 12 verified v10 sculptural/water bounding boxes (`occ_vis100 == 0`, `min_mrd >= 0.46 u`).
pub const V10_ORN_BOXES: [OrnBoxSpec; 12] = [
    OrnBoxSpec { name: "NE Campanile",     min: Vec3::new( 2.40, -0.20, -4.74), max: Vec3::new( 3.94, 5.98, -3.50) },
    OrnBoxSpec { name: "NE Pendant",       min: Vec3::new( 2.48, -2.28, -4.66), max: Vec3::new( 3.62,-0.20, -3.50) },
    OrnBoxSpec { name: "NW Escher Turret", min: Vec3::new(-2.88, -2.68, -5.11), max: Vec3::new(-1.96, 4.28, -4.19) },
    OrnBoxSpec { name: "NW Pier",          min: Vec3::new(-3.50, -0.20, -4.40), max: Vec3::new(-2.40, 0.48, -3.50) },
    OrnBoxSpec { name: "SW Moon Lantern",  min: Vec3::new(-3.44, -3.22,  2.56), max: Vec3::new(-2.56,-0.20,  3.44) },
    OrnBoxSpec { name: "East Bowls",       min: Vec3::new( 3.50, -0.06, -3.66), max: Vec3::new( 4.30, 1.55, -2.34) },
    OrnBoxSpec { name: "East Waterfall",   min: Vec3::new( 4.06, -2.58, -3.22), max: Vec3::new( 4.66, 1.47, -2.78) },
    OrnBoxSpec { name: "North Aqueduct",   min: Vec3::new(-2.50, -1.34, -4.40), max: Vec3::new( 2.48, 0.49, -3.50) },
    OrnBoxSpec { name: "NW Waterfall",     min: Vec3::new(-1.86, -2.38, -4.75), max: Vec3::new(-1.26, 0.43, -4.20) },
    OrnBoxSpec { name: "Chalice SW",       min: Vec3::new(-2.52, -0.72,  0.58), max: Vec3::new(-1.58, 0.62,  1.52) },
    OrnBoxSpec { name: "Chalice NW",       min: Vec3::new(-2.52, -0.72, -2.47), max: Vec3::new(-1.58, 0.62, -1.53) },
    OrnBoxSpec { name: "Arch Up_NW",       min: Vec3::new(-3.35,  1.28, -3.50), max: Vec3::new(-1.85, 1.80, -2.50) },
];

/// All 3 verified v10 arch-cutout skybridge brackets (`occ_vis100 == 0`).
pub const V10_ORN_ARCHES: [OrnArchSpec; 3] = [
    OrnArchSpec { name: "Arch W_N",  min: Vec3::new(-3.50, 1.32, -1.95), max: Vec3::new(-2.50, 1.80, -0.65), axis_is_z: false, arch_center: -1.30, y0: 1.32, radius: 0.46 },
    OrnArchSpec { name: "Arch W_SW", min: Vec3::new(-3.50, 1.28,  0.65), max: Vec3::new(-2.50, 1.80,  2.35), axis_is_z: false, arch_center:  1.50, y0: 1.28, radius: 0.48 },
    OrnArchSpec { name: "Arch Up_N", min: Vec3::new(-0.50, 1.48, -2.50), max: Vec3::new( 0.50, 1.80, -1.50), axis_is_z: false, arch_center: -2.00, y0: 1.48, radius: 0.46 },
];

pub fn aabb_dist_to_point(bmin: Vec3, bmax: Vec3, p: Vec3) -> f32 {
    let q = Vec3::new(
        (bmin.x - p.x).max(0.0).max(p.x - bmax.x),
        (bmin.y - p.y).max(0.0).max(p.y - bmax.y),
        (bmin.z - p.z).max(0.0).max(p.z - bmax.z),
    );
    q.len()
}

/// Primitive-level Meschers seam-zone AO policy:
/// If ANY point of the primitive AABB is within 1.40 u of ANY optical seam endpoint,
/// the ENTIRE primitive locks `baked_ao = 1.0`.
pub fn seam_zone_ao(bmin: Vec3, bmax: Vec3, seam_pts: &[Vec3], default_ao: f32) -> f32 {
    for &sp in seam_pts {
        if aabb_dist_to_point(bmin, bmax, sp) < SEAM_AO_CLEAR_RADIUS {
            return 1.0;
        }
    }
    default_ao
}

pub fn ray_aabb_hit(ro: Vec3, rd: Vec3, bmin: Vec3, bmax: Vec3) -> Option<f32> {
    let eps = 1e-4_f32;
    let mut tmin = -1e9_f32;
    let mut tmax = 1e9_f32;
    for (o, d, lo, hi) in [
        (ro.x, rd.x, bmin.x, bmax.x),
        (ro.y, rd.y, bmin.y, bmax.y),
        (ro.z, rd.z, bmin.z, bmax.z),
    ] {
        if d.abs() < 1e-9 {
            if o < lo + eps || o > hi - eps {
                return None;
            }
        } else {
            let mut t1 = (lo - o) / d;
            let mut t2 = (hi - o) / d;
            if t1 > t2 {
                core::mem::swap(&mut t1, &mut t2);
            }
            tmin = tmin.max(t1);
            tmax = tmax.min(t2);
            if tmin > tmax {
                return None;
            }
        }
    }
    if tmax > eps && tmin < 1e8 {
        let t = tmin.max(eps);
        if tmax > t + eps {
            return Some(t);
        }
    }
    None
}

/// Exact zero-penetration, zero-gap ball center, smooth surface normal & signed slope on a ramp.
pub fn sample_ramp_envelope_full(
    pa: Vec3,
    pb: Vec3,
    edge_len: f32,
    s: f32,
    inset: f32,
    r: f32,
) -> (Vec3, Vec3, f32) {
    let d = pb.sub(pa);
    if d.y.abs() < 1e-5 {
        let t = (s / edge_len.max(1e-5)).clamp(0.0, 1.0);
        return (pa.lerp(pb, t).add(Vec3::Y.scale(r)), Vec3::Y, 0.0);
    }
    let flipped = d.y < 0.0;
    let (p_lo, p_hi, u_param) = if flipped {
        (pb, pa, (1.0 - s / edge_len.max(1e-5)).clamp(0.0, 1.0))
    } else {
        (pa, pb, (s / edge_len.max(1e-5)).clamp(0.0, 1.0))
    };
    let dh = p_hi.sub(p_lo);
    let rise = dh.y;
    let horiz = Vec3::new(dh.x, 0.0, dh.z);
    let total_run = horiz.len().max(1e-5);
    let hdir = horiz.scale(1.0 / total_run);
    let theta = rise.atan2((total_run - inset).max(1e-4));
    let (sin_t, cos_t) = theta.sin_cos();
    let nrm = Vec3::Y.scale(cos_t).sub(hdir.scale(sin_t)).normalize();

    let c_lo = p_lo.add(Vec3::Y.scale(r));
    let c_top_tan = p_hi.add(nrm.scale(r));
    let len_seg1 = c_top_tan.sub(c_lo).len();
    let len_seg2 = r * theta;
    let dist = u_param * (len_seg1 + len_seg2);
    if dist <= len_seg1 {
        let f = dist / len_seg1.max(1e-6);
        let c = c_lo.lerp(c_top_tan, f);
        let up_loc = if dist < 0.04 {
            let blend = dist / 0.04;
            Vec3::Y.scale(1.0 - blend).add(nrm.scale(blend)).normalize()
        } else {
            nrm
        };
        (c, up_loc, if flipped { -sin_t } else { sin_t })
    } else {
        let f = (dist - len_seg1) / len_seg2.max(1e-6);
        let ang = theta * (1.0 - f);
        let (sa, ca) = ang.sin_cos();
        let up_loc = Vec3::Y.scale(ca).sub(hdir.scale(sa)).normalize();
        (p_hi.add(up_loc.scale(r)), up_loc, if flipped { -sa } else { sa })
    }
}

/// Exact C1-smooth analytical sphere contact AO mirroring `ARCH_FRAG_GLSL` (GLSL-safe edge0 < edge1).
pub fn sphere_contact_ao(pos: Vec3, nor: Vec3, sph_center: Vec3, sph_r: f32) -> f32 {
    if sph_r <= 0.01 {
        return 0.0;
    }
    let d = sph_center.sub(pos);
    let l2 = d.dot(d);
    if l2 > 9.0 * sph_r * sph_r || l2 < 1e-6 {
        return 0.0;
    }
    let l = l2.sqrt();
    let nd = nor.dot(d);
    if nd <= -sph_r * 0.25 {
        return 0.0;
    }
    let h = nd / l;
    let rl = (sph_r / l).min(0.999);
    let full_ao = h.max(0.0) * rl * rl;
    let horizon = smoothstep(-0.15, 0.35, h);
    let fade = 1.0 - smoothstep(1.35 * sph_r, 3.0 * sph_r, l);
    (full_ao * horizon * fade).clamp(0.0, 1.0)
}

/// Exact C1-smooth analytical sphere color bounce mirroring `ARCH_FRAG_GLSL`.
pub fn sphere_color_bounce(pos: Vec3, nor: Vec3, sph_center: Vec3, sph_r: f32) -> f32 {
    if sph_r <= 0.01 {
        return 0.0;
    }
    let d = sph_center.sub(pos);
    let l2 = d.dot(d);
    if l2 > 16.0 * sph_r * sph_r || l2 < 1e-6 {
        return 0.0;
    }
    let l = l2.sqrt();
    let h = (nor.dot(d) / l).max(0.0);
    let fade = 1.0 - smoothstep(sph_r, 4.0 * sph_r, l);
    0.12 * fade * (0.35 + 0.65 * h)
}

/// Exact CPU mirror of v10 `POST_FRAG_GLSL` Gooch/Vergne zero-depth signed screen curvature
/// + symmetric 4-neighbor outer silhouette operator.
///
/// `grid` stores `[nx*0.5+0.5, ny*0.5+0.5, nz*0.5+0.5, group_id]` in bottom-up row-major order.
/// Returns `(kappa, sil)`.
#[allow(clippy::too_many_arguments)]
pub fn eval_gooch_vergne_pixel(
    grid: &[[f32; 4]],
    w: usize,
    h: usize,
    x: usize,
    y: usize,
    cam_right: Vec3,
    cam_up: Vec3,
) -> (f32, f32) {
    let ng_c = grid[y * w + x];
    if ng_c[3] < 0.20 {
        return (0.0, 0.0);
    }
    let decode = |v: [f32; 4]| Vec3::new(v[0] * 2.0 - 1.0, v[1] * 2.0 - 1.0, v[2] * 2.0 - 1.0).normalize();
    let nc = decode(ng_c);
    let nb_r = grid[y * w + (x + 1).min(w - 1)];
    let nb_l = grid[y * w + x.saturating_sub(1)];
    let nb_u = grid[(y + 1).min(h - 1) * w + x];
    let nb_d = grid[y.saturating_sub(1) * w + x];

    let nr = if nb_r[3] >= 0.20 { decode(nb_r) } else { nc };
    let nl = if nb_l[3] >= 0.20 { decode(nb_l) } else { nc };
    let nu = if nb_u[3] >= 0.20 { decode(nb_u) } else { nc };
    let nd = if nb_d[3] >= 0.20 { decode(nb_d) } else { nc };

    let kappa = 0.5 * (nr.sub(nl).dot(cam_right) + nu.sub(nd).dot(cam_up));
    let g_diff = (ng_c[3] - nb_r[3])
        .abs()
        .max((ng_c[3] - nb_l[3]).abs())
        .max((ng_c[3] - nb_u[3]).abs())
        .max((ng_c[3] - nb_d[3]).abs());
    let sil = smoothstep(0.06, 0.12, g_diff);
    (kappa, sil)
}

pub struct MeshBuilder {
    pub data: Vec<f32>,
}

impl MeshBuilder {
    pub fn new() -> Self {
        Self { data: Vec::with_capacity(512 * 1024) }
    }

    #[allow(clippy::too_many_arguments)]
    pub fn push_vert(
        &mut self,
        p: Vec3,
        n: Vec3,
        luma: f32,
        kind: f32,
        mech_id: f32,
        baked_ao: f32,
        uv_x: f32,
        uv_y: f32,
    ) {
        self.data.extend_from_slice(&[
            p.x,
            p.y,
            p.z,
            n.x,
            n.y,
            n.z,
            luma.clamp(0.08, 0.97),
            kind,
            mech_id,
            baked_ao.clamp(0.50, 1.0),
            uv_x,
            uv_y,
        ]);
    }

    #[allow(clippy::too_many_arguments)]
    pub fn push_tri_smooth(
        &mut self,
        a: Vec3,
        b: Vec3,
        c: Vec3,
        na: Vec3,
        nb: Vec3,
        nc: Vec3,
        luma: f32,
        kind: f32,
        mech_id: f32,
        baked_ao: f32,
        uva: (f32, f32),
        uvb: (f32, f32),
        uvc: (f32, f32),
    ) {
        self.push_vert(a, na, luma, kind, mech_id, baked_ao, uva.0, uva.1);
        self.push_vert(b, nb, luma, kind, mech_id, baked_ao, uvb.0, uvb.1);
        self.push_vert(c, nc, luma, kind, mech_id, baked_ao, uvc.0, uvc.1);
    }

    #[allow(clippy::too_many_arguments)]
    pub fn push_tri(
        &mut self,
        a: Vec3,
        b: Vec3,
        c: Vec3,
        n: Vec3,
        luma: f32,
        kind: f32,
        mech_id: f32,
        baked_ao: f32,
    ) {
        self.push_vert(a, n, luma, kind, mech_id, baked_ao, 0.0, 0.0);
        self.push_vert(b, n, luma, kind, mech_id, baked_ao, 0.0, 0.0);
        self.push_vert(c, n, luma, kind, mech_id, baked_ao, 0.0, 0.0);
    }

    #[allow(clippy::too_many_arguments)]
    pub fn push_quad(
        &mut self,
        a: Vec3,
        b: Vec3,
        c: Vec3,
        d: Vec3,
        n: Vec3,
        luma: f32,
        kind: f32,
        mech_id: f32,
        baked_ao: f32,
    ) {
        self.push_tri(a, b, c, n, luma, kind, mech_id, baked_ao);
        self.push_tri(a, c, d, n, luma, kind, mech_id, baked_ao);
    }

    #[allow(clippy::too_many_arguments)]
    pub fn push_quad_uv(
        &mut self,
        a: Vec3,
        b: Vec3,
        c: Vec3,
        d: Vec3,
        n: Vec3,
        luma: f32,
        kind: f32,
        mech_id: f32,
        baked_ao: f32,
        uva: (f32, f32),
        uvb: (f32, f32),
        uvc: (f32, f32),
        uvd: (f32, f32),
    ) {
        self.push_tri_smooth(a, b, c, n, n, n, luma, kind, mech_id, baked_ao, uva, uvb, uvc);
        self.push_tri_smooth(a, c, d, n, n, n, luma, kind, mech_id, baked_ao, uva, uvc, uvd);
    }

    pub fn push_box_with_ao(&mut self, b: &SolidBox, kind: f32, baked_ao: f32) {
        let (x0, y0, z0) = (b.min.x, b.min.y, b.min.z);
        let (x1, y1, z1) = (b.max.x, b.max.y, b.max.z);
        let mid = f32::from(b.mech_id);
        let l = b.luma;
        self.push_quad(Vec3::new(x0, y1, z1), Vec3::new(x1, y1, z1), Vec3::new(x1, y1, z0), Vec3::new(x0, y1, z0), Vec3::Y, l, kind, mid, baked_ao);
        self.push_quad(Vec3::new(x0, y0, z0), Vec3::new(x1, y0, z0), Vec3::new(x1, y0, z1), Vec3::new(x0, y0, z1), Vec3::NEG_Y, l, kind, mid, baked_ao);
        self.push_quad(Vec3::new(x1, y0, z1), Vec3::new(x1, y0, z0), Vec3::new(x1, y1, z0), Vec3::new(x1, y1, z1), Vec3::X, l, kind, mid, baked_ao);
        self.push_quad(Vec3::new(x0, y0, z0), Vec3::new(x0, y0, z1), Vec3::new(x0, y1, z1), Vec3::new(x0, y1, z0), Vec3::NEG_X, l, kind, mid, baked_ao);
        self.push_quad(Vec3::new(x0, y0, z1), Vec3::new(x1, y0, z1), Vec3::new(x1, y1, z1), Vec3::new(x0, y1, z1), Vec3::Z, l, kind, mid, baked_ao);
        self.push_quad(Vec3::new(x1, y0, z0), Vec3::new(x0, y0, z0), Vec3::new(x0, y1, z0), Vec3::new(x1, y1, z0), Vec3::NEG_Z, l, kind, mid, baked_ao);
    }

    pub fn push_ramp_with_ao(&mut self, r: &SolidRamp, baked_ao: f32) {
        let mid = f32::from(r.mech_id);
        let l = r.luma;
        let sw = r.side.scale(r.hw);
        let dn = r.up_nrm.scale(-r.thick);
        let t00 = r.p0.sub(sw);
        let t01 = r.p0.add(sw);
        let t11 = r.p1.add(sw);
        let t10 = r.p1.sub(sw);
        let b00 = t00.add(dn);
        let b01 = t01.add(dn);
        let b11 = t11.add(dn);
        let b10 = t10.add(dn);
        self.push_quad(t00, t01, t11, t10, r.up_nrm, l, KIND_STONE, mid, baked_ao);
        self.push_quad(b01, b00, b10, b11, r.up_nrm.neg(), l, KIND_STONE, mid, baked_ao);
        self.push_quad(b00, t00, t10, b10, r.side.neg(), l, KIND_STONE, mid, baked_ao);
        self.push_quad(t01, b01, b11, t11, r.side, l, KIND_STONE, mid, baked_ao);
        self.push_quad(b01, t01, t00, b00, r.dir.neg(), l, KIND_STONE, mid, baked_ao);
        self.push_quad(t10, t11, b11, b10, r.dir, l, KIND_STONE, mid, baked_ao);
    }

    /// 0.004 u sub-pixel anti-crack micro-collar tucked behind foreground block B at an optical seam.
    #[allow(clippy::too_many_arguments)]
    pub fn push_micro_collar(
        &mut self,
        edge_center: Vec3,
        ext_dir: Vec3,
        side_axis: Vec3,
        half_w: f32,
        normal: Vec3,
        luma: f32,
        mech_id: i8,
    ) {
        let sw = side_axis.scale(half_w);
        let ex = ext_dir.scale(0.004);
        let a = edge_center.sub(sw);
        let b = edge_center.add(sw);
        let c = b.add(ex);
        let d = a.add(ex);
        self.push_quad(a, b, c, d, normal, luma, KIND_STONE, f32::from(mech_id), 1.0);
    }

    /// Smooth gadrooned (ribbed) surface of revolution with analytical-FD normals.
    /// Used for 12-ribbed NE lotus dome, 8-ribbed pendants, 10-ribbed SW moon dome, & lotus chalices.
    #[allow(clippy::too_many_arguments)]
    pub fn push_gadrooned_revolution(
        &mut self,
        cx: f32,
        cz: f32,
        y0: f32,
        y1: f32,
        r_fn: impl Fn(f32) -> f32,
        n_ribs: u32,
        rib_amp: f32,
        rings: usize,
        segs: usize,
        luma: f32,
        kind: f32,
        baked_ao: f32,
        mist_tip: bool,
    ) {
        let eval_pt = |t: f32, th: f32| -> Vec3 {
            let y = y0 + (y1 - y0) * t;
            let rb = r_fn(t).max(0.0);
            let rib = if n_ribs > 0 && rib_amp > 0.0 {
                1.0 + rib_amp * (PI * t).sin() * 0.5 * (1.0 + ((n_ribs as f32) * th).cos())
            } else {
                1.0
            };
            let rad = rb * rib;
            Vec3::new(cx + rad * th.cos(), y, cz + rad * th.sin())
        };
        let eval_nrm = |t: f32, th: f32| -> Vec3 {
            let dt = 1e-3_f32;
            let dth = 1e-3_f32;
            let pt = eval_pt((t + dt).min(1.0), th).sub(eval_pt((t - dt).max(0.0), th));
            let pth = eval_pt(t, th + dth).sub(eval_pt(t, th - dth));
            let n = if y1 >= y0 { pt.cross(pth) } else { pth.cross(pt) };
            if n.len_sq() < 1e-12 {
                let sign = if (y1 >= y0) == (t > 0.5) { 1.0 } else { -1.0 };
                Vec3::new(0.0, sign, 0.0)
            } else {
                n.normalize()
            }
        };

        for i in 0..rings {
            let t0 = i as f32 / rings as f32;
            let t1 = (i + 1) as f32 / rings as f32;
            let uv0 = if mist_tip { t0 } else { 0.0 };
            let uv1 = if mist_tip { t1 } else { 0.0 };
            for j in 0..segs {
                let th0 = (j as f32 / segs as f32) * TAU;
                let th1 = ((j + 1) as f32 / segs as f32) * TAU;
                let p00 = eval_pt(t0, th0);
                let n00 = eval_nrm(t0, th0);
                let p10 = eval_pt(t0, th1);
                let n10 = eval_nrm(t0, th1);
                let p11 = eval_pt(t1, th1);
                let n11 = eval_nrm(t1, th1);
                let p01 = eval_pt(t1, th0);
                let n01 = eval_nrm(t1, th0);
                if y1 >= y0 {
                    self.push_tri_smooth(p00, p01, p11, n00, n01, n11, luma, kind, -1.0, baked_ao, (0.0, uv0), (0.0, uv1), (0.0, uv1));
                    self.push_tri_smooth(p00, p11, p10, n00, n11, n10, luma, kind, -1.0, baked_ao, (0.0, uv0), (0.0, uv1), (0.0, uv0));
                } else {
                    self.push_tri_smooth(p00, p11, p01, n00, n11, n01, luma, kind, -1.0, baked_ao, (0.0, uv0), (0.0, uv1), (0.0, uv1));
                    self.push_tri_smooth(p00, p10, p11, n00, n10, n11, luma, kind, -1.0, baked_ao, (0.0, uv0), (0.0, uv0), (0.0, uv1));
                }
            }
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub fn push_cylinder(
        &mut self,
        cx: f32,
        cz: f32,
        y0: f32,
        y1: f32,
        r_bot: f32,
        r_top: f32,
        segs: usize,
        luma: f32,
        kind: f32,
        baked_ao: f32,
        cap_bot: bool,
        cap_top: bool,
    ) {
        self.push_gadrooned_revolution(
            cx,
            cz,
            y0,
            y1,
            |t| r_bot + (r_top - r_bot) * t,
            0,
            0.0,
            2,
            segs,
            luma,
            kind,
            baked_ao,
            false,
        );
        if cap_top && r_top > 1e-4 {
            let ct = Vec3::new(cx, y1, cz);
            for j in 0..segs {
                let a0 = (j as f32 / segs as f32) * TAU;
                let a1 = ((j + 1) as f32 / segs as f32) * TAU;
                let p0 = Vec3::new(cx + r_top * a0.cos(), y1, cz + r_top * a0.sin());
                let p1 = Vec3::new(cx + r_top * a1.cos(), y1, cz + r_top * a1.sin());
                self.push_tri(ct, p1, p0, Vec3::Y, luma, kind, -1.0, baked_ao);
            }
        }
        if cap_bot && r_bot > 1e-4 {
            let cb = Vec3::new(cx, y0, cz);
            for j in 0..segs {
                let a0 = (j as f32 / segs as f32) * TAU;
                let a1 = ((j + 1) as f32 / segs as f32) * TAU;
                let p0 = Vec3::new(cx + r_bot * a0.cos(), y0, cz + r_bot * a0.sin());
                let p1 = Vec3::new(cx + r_bot * a1.cos(), y0, cz + r_bot * a1.sin());
                self.push_tri(cb, p0, p1, Vec3::NEG_Y, luma, kind, -1.0, baked_ao);
            }
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub fn push_sphere(
        &mut self,
        center: Vec3,
        rad: f32,
        stacks: usize,
        slices: usize,
        luma: f32,
        kind: f32,
        baked_ao: f32,
    ) {
        let pt = |i: usize, j: usize| -> (Vec3, Vec3) {
            let ph = (i as f32 / stacks as f32) * PI;
            let th = (j as f32 / slices as f32) * TAU;
            let n = Vec3::new(ph.sin() * th.cos(), ph.cos(), ph.sin() * th.sin());
            (center.add(n.scale(rad)), n)
        };
        for i in 0..stacks {
            for j in 0..slices {
                let (p00, n00) = pt(i, j);
                let (p10, n10) = pt(i + 1, j);
                let (p11, n11) = pt(i + 1, j + 1);
                let (p01, n01) = pt(i, j + 1);
                self.push_tri_smooth(p00, p10, p11, n00, n10, n11, luma, kind, -1.0, baked_ao, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0));
                self.push_tri_smooth(p00, p11, p01, n00, n11, n01, luma, kind, -1.0, baked_ao, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0));
            }
        }
    }

    /// Two-centered pointed arch (`pr = ±0.55`) or Roman round arch (`pr = 0.0`).
    /// - `emit_back = false` prevents coplanar z-fighting on shallow exterior blind arches.
    /// - `taper_legs = true` tapers cantilevered skybridge arch haunches into sleek Scarpa brackets.
    #[allow(clippy::too_many_arguments)]
    pub fn push_pointed_arch_box(
        &mut self,
        p0: Vec3,
        u_axis: Vec3,
        up_axis: Vec3,
        thick_axis: Vec3,
        half_span: f32,
        y_bot: f32,
        y_top: f32,
        spring_y: f32,
        arch_r: f32,
        pr: f32,
        thick: f32,
        segs: usize,
        luma: f32,
        kind: f32,
        baked_ao: f32,
        emit_back: bool,
        taper_legs: bool,
    ) {
        let off = pr.abs() * arch_r;
        let r_arc = arch_r + off;
        let n_front = thick_axis;
        let n_back = thick_axis.neg();
        let hw = thick * 0.5;
        let pt = |u: f32, v: f32, w: f32| -> Vec3 {
            p0.add(u_axis.scale(u)).add(up_axis.scale(v)).add(thick_axis.scale(w))
        };
        let arch_v = |u: f32| -> f32 {
            let au = u.abs().min(arch_r);
            let dy = (r_arc * r_arc - (au + off) * (au + off)).max(0.0).sqrt();
            if pr >= 0.0 {
                (spring_y + dy).min(y_top - 0.01)
            } else {
                (spring_y - dy).max(y_bot + 0.01)
            }
        };

        for (side_sgn, ua, ub) in [(-1.0_f32, -half_span, -arch_r), (1.0_f32, arch_r, half_span)] {
            if ub - ua <= 1e-4 {
                continue;
            }
            if taper_legs && pr >= 0.0 {
                let p_tip = if side_sgn < 0.0 { pt(ub, y_bot, hw) } else { pt(ua, y_bot, hw) };
                let p_tip_b = if side_sgn < 0.0 { pt(ub, y_bot, -hw) } else { pt(ua, y_bot, -hw) };
                self.push_tri(pt(ua, y_top, hw), p_tip, pt(ub, y_top, hw), n_front, luma, kind, -1.0, baked_ao);
                if emit_back {
                    self.push_tri(pt(ub, y_top, -hw), p_tip_b, pt(ua, y_top, -hw), n_back, luma, kind, -1.0, baked_ao);
                }
                self.push_quad(pt(ua, y_top, hw), pt(ub, y_top, hw), pt(ub, y_top, -hw), pt(ua, y_top, -hw), up_axis, luma, kind, -1.0, baked_ao);
                let (du, dv) = (ub - ua, y_bot - y_top);
                let n_sl = u_axis.scale(dv * side_sgn).add(up_axis.scale(-du.abs())).normalize();
                if side_sgn < 0.0 {
                    self.push_quad(pt(ua, y_top, -hw), pt(ub, y_bot, -hw), pt(ub, y_bot, hw), pt(ua, y_top, hw), n_sl, luma, kind, -1.0, baked_ao);
                } else {
                    self.push_quad(pt(ua, y_bot, -hw), pt(ub, y_top, -hw), pt(ub, y_top, hw), pt(ua, y_bot, hw), n_sl, luma, kind, -1.0, baked_ao);
                }
            } else {
                self.push_quad(pt(ua, y_bot, hw), pt(ub, y_bot, hw), pt(ub, y_top, hw), pt(ua, y_top, hw), n_front, luma, kind, -1.0, baked_ao);
                if emit_back {
                    self.push_quad(pt(ub, y_bot, -hw), pt(ua, y_bot, -hw), pt(ua, y_top, -hw), pt(ub, y_top, -hw), n_back, luma, kind, -1.0, baked_ao);
                }
                self.push_quad(pt(ua, y_top, hw), pt(ub, y_top, hw), pt(ub, y_top, -hw), pt(ua, y_top, -hw), up_axis, luma, kind, -1.0, baked_ao);
                self.push_quad(pt(ua, y_bot, -hw), pt(ub, y_bot, -hw), pt(ub, y_bot, hw), pt(ua, y_bot, hw), up_axis.neg(), luma, kind, -1.0, baked_ao);
                self.push_quad(pt(ua, y_bot, -hw), pt(ua, y_bot, hw), pt(ua, y_top, hw), pt(ua, y_top, -hw), u_axis.neg(), luma, kind, -1.0, baked_ao);
                self.push_quad(pt(ub, y_bot, hw), pt(ub, y_bot, -hw), pt(ub, y_top, -hw), pt(ub, y_top, hw), u_axis, luma, kind, -1.0, baked_ao);
            }
        }

        for i in 0..segs {
            let u0 = -arch_r + 2.0 * arch_r * (i as f32 / segs as f32);
            let u1 = -arch_r + 2.0 * arch_r * ((i + 1) as f32 / segs as f32);
            let v0 = arch_v(u0);
            let v1 = arch_v(u1);
            let du = u1 - u0;
            let dv = v1 - v0;
            if pr >= 0.0 {
                self.push_quad(pt(u0, v0, hw), pt(u1, v1, hw), pt(u1, y_top, hw), pt(u0, y_top, hw), n_front, luma, kind, -1.0, baked_ao);
                if emit_back {
                    self.push_quad(pt(u1, v1, -hw), pt(u0, v0, -hw), pt(u0, y_top, -hw), pt(u1, y_top, -hw), n_back, luma, kind, -1.0, baked_ao);
                }
                self.push_quad(pt(u0, y_top, hw), pt(u1, y_top, hw), pt(u1, y_top, -hw), pt(u0, y_top, -hw), up_axis, luma, kind, -1.0, baked_ao);
                let n_int = u_axis.scale(dv).add(up_axis.scale(-du)).normalize();
                self.push_quad(pt(u0, v0, -hw), pt(u1, v1, -hw), pt(u1, v1, hw), pt(u0, v0, hw), n_int, luma, kind, -1.0, baked_ao);
            } else {
                self.push_quad(pt(u0, y_bot, hw), pt(u1, y_bot, hw), pt(u1, v1, hw), pt(u0, v0, hw), n_front, luma, kind, -1.0, baked_ao);
                if emit_back {
                    self.push_quad(pt(u1, y_bot, -hw), pt(u0, y_bot, -hw), pt(u0, v0, -hw), pt(u1, v1, -hw), n_back, luma, kind, -1.0, baked_ao);
                }
                self.push_quad(pt(u0, y_bot, -hw), pt(u1, y_bot, -hw), pt(u1, y_bot, hw), pt(u0, y_bot, hw), up_axis.neg(), luma, kind, -1.0, baked_ao);
                let n_int = u_axis.scale(-dv).add(up_axis.scale(du)).normalize();
                self.push_quad(pt(u0, v0, hw), pt(u1, v1, hw), pt(u1, v1, -hw), pt(u0, v0, -hw), n_int, luma, kind, -1.0, baked_ao);
            }
        }
    }

    /// Circular stone rim ring with optional overflow notch at +X (`notch_half_ang = 0.0` for full ring).
    #[allow(clippy::too_many_arguments)]
    pub fn push_notched_cyl_ring(
        &mut self,
        cx: f32,
        cz: f32,
        y0: f32,
        y1: f32,
        r_in: f32,
        r_out: f32,
        notch_half_ang: f32,
        segs: usize,
        luma: f32,
        kind: f32,
        baked_ao: f32,
    ) {
        let th_start = notch_half_ang;
        let th_end = TAU - notch_half_ang;
        for j in 0..segs {
            let a0 = th_start + (th_end - th_start) * (j as f32 / segs as f32);
            let a1 = th_start + (th_end - th_start) * ((j + 1) as f32 / segs as f32);
            let (s0, c0) = a0.sin_cos();
            let (s1, c1) = a1.sin_cos();
            let o0b = Vec3::new(cx + r_out * c0, y0, cz + r_out * s0);
            let o1b = Vec3::new(cx + r_out * c1, y0, cz + r_out * s1);
            let o0t = Vec3::new(cx + r_out * c0, y1, cz + r_out * s0);
            let o1t = Vec3::new(cx + r_out * c1, y1, cz + r_out * s1);
            let i0b = Vec3::new(cx + r_in * c0, y0, cz + r_in * s0);
            let i1b = Vec3::new(cx + r_in * c1, y0, cz + r_in * s1);
            let i0t = Vec3::new(cx + r_in * c0, y1, cz + r_in * s0);
            let i1t = Vec3::new(cx + r_in * c1, y1, cz + r_in * s1);
            let no0 = Vec3::new(c0, 0.0, s0);
            let no1 = Vec3::new(c1, 0.0, s1);
            let ni0 = no0.neg();
            let ni1 = no1.neg();
            self.push_tri_smooth(o0b, o0t, o1t, no0, no0, no1, luma, kind, -1.0, baked_ao, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0));
            self.push_tri_smooth(o0b, o1t, o1b, no0, no1, no1, luma, kind, -1.0, baked_ao, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0));
            self.push_tri_smooth(i0b, i1t, i0t, ni0, ni1, ni0, luma, kind, -1.0, baked_ao, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0));
            self.push_tri_smooth(i0b, i1b, i1t, ni0, ni1, ni1, luma, kind, -1.0, baked_ao, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0));
            self.push_quad(i0t, i1t, o1t, o0t, Vec3::Y, luma, kind, -1.0, baked_ao);
            self.push_quad(o0b, o1b, i1b, i0b, Vec3::NEG_Y, luma, kind, -1.0, baked_ao);
        }
    }

    /// East Torres-Blancas pure circular notched overflow bowl strictly clamped to `x >= 3.50`,
    /// with flush tapered semicircular wall corbel underneath.
    pub fn push_east_notched_bowl(&mut self, cx_b: f32, y_bot: f32, y_top: f32, y_wat: f32) {
        let r_in = 0.54_f32;
        let r_out = 0.66_f32;
        let ang_max = ((3.50 - cx_b) / r_out).clamp(-1.0, 1.0).acos();
        for (a_start, a_end) in [(0.46_f32, ang_max), (-ang_max, -0.46_f32)] {
            let segs = 14_usize;
            for j in 0..segs {
                let a0 = a_start + (a_end - a_start) * (j as f32 / segs as f32);
                let a1 = a_start + (a_end - a_start) * ((j + 1) as f32 / segs as f32);
                let (s0, c0) = a0.sin_cos();
                let (s1, c1) = a1.sin_cos();
                let o0b = Vec3::new((cx_b + r_out * c0).max(3.50), y_bot, -3.0 + r_out * s0);
                let o1b = Vec3::new((cx_b + r_out * c1).max(3.50), y_bot, -3.0 + r_out * s1);
                let o0t = Vec3::new((cx_b + r_out * c0).max(3.50), y_top, -3.0 + r_out * s0);
                let o1t = Vec3::new((cx_b + r_out * c1).max(3.50), y_top, -3.0 + r_out * s1);
                let i0b = Vec3::new((cx_b + r_in * c0).max(3.50), y_bot, -3.0 + r_in * s0);
                let i1b = Vec3::new((cx_b + r_in * c1).max(3.50), y_bot, -3.0 + r_in * s1);
                let i0t = Vec3::new((cx_b + r_in * c0).max(3.50), y_top, -3.0 + r_in * s0);
                let i1t = Vec3::new((cx_b + r_in * c1).max(3.50), y_top, -3.0 + r_in * s1);
                let no0 = Vec3::new(c0, 0.0, s0);
                let no1 = Vec3::new(c1, 0.0, s1);
                let ni0 = no0.neg();
                let ni1 = no1.neg();
                self.push_tri_smooth(o0b, o0t, o1t, no0, no0, no1, 0.85, KIND_ORNAMENT, -1.0, 0.96, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0));
                self.push_tri_smooth(o0b, o1t, o1b, no0, no1, no1, 0.85, KIND_ORNAMENT, -1.0, 0.96, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0));
                self.push_tri_smooth(i0b, i1t, i0t, ni0, ni1, ni0, 0.85, KIND_ORNAMENT, -1.0, 0.96, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0));
                self.push_tri_smooth(i0b, i1b, i1t, ni0, ni1, ni1, 0.85, KIND_ORNAMENT, -1.0, 0.96, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0));
                self.push_quad(i0t, i1t, o1t, o0t, Vec3::Y, 0.85, KIND_ORNAMENT, -1.0, 0.96);
                self.push_quad(o0b, o1b, i1b, i0b, Vec3::NEG_Y, 0.85, KIND_ORNAMENT, -1.0, 0.96);
            }
        }
        // End notch cheek caps at ±0.46 rad
        for (a, sgn) in [(0.46_f32, -1.0_f32), (-0.46_f32, 1.0_f32)] {
            let (sa, ca) = a.sin_cos();
            let n = Vec3::new(-sa * sgn, 0.0, ca * sgn).normalize();
            let ob = Vec3::new(cx_b + r_out * ca, y_bot, -3.0 + r_out * sa);
            let ot = Vec3::new(cx_b + r_out * ca, y_top, -3.0 + r_out * sa);
            let ib = Vec3::new(cx_b + r_in * ca, y_bot, -3.0 + r_in * sa);
            let it = Vec3::new(cx_b + r_in * ca, y_top, -3.0 + r_in * sa);
            if sgn < 0.0 {
                self.push_quad(ib, ob, ot, it, n, 0.85, KIND_ORNAMENT, -1.0, 0.96);
            } else {
                self.push_quad(ob, ib, it, ot, n, 0.85, KIND_ORNAMENT, -1.0, 0.96);
            }
        }
        // Basin floor & turquoise water disc strictly for x >= 3.50
        let segs_w = 24_usize;
        let wall_bot = Vec3::new(3.50, y_bot, -3.0);
        let wall_wat = Vec3::new(3.50, y_wat, -3.0);
        for j in 0..segs_w {
            let a0 = -ang_max + 2.0 * ang_max * (j as f32 / segs_w as f32);
            let a1 = -ang_max + 2.0 * ang_max * ((j + 1) as f32 / segs_w as f32);
            let p0 = Vec3::new((cx_b + r_out * a0.cos()).max(3.50), y_bot, -3.0 + r_out * a0.sin());
            let p1 = Vec3::new((cx_b + r_out * a1.cos()).max(3.50), y_bot, -3.0 + r_out * a1.sin());
            let q0 = Vec3::new((cx_b + r_in * a0.cos()).max(3.50), y_wat, -3.0 + r_in * a0.sin());
            let q1 = Vec3::new((cx_b + r_in * a1.cos()).max(3.50), y_wat, -3.0 + r_in * a1.sin());
            self.push_tri(wall_bot, p0, p1, Vec3::NEG_Y, 0.84, KIND_ORNAMENT, -1.0, 0.96);
            self.push_tri(wall_wat, q1, q0, Vec3::Y, 0.92, KIND_WATER, -1.0, 1.0);
        }
        // Flush tapered semicircular stone corbel directly beneath bowl (strictly x >= 3.50)
        for kr in 0..6_usize {
            let t0 = kr as f32 / 6.0;
            let t1 = (kr + 1) as f32 / 6.0;
            let ya = y_bot - 0.18 * t0;
            let yb = y_bot - 0.18 * t1;
            let ra = r_out * (1.0 - 0.58 * t0);
            let rb = r_out * (1.0 - 0.58 * t1);
            for j in 0..18_usize {
                let a0 = -HALF_PI + PI * (j as f32 / 18.0);
                let a1 = -HALF_PI + PI * ((j + 1) as f32 / 18.0);
                let (s0, c0) = a0.sin_cos();
                let (s1, c1) = a1.sin_cos();
                let pa0 = Vec3::new(3.50 + ra * c0, ya, -3.0 + ra * s0);
                let pa1 = Vec3::new(3.50 + ra * c1, ya, -3.0 + ra * s1);
                let pb0 = Vec3::new(3.50 + rb * c0, yb, -3.0 + rb * s0);
                let pb1 = Vec3::new(3.50 + rb * c1, yb, -3.0 + rb * s1);
                let n0 = Vec3::new(c0, -0.45, s0).normalize();
                let n1 = Vec3::new(c1, -0.45, s1).normalize();
                self.push_tri_smooth(pa0, pa1, pb1, n0, n1, n1, 0.84, KIND_ORNAMENT, -1.0, 0.95, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0));
                self.push_tri_smooth(pa0, pb1, pb0, n0, n1, n0, 0.84, KIND_ORNAMENT, -1.0, 0.95, (0.0, 0.0), (0.0, 0.0), (0.0, 0.0));
            }
        }
    }

    /// M.C. Escher *Waterfall* (1961) compound of three cubes rotated 45° around X, Y, Z axes.
    pub fn push_escher_three_cubes(&mut self, center: Vec3, half: f32, luma: f32, baked_ao: f32) {
        let h = half;
        let faces: [(Vec3, [Vec3; 4]); 6] = [
            (Vec3::Y,     [Vec3::new(-h, h, h), Vec3::new( h, h, h), Vec3::new( h, h,-h), Vec3::new(-h, h,-h)]),
            (Vec3::NEG_Y, [Vec3::new(-h,-h,-h), Vec3::new( h,-h,-h), Vec3::new( h,-h, h), Vec3::new(-h,-h, h)]),
            (Vec3::X,     [Vec3::new( h,-h, h), Vec3::new( h,-h,-h), Vec3::new( h, h,-h), Vec3::new( h, h, h)]),
            (Vec3::NEG_X, [Vec3::new(-h,-h,-h), Vec3::new(-h,-h, h), Vec3::new(-h, h, h), Vec3::new(-h, h,-h)]),
            (Vec3::Z,     [Vec3::new(-h,-h, h), Vec3::new( h,-h, h), Vec3::new( h, h, h), Vec3::new(-h, h, h)]),
            (Vec3::NEG_Z, [Vec3::new( h,-h,-h), Vec3::new(-h,-h,-h), Vec3::new(-h, h,-h), Vec3::new( h, h,-h)]),
        ];
        for axis in 0..3_u8 {
            let rot = |v: Vec3| match axis {
                0 => v.rot_x(FRAC_PI_4),
                1 => v.rot_y(FRAC_PI_4),
                _ => v.rot_z(FRAC_PI_4),
            };
            for (n, q) in &faces {
                let rn = rot(*n);
                let a = center.add(rot(q[0]));
                let b = center.add(rot(q[1]));
                let c = center.add(rot(q[2]));
                let d = center.add(rot(q[3]));
                self.push_quad(a, b, c, d, rn, luma, KIND_ORNAMENT, -1.0, baked_ao);
            }
        }
    }

    /// Double-sided parabolic waterfall ribbon with `uv.y in [0, 1]` driving smooth mist fade.
    #[allow(clippy::too_many_arguments)]
    pub fn push_parabolic_waterfall(
        &mut self,
        y_top: f32,
        y_bot: f32,
        pos_fn: impl Fn(f32) -> Vec3,
        width_axis: Vec3,
        half_w: f32,
        thick_axis: Vec3,
        thick: f32,
        segs: usize,
    ) {
        let wa = width_axis.scale(half_w);
        let ht = thick * 0.5;
        for i in 0..segs {
            let t0 = i as f32 / segs as f32;
            let t1 = (i + 1) as f32 / segs as f32;
            let y0 = y_top + (y_bot - y_top) * t0;
            let y1 = y_top + (y_bot - y_top) * t1;
            let p0 = pos_fn(y0);
            let p1 = pos_fn(y1);
            let tang = p1.sub(p0).normalize();
            let mut n_out = width_axis.cross(tang).normalize();
            if n_out.dot(thick_axis) < 0.0 {
                n_out = n_out.neg();
            }
            let ta = n_out.scale(ht);
            let f00 = p0.sub(wa).add(ta);
            let f01 = p0.add(wa).add(ta);
            let f11 = p1.add(wa).add(ta);
            let f10 = p1.sub(wa).add(ta);
            let b00 = p0.sub(wa).sub(ta);
            let b01 = p0.add(wa).sub(ta);
            let b11 = p1.add(wa).sub(ta);
            let b10 = p1.sub(wa).sub(ta);
            self.push_quad_uv(f00, f01, f11, f10, n_out, 0.90, KIND_WATERFALL, -1.0, 1.0, (0.0, t0), (1.0, t0), (1.0, t1), (0.0, t1));
            self.push_quad_uv(b01, b00, b10, b11, n_out.neg(), 0.90, KIND_WATERFALL, -1.0, 1.0, (1.0, t0), (0.0, t0), (0.0, t1), (1.0, t1));
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub fn push_disc(
        &mut self,
        center: Vec3,
        rad: f32,
        segs: usize,
        luma: f32,
        kind: f32,
        mech_id: f32,
        baked_ao: f32,
        nrm: Vec3,
    ) {
        for j in 0..segs {
            let a0 = (j as f32 / segs as f32) * TAU;
            let a1 = ((j + 1) as f32 / segs as f32) * TAU;
            let p0 = center.add(Vec3::new(rad * a0.cos(), 0.0, rad * a0.sin()));
            let p1 = center.add(Vec3::new(rad * a1.cos(), 0.0, rad * a1.sin()));
            if nrm.y >= 0.0 {
                self.push_tri(center, p1, p0, nrm, luma, kind, mech_id, baked_ao);
            } else {
                self.push_tri(center, p0, p1, nrm, luma, kind, mech_id, baked_ao);
            }
        }
    }

    /// Flush horizontal bronze compass ring (M0 double-sided craft detail, `mech_id = 0`).
    #[allow(clippy::too_many_arguments)]
    pub fn push_ring_flat(
        &mut self,
        center: Vec3,
        r_in: f32,
        r_out: f32,
        segs: usize,
        luma: f32,
        kind: f32,
        mech_id: f32,
        baked_ao: f32,
        nrm: Vec3,
    ) {
        for j in 0..segs {
            let a0 = (j as f32 / segs as f32) * TAU;
            let a1 = ((j + 1) as f32 / segs as f32) * TAU;
            let (s0, c0) = a0.sin_cos();
            let (s1, c1) = a1.sin_cos();
            let i0 = center.add(Vec3::new(r_in * c0, 0.0, r_in * s0));
            let i1 = center.add(Vec3::new(r_in * c1, 0.0, r_in * s1));
            let o0 = center.add(Vec3::new(r_out * c0, 0.0, r_out * s0));
            let o1 = center.add(Vec3::new(r_out * c1, 0.0, r_out * s1));
            if nrm.y >= 0.0 {
                self.push_quad(i0, i1, o1, o0, nrm, luma, kind, mech_id, baked_ao);
            } else {
                self.push_quad(o0, o1, i1, i0, nrm, luma, kind, mech_id, baked_ao);
            }
        }
    }

    /// Flush circular bronze hinge medallion on X face (M3 pivot at (3.0, 1.5, -2.5)).
    pub fn push_bronze_medallion_x(&mut self, center: Vec3, rad: f32, nrm_x: f32, mech_id: f32) {
        let segs = 18_usize;
        let nrm = Vec3::new(nrm_x, 0.0, 0.0);
        for j in 0..segs {
            let a0 = (j as f32 / segs as f32) * TAU;
            let a1 = ((j + 1) as f32 / segs as f32) * TAU;
            let p0 = center.add(Vec3::new(0.0, rad * a0.cos(), rad * a0.sin()));
            let p1 = center.add(Vec3::new(0.0, rad * a1.cos(), rad * a1.sin()));
            if nrm_x > 0.0 {
                self.push_tri(center, p1, p0, nrm, 0.82, KIND_BRONZE, mech_id, 1.0);
            } else {
                self.push_tri(center, p0, p1, nrm, 0.82, KIND_BRONZE, mech_id, 1.0);
            }
        }
    }

    /// Refined Carlo Scarpa carved stone plaque with stepped architectural bezel
    /// and strictly isolated `mech_id = -1.0` + right-handed `a_uv in [-1, 1]^2`.
    #[allow(clippy::too_many_arguments)]
    pub fn push_plaque_framed(
        &mut self,
        id: u8,
        center: Vec3,
        normal: Vec3,
        u_axis: Vec3,
        v_axis: Vec3,
        half_w: f32,
        half_h: f32,
        is_link: bool,
    ) {
        // Subtle 0.035 u stepped warm stone bezel flush on host wall (offset forward 0.008 u -> zero z-fight)
        let bezel_u = u_axis.scale(half_w + 0.035);
        let bezel_v = v_axis.scale(half_h + 0.035);
        let c_bez = center.add(normal.scale(0.008));
        let f0 = c_bez.sub(bezel_u).sub(bezel_v);
        let f1 = c_bez.add(bezel_u).sub(bezel_v);
        let f2 = c_bez.add(bezel_u).add(bezel_v);
        let f3 = c_bez.sub(bezel_u).add(bezel_v);
        self.push_quad(f0, f1, f2, f3, normal, 0.84, KIND_STONE, -1.0, 1.0);

        // Engraved warm stone tablet face (KIND_PLAQUE_{0,1,2}, mech_id = -1.0 strictly isolated)
        let kind = match id {
            0 => KIND_PLAQUE_0,
            1 => KIND_PLAQUE_1,
            _ => KIND_PLAQUE_2,
        };
        let luma = if is_link { 0.68 } else { 0.72 };
        let c_tab = center.add(normal.scale(0.015));
        let u = u_axis.scale(half_w);
        let v = v_axis.scale(half_h);
        let c0 = c_tab.sub(u).sub(v);
        let c1 = c_tab.add(u).sub(v);
        let c2 = c_tab.add(u).add(v);
        let c3 = c_tab.sub(u).add(v);
        self.push_quad_uv(c0, c1, c2, c3, normal, luma, kind, -1.0, 1.0, (-1.0, -1.0), (1.0, -1.0), (1.0, 1.0), (-1.0, 1.0));
    }

    /// Build all 15 verified v10 sculptural monument groups, waterworks, skybridge brackets,
    /// and exterior blind pointed-arch reliefs (100% strictly inside verified `occ == 0` bounds!).
    pub fn push_v10_monuments(&mut self) {
        // --- 1 & 2. NE MAIN CAMPANILE (12-ribbed lotus dome + 4 pointed arches + muqarnas + pendant) ---
        let (cx, cz) = (3.05_f32, -4.10_f32);
        self.push_box_with_ao(&SolidBox::new(Vec3::new(2.46, -0.20, -4.68), Vec3::new(3.64, 3.12, -3.50), 0.84, -1), KIND_ORNAMENT, 0.95);
        self.push_box_with_ao(&SolidBox::new(Vec3::new(2.42,  3.12, -4.72), Vec3::new(3.68, 3.24, -3.50), 0.86, -1), KIND_ORNAMENT, 0.94);
        self.push_box_with_ao(&SolidBox::new(Vec3::new(2.48,  3.24, -4.66), Vec3::new(3.62, 3.38, -3.52), 0.88, -1), KIND_ORNAMENT, 0.93);
        let (hs_b, tk_b, r_b, sp_b) = (0.56_f32, 0.14_f32, 0.34_f32, 3.82_f32);
        self.push_pointed_arch_box(Vec3::new(cx, 0.0, cz + hs_b - tk_b * 0.5), Vec3::X, Vec3::Y, Vec3::Z, hs_b, 3.38, 4.38, sp_b, r_b, 0.55, tk_b, 16, 0.85, KIND_ORNAMENT, 0.93, true, false);
        self.push_pointed_arch_box(Vec3::new(cx, 0.0, cz - hs_b + tk_b * 0.5), Vec3::NEG_X, Vec3::Y, Vec3::NEG_Z, hs_b, 3.38, 4.38, sp_b, r_b, 0.55, tk_b, 16, 0.85, KIND_ORNAMENT, 0.93, true, false);
        self.push_pointed_arch_box(Vec3::new(cx + hs_b - tk_b * 0.5, 0.0, cz), Vec3::NEG_Z, Vec3::Y, Vec3::X, hs_b, 3.38, 4.38, sp_b, r_b, 0.55, tk_b, 16, 0.85, KIND_ORNAMENT, 0.93, true, false);
        self.push_pointed_arch_box(Vec3::new(cx - hs_b + tk_b * 0.5, 0.0, cz), Vec3::Z, Vec3::Y, Vec3::NEG_X, hs_b, 3.38, 4.38, sp_b, r_b, 0.55, tk_b, 16, 0.85, KIND_ORNAMENT, 0.93, true, false);
        self.push_box_with_ao(&SolidBox::new(Vec3::new(cx - 0.60, 4.38, cz - 0.60), Vec3::new(cx + 0.60, 4.48, cz + 0.60), 0.88, -1), KIND_ORNAMENT, 0.92);
        self.push_cylinder(cx, cz, 4.48, 4.62, 0.49, 0.46, 32, 0.86, KIND_ORNAMENT, 0.92, true, true);
        self.push_gadrooned_revolution(
            cx,
            cz,
            4.62,
            5.76,
            |t| {
                if t < 0.30 {
                    let u = t / 0.30;
                    0.45 + 0.10 * (u * HALF_PI).sin()
                } else {
                    let u = (t - 0.30) / 0.70;
                    0.55 * (1.0 - u).powf(1.35) * (1.0 + 0.34 * u) + 0.025 * (1.0 - u)
                }
            },
            12,
            0.074,
            24,
            48,
            0.88,
            KIND_ORNAMENT,
            0.90,
            false,
        );
        self.push_sphere(Vec3::new(cx, 5.80, cz), 0.075, 10, 16, 0.86, KIND_BRONZE, 0.90);
        self.push_cylinder(cx, cz, 5.85, 5.98, 0.022, 0.003, 12, 0.86, KIND_BRONZE, 0.90, false, true);
        // Bottom 8-ribbed inverted pendant spire (y -> -2.28 with soft aerial mist fade)
        self.push_gadrooned_revolution(cx, cz, -0.20, -2.28, |t| 0.52 * (1.0 - t).powf(1.45), 8, 0.08, 18, 32, 0.84, KIND_ORNAMENT, 0.94, true);

        // --- 3 & 4. NW ESCHER WATERGATE TURRET & ANCHOR PIER ---
        self.push_box_with_ao(&SolidBox::new(Vec3::new(-3.50, -0.20, -4.40), Vec3::new(-2.40, 0.48, -3.50), 0.83, -1), KIND_ORNAMENT, 0.96);
        let (nx, nz) = (-2.42_f32, -4.65_f32);
        self.push_cylinder(nx, nz, -0.20, 2.52, 0.45, 0.43, 32, 0.85, KIND_ORNAMENT, 0.94, true, true);
        self.push_cylinder(nx, nz,  2.52, 2.74, 0.46, 0.44, 32, 0.87, KIND_ORNAMENT, 0.93, true, true);
        let (hs_n, tk_n, r_n, sp_n) = (0.36_f32, 0.10_f32, 0.21_f32, 3.06_f32);
        self.push_pointed_arch_box(Vec3::new(nx, 0.0, nz + hs_n - tk_n * 0.5), Vec3::X, Vec3::Y, Vec3::Z, hs_n, 2.74, 3.46, sp_n, r_n, 0.55, tk_n, 14, 0.86, KIND_ORNAMENT, 0.92, true, false);
        self.push_pointed_arch_box(Vec3::new(nx, 0.0, nz - hs_n + tk_n * 0.5), Vec3::NEG_X, Vec3::Y, Vec3::NEG_Z, hs_n, 2.74, 3.46, sp_n, r_n, 0.55, tk_n, 14, 0.86, KIND_ORNAMENT, 0.92, true, false);
        self.push_pointed_arch_box(Vec3::new(nx + hs_n - tk_n * 0.5, 0.0, nz), Vec3::NEG_Z, Vec3::Y, Vec3::X, hs_n, 2.74, 3.46, sp_n, r_n, 0.55, tk_n, 14, 0.86, KIND_ORNAMENT, 0.92, true, false);
        self.push_pointed_arch_box(Vec3::new(nx - hs_n + tk_n * 0.5, 0.0, nz), Vec3::Z, Vec3::Y, Vec3::NEG_X, hs_n, 2.74, 3.46, sp_n, r_n, 0.55, tk_n, 14, 0.86, KIND_ORNAMENT, 0.92, true, false);
        self.push_box_with_ao(&SolidBox::new(Vec3::new(nx - 0.38, 3.46, nz - 0.38), Vec3::new(nx + 0.38, 3.58, nz + 0.38), 0.88, -1), KIND_ORNAMENT, 0.92);
        self.push_escher_three_cubes(Vec3::new(nx, 3.92, nz), 0.24, 0.91, 0.90);
        self.push_gadrooned_revolution(nx, nz, -0.20, -2.68, |t| 0.42 * (1.0 - t).powf(1.45), 8, 0.075, 18, 32, 0.84, KIND_ORNAMENT, 0.94, true);

        // --- 5. SW INVERTED MOON LANTERN (4 inverted pointed arches + celadon moon pearl + 10-ribbed dome) ---
        let (sx, sz) = (-3.00_f32, 3.00_f32);
        self.push_box_with_ao(&SolidBox::new(Vec3::new(-3.44, -0.42, 2.56), Vec3::new(-2.56, -0.20, 3.44), 0.85, -1), KIND_ORNAMENT, 0.95);
        self.push_box_with_ao(&SolidBox::new(Vec3::new(-3.40, -0.62, 2.60), Vec3::new(-2.60, -0.42, 3.40), 0.87, -1), KIND_ORNAMENT, 0.94);
        let (hs_s, tk_s, r_s, sp_s) = (0.40_f32, 0.11_f32, 0.24_f32, -1.00_f32);
        self.push_pointed_arch_box(Vec3::new(sx, 0.0, sz + hs_s - tk_s * 0.5), Vec3::X, Vec3::Y, Vec3::Z, hs_s, -1.48, -0.62, sp_s, r_s, -0.55, tk_s, 14, 0.86, KIND_ORNAMENT, 0.93, true, false);
        self.push_pointed_arch_box(Vec3::new(sx, 0.0, sz - hs_s + tk_s * 0.5), Vec3::NEG_X, Vec3::Y, Vec3::NEG_Z, hs_s, -1.48, -0.62, sp_s, r_s, -0.55, tk_s, 14, 0.86, KIND_ORNAMENT, 0.93, true, false);
        self.push_pointed_arch_box(Vec3::new(sx + hs_s - tk_s * 0.5, 0.0, sz), Vec3::NEG_Z, Vec3::Y, Vec3::X, hs_s, -1.48, -0.62, sp_s, r_s, -0.55, tk_s, 14, 0.86, KIND_ORNAMENT, 0.93, true, false);
        self.push_pointed_arch_box(Vec3::new(sx - hs_s + tk_s * 0.5, 0.0, sz), Vec3::Z, Vec3::Y, Vec3::NEG_X, hs_s, -1.48, -0.62, sp_s, r_s, -0.55, tk_s, 14, 0.86, KIND_ORNAMENT, 0.93, true, false);
        self.push_sphere(Vec3::new(sx, -1.05, sz), 0.155, 12, 20, 0.95, KIND_WATER, 0.90);
        self.push_box_with_ao(&SolidBox::new(Vec3::new(sx - 0.43, -1.64, sz - 0.43), Vec3::new(sx + 0.43, -1.48, sz + 0.43), 0.88, -1), KIND_ORNAMENT, 0.92);
        self.push_gadrooned_revolution(
            sx,
            sz,
            -1.64,
            -3.22,
            |t| {
                if t < 0.28 {
                    let u = t / 0.28;
                    0.36 + 0.055 * (u * HALF_PI).sin()
                } else {
                    let u = (t - 0.28) / 0.72;
                    0.415 * (1.0 - u).powf(1.38) * (1.0 + 0.30 * u)
                }
            },
            10,
            0.075,
            22,
            40,
            0.88,
            KIND_ORNAMENT,
            0.90,
            true,
        );

        // --- 6 & 7. EAST CIRCULAR NOTCHED TWIN BOWLS & DOUBLE PARABOLIC WATERFALL ---
        self.push_east_notched_bowl(3.58, 1.18, 1.55, 1.465);
        self.push_east_notched_bowl(3.64, 0.12, 0.50, 0.425);
        self.push_parabolic_waterfall(1.465, 0.425, |y| Vec3::new(4.12 + 0.17 * (1.465 - y).max(0.0).sqrt(), y, -3.00), Vec3::Z, 0.20, Vec3::X, 0.04, 14);
        self.push_parabolic_waterfall(0.425, -2.58, |y| Vec3::new(4.18 + 0.24 * (0.425 - y).max(0.0).sqrt(), y, -3.00), Vec3::Z, 0.20, Vec3::X, 0.04, 22);

        // --- 8 & 9. NORTH 3-SPAN ROMAN AQUEDUCT (Scarpa corbeled pendatives) & NW WATERFALL ---
        self.push_pointed_arch_box(Vec3::new(-1.70, 0.0, -3.95), Vec3::X, Vec3::Y, Vec3::Z, 0.80, -0.20, 0.36, -0.10, 0.56, 0.0, 0.88, 16, 0.83, KIND_ORNAMENT, 0.96, true, false);
        self.push_pointed_arch_box(Vec3::new( 0.00, 0.0, -3.95), Vec3::X, Vec3::Y, Vec3::Z, 0.90, -0.20, 0.36, -0.10, 0.64, 0.0, 0.88, 16, 0.83, KIND_ORNAMENT, 0.96, true, false);
        self.push_pointed_arch_box(Vec3::new( 1.69, 0.0, -3.95), Vec3::X, Vec3::Y, Vec3::Z, 0.79, -0.20, 0.36, -0.10, 0.55, 0.0, 0.88, 16, 0.83, KIND_ORNAMENT, 0.96, true, false);
        self.push_box_with_ao(&SolidBox::new(Vec3::new(-2.50, 0.36, -4.40), Vec3::new(-1.88, 0.49, -4.26), 0.85, -1), KIND_ORNAMENT, 0.96);
        self.push_box_with_ao(&SolidBox::new(Vec3::new(-1.24, 0.36, -4.40), Vec3::new( 2.48, 0.49, -4.26), 0.85, -1), KIND_ORNAMENT, 0.96);
        self.push_box_with_ao(&SolidBox::new(Vec3::new(-2.50, 0.36, -3.64), Vec3::new( 2.48, 0.49, -3.50), 0.85, -1), KIND_ORNAMENT, 0.96);
        self.push_quad(
            Vec3::new(-2.50, 0.425, -3.64),
            Vec3::new( 2.48, 0.425, -3.64),
            Vec3::new( 2.48, 0.425, -4.26),
            Vec3::new(-2.50, 0.425, -4.26),
            Vec3::Y,
            0.92,
            KIND_WATER,
            -1.0,
            1.0,
        );
        for px in [-0.90_f32, 0.90_f32] {
            self.push_box_with_ao(&SolidBox::new(Vec3::new(px - 0.28, -0.58, -4.34), Vec3::new(px + 0.28, -0.20, -3.56), 0.84, -1), KIND_ORNAMENT, 0.95);
            self.push_box_with_ao(&SolidBox::new(Vec3::new(px - 0.20, -0.96, -4.24), Vec3::new(px + 0.20, -0.58, -3.66), 0.85, -1), KIND_ORNAMENT, 0.94);
            self.push_box_with_ao(&SolidBox::new(Vec3::new(px - 0.12, -1.34, -4.12), Vec3::new(px + 0.12, -0.96, -3.78), 0.87, -1), KIND_ORNAMENT, 0.93);
        }
        self.push_parabolic_waterfall(0.425, -2.38, |y| Vec3::new(-1.56, y, -4.26 - 0.27 * (0.425 - y).max(0.0).sqrt()), Vec3::X, 0.28, Vec3::NEG_Z, 0.04, 22);

        // --- 10 & 11. COURTYARD TWIN LOTUS CHALICE FOUNTAINS (anchored flush to W_Gal!) ---
        for (fcx, fcz) in [(-2.05_f32, 1.05_f32), (-2.05_f32, -2.00_f32)] {
            self.push_notched_cyl_ring(fcx, fcz, 0.46, 0.62, 0.36, 0.46, 0.0, 28, 0.86, KIND_ORNAMENT, 0.97);
            self.push_disc(Vec3::new(fcx, 0.56, fcz), 0.37, 24, 0.92, KIND_WATER, -1.0, 1.0, Vec3::Y);
            self.push_gadrooned_revolution(fcx, fcz, -0.72, -0.20, |t| 0.06 + 0.39 * t.sqrt(), 10, 0.06, 12, 28, 0.85, KIND_ORNAMENT, 0.95, false);
            self.push_cylinder(fcx, fcz, -0.20, 0.46, 0.45, 0.45, 28, 0.84, KIND_ORNAMENT, 0.97, true, true);
            self.push_box_with_ao(&SolidBox::new(Vec3::new(-2.50, -0.18, fcz - 0.28), Vec3::new(-2.28, 0.46, fcz + 0.28), 0.83, -1), KIND_ORNAMENT, 0.97);
        }

        // --- 12..15. 4 CALIBRATED ZERO-OCCLUSION SKYBRIDGE ARCHES (tapered Scarpa soffit brackets) ---
        self.push_pointed_arch_box(Vec3::new(-2.60, 0.0, -3.00), Vec3::X, Vec3::Y, Vec3::Z, 0.75, 1.28, 1.80, 1.28, 0.52, 0.0, 0.98, 16, 0.82, KIND_STONE, 1.0, true, true);
        self.push_pointed_arch_box(Vec3::new(-3.00, 0.0, -1.30), Vec3::Z, Vec3::Y, Vec3::X, 0.65, 1.32, 1.80, 1.32, 0.46, 0.0, 0.98, 16, 0.82, KIND_STONE, 1.0, true, true);
        self.push_pointed_arch_box(Vec3::new(-3.00, 0.0,  1.50), Vec3::Z, Vec3::Y, Vec3::X, 0.85, 1.28, 1.80, 1.28, 0.48, 0.0, 0.98, 16, 0.82, KIND_STONE, 1.0, true, true);
        self.push_pointed_arch_box(Vec3::new( 0.00, 0.0, -2.00), Vec3::Z, Vec3::Y, Vec3::X, 0.50, 1.48, 1.80, 1.48, 0.46, 0.0, 0.98, 16, 0.82, KIND_STONE, 1.0, true, true);

        // --- EXTERIOR BLIND POINTED ARCH RELIEFS (Ani Cathedral / Scarpa, gid = 0.25, zero z-fight!) ---
        for bx_a in [1.85_f32, 2.50, 3.15] {
            self.push_pointed_arch_box(Vec3::new(bx_a, 0.0, 3.512), Vec3::X, Vec3::Y, Vec3::Z, 0.28, -1.64, -1.06, -1.36, 0.18, 0.55, 0.022, 12, 0.80, KIND_STONE, 1.0, false, false);
        }
        for bz_a in [1.35_f32, 2.35] {
            self.push_pointed_arch_box(Vec3::new(3.512, 0.0, bz_a), Vec3::NEG_Z, Vec3::Y, Vec3::X, 0.36, -0.14, 0.44, 0.14, 0.22, 0.55, 0.022, 12, 0.80, KIND_STONE, 1.0, false, false);
        }
    }
}

impl Default for MeshBuilder {
    fn default() -> Self {
        Self::new()
    }
}
