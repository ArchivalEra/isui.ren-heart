#![allow(clippy::should_implement_trait)]

use std::f32::consts::{FRAC_PI_2, PI, TAU};

pub const HALF_PI: f32 = FRAC_PI_2;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Vec2 {
    pub x: f32,
    pub y: f32,
}

impl Vec2 {
    pub const ZERO: Self = Self { x: 0.0, y: 0.0 };

    pub const fn new(x: f32, y: f32) -> Self {
        Self { x, y }
    }

    pub fn sub(self, o: Self) -> Self {
        Self::new(self.x - o.x, self.y - o.y)
    }

    pub fn len(self) -> f32 {
        (self.x * self.x + self.y * self.y).sqrt()
    }

    pub fn dist(self, o: Self) -> f32 {
        self.sub(o).len()
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Vec3 {
    pub x: f32,
    pub y: f32,
    pub z: f32,
}

impl Vec3 {
    pub const ZERO: Self = Self { x: 0.0, y: 0.0, z: 0.0 };
    pub const X: Self = Self { x: 1.0, y: 0.0, z: 0.0 };
    pub const Y: Self = Self { x: 0.0, y: 1.0, z: 0.0 };
    pub const Z: Self = Self { x: 0.0, y: 0.0, z: 1.0 };
    pub const NEG_X: Self = Self { x: -1.0, y: 0.0, z: 0.0 };
    pub const NEG_Y: Self = Self { x: 0.0, y: -1.0, z: 0.0 };
    pub const NEG_Z: Self = Self { x: 0.0, y: 0.0, z: -1.0 };

    pub const fn new(x: f32, y: f32, z: f32) -> Self {
        Self { x, y, z }
    }

    pub fn to_array(self) -> [f32; 3] {
        [self.x, self.y, self.z]
    }

    pub fn add(self, o: Self) -> Self {
        Self::new(self.x + o.x, self.y + o.y, self.z + o.z)
    }

    pub fn sub(self, o: Self) -> Self {
        Self::new(self.x - o.x, self.y - o.y, self.z - o.z)
    }

    pub fn neg(self) -> Self {
        Self::new(-self.x, -self.y, -self.z)
    }

    pub fn scale(self, s: f32) -> Self {
        Self::new(self.x * s, self.y * s, self.z * s)
    }

    pub fn dot(self, o: Self) -> f32 {
        self.x * o.x + self.y * o.y + self.z * o.z
    }

    pub fn cross(self, o: Self) -> Self {
        Self::new(
            self.y * o.z - self.z * o.y,
            self.z * o.x - self.x * o.z,
            self.x * o.y - self.y * o.x,
        )
    }

    pub fn len_sq(self) -> f32 {
        self.dot(self)
    }

    pub fn len(self) -> f32 {
        self.len_sq().sqrt()
    }

    pub fn dist(self, o: Self) -> f32 {
        self.sub(o).len()
    }

    pub fn normalize(self) -> Self {
        let l = self.len();
        if l > 1e-7 {
            self.scale(1.0 / l)
        } else {
            Self::Y
        }
    }

    pub fn lerp(self, o: Self, t: f32) -> Self {
        Self::new(
            self.x + (o.x - self.x) * t,
            self.y + (o.y - self.y) * t,
            self.z + (o.z - self.z) * t,
        )
    }

    pub fn min(self, o: Self) -> Self {
        Self::new(self.x.min(o.x), self.y.min(o.y), self.z.min(o.z))
    }

    pub fn max(self, o: Self) -> Self {
        Self::new(self.x.max(o.x), self.y.max(o.y), self.z.max(o.z))
    }

    /// Right-handed rotation around +Y by `yaw`: x' = c*x + s*z, z' = -s*x + c*z.
    pub fn rot_y(self, yaw: f32) -> Self {
        let (s, c) = yaw.sin_cos();
        Self::new(c * self.x + s * self.z, self.y, -s * self.x + c * self.z)
    }

    /// Pure rigid rotation in the (z, y) plane lifting +Z toward +Y (matches rot_x(-ang) for M3).
    pub fn rot_x_lift_z(self, ang: f32) -> Self {
        let (s, c) = ang.sin_cos();
        Self::new(self.x, c * self.y + s * self.z, -s * self.y + c * self.z)
    }

    pub fn rot_x(self, ang: f32) -> Self {
        let (s, c) = ang.sin_cos();
        Self::new(self.x, c * self.y - s * self.z, s * self.y + c * self.z)
    }

    pub fn rot_z(self, ang: f32) -> Self {
        let (s, c) = ang.sin_cos();
        Self::new(c * self.x - s * self.y, s * self.x + c * self.y, self.z)
    }

    pub fn is_finite(self) -> bool {
        self.x.is_finite() && self.y.is_finite() && self.z.is_finite()
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Quat {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub w: f32,
}

impl Quat {
    pub const IDENTITY: Self = Self { x: 0.0, y: 0.0, z: 0.0, w: 1.0 };

    pub fn from_axis_angle(axis: Vec3, angle: f32) -> Self {
        let a = axis.normalize();
        let (s, c) = (angle * 0.5).sin_cos();
        Self { x: a.x * s, y: a.y * s, z: a.z * s, w: c }
    }

    pub fn conjugate(self) -> Self {
        Self { x: -self.x, y: -self.y, z: -self.z, w: self.w }
    }

    pub fn dot(self, o: Self) -> f32 {
        self.x * o.x + self.y * o.y + self.z * o.z + self.w * o.w
    }

    pub fn mul(self, o: Self) -> Self {
        Self {
            x: self.w * o.x + self.x * o.w + self.y * o.z - self.z * o.y,
            y: self.w * o.y - self.x * o.z + self.y * o.w + self.z * o.x,
            z: self.w * o.z + self.x * o.y - self.y * o.x + self.z * o.w,
            w: self.w * o.w - self.x * o.x - self.y * o.y - self.z * o.z,
        }
    }

    pub fn normalize(self) -> Self {
        let n = self.dot(self).sqrt();
        if n > 1e-7 {
            let inv = 1.0 / n;
            Self { x: self.x * inv, y: self.y * inv, z: self.z * inv, w: self.w * inv }
        } else {
            Self::IDENTITY
        }
    }

    pub fn rotate_vec3(self, v: Vec3) -> Vec3 {
        let qv = Vec3::new(self.x, self.y, self.z);
        let t = qv.cross(v).scale(2.0);
        v.add(t.scale(self.w)).add(qv.cross(t))
    }

    pub fn angle_between(self, o: Self) -> f32 {
        let a = self.normalize();
        let b_raw = o.normalize();
        let sgn = if a.dot(b_raw) < 0.0 { -1.0 } else { 1.0 };
        let diff_sq = (a.x - sgn * b_raw.x).powi(2)
            + (a.y - sgn * b_raw.y).powi(2)
            + (a.z - sgn * b_raw.z).powi(2)
            + (a.w - sgn * b_raw.w).powi(2);
        let sum_sq = (a.x + sgn * b_raw.x).powi(2)
            + (a.y + sgn * b_raw.y).powi(2)
            + (a.z + sgn * b_raw.z).powi(2)
            + (a.w + sgn * b_raw.w).powi(2);
        2.0 * diff_sq.sqrt().atan2(sum_sq.sqrt())
    }

    pub fn to_array(self) -> [f32; 4] {
        [self.x, self.y, self.z, self.w]
    }
}

/// 3x3 column-major matrix for exact O(3) / SE(3) gauge-invariant walker frame holonomy.
#[derive(Clone, Copy, Debug)]
pub struct Mat3 {
    pub cols: [Vec3; 3],
}

impl Mat3 {
    pub const IDENTITY: Self = Self { cols: [Vec3::X, Vec3::Y, Vec3::Z] };

    pub const fn from_cols(c0: Vec3, c1: Vec3, c2: Vec3) -> Self {
        Self { cols: [c0, c1, c2] }
    }

    pub fn mul_vec3(self, v: Vec3) -> Vec3 {
        self.cols[0]
            .scale(v.x)
            .add(self.cols[1].scale(v.y))
            .add(self.cols[2].scale(v.z))
    }

    pub fn mul(self, rhs: Self) -> Self {
        Self::from_cols(
            self.mul_vec3(rhs.cols[0]),
            self.mul_vec3(rhs.cols[1]),
            self.mul_vec3(rhs.cols[2]),
        )
    }

    pub fn transpose(self) -> Self {
        let [c0, c1, c2] = self.cols;
        Self::from_cols(
            Vec3::new(c0.x, c1.x, c2.x),
            Vec3::new(c0.y, c1.y, c2.y),
            Vec3::new(c0.z, c1.z, c2.z),
        )
    }

    pub fn trace(self) -> f32 {
        self.cols[0].x + self.cols[1].y + self.cols[2].z
    }

    pub fn det(self) -> f32 {
        self.cols[0].dot(self.cols[1].cross(self.cols[2]))
    }
}

/// Rigid SE(3) element representing O \ltimes R^3 network G-torsor holonomy.
#[derive(Clone, Copy, Debug)]
pub struct Se3 {
    pub r: Mat3,
    pub t: Vec3,
}

impl Se3 {
    pub const IDENTITY: Self = Self { r: Mat3::IDENTITY, t: Vec3::ZERO };

    pub const fn new(r: Mat3, t: Vec3) -> Self {
        Self { r, t }
    }

    pub fn mul(self, rhs: Self) -> Self {
        Self { r: self.r.mul(rhs.r), t: self.r.mul_vec3(rhs.t).add(self.t) }
    }

    pub fn inv(self) -> Self {
        let rt = self.r.transpose();
        Self { r: rt, t: rt.mul_vec3(self.t).neg() }
    }

    /// Group commutator [a, b] = a * b * a^-1 * b^-1.
    pub fn commutator(a: Self, b: Self) -> Self {
        a.mul(b).mul(a.inv()).mul(b.inv())
    }
}

/// Column-major 4x4 matrix matching WebGL2 / GLSL mat4.
#[derive(Clone, Copy, Debug)]
pub struct Mat4 {
    pub m: [f32; 16],
}

impl Mat4 {
    pub const IDENTITY: Self = Self {
        m: [
            1.0, 0.0, 0.0, 0.0,
            0.0, 1.0, 0.0, 0.0,
            0.0, 0.0, 1.0, 0.0,
            0.0, 0.0, 0.0, 1.0,
        ],
    };

    /// Crystallographic isometric rolled orthographic View-Projection matrix (v10).
    /// - `vdir` points from origin TOWARD the camera.
    /// - `roll` rotates screen basis around view axis (`[0°, -30°, +60°, +180°]`).
    /// - Portrait viewports (`aspect < 0.85`) gently zoom out to prevent lateral tower clipping,
    ///   while desktop/square viewports (`aspect >= 0.85`) preserve exact `half_h`.
    pub fn ortho_look_rolled(
        vdir: Vec3,
        roll: f32,
        target: Vec3,
        half_h: f32,
        aspect: f32,
    ) -> Self {
        let (right, up, v) = view_basis_rolled(vdir, roll);
        let aspect_c = aspect.max(0.2);
        let eff_half_h = if aspect_c < 0.85 {
            half_h * (0.85 / aspect_c.max(0.45))
        } else {
            half_h
        };
        let half_w = eff_half_h * aspect_c;
        let z_near = -30.0_f32;
        let z_far = 30.0_f32;
        let inv_w = 1.0 / half_w;
        let inv_h = 1.0 / eff_half_h;
        let inv_z = 2.0 / (z_far - z_near);
        let tx = -right.dot(target) * inv_w;
        let ty = -up.dot(target) * inv_h;
        let tz = v.dot(target) * inv_z;
        Self {
            m: [
                right.x * inv_w, up.x * inv_h, -v.x * inv_z, 0.0,
                right.y * inv_w, up.y * inv_h, -v.y * inv_z, 0.0,
                right.z * inv_w, up.z * inv_h, -v.z * inv_z, 0.0,
                tx,              ty,            tz,          1.0,
            ],
        }
    }

    pub fn ortho_look_from_dir(vdir: Vec3, target: Vec3, half_h: f32, aspect: f32) -> Self {
        Self::ortho_look_rolled(vdir, 0.0, target, half_h, aspect)
    }

    pub fn project_ndc(&self, p: Vec3) -> Vec3 {
        let m = &self.m;
        Vec3::new(
            m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12],
            m[1] * p.x + m[5] * p.y + m[9] * p.z + m[13],
            m[2] * p.x + m[6] * p.y + m[10] * p.z + m[14],
        )
    }

    /// Exact row-0 / row-1 screen basis extraction mirroring `POST_FRAG_GLSL`.
    pub fn extract_screen_basis(&self) -> (Vec3, Vec3) {
        let m = &self.m;
        let r = Vec3::new(m[0], m[4], m[8]).normalize();
        let u = Vec3::new(m[1], m[5], m[9]).normalize();
        (r, u)
    }
}

pub fn smoothstep(edge0: f32, edge1: f32, x: f32) -> f32 {
    let denom = (edge1 - edge0).max(1e-7);
    let t = ((x - edge0) / denom).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

pub fn smootherstep(t: f32) -> f32 {
    let u = t.clamp(0.0, 1.0);
    u * u * u * (u * (u * 6.0 - 15.0) + 10.0)
}

pub fn wrap_angle_diff(from: f32, to: f32) -> f32 {
    let mut d = (to - from) % TAU;
    if d > PI {
        d -= TAU;
    } else if d < -PI {
        d += TAU;
    }
    d
}

/// Direction from origin toward camera given azimuth & elevation.
pub fn az_el_to_vdir(az: f32, el: f32) -> Vec3 {
    let (se, ce) = el.sin_cos();
    let (sa, ca) = az.sin_cos();
    Vec3::new(ce * sa, se, ce * ca).normalize()
}

pub fn view_basis_roll0(vdir: Vec3) -> (Vec3, Vec3) {
    let fwd = vdir.normalize().neg();
    let right = fwd.cross(Vec3::Y).normalize();
    let up = right.cross(fwd).normalize();
    (right, up)
}

/// Orthonormal rolled screen basis `(cam_right, cam_up, view_dir)`.
pub fn view_basis_rolled(vdir: Vec3, roll: f32) -> (Vec3, Vec3, Vec3) {
    let v = vdir.normalize();
    let (r0, u0) = view_basis_roll0(v);
    let (sr, cr) = roll.sin_cos();
    let right = r0.scale(cr).add(u0.scale(sr)).normalize();
    let up = r0.scale(-sr).add(u0.scale(cr)).normalize();
    (right, up, v)
}

/// Exact concave tangent inset: inset = r * tan(0.5 * atan2(rise, total_run - inset)).
pub fn solve_ramp_inset(total_run: f32, rise: f32, r: f32) -> f32 {
    let mut ins = 0.0_f32;
    for _ in 0..30 {
        let th = rise.atan2((total_run - ins).max(1e-4));
        ins = r * (0.5 * th).tan();
    }
    ins
}

/// Deterministic XorShift64 PRNG (zero external dependencies).
#[derive(Clone, Copy, Debug)]
pub struct Rng64 {
    state: u64,
}

impl Rng64 {
    pub fn new(seed: u64) -> Self {
        Self { state: if seed == 0 { 0x9E37_79B9_7F4A_7C15 } else { seed } }
    }

    pub fn next_u64(&mut self) -> u64 {
        let mut x = self.state;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.state = x;
        x
    }

    pub fn next_f32(&mut self) -> f32 {
        ((self.next_u64() >> 40) as f32) * (1.0 / 16_777_216.0)
    }

    pub fn range(&mut self, lo: f32, hi: f32) -> f32 {
        lo + (hi - lo) * self.next_f32()
    }
}
