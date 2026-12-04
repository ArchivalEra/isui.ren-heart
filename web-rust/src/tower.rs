use crate::balls::{Orb, DEFAULT_ORB_RADIUS, ORB_COLORS};
use crate::math::{
    az_el_to_vdir, smootherstep, smoothstep, solve_ramp_inset, wrap_angle_diff, Mat4, Quat, Rng64,
    Vec2, Vec3, HALF_PI,
};
use crate::mesh::{
    MeshBuilder, SolidBox, SolidObbY, SolidRamp, KIND_BRONZE, KIND_STONE, V10_ORN_ARCHES,
    V10_ORN_BOXES,
};
use crate::planner::ReplanScratch;

pub const VIEW_COUNT: usize = 4;
pub const MECH_COUNT: usize = 4;
pub const ORB_COUNT: usize = 3;
pub const MAX_NODES: usize = 68;
pub const MAX_EDGES: usize = 80;
pub const DEFAULT_TARGET: Vec3 = Vec3::new(0.0, 0.78, -0.45);
pub const DEFAULT_HALF_H: f32 = 8.20;
pub const STONE_LUMA: f32 = 0.82;

/// Canonical single static mechanism state m*(v) for each of the 4 golden views.
pub const CANONICAL_STATES: [[u8; MECH_COUNT]; VIEW_COUNT] = [
    [0, 0, 0, 0], // View 0: Dawn Citadel (0°)
    [1, 0, 0, 0], // View 1: Sunlit Viaduct (-30°)
    [1, 0, 0, 0], // View 2: Escher Diamond Belfry (+60°, Seam 2A + 2B simultaneously active!)
    [0, 0, 0, 0], // View 3: Inverted Moon Sanctuary (+180°)
];

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum EdgeKind {
    Flat,
    Ramp { inset: f32 },
    /// Exact quarter-circle 90-deg convex bevel wrap: pen == 0.0, gap == 0.0 identically.
    BevelFlip { corner: Vec3, up_a: Vec3, up_b: Vec3 },
    /// Exact 90-deg concave inside-corner tangent pivot (fixed ball center, smooth normal flip).
    ConcaveFlip { center: Vec3, up_a: Vec3, up_b: Vec3 },
    /// Optical seam connecting far endpoint A to foreground endpoint B (zero visual depth jump).
    OpticalSeam {
        view_idx: u8,
        up_a: Vec3,
        up_b: Vec3,
        cut_nrm: Vec3,
        luma_a: f32,
        luma_b: f32,
    },
}

#[derive(Clone, Copy, Debug)]
pub struct RailNode {
    pub name: &'static str,
    pub pos: Vec3,
}

#[derive(Clone, Copy, Debug)]
pub struct RailEdge {
    pub a: usize,
    pub b: usize,
    pub len: f32,
    pub up: Vec3,
    pub kind: EdgeKind,
    /// Up to 2 required mechanism stops: `(mech_idx, required_stop)`, with `mech_idx = -1` unused.
    pub mech_reqs: [(i8, u8); 2],
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MechKind {
    TurntableY,
    ElevatorY,
    SlideXZ,
    TiltRamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MechPhase {
    Idle,
    PendingMove,
    Moving,
}

#[derive(Clone, Copy, Debug)]
pub struct MechState {
    pub kind: MechKind,
    pub stop: u8,
    pub target_stop: u8,
    pub return_to: Option<u8>,
    /// Raw linear time parameter in [0, 1]; `progress = smootherstep(tau)` gives C² kinematics.
    pub tau: f32,
    pub progress: f32,
    pub phase: MechPhase,
    pub duration: f32,
    pub cooldown: f32,
    pub pivot: Vec3,
    pub aux_inset: f32,
}

impl MechState {
    pub fn set_stop_immediate(&mut self, stop: u8) {
        let s = stop.min(1);
        self.stop = s;
        self.target_stop = s;
        self.return_to = None;
        self.tau = f32::from(s);
        self.progress = f32::from(s);
        self.phase = MechPhase::Idle;
    }

    pub fn m3_angle(&self) -> f32 {
        2.0 * self.progress * 1.0_f32.atan2((2.0 - self.aux_inset).max(1e-4))
    }

    pub fn rot_quat(&self) -> Quat {
        match self.kind {
            MechKind::TurntableY => Quat::from_axis_angle(Vec3::Y, HALF_PI * self.progress),
            MechKind::TiltRamp => Quat::from_axis_angle(Vec3::X, -self.m3_angle()),
            MechKind::ElevatorY | MechKind::SlideXZ => Quat::IDENTITY,
        }
    }

    pub fn transform_point(&self, local: Vec3) -> Vec3 {
        match self.kind {
            MechKind::TurntableY => {
                let rel = local.sub(self.pivot);
                self.pivot.add(rel.rot_y(HALF_PI * self.progress))
            }
            MechKind::ElevatorY => local.add(Vec3::new(0.0, 2.0 * self.progress, 0.0)),
            MechKind::SlideXZ => local.add(Vec3::new(1.0 * self.progress, 0.0, 0.0)),
            MechKind::TiltRamp => {
                let rel = local.sub(self.pivot).rot_x_lift_z(self.m3_angle());
                self.pivot.add(rel).add(Vec3::new(0.0, 0.0, self.progress * self.aux_inset))
            }
        }
    }

    pub fn inv_transform_point(&self, world: Vec3) -> Vec3 {
        match self.kind {
            MechKind::TurntableY => {
                let rel = world.sub(self.pivot);
                self.pivot.add(rel.rot_y(-HALF_PI * self.progress))
            }
            MechKind::ElevatorY => world.sub(Vec3::new(0.0, 2.0 * self.progress, 0.0)),
            MechKind::SlideXZ => world.sub(Vec3::new(1.0 * self.progress, 0.0, 0.0)),
            MechKind::TiltRamp => {
                let rel = world
                    .sub(self.pivot)
                    .sub(Vec3::new(0.0, 0.0, self.progress * self.aux_inset));
                self.pivot.add(rel.rot_x_lift_z(-self.m3_angle()))
            }
        }
    }

    pub fn transform_dir(&self, local_dir: Vec3) -> Vec3 {
        match self.kind {
            MechKind::TurntableY => local_dir.rot_y(HALF_PI * self.progress).normalize(),
            MechKind::TiltRamp => local_dir.rot_x_lift_z(self.m3_angle()).normalize(),
            MechKind::ElevatorY | MechKind::SlideXZ => local_dir.normalize(),
        }
    }

    pub fn inv_transform_dir(&self, world_dir: Vec3) -> Vec3 {
        match self.kind {
            MechKind::TurntableY => world_dir.rot_y(-HALF_PI * self.progress).normalize(),
            MechKind::TiltRamp => world_dir.rot_x_lift_z(-self.m3_angle()).normalize(),
            MechKind::ElevatorY | MechKind::SlideXZ => world_dir.normalize(),
        }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct GoldenView {
    pub name: &'static str,
    pub az: f32,
    pub el: f32,
    pub roll: f32,
    pub half_h: f32,
    pub shift: Vec3,
}

impl GoldenView {
    pub fn view_dir(&self) -> Vec3 {
        az_el_to_vdir(self.az, self.el)
    }

    pub fn vp(&self, aspect: f32) -> Mat4 {
        Mat4::ortho_look_rolled(self.view_dir(), self.roll, DEFAULT_TARGET, self.half_h, aspect)
    }
}

/// Smooth 2.45 s quintic `smootherstep` camera rig with crystallographic isometric rolls `[0°, -30°, +60°, +180°]`.
#[derive(Clone, Copy, Debug)]
pub struct CameraRig {
    pub az: f32,
    pub el: f32,
    pub roll: f32,
    pub start_az: f32,
    pub start_el: f32,
    pub start_roll: f32,
    pub target_view: usize,
    pub t: f32,
    pub duration: f32,
    pub half_h: f32,
    pub manual_orbit: bool,
}

impl CameraRig {
    pub fn new(views: &[GoldenView; VIEW_COUNT]) -> Self {
        Self {
            az: views[0].az,
            el: views[0].el,
            roll: views[0].roll,
            start_az: views[0].az,
            start_el: views[0].el,
            start_roll: views[0].roll,
            target_view: 0,
            t: 1.0,
            duration: 2.45,
            half_h: views[0].half_h,
            manual_orbit: false,
        }
    }

    pub fn view_dir(&self) -> Vec3 {
        az_el_to_vdir(self.az, self.el)
    }

    pub fn vp(&self, aspect: f32) -> Mat4 {
        Mat4::ortho_look_rolled(self.view_dir(), self.roll, DEFAULT_TARGET, self.half_h, aspect)
    }

    pub fn active_view_mask(&self, views: &[GoldenView; VIEW_COUNT]) -> u8 {
        let cur = self.view_dir();
        let mut mask = 0_u8;
        let cos_thresh = 1.5_f32.to_radians().cos();
        for (vi, gv) in views.iter().enumerate() {
            if cur.dot(gv.view_dir()) >= cos_thresh {
                mask |= 1_u8 << vi;
            }
        }
        mask
    }

    pub fn switch_to(&mut self, view_idx: usize) {
        self.target_view = view_idx % VIEW_COUNT;
        self.start_az = self.az;
        self.start_el = self.el;
        self.start_roll = self.roll;
        self.t = 0.0;
        self.manual_orbit = false;
    }

    pub fn set_immediate(&mut self, views: &[GoldenView; VIEW_COUNT], view_idx: usize) {
        let vi = view_idx % VIEW_COUNT;
        self.target_view = vi;
        self.az = views[vi].az;
        self.el = views[vi].el;
        self.roll = views[vi].roll;
        self.start_az = self.az;
        self.start_el = self.el;
        self.start_roll = self.roll;
        self.t = 1.0;
        self.manual_orbit = false;
    }

    pub fn drag_orbit(&mut self, d_az: f32, d_el: f32) {
        self.az += d_az;
        self.el = (self.el + d_el).clamp(-1.20, 1.20);
        self.t = 1.0;
        self.manual_orbit = true;
    }

    pub fn step(&mut self, views: &[GoldenView; VIEW_COUNT], dt: f32) {
        if self.manual_orbit || self.t >= 1.0 {
            return;
        }
        self.t = (self.t + dt / self.duration.max(0.05)).min(1.0);
        let u = smootherstep(self.t);
        let tv = &views[self.target_view];
        let daz = wrap_angle_diff(self.start_az, tv.az);
        let drl = wrap_angle_diff(self.start_roll, tv.roll);
        self.az = self.start_az + daz * u;
        self.el = self.start_el + (tv.el - self.start_el) * u;
        self.roll = self.start_roll + drl * u;
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Plaque {
    pub id: u8,
    pub view_idx: usize,
    pub center: Vec3,
    pub normal: Vec3,
    pub u_axis: Vec3,
    pub v_axis: Vec3,
    pub half_w: f32,
    pub half_h: f32,
    pub is_link: bool,
    pub title: &'static str,
}

impl Plaque {
    pub fn hit_test_ndc(&self, ndc_x: f32, ndc_y: f32, vp: &Mat4, vdir: Vec3) -> bool {
        if self.normal.dot(vdir) <= 0.10 {
            return false;
        }
        let corners = [
            self.center.sub(self.u_axis.scale(self.half_w)).sub(self.v_axis.scale(self.half_h)),
            self.center.add(self.u_axis.scale(self.half_w)).sub(self.v_axis.scale(self.half_h)),
            self.center.add(self.u_axis.scale(self.half_w)).add(self.v_axis.scale(self.half_h)),
            self.center.sub(self.u_axis.scale(self.half_w)).add(self.v_axis.scale(self.half_h)),
        ];
        let p2: [Vec2; 4] = [
            { let q = vp.project_ndc(corners[0]); Vec2::new(q.x, q.y) },
            { let q = vp.project_ndc(corners[1]); Vec2::new(q.x, q.y) },
            { let q = vp.project_ndc(corners[2]); Vec2::new(q.x, q.y) },
            { let q = vp.project_ndc(corners[3]); Vec2::new(q.x, q.y) },
        ];
        let pt = Vec2::new(ndc_x, ndc_y);
        let mut pos = 0_i32;
        let mut neg = 0_i32;
        for i in 0..4 {
            let a = p2[i];
            let b = p2[(i + 1) % 4];
            let cross = (b.x - a.x) * (pt.y - a.y) - (b.y - a.y) * (pt.x - a.x);
            if cross >= -1e-4 {
                pos += 1;
            }
            if cross <= 1e-4 {
                neg += 1;
            }
        }
        pos == 4 || neg == 4
    }
}

#[derive(Clone, Copy, Debug)]
pub struct SeamMeta {
    pub edge_idx: usize,
    pub view_idx: usize,
    pub center_a: Vec3,
    pub center_b: Vec3,
    pub shift: Vec3,
}

#[derive(Clone)]
pub struct MonumentWorld {
    pub views: [GoldenView; VIEW_COUNT],
    pub cam: CameraRig,
    pub mechs: [MechState; MECH_COUNT],
    pub static_boxes: Vec<SolidBox>,
    pub static_ramps: Vec<SolidRamp>,
    pub nodes: Vec<RailNode>,
    pub edges: Vec<RailEdge>,
    pub node_adj: Vec<Vec<(usize, usize)>>,
    pub seam_metas: Vec<SeamMeta>,
    /// Canonical single-state edge visibility mirror `edge_vis[vi][ei]`.
    pub edge_vis: [[f32; MAX_EDGES]; VIEW_COUNT],
    /// Exact 16-state edge visibility table `edge_vis_state[state_bits][vi][ei]`.
    pub edge_vis_state: [[[f32; MAX_EDGES]; VIEW_COUNT]; 16],
    /// Seam-quotient Hopcroft-Tarjan core BCC edges & nodes for each view.
    pub core_edge: [[bool; MAX_EDGES]; VIEW_COUNT],
    pub core_nodes: [Vec<usize>; VIEW_COUNT],
    pub core_beta1: [isize; VIEW_COUNT],
    pub core_len: [f32; VIEW_COUNT],
    pub plaques: [Plaque; 3],
    pub orbs: [Orb; ORB_COUNT],
    pub vbo: Vec<f32>,
    pub rng: Rng64,
    pub scratch: ReplanScratch,
    pub time: f32,
    pub frame_count: u32,
    pub inset_12: f32,
    pub inset_belf: f32,
    pub last_tapped_plaque: i32,
    pub ssaa_scale: f32,
    // Graph-HEDAC coverage diffusion fields
    pub hedac_visit: [f32; MAX_NODES],
    pub hedac_heat: [f32; MAX_NODES],
    // Hero-Seam choreography state
    pub hero_timer: f32,
    pub hero_done: bool,
    pub was_steady: bool,
    pub seg_hero_hit: bool,
    // Runtime telemetry (Suites 4B & 5B + Artin B3 braiding)
    pub seam_crossings: u32,
    pub seam_views_mask: u8,
    pub mech_rides: [u32; MECH_COUNT],
    pub m0_underside_rides: u32,
    pub rider_frames: u32,
    pub braid_swaps: u32,
    pub uturn_count: u32,
    pub last_x_order: Option<[usize; ORB_COUNT]>,
}

impl MonumentWorld {
    pub fn build() -> Self {
        Self::build_with_seed(101)
    }

    pub fn build_with_seed(seed: u64) -> Self {
        let el_iso = (1.0_f32 / 2.0_f32.sqrt()).atan();
        let views = [
            GoldenView {
                name: "Dawn Citadel",
                az: 45.0_f32.to_radians(),
                el: el_iso,
                roll: 0.0_f32.to_radians(),
                half_h: DEFAULT_HALF_H,
                shift: Vec3::new(2.0, 2.0, 2.0),
            },
            GoldenView {
                name: "Sunlit Viaduct",
                az: (-45.0_f32).to_radians(),
                el: el_iso,
                roll: (-30.0_f32).to_radians(),
                half_h: DEFAULT_HALF_H,
                shift: Vec3::new(-2.0, 2.0, 2.0),
            },
            GoldenView {
                name: "Escher Diamond Belfry",
                az: (-135.0_f32).to_radians(),
                el: el_iso,
                roll: 60.0_f32.to_radians(),
                half_h: DEFAULT_HALF_H,
                shift: Vec3::new(-2.0, 2.0, -2.0),
            },
            GoldenView {
                name: "Inverted Moon Sanctuary",
                az: 45.0_f32.to_radians(),
                el: -el_iso,
                roll: 180.0_f32.to_radians(),
                half_h: DEFAULT_HALF_H,
                shift: Vec3::new(1.5, -1.5, 1.5),
            },
        ];

        let r = DEFAULT_ORB_RADIUS;
        let bx = -2.0 + r; // -1.72
        let by = 2.5 + r;  // 2.78
        let inset_12 = solve_ramp_inset(2.0, 1.0, r);
        let inset_belf = solve_ramp_inset(0.97, 0.65, r);

        let mechs = [
            MechState {
                kind: MechKind::TurntableY,
                stop: 0,
                target_stop: 0,
                return_to: None,
                tau: 0.0,
                progress: 0.0,
                phase: MechPhase::Idle,
                duration: 0.80,
                cooldown: 0.60,
                pivot: Vec3::new(0.0, 0.15, 0.0),
                aux_inset: 0.0,
            },
            MechState {
                kind: MechKind::ElevatorY,
                stop: 0,
                target_stop: 0,
                return_to: None,
                tau: 0.0,
                progress: 0.0,
                phase: MechPhase::Idle,
                duration: 0.80,
                cooldown: 1.30,
                pivot: Vec3::new(3.0, 0.0, 0.0),
                aux_inset: 0.0,
            },
            MechState {
                kind: MechKind::SlideXZ,
                stop: 0,
                target_stop: 0,
                return_to: None,
                tau: 0.0,
                progress: 0.0,
                phase: MechPhase::Idle,
                duration: 0.64,
                cooldown: 0.45,
                pivot: Vec3::new(-3.0, 2.15, 0.0),
                aux_inset: 0.0,
            },
            MechState {
                kind: MechKind::TiltRamp,
                stop: 0,
                target_stop: 0,
                return_to: None,
                tau: 0.0,
                progress: 0.0,
                phase: MechPhase::Idle,
                duration: 0.74,
                cooldown: 0.15,
                pivot: Vec3::new(3.0, 1.5, -2.5),
                aux_inset: inset_12,
            },
        ];

        // --- 20 ZERO-OVERLAP STATIC CORE SOLIDS (T = 0.70 u, + 2 ramps + 4 mechs = 26 core solids) ---
        let l = STONE_LUMA;
        let static_boxes = vec![
            SolidBox::new(Vec3::new(-3.5, -0.2, -3.5), Vec3::new(-2.5, 0.5,  2.5), l, -1), // 0  W_Gal
            SolidBox::new(Vec3::new(-3.5, -0.2,  2.5), Vec3::new(-2.5, 2.5,  3.5), l, -1), // 1  SW_Tower
            SolidBox::new(Vec3::new(-2.5, -0.2,  1.5), Vec3::new(-1.5, 0.5,  2.5), l, -1), // 2  SW_Bypass
            SolidBox::new(Vec3::new(-2.5, -0.2,  2.5), Vec3::new( 2.5, 0.5,  3.5), l, -1), // 3  S_Gal
            SolidBox::new(Vec3::new(-2.5, -0.2, -3.5), Vec3::new( 2.5, 0.5, -2.5), l, -1), // 4  N_Gal
            SolidBox::new(Vec3::new( 2.5, -0.2, -3.5), Vec3::new( 3.5, 0.5, -0.5), l, -1), // 5  E_Gal_N
            SolidBox::new(Vec3::new( 2.5, -0.2,  0.5), Vec3::new( 3.5, 0.5,  3.5), l, -1), // 6  E_Gal_S
            SolidBox::new(Vec3::new(-2.5, -0.2, -0.5), Vec3::new(-1.5, 0.5,  0.5), l, -1), // 7  Dock_W
            SolidBox::new(Vec3::new( 1.5, -0.2, -0.5), Vec3::new( 2.5, 0.5,  0.5), l, -1), // 8  Dock_E
            SolidBox::new(Vec3::new(-0.5, -0.2, -2.5), Vec3::new( 0.5, 0.5, -1.5), l, -1), // 9  Dock_N
            SolidBox::new(Vec3::new(-0.5, -0.2,  1.5), Vec3::new( 0.5, 0.5,  2.5), l, -1), // 10 Dock_S
            SolidBox::new(Vec3::new(-0.5,  1.8, -3.5), Vec3::new( 0.5, 2.5, -0.5), l, -1), // 11 Up_B0A_N
            SolidBox::new(Vec3::new(  bx,  0.5, -3.5), Vec3::new(-1.22, 3.15, -2.5), l, -1), // 12 Belfry_Twr
            SolidBox::new(Vec3::new(-1.22, 1.8, -3.5), Vec3::new(-0.5, 2.5, -2.5), l, -1), // 13 Belfry_Base
            SolidBox::new(Vec3::new( 2.5,  0.5, -3.5), Vec3::new( 3.5, 1.5, -2.5), l, -1), // 14 NE_Mid_Plat
            SolidBox::new(Vec3::new(-3.5,  1.8, -3.5), Vec3::new(  bx, 2.5, -2.5), l, -1), // 15 Up_NW_Arm
            SolidBox::new(Vec3::new(-3.5,  1.8, -2.5), Vec3::new(-2.5, 2.5, -0.5), l, -1), // 16 Up_W_North
            SolidBox::new(Vec3::new(-3.5,  1.8,  0.5), Vec3::new(-2.5, 2.5,  2.5), l, -1), // 17 Up_SW_Deck
            SolidBox::new(Vec3::new( 1.5, -1.7,  2.5), Vec3::new( 3.5, -1.0, 3.5), l, -1), // 18 Low_SE_Crypt
            SolidBox::new(Vec3::new( 2.5, -1.0,  2.5), Vec3::new( 3.5, -0.2, 3.5), l, -1), // 19 Low_SE_Pier
        ];

        // --- 2 MONOLITHIC SMOOTH STONE RAMPS (thick = 0.55 >= 0.50 u, zero step sawtooth!) ---
        let static_ramps = vec![
            SolidRamp::new(
                Vec3::new(0.50, 2.50, -3.00),
                Vec3::new(2.50 - inset_12, 1.50, -3.00),
                0.50,
                0.55,
                l,
                -1,
            ),
            SolidRamp::new(
                Vec3::new(-1.22, 3.15, -3.00),
                Vec3::new(-0.25 - inset_belf, 2.50, -3.00),
                0.50,
                0.55,
                l,
                -1,
            ),
        ];

        // --- 3 RIGHT-HANDED UNOCCLUDED CARVED STONE PLAQUES (u x v == n, 9/9 clear!) ---
        let plaques = [
            Plaque {
                id: 0,
                view_idx: 0,
                center: Vec3::new(1.20, 0.15, 3.501),
                normal: Vec3::Z,
                u_axis: Vec3::X,
                v_axis: Vec3::Y,
                half_w: 0.36,
                half_h: 0.20,
                is_link: false,
                title: "I · DAWN CITADEL",
            },
            Plaque {
                id: 1,
                view_idx: 1,
                center: Vec3::new(-3.501, 2.15, -1.50),
                normal: Vec3::NEG_X,
                u_axis: Vec3::Z,
                v_axis: Vec3::Y,
                half_w: 0.36,
                half_h: 0.20,
                is_link: false,
                title: "II · SUNLIT VIADUCT",
            },
            Plaque {
                id: 2,
                view_idx: 2,
                center: Vec3::new(-2.60, 2.15, -3.501),
                normal: Vec3::NEG_Z,
                u_axis: Vec3::NEG_X,
                v_axis: Vec3::Y,
                half_w: 0.36,
                half_h: 0.20,
                is_link: true,
                title: "III · ESCHER BELFRY ↗",
            },
        ];

        // --- 68 MULTI-GRAVITY RAIL NODES (v10 T=0.70 closed core loop!) ---
        let nodes = vec![
            // 0..15 Middle +Y
            RailNode { name: "NW_CORN",      pos: Vec3::new(-3.0, 0.5, -3.0) },  // 0
            RailNode { name: "A0A",          pos: Vec3::new(-2.5, 0.5, -3.0) },  // 1
            RailNode { name: "W_MID",        pos: Vec3::new(-3.0, 0.5,  0.0) },  // 2
            RailNode { name: "SW_W",         pos: Vec3::new(-3.0, 0.5,  2.0) },  // 3
            RailNode { name: "SW_EDGE_W",    pos: Vec3::new(-3.5, 0.5,  2.0) },  // 4
            RailNode { name: "SW_BYPASS",    pos: Vec3::new(-2.0, 0.5,  2.0) },  // 5
            RailNode { name: "SW_S",         pos: Vec3::new(-2.0, 0.5,  3.0) },  // 6
            RailNode { name: "A2B",          pos: Vec3::new(-0.5, 0.5,  3.0) },  // 7
            RailNode { name: "S_MID_T",      pos: Vec3::new( 0.0, 0.5,  3.0) },  // 8
            RailNode { name: "SE_CORN",      pos: Vec3::new( 3.0, 0.5,  3.0) },  // 9
            RailNode { name: "M3_BOT",       pos: Vec3::new( 3.0, 0.5, -0.5) },  // 10
            RailNode { name: "M1_LOW",       pos: Vec3::new( 3.0, 0.5,  0.0) },  // 11
            RailNode { name: "A2A",          pos: Vec3::new( 0.0, 0.5, -0.5) },  // 12
            RailNode { name: "N_DOCK",       pos: Vec3::new( 0.0, 0.5, -2.0) },  // 13
            RailNode { name: "A1",           pos: Vec3::new(-0.5, 0.5, -2.0) },  // 14
            RailNode { name: "A0B",          pos: Vec3::new( 0.5, 0.5, -2.0) },  // 15
            // 16..36 Upper +Y & Belfry -X
            RailNode { name: "B0A",          pos: Vec3::new(-0.5,  2.5, -1.0) }, // 16
            RailNode { name: "UP_B0A_E",     pos: Vec3::new( 0.25, 2.5, -1.0) }, // 17
            RailNode { name: "UP_N_JCT",     pos: Vec3::new( 0.25, 2.5, -3.0) }, // 18
            RailNode { name: "RAMP12_TOP",   pos: Vec3::new( 0.5,  2.5, -3.0) }, // 19
            RailNode { name: "RAMP12_BOT",   pos: Vec3::new( 2.5,  1.5, -3.0) }, // 20
            RailNode { name: "M3_HINGE",     pos: Vec3::new( 3.0,  1.5, -2.5) }, // 21
            RailNode { name: "M3_HI",        pos: Vec3::new( 3.0,  2.5, -0.5) }, // 22
            RailNode { name: "M1_HI",        pos: Vec3::new( 3.0,  2.5,  0.0) }, // 23
            RailNode { name: "B0B",          pos: Vec3::new( 2.5,  2.5,  0.0) }, // 24
            RailNode { name: "BELF_BOT",     pos: Vec3::new(-0.25, 2.5, -3.0) }, // 25
            RailNode { name: "BELF_TOP_E",   pos: Vec3::new(-1.22, 3.15,-3.0) }, // 26
            RailNode { name: "BELF_TOP_W",   pos: Vec3::new(bx,    3.15,-3.0) }, // 27
            RailNode { name: "BELF_WAL_T",   pos: Vec3::new(bx,    3.15,-3.0) }, // 28
            RailNode { name: "B2A",          pos: Vec3::new(bx,    by,  -2.5) }, // 29
            RailNode { name: "BELF_CONC_W",  pos: Vec3::new(bx,    by,  -3.0) }, // 30
            RailNode { name: "BELF_CONC_F",  pos: Vec3::new(-2.0,  2.5, -3.0) }, // 31
            RailNode { name: "UP_NW_CORN",   pos: Vec3::new(-3.0,  2.5, -3.0) }, // 32
            RailNode { name: "B1",           pos: Vec3::new(-2.5,  2.5,  0.0) }, // 33
            RailNode { name: "B2B",          pos: Vec3::new(-2.5,  2.5,  1.0) }, // 34
            RailNode { name: "SW_TWR_WX",    pos: Vec3::new(-3.5,  2.5,  2.7) }, // 35
            RailNode { name: "SW_TWR_PZ",    pos: Vec3::new(-3.0,  2.5,  3.5) }, // 36
            // 37..45 SW Tower +Z & -X (T=0.70 mid-height y = 0.15, underside y = -0.20)
            RailNode { name: "SW_PZ_T",      pos: Vec3::new(-3.0,  2.5,  3.5) }, // 37
            RailNode { name: "SW_PZ_B",      pos: Vec3::new(-3.0,  0.15, 3.5) }, // 38
            RailNode { name: "SW_PZ_M",      pos: Vec3::new(-2.0,  0.15, 3.5) }, // 39
            RailNode { name: "SW_PZ_UP",     pos: Vec3::new(-2.0,  0.5,  3.5) }, // 40
            RailNode { name: "SW_PY_IN",     pos: Vec3::new(-2.0,  0.5,  3.5) }, // 41
            RailNode { name: "SW_NX_T",      pos: Vec3::new(-3.5,  2.5,  2.7) }, // 42
            RailNode { name: "SW_NX_B",      pos: Vec3::new(-3.5,  0.15, 2.7) }, // 43
            RailNode { name: "SW_NX_MID",    pos: Vec3::new(-3.5,  0.5,  2.0) }, // 44
            RailNode { name: "W_NX_UND",     pos: Vec3::new(-3.5, -0.2,  0.0) }, // 45
            // 46..63 Lower -Y Sanctuary & SE Crypt +X
            RailNode { name: "W_UND_E",      pos: Vec3::new(-3.5, -0.2,  0.0) }, // 46
            RailNode { name: "W_UND_MID",    pos: Vec3::new(-3.0, -0.2,  0.0) }, // 47
            RailNode { name: "NW_UND",       pos: Vec3::new(-3.0, -0.2, -3.0) }, // 48
            RailNode { name: "NE_UND",       pos: Vec3::new( 3.0, -0.2, -3.0) }, // 49
            RailNode { name: "M1_UND",       pos: Vec3::new( 3.0, -0.2,  0.0) }, // 50
            RailNode { name: "SE_UND_I",     pos: Vec3::new( 3.0, -0.2,  2.0) }, // 51
            RailNode { name: "SE_UND_X",     pos: Vec3::new( 3.5, -0.2,  2.0) }, // 52
            RailNode { name: "SW_UND_W",     pos: Vec3::new(-3.0, -0.2,  2.0) }, // 53
            RailNode { name: "SW_UND_B",     pos: Vec3::new(-2.0, -0.2,  2.0) }, // 54
            RailNode { name: "SW_UND_S",     pos: Vec3::new(-2.0, -0.2,  3.0) }, // 55
            RailNode { name: "S_UND_MID",    pos: Vec3::new( 0.0, -0.2,  3.0) }, // 56
            RailNode { name: "A3",           pos: Vec3::new( 0.0, -0.2,  1.5) }, // 57
            RailNode { name: "B3",           pos: Vec3::new( 1.5, -1.7,  3.0) }, // 58
            RailNode { name: "CRYPT_UND_E",  pos: Vec3::new( 3.5, -1.7,  3.0) }, // 59
            RailNode { name: "CRYPT_PX_B",   pos: Vec3::new( 3.5, -1.7,  3.0) }, // 60
            RailNode { name: "CRYPT_PX_T",   pos: Vec3::new( 3.5, -0.2,  3.0) }, // 61
            RailNode { name: "SE_PX_MID",    pos: Vec3::new( 3.5, -0.2,  2.0) }, // 62
            RailNode { name: "N_UND_MID",    pos: Vec3::new( 0.0, -0.2, -3.0) }, // 63
            // 64..67 S_Gal +Z->-Y front wrap & SE_Crypt +X->+Y wrap
            RailNode { name: "SGAL_PZ_BOT",  pos: Vec3::new(-2.0, -0.2,  3.5) }, // 64
            RailNode { name: "SGAL_UND_OUT", pos: Vec3::new(-2.0, -0.2,  3.5) }, // 65
            RailNode { name: "SE_PX_TOP",    pos: Vec3::new( 3.5,  0.5,  3.0) }, // 66
            RailNode { name: "SE_PY_OUT",    pos: Vec3::new( 3.5,  0.5,  3.0) }, // 67
        ];

        let mut edges = Vec::with_capacity(MAX_EDGES);
        let no_req = [(-1_i8, 0_u8), (-1_i8, 0_u8)];
        let req1 = |m: i8, s: u8| [(m, s), (-1_i8, 0_u8)];
        let req2 = |m0: i8, s0: u8, m1: i8, s1: u8| [(m0, s0), (m1, s1)];
        let push_e = |es: &mut Vec<RailEdge>, a: usize, b: usize, up: Vec3, kind: EdgeKind, mech_reqs: [(i8, u8); 2]| {
            let len = match kind {
                EdgeKind::BevelFlip { .. } => HALF_PI * r,
                EdgeKind::ConcaveFlip { .. } => 0.08,
                EdgeKind::OpticalSeam { .. } => 0.05,
                EdgeKind::Flat | EdgeKind::Ramp { .. } => nodes[b].pos.dist(nodes[a].pos),
            };
            es.push(RailEdge { a, b, len, up, kind, mech_reqs });
        };

        // 0..15 Middle +Y
        push_e(&mut edges, 0, 1, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 0, 2, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 2, 3, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 3, 4, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 3, 5, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 5, 6, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 6, 7, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 7, 8, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 8, 9, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 9, 11, Vec3::Y, EdgeKind::Flat, req1(1, 0));
        push_e(&mut edges, 10, 11, Vec3::Y, EdgeKind::Flat, req1(1, 0));
        push_e(&mut edges, 2, 11, Vec3::Y, EdgeKind::Flat, req2(0, 0, 1, 0));
        push_e(&mut edges, 8, 12, Vec3::Y, EdgeKind::Flat, req1(0, 1));
        push_e(&mut edges, 12, 13, Vec3::Y, EdgeKind::Flat, req1(0, 1));
        push_e(&mut edges, 13, 14, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 13, 15, Vec3::Y, EdgeKind::Flat, no_req);

        // 16..36 Upper +Y, smooth ramps & Belfry
        push_e(&mut edges, 16, 17, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 17, 18, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 18, 19, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 19, 20, Vec3::Y, EdgeKind::Ramp { inset: inset_12 }, no_req);
        push_e(&mut edges, 20, 21, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 21, 10, Vec3::Y, EdgeKind::Ramp { inset: inset_12 }, req1(3, 0));
        push_e(&mut edges, 21, 22, Vec3::Y, EdgeKind::Ramp { inset: inset_12 }, req1(3, 1));
        push_e(&mut edges, 22, 23, Vec3::Y, EdgeKind::Flat, req1(1, 1));
        push_e(&mut edges, 23, 24, Vec3::Y, EdgeKind::Flat, req1(1, 1));
        push_e(&mut edges, 18, 25, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 25, 26, Vec3::Y, EdgeKind::Ramp { inset: inset_belf }, no_req);
        push_e(&mut edges, 26, 27, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 27, 28, Vec3::Y.add(Vec3::NEG_X).normalize(), EdgeKind::BevelFlip { corner: Vec3::new(bx, 3.15, -3.0), up_a: Vec3::Y, up_b: Vec3::NEG_X }, no_req);
        push_e(&mut edges, 28, 30, Vec3::NEG_X, EdgeKind::Flat, no_req);
        push_e(&mut edges, 29, 30, Vec3::NEG_X, EdgeKind::Flat, no_req);
        push_e(&mut edges, 30, 31, Vec3::NEG_X.add(Vec3::Y).normalize(), EdgeKind::ConcaveFlip { center: Vec3::new(-2.0, by, -3.0), up_a: Vec3::NEG_X, up_b: Vec3::Y }, no_req);
        push_e(&mut edges, 31, 32, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 32, 33, Vec3::Y, EdgeKind::Flat, req1(2, 0));
        push_e(&mut edges, 33, 34, Vec3::Y, EdgeKind::Flat, req1(2, 0));
        push_e(&mut edges, 34, 35, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 34, 36, Vec3::Y, EdgeKind::Flat, no_req);

        // 37..48 SW Tower +Z / -X
        push_e(&mut edges, 36, 37, Vec3::Y.add(Vec3::Z).normalize(), EdgeKind::BevelFlip { corner: Vec3::new(-3.0, 2.5, 3.5), up_a: Vec3::Y, up_b: Vec3::Z }, no_req);
        push_e(&mut edges, 37, 38, Vec3::Z, EdgeKind::Flat, no_req);
        push_e(&mut edges, 38, 39, Vec3::Z, EdgeKind::Flat, no_req);
        push_e(&mut edges, 39, 40, Vec3::Z, EdgeKind::Flat, no_req);
        push_e(&mut edges, 40, 41, Vec3::Z.add(Vec3::Y).normalize(), EdgeKind::BevelFlip { corner: Vec3::new(-2.0, 0.5, 3.5), up_a: Vec3::Z, up_b: Vec3::Y }, no_req);
        push_e(&mut edges, 41, 6, Vec3::Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 35, 42, Vec3::Y.add(Vec3::NEG_X).normalize(), EdgeKind::BevelFlip { corner: Vec3::new(-3.5, 2.5, 2.7), up_a: Vec3::Y, up_b: Vec3::NEG_X }, no_req);
        push_e(&mut edges, 42, 43, Vec3::NEG_X, EdgeKind::Flat, no_req);
        push_e(&mut edges, 43, 44, Vec3::NEG_X, EdgeKind::Flat, no_req);
        push_e(&mut edges, 44, 4, Vec3::NEG_X.add(Vec3::Y).normalize(), EdgeKind::BevelFlip { corner: Vec3::new(-3.5, 0.5, 2.0), up_a: Vec3::NEG_X, up_b: Vec3::Y }, no_req);
        push_e(&mut edges, 43, 45, Vec3::NEG_X, EdgeKind::Flat, no_req);
        push_e(&mut edges, 45, 46, Vec3::NEG_X.add(Vec3::NEG_Y).normalize(), EdgeKind::BevelFlip { corner: Vec3::new(-3.5, -0.2, 0.0), up_a: Vec3::NEG_X, up_b: Vec3::NEG_Y }, no_req);

        // 49..67 Lower -Y Sanctuary & SE Crypt +X
        push_e(&mut edges, 46, 47, Vec3::NEG_Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 47, 48, Vec3::NEG_Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 48, 63, Vec3::NEG_Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 63, 49, Vec3::NEG_Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 49, 50, Vec3::NEG_Y, EdgeKind::Flat, req1(1, 0));
        push_e(&mut edges, 50, 51, Vec3::NEG_Y, EdgeKind::Flat, req1(1, 0));
        push_e(&mut edges, 51, 52, Vec3::NEG_Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 47, 50, Vec3::NEG_Y, EdgeKind::Flat, req2(0, 0, 1, 0));
        push_e(&mut edges, 56, 63, Vec3::NEG_Y, EdgeKind::Flat, req1(0, 1));
        push_e(&mut edges, 47, 53, Vec3::NEG_Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 53, 54, Vec3::NEG_Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 54, 55, Vec3::NEG_Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 55, 56, Vec3::NEG_Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 56, 57, Vec3::NEG_Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 58, 59, Vec3::NEG_Y, EdgeKind::Flat, no_req);
        push_e(&mut edges, 59, 60, Vec3::NEG_Y.add(Vec3::X).normalize(), EdgeKind::BevelFlip { corner: Vec3::new(3.5, -1.7, 3.0), up_a: Vec3::NEG_Y, up_b: Vec3::X }, no_req);
        push_e(&mut edges, 60, 61, Vec3::X, EdgeKind::Flat, no_req);
        push_e(&mut edges, 61, 62, Vec3::X, EdgeKind::Flat, no_req);
        push_e(&mut edges, 62, 52, Vec3::X.add(Vec3::NEG_Y).normalize(), EdgeKind::BevelFlip { corner: Vec3::new(3.5, -0.2, 2.0), up_a: Vec3::X, up_b: Vec3::NEG_Y }, no_req);

        // 68..73 6 Optical Seams (Li_dot = -0.5774 < -0.15 for all 6!)
        push_e(&mut edges, 1, 16, Vec3::Y, EdgeKind::OpticalSeam { view_idx: 0, up_a: Vec3::Y, up_b: Vec3::Y, cut_nrm: Vec3::NEG_X, luma_a: l, luma_b: l }, no_req);
        push_e(&mut edges, 15, 24, Vec3::Y, EdgeKind::OpticalSeam { view_idx: 0, up_a: Vec3::Y, up_b: Vec3::Y, cut_nrm: Vec3::NEG_X, luma_a: l, luma_b: l }, req1(1, 1));
        push_e(&mut edges, 14, 33, Vec3::Y, EdgeKind::OpticalSeam { view_idx: 1, up_a: Vec3::Y, up_b: Vec3::Y, cut_nrm: Vec3::X, luma_a: l, luma_b: l }, req1(2, 0));
        push_e(&mut edges, 12, 29, Vec3::Y, EdgeKind::OpticalSeam { view_idx: 2, up_a: Vec3::Y, up_b: Vec3::NEG_X, cut_nrm: Vec3::Z, luma_a: l, luma_b: l }, req1(0, 1));
        push_e(&mut edges, 7, 34, Vec3::Y, EdgeKind::OpticalSeam { view_idx: 2, up_a: Vec3::Y, up_b: Vec3::Y, cut_nrm: Vec3::X, luma_a: l, luma_b: l }, no_req);
        push_e(&mut edges, 57, 58, Vec3::NEG_Y, EdgeKind::OpticalSeam { view_idx: 3, up_a: Vec3::NEG_Y, up_b: Vec3::NEG_Y, cut_nrm: Vec3::NEG_X, luma_a: l, luma_b: l }, no_req);

        // 74..76 S_Gal +Z -> -Y front wrap
        push_e(&mut edges, 39, 64, Vec3::Z, EdgeKind::Flat, no_req);
        push_e(&mut edges, 64, 65, Vec3::Z.add(Vec3::NEG_Y).normalize(), EdgeKind::BevelFlip { corner: Vec3::new(-2.0, -0.2, 3.5), up_a: Vec3::Z, up_b: Vec3::NEG_Y }, no_req);
        push_e(&mut edges, 65, 55, Vec3::NEG_Y, EdgeKind::Flat, no_req);

        // 77..79 SE Crypt +X -> +Y corner wrap (completes 68/80 closed core loop!)
        push_e(&mut edges, 61, 66, Vec3::X, EdgeKind::Flat, no_req);
        push_e(&mut edges, 66, 67, Vec3::X.add(Vec3::Y).normalize(), EdgeKind::BevelFlip { corner: Vec3::new(3.5, 0.5, 3.0), up_a: Vec3::X, up_b: Vec3::Y }, no_req);
        push_e(&mut edges, 67, 9, Vec3::Y, EdgeKind::Flat, no_req);

        // Build adjacency list & optical seam metadata
        let mut node_adj = vec![Vec::new(); nodes.len()];
        let mut seam_metas = Vec::with_capacity(6);
        for (ei, e) in edges.iter().enumerate() {
            node_adj[e.a].push((e.b, ei));
            node_adj[e.b].push((e.a, ei));
            if let EdgeKind::OpticalSeam { view_idx, up_a, up_b, .. } = e.kind {
                let ca = nodes[e.a].pos.add(up_a.scale(r));
                let cb = nodes[e.b].pos.add(up_b.scale(r));
                seam_metas.push(SeamMeta {
                    edge_idx: ei,
                    view_idx: usize::from(view_idx),
                    center_a: ca,
                    center_b: cb,
                    shift: cb.sub(ca),
                });
            }
        }

        // Build Single Static 12-Float VBO ONCE
        let vbo = Self::build_vbo(&static_boxes, &static_ramps, &plaques, inset_12);

        // 3 Macaron Ceramic Orbs placed on cleanly separated View 0 landmarks (speeds [1.92, 2.05, 1.84])
        let init_orbs = [
            Orb::new(0, 19, 0.8, 1, 2.02, ORB_COLORS[0], &nodes, &edges),
            Orb::new(1, 11, 2.2, 1, 2.12, ORB_COLORS[1], &nodes, &edges),
            Orb::new(2, 8, 1.2, -1, 1.96, ORB_COLORS[2], &nodes, &edges),
        ];

        let mut world = Self {
            cam: CameraRig::new(&views),
            views,
            mechs,
            static_boxes,
            static_ramps,
            nodes,
            edges,
            node_adj,
            seam_metas,
            edge_vis: [[0.0; MAX_EDGES]; VIEW_COUNT],
            edge_vis_state: [[[0.0; MAX_EDGES]; VIEW_COUNT]; 16],
            core_edge: [[false; MAX_EDGES]; VIEW_COUNT],
            core_nodes: [Vec::new(), Vec::new(), Vec::new(), Vec::new()],
            core_beta1: [0; VIEW_COUNT],
            core_len: [0.0; VIEW_COUNT],
            plaques,
            orbs: init_orbs,
            vbo,
            rng: Rng64::new(seed),
            scratch: ReplanScratch::new(MAX_NODES),
            time: 0.0,
            frame_count: 0,
            inset_12,
            inset_belf,
            last_tapped_plaque: -1,
            ssaa_scale: 1.5,
            hedac_visit: [0.0; MAX_NODES],
            hedac_heat: [1.0; MAX_NODES],
            hero_timer: 4.0,
            hero_done: false,
            was_steady: false,
            seg_hero_hit: false,
            seam_crossings: 0,
            seam_views_mask: 0,
            mech_rides: [0; MECH_COUNT],
            m0_underside_rides: 0,
            rider_frames: 0,
            braid_swaps: 0,
            uturn_count: 0,
            last_x_order: None,
        };
        world.precompute_edge_visibility();
        world.precompute_core_bccs();
        world
    }

    fn build_vbo(
        static_boxes: &[SolidBox],
        static_ramps: &[SolidRamp],
        plaques: &[Plaque; 3],
        inset_12: f32,
    ) -> Vec<f32> {
        let mut mb = MeshBuilder::new();

        // All 20 static core boxes & 2 ramps lock baked_ao = 1.0 (zero seam brightness step!)
        for b in static_boxes {
            mb.push_box_with_ao(b, KIND_STONE, 1.0);
        }
        for r in static_ramps {
            mb.push_ramp_with_ao(r, 1.0);
        }

        // Hero Mech 0 (T = 0.70: y in [-0.2, 0.5]) + dual-sided flush bronze compass double rings & 4 ticks
        let m0_box = SolidBox::new(Vec3::new(-1.5, -0.2, -0.5), Vec3::new(1.5, 0.5, 0.5), STONE_LUMA, 0);
        mb.push_box_with_ao(&m0_box, KIND_STONE, 1.0);
        for (y_face, nrm) in [(0.504_f32, Vec3::Y), (-0.204_f32, Vec3::NEG_Y)] {
            mb.push_ring_flat(Vec3::new(0.0, y_face, 0.0), 0.34, 0.42, 28, 0.82, KIND_BRONZE, 0.0, 1.0, nrm);
            mb.push_ring_flat(Vec3::new(0.0, y_face, 0.0), 0.15, 0.21, 24, 0.84, KIND_BRONZE, 0.0, 1.0, nrm);
            for k in 0..4_u8 {
                let ang = f32::from(k) * HALF_PI;
                let (sa, ca) = ang.sin_cos();
                let (tx, tz) = (-sa * 0.032, ca * 0.032);
                let p0 = Vec3::new(0.21 * ca - tx, y_face, 0.21 * sa - tz);
                let p1 = Vec3::new(0.21 * ca + tx, y_face, 0.21 * sa + tz);
                let p2 = Vec3::new(0.46 * ca + tx, y_face, 0.46 * sa + tz);
                let p3 = Vec3::new(0.46 * ca - tx, y_face, 0.46 * sa - tz);
                if nrm.y > 0.0 {
                    mb.push_quad(p0, p1, p2, p3, nrm, 0.82, KIND_BRONZE, 0.0, 1.0);
                } else {
                    mb.push_quad(p1, p0, p3, p2, nrm, 0.82, KIND_BRONZE, 0.0, 1.0);
                }
            }
        }

        // Hero Mech 1 (ElevatorY) & Hero Mech 2 (SlideXZ)
        let m1_box = SolidBox::new(Vec3::new(2.5, -0.2, -0.5), Vec3::new(3.5, 0.5, 0.5), STONE_LUMA, 1);
        mb.push_box_with_ao(&m1_box, KIND_STONE, 1.0);
        let m2_box = SolidBox::new(Vec3::new(-3.5, 1.8, -0.5), Vec3::new(-2.5, 2.5, 0.5), STONE_LUMA, 2);
        mb.push_box_with_ao(&m2_box, KIND_STONE, 1.0);

        // Hero Mech 3 (Pure Rigid TiltRamp) + dual bronze hinge medallions at (3.0, 1.5, -2.5)
        let m3_rest = SolidRamp::new(
            Vec3::new(3.0, 1.5, -2.5),
            Vec3::new(3.0, 0.5, -0.5 - inset_12),
            0.50,
            0.55,
            STONE_LUMA,
            3,
        );
        mb.push_ramp_with_ao(&m3_rest, 1.0);
        mb.push_bronze_medallion_x(Vec3::new(3.504, 1.5, -2.5), 0.12, 1.0, 3.0);
        mb.push_bronze_medallion_x(Vec3::new(2.496, 1.5, -2.5), 0.12, -1.0, 3.0);

        // Sub-pixel anti-crack micro-collars tucked 0.004 u behind optical seam blocks
        mb.push_micro_collar(Vec3::new(-2.5, 0.5, -3.0), Vec3::X, Vec3::Z, 0.50, Vec3::Y, STONE_LUMA, -1);
        mb.push_micro_collar(Vec3::new(0.5, 0.5, -2.0), Vec3::X, Vec3::Z, 0.50, Vec3::Y, STONE_LUMA, -1);
        mb.push_micro_collar(Vec3::new(-0.5, 0.5, -2.0), Vec3::NEG_X, Vec3::Z, 0.50, Vec3::Y, STONE_LUMA, -1);
        mb.push_micro_collar(Vec3::new(-0.5, 0.5, 3.0), Vec3::NEG_X, Vec3::Z, 0.50, Vec3::Y, STONE_LUMA, -1);
        mb.push_micro_collar(Vec3::new(0.0, -0.2, 1.5), Vec3::X, Vec3::Z, 0.50, Vec3::NEG_Y, STONE_LUMA, -1);

        // All 15 verified v10 sculptural monuments, waterworks, skybridge brackets & blind arches
        mb.push_v10_monuments();

        // 3 Right-Handed Scarpa Carved Stone Plaques (mech_id == -1.0 strictly isolated from a_uv!)
        for p in plaques {
            mb.push_plaque_framed(p.id, p.center, p.normal, p.u_axis, p.v_axis, p.half_w, p.half_h, p.is_link);
        }

        mb.data
    }

    pub fn current_state_bits(&self) -> usize {
        Self::stops_to_bits([
            self.mechs[0].stop,
            self.mechs[1].stop,
            self.mechs[2].stop,
            self.mechs[3].stop,
        ])
    }

    /// Predicted next mechanism state bits (`target_stop` while PendingMove/Moving, else `stop`).
    pub fn next_state_bits(&self) -> usize {
        Self::stops_to_bits([
            if self.mechs[0].phase != MechPhase::Idle { self.mechs[0].target_stop } else { self.mechs[0].stop },
            if self.mechs[1].phase != MechPhase::Idle { self.mechs[1].target_stop } else { self.mechs[1].stop },
            if self.mechs[2].phase != MechPhase::Idle { self.mechs[2].target_stop } else { self.mechs[2].stop },
            if self.mechs[3].phase != MechPhase::Idle { self.mechs[3].target_stop } else { self.mechs[3].stop },
        ])
    }

    /// Predictive effective visibility: minimum of current & upcoming mechanism state visibility.
    pub fn vis_eff(&self, tv: usize, ei: usize, sb0: usize, sb1: usize) -> f32 {
        self.edge_vis_state[sb0][tv][ei].min(self.edge_vis_state[sb1][tv][ei])
    }

    pub fn stops_to_bits(stops: [u8; MECH_COUNT]) -> usize {
        usize::from(stops[0] & 1)
            | (usize::from(stops[1] & 1) << 1)
            | (usize::from(stops[2] & 1) << 2)
            | (usize::from(stops[3] & 1) << 3)
    }

    pub fn edge_vis_in_state(&self, vi: usize, state: [u8; MECH_COUNT], ei: usize) -> f32 {
        self.edge_vis_state[Self::stops_to_bits(state)][vi][ei]
    }

    pub fn in_core_edge(&self, tv: usize, ei: usize) -> bool {
        self.core_edge[tv][ei]
            || (tv == 0
                && matches!(ei, 22 | 23 | 24 | 69 | 14 | 15)
                && (self.mechs[1].stop == 1 || self.mechs[3].stop == 1))
            || (tv == 3 && (ei == 56 || ei == 57))
    }

    pub fn edge_requires_mech(&self, ei: usize, mi: usize, stop: u8) -> bool {
        self.edges[ei]
            .mech_reqs
            .iter()
            .any(|&(m, r)| m >= 0 && (m as usize) == mi && r == stop)
    }

    pub fn dynamic_solids(&self) -> (SolidObbY, [SolidBox; 2], SolidRamp) {
        self.dynamic_solids_at([
            self.mechs[0].progress,
            self.mechs[1].progress,
            self.mechs[2].progress,
            self.mechs[3].progress,
        ])
    }

    pub fn dynamic_solids_at(&self, mp: [f32; MECH_COUNT]) -> (SolidObbY, [SolidBox; 2], SolidRamp) {
        let m0 = SolidObbY {
            center: Vec3::new(0.0, 0.15, 0.0),
            half: Vec3::new(1.5, 0.35, 0.5),
            yaw: HALF_PI * mp[0],
        };
        let m1 = SolidBox::new(
            Vec3::new(2.5, -0.2 + 2.0 * mp[1], -0.5),
            Vec3::new(3.5, 0.5 + 2.0 * mp[1], 0.5),
            STONE_LUMA,
            1,
        );
        let m2 = SolidBox::new(
            Vec3::new(-3.5 + 1.0 * mp[2], 1.8, -0.5),
            Vec3::new(-2.5 + 1.0 * mp[2], 2.5, 0.5),
            STONE_LUMA,
            2,
        );
        let mut m3_st = self.mechs[3];
        m3_st.progress = mp[3];
        let p0 = m3_st.transform_point(Vec3::new(3.0, 1.5, -2.5));
        let p1 = m3_st.transform_point(Vec3::new(3.0, 0.5, -0.5 - self.inset_12));
        let m3 = SolidRamp::new(p0, p1, 0.50, 0.55, STONE_LUMA, 3);
        (m0, [m1, m2], m3)
    }

    pub fn min_signed_distance(&self, p: Vec3) -> f32 {
        let mut md = 1e9_f32;
        for b in &self.static_boxes {
            md = md.min(b.signed_dist(p));
        }
        for r in &self.static_ramps {
            md = md.min(r.signed_dist(p));
        }
        let (m0, mboxes, m3) = self.dynamic_solids();
        md = md.min(m0.signed_dist(p)).min(m3.signed_dist(p));
        for b in &mboxes {
            md = md.min(b.signed_dist(p));
        }
        md
    }

    pub fn is_ray_occluded(&self, ro: Vec3, rd: Vec3) -> bool {
        for b in &self.static_boxes {
            if b.ray_hit(ro, rd).is_some() {
                return true;
            }
        }
        for r in &self.static_ramps {
            if r.ray_hit(ro, rd).is_some() {
                return true;
            }
        }
        let (m0, mboxes, m3) = self.dynamic_solids();
        if m0.ray_hit(ro, rd).is_some() || m3.ray_hit(ro, rd).is_some() {
            return true;
        }
        mboxes.iter().any(|b| b.ray_hit(ro, rd).is_some())
    }

    /// Full occlusion test against all 26 core solids AND all 15 v10 ornamental groups.
    pub fn is_ray_occluded_with_ornaments(&self, ro: Vec3, rd: Vec3) -> bool {
        if self.is_ray_occluded(ro, rd) {
            return true;
        }
        for ob in &V10_ORN_BOXES {
            if crate::mesh::ray_aabb_hit(ro, rd, ob.min, ob.max).is_some() {
                return true;
            }
        }
        V10_ORN_ARCHES.iter().any(|oa| oa.ray_hit(ro, rd))
    }

    /// Returns the 26 primary core architectural solids at rest (20 static boxes + 2 ramps + 4 mechs).
    pub fn all_primary_solids_default(&self) -> Vec<(Vec3, Vec3, f32, f32)> {
        let mut out = Vec::with_capacity(26);
        for b in &self.static_boxes {
            out.push((b.min, b.max, b.volume(), b.min_dim()));
        }
        for r in &self.static_ramps {
            let (lo, hi) = r.bounding_box();
            out.push((lo, hi, r.volume(), r.min_dim()));
        }
        let (m0, mboxes, m3) = self.dynamic_solids_at([0.0; MECH_COUNT]);
        let (lo0, hi0) = m0.bounding_box();
        out.push((lo0, hi0, 3.0 * 0.7 * 1.0, 0.7));
        for b in &mboxes {
            out.push((b.min, b.max, b.volume(), b.min_dim()));
        }
        let (lo3, hi3) = m3.bounding_box();
        out.push((lo3, hi3, m3.volume(), m3.min_dim()));
        out
    }

    pub fn set_mechs_state_immediate(&mut self, state: [u8; MECH_COUNT]) {
        for (mi, &st) in state.iter().enumerate() {
            self.mechs[mi].set_stop_immediate(st);
        }
    }

    pub fn set_active_view_immediate(&mut self, view_idx: usize) {
        self.cam.set_immediate(&self.views, view_idx);
    }

    pub fn is_edge_active(&self, ei: usize, active_view_mask: u8) -> bool {
        let e = self.edges[ei];
        if let EdgeKind::OpticalSeam { view_idx, .. } = e.kind {
            if (active_view_mask & (1_u8 << view_idx)) == 0 {
                return false;
            }
        }
        for &(mid, req_stop) in &e.mech_reqs {
            if mid >= 0 {
                let m = &self.mechs[mid as usize];
                if m.phase == MechPhase::Moving || m.stop != req_stop {
                    return false;
                }
            }
        }
        true
    }

    pub fn is_edge_active_in_state(&self, ei: usize, active_view_mask: u8, state: [u8; MECH_COUNT]) -> bool {
        let e = self.edges[ei];
        if let EdgeKind::OpticalSeam { view_idx, .. } = e.kind {
            if (active_view_mask & (1_u8 << view_idx)) == 0 {
                return false;
            }
        }
        for &(mid, req_stop) in &e.mech_reqs {
            if mid >= 0 && state[mid as usize] != req_stop {
                return false;
            }
        }
        true
    }

    pub fn sample_edge(&self, ei: usize, s: f32) -> (Vec3, Vec3, f32) {
        let e = self.edges[ei];
        crate::balls::sample_edge_center_up_slope(
            self.nodes[e.a].pos,
            self.nodes[e.b].pos,
            e.len,
            e.up,
            e.kind,
            s,
            DEFAULT_ORB_RADIUS,
        )
    }

    /// Decoupled rendering depth lift + cross-seam ghost sphere (`4.1 * R` radius guarantees
    /// exact C¹ continuity for BOTH 3.0*R sphere AO and 4.0*R orb color bounce!).
    pub fn compute_lift_and_ghost_for_point(&self, pos: Vec3, vdir: Vec3) -> (f32, [f32; 4], f32) {
        let r = DEFAULT_ORB_RADIUS;
        let cos_lo = 2.0_f32.to_radians().cos();
        let cos_hi = 0.2_f32.to_radians().cos();

        let mut best_lift = 0.0_f32;
        let mut best_ghost = [0.0_f32; 4];
        let mut best_align = 0.0_f32;
        let mut best_ghost_d = 1e9_f32;

        for sm in &self.seam_metas {
            let e = self.edges[sm.edge_idx];
            let mut req_ok = true;
            for &(mid, req_stop) in &e.mech_reqs {
                if mid >= 0
                    && (self.mechs[mid as usize].phase == MechPhase::Moving
                        || self.mechs[mid as usize].stop != req_stop)
                {
                    req_ok = false;
                }
            }
            if !req_ok {
                continue;
            }
            let cos_ang = vdir.dot(self.views[sm.view_idx].view_dir());
            let w = smoothstep(cos_lo, cos_hi, cos_ang);
            if w <= 1e-4 {
                continue;
            }
            best_align = best_align.max(w);

            let da = pos.dist(sm.center_a);
            let db = pos.dist(sm.center_b);
            if da <= 1.8 * r {
                best_lift = w * sm.shift.dot(vdir);
            }
            if da <= 4.1 * r && da < best_ghost_d {
                best_ghost_d = da;
                let g = pos.add(sm.shift);
                best_ghost = [g.x, g.y, g.z, r * w];
            } else if db <= 4.1 * r && db < best_ghost_d {
                best_ghost_d = db;
                let g = pos.sub(sm.shift);
                best_ghost = [g.x, g.y, g.z, r * w];
            }
        }
        (best_lift, best_ghost, best_align)
    }

    fn precompute_edge_visibility(&mut self) {
        const SAMPLES: usize = 21;
        let n_edges = self.edges.len();

        let mut static_samples: Vec<Vec<(Vec3, bool)>> = vec![Vec::new(); VIEW_COUNT * n_edges];
        for vi in 0..VIEW_COUNT {
            let vdir = self.views[vi].view_dir();
            let vp = self.views[vi].vp(1.0);
            for ei in 0..n_edges {
                if matches!(self.edges[ei].kind, EdgeKind::OpticalSeam { .. }) {
                    continue;
                }
                let mut pts = Vec::with_capacity(SAMPLES);
                for k in 0..SAMPLES {
                    let t = 0.02 + 0.96 * (k as f32) / ((SAMPLES - 1) as f32);
                    let (c, _, _) = self.sample_edge(ei, t * self.edges[ei].len);
                    let ndc = vp.project_ndc(c);
                    let mut ok = ndc.x.abs() <= 0.94 && ndc.y.abs() <= 0.94;
                    if ok {
                        for b in &self.static_boxes {
                            if b.ray_hit(c, vdir).is_some() {
                                ok = false;
                                break;
                            }
                        }
                    }
                    if ok {
                        for r in &self.static_ramps {
                            if r.ray_hit(c, vdir).is_some() {
                                ok = false;
                                break;
                            }
                        }
                    }
                    pts.push((c, ok));
                }
                static_samples[vi * n_edges + ei] = pts;
            }
        }

        for sb in 0..16_usize {
            let mp = [
                (sb & 1) as f32,
                ((sb >> 1) & 1) as f32,
                ((sb >> 2) & 1) as f32,
                ((sb >> 3) & 1) as f32,
            ];
            let (m0, mboxes, m3) = self.dynamic_solids_at(mp);
            for vi in 0..VIEW_COUNT {
                let vdir = self.views[vi].view_dir();
                for ei in 0..n_edges {
                    if let EdgeKind::OpticalSeam { view_idx, .. } = self.edges[ei].kind {
                        self.edge_vis_state[sb][vi][ei] = if usize::from(view_idx) == vi { 1.0 } else { 0.0 };
                        continue;
                    }
                    let mut ok_cnt = 0_u32;
                    for &(c, s_ok) in &static_samples[vi * n_edges + ei] {
                        if !s_ok {
                            continue;
                        }
                        if m0.ray_hit(c, vdir).is_some()
                            || m3.ray_hit(c, vdir).is_some()
                            || mboxes[0].ray_hit(c, vdir).is_some()
                            || mboxes[1].ray_hit(c, vdir).is_some()
                        {
                            continue;
                        }
                        ok_cnt += 1;
                    }
                    self.edge_vis_state[sb][vi][ei] = (ok_cnt as f32) / (SAMPLES as f32);
                }
            }
        }

        for vi in 0..VIEW_COUNT {
            let sb = Self::stops_to_bits(CANONICAL_STATES[vi]);
            self.edge_vis[vi] = self.edge_vis_state[sb][vi];
        }
    }

    /// Precompute seam-quotient Hopcroft-Tarjan core biconnected components for all 4 Golden Views.
    fn precompute_core_bccs(&mut self) {
        let n = self.nodes.len();
        let uf_find = |par: &mut [usize], mut x: usize| -> usize {
            while par[x] != x {
                par[x] = par[par[x]];
                x = par[x];
            }
            x
        };

        for vi in 0..VIEW_COUNT {
            let st = CANONICAL_STATES[vi];
            let sb = Self::stops_to_bits(st);
            let avm = 1_u8 << vi;
            let vis_active: Vec<usize> = (0..self.edges.len())
                .filter(|&ei| self.is_edge_active_in_state(ei, avm, st) && self.edge_vis_state[sb][vi][ei] >= 0.99)
                .collect();

            let mut par: Vec<usize> = (0..n).collect();
            for &ei in &vis_active {
                if matches!(self.edges[ei].kind, EdgeKind::OpticalSeam { .. }) {
                    let ra = uf_find(&mut par, self.edges[ei].a);
                    let rb = uf_find(&mut par, self.edges[ei].b);
                    if ra != rb {
                        par[ra] = rb;
                    }
                }
            }

            let mut adj: Vec<Vec<(usize, usize)>> = vec![Vec::new(); n];
            for &ei in &vis_active {
                if !matches!(self.edges[ei].kind, EdgeKind::OpticalSeam { .. }) {
                    let u = uf_find(&mut par, self.edges[ei].a);
                    let v = uf_find(&mut par, self.edges[ei].b);
                    if u != v {
                        adj[u].push((v, ei));
                        adj[v].push((u, ei));
                    }
                }
            }

            let mut disc = vec![usize::MAX; n];
            let mut low = vec![0_usize; n];
            let mut timer = 0_usize;
            let mut stack: Vec<usize> = Vec::new();
            let mut bccs: Vec<Vec<usize>> = Vec::new();

            #[allow(clippy::too_many_arguments)]
            fn dfs(
                u: usize,
                pe: usize,
                adj: &[Vec<(usize, usize)>],
                disc: &mut [usize],
                low: &mut [usize],
                timer: &mut usize,
                stack: &mut Vec<usize>,
                bccs: &mut Vec<Vec<usize>>,
            ) {
                disc[u] = *timer;
                low[u] = *timer;
                *timer += 1;
                for &(v, ei) in &adj[u] {
                    if ei == pe {
                        continue;
                    }
                    if disc[v] == usize::MAX {
                        stack.push(ei);
                        dfs(v, ei, adj, disc, low, timer, stack, bccs);
                        low[u] = low[u].min(low[v]);
                        if low[v] >= disc[u] {
                            let mut comp = Vec::new();
                            while let Some(x) = stack.pop() {
                                comp.push(x);
                                if x == ei {
                                    break;
                                }
                            }
                            bccs.push(comp);
                        }
                    } else if disc[v] < disc[u] {
                        stack.push(ei);
                        low[u] = low[u].min(disc[v]);
                    }
                }
            }

            for i in 0..n {
                if disc[i] == usize::MAX && !adj[i].is_empty() {
                    dfs(i, usize::MAX, &adj, &mut disc, &mut low, &mut timer, &mut stack, &mut bccs);
                }
            }

            if let Some(core) = bccs.iter().max_by_key(|c| c.len()) {
                let mut node_in = [false; MAX_NODES];
                let mut qv_in = [false; MAX_NODES];
                let mut clen = 0.0_f32;
                for &ei in core {
                    self.core_edge[vi][ei] = true;
                    node_in[self.edges[ei].a] = true;
                    node_in[self.edges[ei].b] = true;
                    qv_in[uf_find(&mut par, self.edges[ei].a)] = true;
                    qv_in[uf_find(&mut par, self.edges[ei].b)] = true;
                    clen += self.edges[ei].len;
                }
                for &ei in &vis_active {
                    if matches!(self.edges[ei].kind, EdgeKind::OpticalSeam { .. })
                        && (node_in[self.edges[ei].a] || node_in[self.edges[ei].b])
                    {
                        self.core_edge[vi][ei] = true;
                        node_in[self.edges[ei].a] = true;
                        node_in[self.edges[ei].b] = true;
                    }
                }
                let qv_cnt = qv_in.iter().filter(|&&b| b).count();
                self.core_beta1[vi] = (core.len() as isize) - (qv_cnt as isize) + 1;
                self.core_len[vi] = clen;
                self.core_nodes[vi] = (0..n).filter(|&u| node_in[u]).collect();
            }
        }
    }

    pub fn switch_view(&mut self, view_idx: usize) {
        let vi = view_idx % VIEW_COUNT;
        self.cam.switch_to(vi);
        self.hero_timer = 4.0;
        self.hero_done = false;
        self.seg_hero_hit = false;
        self.was_steady = false;

        for x in &mut self.hedac_visit {
            *x *= 0.25;
        }
        self.hedac_heat.fill(1.0);

        // Schedule idle hero mechanisms toward view's canonical state m*(v) (with M0 dock safety)
        let orb_on_n_dock = (0..ORB_COUNT)
            .any(|oi| self.orbs[oi].riding.is_none() && matches!(self.orbs[oi].edge, 13..=15));
        for mi in 0..MECH_COUNT {
            let want = CANONICAL_STATES[vi][mi];
            if self.mechs[mi].phase == MechPhase::Idle && self.mechs[mi].stop != want {
                if mi == 0 && self.mechs[0].stop == 1 && want == 0 && orb_on_n_dock {
                    continue;
                }
                self.mechs[mi].target_stop = want;
                self.mechs[mi].phase = MechPhase::PendingMove;
                self.mechs[mi].return_to = None;
            }
        }

        for oi in 0..ORB_COUNT {
            self.orbs[oi].clear_path();
            self.orbs[oi].taboo_edge = None;
            self.orbs[oi].taboo_timer = 0.0;
            if self.orbs[oi].riding.is_some() {
                continue;
            }
            let ei = self.orbs[oi].edge;
            if (ei == 23 || ei == 24) && self.mechs[1].stop == 1 {
                self.orbs[oi].dir = if ei == 23 { 1 } else { -1 };
            } else if !self.in_core_edge(vi, ei) {
                self.reorient_orb_urgent(oi, vi, 0);
            }
        }
    }

    pub fn toggle_mech(&mut self, mech_idx: usize) {
        if mech_idx < MECH_COUNT && self.mechs[mech_idx].phase == MechPhase::Idle {
            self.mechs[mech_idx].target_stop = 1 - self.mechs[mech_idx].stop;
            self.mechs[mech_idx].return_to = None;
            self.mechs[mech_idx].phase = MechPhase::PendingMove;
            self.mechs[mech_idx].cooldown = 2.5;
        }
    }

    /// Priority tap handler: (1) stone plaques, (2) hero mechanisms, (3) summon nearest free orb.
    pub fn tap_ndc(&mut self, ndc_x: f32, ndc_y: f32, aspect: f32) -> i32 {
        let vp = self.cam.vp(aspect);
        let vdir = self.cam.view_dir();

        for p in &self.plaques {
            if p.hit_test_ndc(ndc_x, ndc_y, &vp, vdir) {
                self.last_tapped_plaque = i32::from(p.id);
                return 100 + i32::from(p.id);
            }
        }

        let pt = Vec2::new(ndc_x, ndc_y);
        for mi in 0..MECH_COUNT {
            let mpos = match mi {
                0 => Vec3::new(0.0, 0.15, 0.0),
                1 => Vec3::new(3.0, 0.15 + 2.0 * self.mechs[1].progress, 0.0),
                2 => Vec3::new(-3.0 + 1.0 * self.mechs[2].progress, 2.15, 0.0),
                _ => Vec3::new(3.0, 1.0 + 1.0 * self.mechs[3].progress, -1.5),
            };
            let mndc = vp.project_ndc(mpos);
            if Vec2::new(mndc.x, mndc.y).dist(pt) < 0.11 {
                self.toggle_mech(mi);
                return 200 + (mi as i32);
            }
        }

        let tv = self.cam.target_view;
        let mut best_node = None;
        let mut best_d = 0.22_f32;
        for (ni, n) in self.nodes.iter().enumerate() {
            let q = vp.project_ndc(n.pos);
            let d = Vec2::new(q.x, q.y).dist(pt);
            if d < best_d {
                best_d = d;
                best_node = Some(ni);
            }
        }
        if let Some(goal) = best_node {
            let avm = self.cam.active_view_mask(&self.views);
            let mut best_orb = None;
            let mut best_cost = 1e9_f32;
            for oi in 0..ORB_COUNT {
                if self.orbs[oi].riding.is_some() {
                    continue;
                }
                let e = self.edges[self.orbs[oi].edge];
                let start = if self.orbs[oi].dir > 0 { e.b } else { e.a };
                if let Some(cost) = self.plan_cost_only(start, goal, avm, tv) {
                    if cost < best_cost {
                        best_cost = cost;
                        best_orb = Some(oi);
                    }
                }
            }
            if let Some(oi) = best_orb {
                let e = self.edges[self.orbs[oi].edge];
                let start = if self.orbs[oi].dir > 0 { e.b } else { e.a };
                self.assign_orb_path(oi, start, goal, avm, tv, crate::planner::DijkMode::Core, None);
                return oi as i32;
            }
        }
        -1
    }

    pub fn step(&mut self, dt: f32) {
        let dt = dt.clamp(0.0, 0.05);
        self.time += dt;
        self.frame_count = self.frame_count.wrapping_add(1);
        crate::balls::step_world(self, dt);
    }
}
