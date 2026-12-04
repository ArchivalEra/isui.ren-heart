use crate::math::{Vec2, Vec3};

pub const MAX_PROPS: usize = 64;
pub const MAX_FLAMES: usize = 16;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PropKind {
    Grass,
    Shrub,
    SignPost,
}

#[derive(Clone, Copy, Debug)]
pub struct PropAnchor {
    pub base: Vec3,
    pub kind: PropKind,
    pub sway: Vec2,
    pub vel: Vec2,
    pub stiffness: f32,
    pub damping: f32,
    pub max_sway: f32,
    pub phase_seed: f32,
}

impl PropAnchor {
    pub fn new(base: Vec3, kind: PropKind, idx: usize) -> Self {
        let (stiffness, damping, max_sway) = match kind {
            PropKind::Grass => (28.0, 10.5, 0.22),
            PropKind::Shrub => (22.0, 9.4, 0.14),
            PropKind::SignPost => (42.0, 13.0, 0.08),
        };
        Self {
            base,
            kind,
            sway: Vec2::ZERO,
            vel: Vec2::ZERO,
            stiffness,
            damping,
            max_sway,
            phase_seed: (idx as f32) * 1.618_1,
        }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct FlameAnchor {
    pub base: Vec3,
    pub radius: f32,
    pub height: f32,
    pub phase: f32,
    pub flicker: f32,
    pub wind: Vec2,
}

impl FlameAnchor {
    pub fn new(base: Vec3, idx: usize) -> Self {
        Self {
            base,
            radius: 0.14,
            height: 0.42,
            phase: (idx as f32) * 2.173,
            flicker: 1.0,
            wind: Vec2::ZERO,
        }
    }
}

/// Advances critically damped swaying foliage & signposts reacting to breeze and nearby rolling orbs.
pub fn step_props(
    props: &mut [PropAnchor],
    orb_positions: &[Vec3],
    orb_vels: &[Vec3],
    dt: f32,
    time: f32,
) {
    let dt = dt.clamp(0.0, 0.05);
    if dt <= 0.0 {
        return;
    }
    for p in props.iter_mut() {
        let breeze_x = (time * 1.45 + p.phase_seed).sin() * 0.028;
        let breeze_z = (time * 1.13 + p.phase_seed * 1.7).cos() * 0.022;
        let mut target = Vec2::new(breeze_x, breeze_z);

        for (op, ov) in orb_positions.iter().zip(orb_vels.iter()) {
            let diff = p.base.minus(*op);
            let d2 = diff.len_sq();
            if d2 < 1.35 * 1.35 && d2 > 1e-4 {
                let d = d2.sqrt();
                let w = ((1.35 - d) / 1.35).powi(2);
                let push_x = (diff.x / d) * 0.11 + ov.x * 0.04;
                let push_z = (diff.z / d) * 0.11 + ov.z * 0.04;
                target.x += push_x * w;
                target.y += push_z * w;
            }
        }

        let ax = (target.x - p.sway.x) * p.stiffness - p.vel.x * p.damping;
        let az = (target.y - p.sway.y) * p.stiffness - p.vel.y * p.damping;
        p.vel.x += ax * dt;
        p.vel.y += az * dt;
        p.sway.x += p.vel.x * dt;
        p.sway.y += p.vel.y * dt;

        let mag = p.sway.len();
        if mag > p.max_sway {
            let s = p.max_sway / mag;
            p.sway = p.sway.scale(s);
        }
    }
}

/// Advances monochrome brazier flames with harmonic flicker and passing-orb draft.
pub fn step_flames(flames: &mut [FlameAnchor], orb_positions: &[Vec3], dt: f32, time: f32) {
    let dt = dt.clamp(0.0, 0.05);
    for f in flames.iter_mut() {
        f.phase = (f.phase + dt * 5.2) % (std::f32::consts::TAU * 4.0);
        let h1 = (time * 7.3 + f.phase).sin();
        let h2 = (time * 13.1 + f.phase * 1.37).cos();
        f.flicker = (0.88 + 0.10 * h1 + 0.05 * h2).clamp(0.72, 1.18);

        let mut wx = (time * 2.1 + f.phase).sin() * 0.04;
        let mut wz = (time * 1.7 + f.phase * 0.7).cos() * 0.04;
        for op in orb_positions {
            let diff = f.base.minus(*op);
            let d = diff.len();
            if d < 1.5 && d > 1e-4 {
                let w = (1.5 - d) / 1.5;
                wx += (diff.x / d) * 0.09 * w;
                wz += (diff.z / d) * 0.09 * w;
            }
        }
        f.wind.x += (wx - f.wind.x) * (1.0 - (-8.0 * dt).exp());
        f.wind.y += (wz - f.wind.y) * (1.0 - (-8.0 * dt).exp());
    }
}

/// Packs active Shot prop sway offsets into `u_prop_sway[64]` (`vec4(sway_x, sway_z, 0, 0)`).
pub fn pack_prop_uniforms(props: &[PropAnchor]) -> [[f32; 4]; MAX_PROPS] {
    let mut out = [[0.0f32; 4]; MAX_PROPS];
    for (i, p) in props.iter().take(MAX_PROPS).enumerate() {
        out[i] = [p.sway.x, p.sway.y, 0.0, 0.0];
    }
    out
}

/// Packs active Shot flame state into `u_flame_data[16]` (`vec4(wind_x, wind_z, flicker, phase)`).
pub fn pack_flame_uniforms(flames: &[FlameAnchor]) -> [[f32; 4]; MAX_FLAMES] {
    let mut out = [[0.0f32; 4]; MAX_FLAMES];
    for (i, f) in flames.iter().take(MAX_FLAMES).enumerate() {
        out[i] = [f.wind.x, f.wind.y, f.flicker, f.phase];
    }
    out
}
