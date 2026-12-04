use crate::math::{smootherstep, view_basis_rolled, Quat, Vec3, HALF_PI};
use crate::mesh::sample_ramp_envelope_full;
use crate::planner::{DijkMode, MAX_PATH_STEPS};
use crate::tower::{
    EdgeKind, MechPhase, MechState, MonumentWorld, RailEdge, RailNode, CANONICAL_STATES,
    MAX_NODES, MECH_COUNT, ORB_COUNT,
};

pub const DEFAULT_ORB_RADIUS: f32 = 0.28;

/// 3 v10/v11 Macaron Ceramic Orb Colors: Rose (#EB95A4), Sky Cyan (#73BEDA), Mint Jade (#7DC4A6)
pub const ORB_COLORS: [[f32; 3]; ORB_COUNT] = [
    [0.922, 0.584, 0.643],
    [0.451, 0.745, 0.855],
    [0.490, 0.769, 0.651],
];

/// Rigid attachment state while riding a moving hero mechanism (carries `local_rot`).
#[derive(Clone, Copy, Debug)]
pub struct RiderState {
    pub mech_idx: usize,
    pub local_center: Vec3,
    pub local_up: Vec3,
    pub local_rot: Quat,
}

#[derive(Clone, Copy, Debug)]
pub struct Orb {
    pub id: u8,
    pub edge: usize,
    pub s: f32,
    pub dir: i8,
    pub pos: Vec3,
    pub up: Vec3,
    pub vel: Vec3,
    pub rot: Quat,
    pub radius: f32,
    pub color: [f32; 3],
    pub speed: f32,
    pub base_speed: f32,
    pub riding: Option<RiderState>,
    pub goal_node: Option<usize>,
    pub path_nodes: [u16; MAX_PATH_STEPS],
    pub path_edges: [u16; MAX_PATH_STEPS],
    pub path_len: usize,
    pub path_cursor: usize,
    pub seam_cd: f32,
    pub m1_hi_time: f32,
    pub ride_cd: f32,
    pub flip_cd: f32,
    pub anchor_pos: Vec3,
    pub anchor_frames: u32,
    pub taboo_edge: Option<usize>,
    pub taboo_timer: f32,
    pub net_travel: f32,
}

impl Orb {
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        id: u8,
        edge: usize,
        s: f32,
        dir: i8,
        base_speed: f32,
        color: [f32; 3],
        nodes: &[RailNode],
        edges: &[RailEdge],
    ) -> Self {
        let e = edges[edge];
        let (pos, up, _) = sample_edge_center_up_slope(
            nodes[e.a].pos,
            nodes[e.b].pos,
            e.len,
            e.up,
            e.kind,
            s,
            DEFAULT_ORB_RADIUS,
        );
        Self {
            id,
            edge,
            s,
            dir,
            pos,
            up,
            vel: Vec3::ZERO,
            rot: Quat::IDENTITY,
            radius: DEFAULT_ORB_RADIUS,
            color,
            speed: base_speed,
            base_speed,
            riding: None,
            goal_node: None,
            path_nodes: [0; MAX_PATH_STEPS],
            path_edges: [0; MAX_PATH_STEPS],
            path_len: 0,
            path_cursor: 0,
            seam_cd: 0.0,
            m1_hi_time: 0.0,
            ride_cd: 0.0,
            flip_cd: 0.0,
            anchor_pos: pos,
            anchor_frames: 0,
            taboo_edge: None,
            taboo_timer: 0.0,
            net_travel: 0.0,
        }
    }

    pub fn has_path(&self) -> bool {
        self.path_cursor < self.path_len
    }

    pub fn path_contains_seam(&self, edges: &[RailEdge]) -> bool {
        for &ei_raw in self.path_edges.iter().take(self.path_len).skip(self.path_cursor) {
            let ei = usize::from(ei_raw);
            if matches!(edges[ei].kind, EdgeKind::OpticalSeam { .. }) {
                return true;
            }
        }
        false
    }

    pub fn path_has_edge_within(&self, target_ei: usize, horizon: usize) -> bool {
        let end = (self.path_cursor + horizon).min(self.path_len);
        for &ei_raw in self.path_edges.iter().take(end).skip(self.path_cursor) {
            if usize::from(ei_raw) == target_ei {
                return true;
            }
        }
        false
    }

    pub fn clear_path(&mut self) {
        self.path_len = 0;
        self.path_cursor = 0;
        self.goal_node = None;
    }

    pub fn set_explicit_path(&mut self, goal: usize, nodes_seq: &[u16], edges_seq: &[u16]) {
        let len = nodes_seq.len().min(edges_seq.len()).min(MAX_PATH_STEPS);
        self.path_len = len;
        self.path_cursor = 0;
        self.goal_node = Some(goal);
        self.path_nodes[..len].copy_from_slice(&nodes_seq[..len]);
        self.path_edges[..len].copy_from_slice(&edges_seq[..len]);
    }

    pub fn integrate_roll(
        &mut self,
        prev_pos: Vec3,
        edge_kind: EdgeKind,
        crossed_seam_ds_tan: Option<(f32, Vec3)>,
    ) {
        if let Some((abs_ds, exit_tan)) = crossed_seam_ds_tan {
            let axis = self.up.cross(exit_tan);
            if axis.len_sq() > 1e-10 {
                let dtheta = abs_ds / self.radius;
                self.rot = Quat::from_axis_angle(axis, dtheta).mul(self.rot).normalize();
            }
            return;
        }
        let disp = self.pos.sub(prev_pos);
        let ds = disp.len();
        if ds > 1e-6 && ds < 0.5 {
            let axis = self.up.cross(disp);
            if axis.len_sq() > 1e-10 {
                let dtheta = if matches!(edge_kind, EdgeKind::BevelFlip { .. }) {
                    2.0 * (ds / (2.0 * self.radius)).min(1.0).asin()
                } else {
                    ds / self.radius
                };
                self.rot = Quat::from_axis_angle(axis, dtheta).mul(self.rot).normalize();
            }
        }
    }
}

pub fn sample_edge_center_up_slope(
    pa: Vec3,
    pb: Vec3,
    edge_len: f32,
    edge_up: Vec3,
    kind: EdgeKind,
    s: f32,
    r: f32,
) -> (Vec3, Vec3, f32) {
    match kind {
        EdgeKind::BevelFlip { corner, up_a, up_b } => {
            let t = (s / (HALF_PI * r).max(1e-4)).clamp(0.0, 1.0);
            let (sa, ca) = (t * HALF_PI).sin_cos();
            let up = up_a.scale(ca).add(up_b.scale(sa)).normalize();
            (corner.add(up.scale(r)), up, 0.0)
        }
        EdgeKind::ConcaveFlip { center, up_a, up_b } => {
            let t = (s / edge_len.max(1e-4)).clamp(0.0, 1.0);
            let (sa, ca) = (t * HALF_PI).sin_cos();
            let up = up_a.scale(ca).add(up_b.scale(sa)).normalize();
            (center, up, 0.0)
        }
        EdgeKind::OpticalSeam { up_a, up_b, .. } => {
            if s <= edge_len * 0.5 {
                (pa.add(up_a.scale(r)), up_a, 0.0)
            } else {
                (pb.add(up_b.scale(r)), up_b, 0.0)
            }
        }
        EdgeKind::Flat => {
            let frac = (s / edge_len.max(1e-4)).clamp(0.0, 1.0);
            let foot = pa.lerp(pb, frac);
            (foot.add(edge_up.scale(r)), edge_up, 0.0)
        }
        EdgeKind::Ramp { inset } => sample_ramp_envelope_full(pa, pb, edge_len, s, inset, r),
    }
}

pub fn project_point_on_edge(world: &MonumentWorld, ei: usize, pos: Vec3) -> (f32, Vec3, Vec3) {
    let e = world.edges[ei];
    let pa = world.nodes[e.a].pos;
    let pb = world.nodes[e.b].pos;
    if matches!(e.kind, EdgeKind::Flat) {
        let d = pb.sub(pa);
        let ca = pa.add(e.up.scale(DEFAULT_ORB_RADIUS));
        let t = (pos.sub(ca).dot(d) / d.dot(d).max(1e-9)).clamp(0.0, 1.0);
        let s = t * e.len;
        let (c, u, _) = world.sample_edge(ei, s);
        return (s, c, u);
    }
    let mut lo = 0.0_f32;
    let mut hi = e.len;
    for _ in 0..18 {
        let m1 = lo + 0.381_966 * (hi - lo);
        let m2 = hi - 0.381_966 * (hi - lo);
        let d1 = world.sample_edge(ei, m1).0.dist(pos);
        let d2 = world.sample_edge(ei, m2).0.dist(pos);
        if d1 < d2 {
            hi = m2;
        } else {
            lo = m1;
        }
    }
    let s = 0.5 * (lo + hi);
    let (c, u, _) = world.sample_edge(ei, s);
    (s, c, u)
}

pub fn step_riding_orb(orb: &mut Orb, mech: &MechState, dt: f32) {
    if let Some(rider) = orb.riding {
        let prev = orb.pos;
        orb.pos = mech.transform_point(rider.local_center);
        orb.up = mech.transform_dir(rider.local_up).normalize();
        orb.rot = mech.rot_quat().mul(rider.local_rot).normalize();
        let step_d = orb.pos.dist(prev);
        orb.net_travel += step_d;
        orb.vel = if dt > 1e-5 { orb.pos.sub(prev).scale(1.0 / dt) } else { Vec3::ZERO };
    }
}

pub fn is_orb_on_mech_safe_zone(mi: usize, mech: &MechState, pos: Vec3) -> bool {
    let r = DEFAULT_ORB_RADIUS;
    match mi {
        0 => pos.x.hypot(pos.z) <= 0.85 && ((pos.y - 0.15).abs() - (0.35 + r)).abs() <= 0.12,
        1 => {
            let y_top = 0.5 + 2.0 * mech.progress;
            (2.93..=3.07).contains(&pos.x)
                && (-0.20..=0.02).contains(&pos.z)
                && (pos.y - (y_top + r)).abs() <= 0.12
        }
        2 => {
            let x_lo = -3.5 + 1.0 * mech.progress;
            pos.x >= x_lo + 0.10
                && pos.x <= x_lo + 1.02
                && (-0.35..=0.25).contains(&pos.z)
                && (pos.y - (2.5 + r)).abs() <= 0.12
        }
        3 => {
            let lp = mech.inv_transform_point(pos);
            (lp.x - 3.0).abs() <= 0.25
                && (-1.95..=-1.05).contains(&lp.z)
                && (0.65..=1.85).contains(&lp.y)
        }
        _ => false,
    }
}

/// Exact T = 0.70 hero mechanism shear exclusion zones.
/// M0 corner sweep radius is sqrt(1.5^2 + 0.5^2) + R = 1.861 u < 1.90 u < 2.00 u (N_DOCK),
/// guaranteeing zero penetration while freeing N_DOCK for instant M0 turntable bridge rescue!
pub fn is_orb_in_mech_shear_zone(mi: usize, mech: &MechState, pos: Vec3) -> bool {
    match mi {
        0 => {
            if (pos.y - 0.15).abs() > 0.90 || pos.x.hypot(pos.z) <= 0.85 {
                return false;
            }
            (pos.x.abs() < 1.90 && pos.z.abs() < 0.75) || (pos.z.abs() < 1.90 && pos.x.abs() < 0.75)
        }
        1 => {
            if !((2.05..=3.65).contains(&pos.x) && (-1.05..=1.05).contains(&pos.z)) {
                return false;
            }
            !is_orb_on_mech_safe_zone(1, mech, pos) && (-0.85..=3.15).contains(&pos.y)
        }
        2 => {
            if pos.y < 2.1 || is_orb_on_mech_safe_zone(2, mech, pos) {
                return false;
            }
            (-3.65..=-1.15).contains(&pos.x) && (-0.85..=0.85).contains(&pos.z)
        }
        3 => {
            if !((2.40..=3.60).contains(&pos.x)
                && (-2.65..=0.15).contains(&pos.z)
                && (0.30..=3.00).contains(&pos.y))
            {
                return false;
            }
            !is_orb_on_mech_safe_zone(3, mech, pos)
        }
        _ => false,
    }
}

/// Core v11 per-frame simulation update:
/// 1) Target-view seam-safe camera transition + instant Hero Seam Shot
/// 2) Visibility-weighted multi-agent repulsive Graph-HEDAC
/// 3) Predictive N_DOCK bridge rescue + Shadow-corridor lockout + Zombie PendingMove cancellation
/// 4) Selective visibility replanning + Priority-inherited Causal-PIBT × Social Momentum L_AB.
pub fn step_world(world: &mut MonumentWorld, dt: f32) {
    let r = DEFAULT_ORB_RADIUS;

    // 1. Camera update + target-view seam-safe planning mask (`avm_plan = 0` during rotation!)
    world.cam.step(&world.views, dt);
    let avm = world.cam.active_view_mask(&world.views);
    let tv = world.cam.target_view;
    let cam_steady = (avm == (1_u8 << tv)) && (world.cam.t >= 0.999);
    let avm_plan = if cam_steady { 1_u8 << tv } else { 0_u8 };

    if cam_steady
        && !world.hero_done
        && (!world.was_steady
            || (world.frame_count.is_multiple_of(5)
                && !(0..ORB_COUNT).any(|oi| world.orbs[oi].path_contains_seam(&world.edges))))
    {
        world.dispatch_hero_seam(tv, avm_plan);
    }
    world.was_steady = cam_steady;
    if cam_steady {
        world.hero_timer = (world.hero_timer - dt).max(0.0);
    }

    // 2. Visibility-weighted multi-agent repulsive Graph-HEDAC
    let sb0 = world.current_state_bits();
    let sb1 = world.next_state_bits();
    let decay = (-dt * 0.14).exp();
    let n_nodes = world.nodes.len();
    for v in world.hedac_visit.iter_mut().take(n_nodes) {
        *v *= decay;
    }
    for oi in 0..ORB_COUNT {
        let e = world.edges[world.orbs[oi].edge];
        let f = (world.orbs[oi].s / e.len.max(1e-4)).clamp(0.0, 1.0);
        world.hedac_visit[e.a] += dt * (1.0 - f) * 2.2;
        world.hedac_visit[e.b] += dt * f * 2.2;
        if let Some(g) = world.orbs[oi].goal_node {
            world.hedac_visit[g] += dt * 0.45;
        }
    }
    let mut next_heat = [1.0_f32; MAX_NODES];
    next_heat[..n_nodes].copy_from_slice(&world.hedac_heat[..n_nodes]);
    let ac = avm_plan | (1_u8 << tv);
    let n_core = world.core_nodes[tv].len();
    for k in 0..n_core {
        let u = world.core_nodes[tv][k];
        let hu = world.hedac_heat[u];
        let mut lap = 0.0_f32;
        let mut vis_u = 0.0_f32;
        for &(v, ei) in &world.node_adj[u] {
            if world.core_edge[tv][ei] && world.is_edge_active(ei, ac) {
                let ev = world.vis_eff(tv, ei, sb0, sb1);
                if ev > vis_u {
                    vis_u = ev;
                }
                if ev >= 0.99 {
                    lap += world.hedac_heat[v] - hu;
                }
            }
        }
        let target_h = vis_u / (1.0 + 1.8 * world.hedac_visit[u]);
        next_heat[u] = (hu + dt * (1.5 * (target_h - hu) + 0.55 * lap)).clamp(0.05, 2.0);
    }
    world.hedac_heat[..n_nodes].copy_from_slice(&next_heat[..n_nodes]);

    for orb in &mut world.orbs {
        orb.ride_cd = (orb.ride_cd - dt).max(0.0);
        orb.flip_cd = (orb.flip_cd - dt).max(0.0);
        orb.seam_cd = (orb.seam_cd - dt).max(0.0);
        if orb.taboo_timer > 0.0 {
            orb.taboo_timer = (orb.taboo_timer - dt).max(0.0);
            if orb.taboo_timer <= 0.0 {
                orb.taboo_edge = None;
            }
        }
        if orb.riding.is_none() && (orb.edge == 23 || orb.edge == 24) {
            orb.m1_hi_time += dt;
        } else {
            orb.m1_hi_time = 0.0;
        }
        orb.anchor_frames += 1;
        if orb.anchor_frames >= 90 || orb.pos.dist(orb.anchor_pos) >= 2.2 {
            orb.anchor_pos = orb.pos;
            orb.anchor_frames = 0;
        }
    }

    // 3. Predictive + Active N_DOCK Turntable-Bridge Rescue (eliminates N_DOCK stranding!)
    let ndock_need = world.orbs.iter().any(|o| {
        o.riding.is_none() && (matches!(o.edge, 14 | 15) || o.path_has_edge_within(69, 3))
    });
    if ndock_need
        && world.mechs[0].phase == MechPhase::Idle
        && world.mechs[0].stop == 0
        && (tv != 1 || !cam_steady)
    {
        world.mechs[0].target_stop = 1;
        world.mechs[0].phase = MechPhase::PendingMove;
        world.mechs[0].return_to = None;
        world.mechs[0].cooldown = 1.0;
    }

    // 4. Hero Mechanism Scheduling with Predictive Shadow-Corridor Lockout
    let avm_q = avm | (1_u8 << tv);
    for mi in 0..MECH_COUNT {
        world.mechs[mi].cooldown = (world.mechs[mi].cooldown - dt).max(0.0);
        if world.mechs[mi].phase != MechPhase::Idle {
            continue;
        }

        if mi == 3
            && world.mechs[3].stop == 1
            && !world.orbs.iter().any(|o| o.riding.is_none() && o.edge == 22)
        {
            world.mechs[3].target_stop = 0;
            world.mechs[3].phase = MechPhase::PendingMove;
            world.mechs[3].return_to = None;
            world.mechs[3].cooldown = 1.6;
            continue;
        }

        if mi == 1
            && world.mechs[1].stop == 1
            && world.mechs[3].stop == 0
            && world.mechs[3].phase == MechPhase::Idle
        {
            let on_hi = world.orbs.iter().any(|o| o.riding.is_none() && (o.edge == 23 || o.edge == 24));
            let stuck_hi = world.orbs.iter().any(|o| {
                o.riding.is_none()
                    && (o.edge == 23 || o.edge == 24)
                    && (tv != 0 || o.m1_hi_time >= 0.55)
            });
            let in_safe = world
                .orbs
                .iter()
                .any(|o| o.riding.is_none() && is_orb_on_mech_safe_zone(1, &world.mechs[1], o.pos));
            if (!on_hi && world.mechs[1].cooldown <= 0.0) || (stuck_hi && in_safe) {
                world.mechs[1].target_stop = 0;
                world.mechs[1].phase = MechPhase::PendingMove;
                world.mechs[1].return_to = None;
                world.mechs[1].cooldown = 1.6;
                continue;
            }
        }

        let canon = CANONICAL_STATES[tv][mi];
        if world.mechs[mi].stop != canon && (!cam_steady || world.mechs[mi].cooldown <= 0.0) {
            if mi == 0 && world.mechs[0].stop == 1 && canon == 0 {
                let mut dock_orbs = [usize::MAX; ORB_COUNT];
                let mut dn_cnt = 0_usize;
                for (oi, o) in world.orbs.iter().enumerate() {
                    if o.riding.is_none() && matches!(o.edge, 13..=15) {
                        dock_orbs[dn_cnt] = oi;
                        dn_cnt += 1;
                    }
                }
                if dn_cnt > 0 {
                    for &oi in &dock_orbs[..dn_cnt] {
                        let e = world.edges[world.orbs[oi].edge];
                        let st = if world.orbs[oi].dir > 0 { e.b } else { e.a };
                        world.assign_orb_path_ex(oi, st, 8, avm_plan, tv, DijkMode::Hard, None, None, None);
                    }
                    continue;
                }
            }
            if (mi == 1 && (world.mechs[3].stop != 0 || world.mechs[3].phase != MechPhase::Idle))
                || (mi == 3 && (world.mechs[1].stop != 0 || world.mechs[1].phase != MechPhase::Idle))
            {
                continue;
            }
            world.mechs[mi].target_stop = canon;
            world.mechs[mi].phase = MechPhase::PendingMove;
            world.mechs[mi].return_to = None;
            world.mechs[mi].cooldown = 1.4;
            continue;
        }

        if !cam_steady || world.mechs[mi].cooldown > 0.0 {
            continue;
        }

        let mut rmask = 0_u8;
        for (oi, o) in world.orbs.iter().enumerate() {
            if o.riding.is_some() || o.ride_cd > 0.0 {
                continue;
            }
            if !is_orb_on_mech_safe_zone(mi, &world.mechs[mi], o.pos) {
                continue;
            }
            let allow = match mi {
                0 => (tv == 3 && o.up.y < -0.5) || (tv <= 2 && world.mech_rides[0] == 0),
                1 => {
                    tv == 0
                        && world.mechs[1].stop == 0
                        && world.mechs[3].stop == 0
                        && world.mechs[3].phase == MechPhase::Idle
                }
                2 => (tv == 1 || tv == 2) && world.mechs[2].stop == 0 && (world.hero_done || world.mech_rides[2] == 0),
                3 => {
                    (tv == 0 || tv == 1)
                        && (world.hero_done || world.mech_rides[3] == 0)
                        && world.mechs[3].stop == 0
                        && world.mechs[1].stop == 0
                        && world.mechs[1].phase == MechPhase::Idle
                }
                _ => false,
            };
            if allow {
                rmask |= 1_u8 << oi;
            }
        }
        if rmask != 0 {
            let nxt = 1 - world.mechs[mi].stop;
            let mut ok = !world.would_mech_move_shadow_orb(tv, mi, nxt, rmask);
            if ok {
                let mut probe_m = world.mechs[mi];
                let p_start = probe_m.progress;
                for oi in 0..ORB_COUNT {
                    if (rmask & (1_u8 << oi)) == 0 {
                        continue;
                    }
                    let lp = world.mechs[mi].inv_transform_point(world.orbs[oi].pos);
                    for frac in [0.33_f32, 0.66, 1.0] {
                        probe_m.progress = p_start + (f32::from(nxt) - p_start) * frac;
                        let dp = probe_m.transform_point(lp);
                        for oj in 0..ORB_COUNT {
                            if (rmask & (1_u8 << oj)) == 0
                                && world.quotient_dist(dp, world.orbs[oj].pos, avm_q) < 2.0 * r + 0.35
                            {
                                ok = false;
                            }
                        }
                    }
                }
            }
            if ok {
                world.mechs[mi].target_stop = nxt;
                world.mechs[mi].phase = MechPhase::PendingMove;
                world.mechs[mi].return_to = if mi == 2 { Some(0) } else { None };
                world.mechs[mi].cooldown = if mi == 1 { 0.7 } else { 3.0 };
            }
        }
    }

    // 5. Step Hero Mechanisms (C² smootherstep + Zombie PendingMove Cancellation + All-Mech Reorient)
    for mi in 0..MECH_COUNT {
        if world.mechs[mi].phase == MechPhase::PendingMove {
            let is_ndock_rescue = mi == 0 && world.mechs[0].target_stop == 1 && ndock_need;
            if !is_ndock_rescue
                && world.is_non_canonical_move(tv, mi, world.mechs[mi].target_stop)
                && !world
                    .orbs
                    .iter()
                    .any(|o| o.riding.is_none() && is_orb_on_mech_safe_zone(mi, &world.mechs[mi], o.pos))
            {
                world.mechs[mi].phase = MechPhase::Idle;
                world.mechs[mi].target_stop = world.mechs[mi].stop;
                world.mechs[mi].return_to = None;
                world.mechs[mi].cooldown = 0.6;
                continue;
            }
            if (mi == 1 && (world.mechs[3].stop != 0 || world.mechs[3].phase == MechPhase::Moving))
                || (mi == 3 && (world.mechs[1].stop != 0 || world.mechs[1].phase == MechPhase::Moving))
            {
                continue;
            }
            if mi == 0
                && world.mechs[0].stop == 1
                && world.mechs[0].target_stop == 0
                && world.orbs.iter().any(|o| o.riding.is_none() && matches!(o.edge, 13..=15))
            {
                continue;
            }
            if mi == 0
                && world.mechs[0].target_stop == 0
                && world.mechs[1].stop != 0
                && world
                    .orbs
                    .iter()
                    .any(|o| o.riding.is_none() && is_orb_on_mech_safe_zone(0, &world.mechs[0], o.pos))
            {
                continue;
            }

            let cur_stop = world.mechs[mi].stop;
            let blocked = world.orbs.iter().any(|o| {
                if o.riding.is_some() {
                    return false;
                }
                let in_safe = is_orb_on_mech_safe_zone(mi, &world.mechs[mi], o.pos);
                is_orb_in_mech_shear_zone(mi, &world.mechs[mi], o.pos)
                    || (!in_safe && world.edge_requires_mech(o.edge, mi, cur_stop))
            });
            if !blocked {
                let m_snap = world.mechs[mi];
                let m_rot_inv = m_snap.rot_quat().conjugate();
                for orb in &mut world.orbs {
                    if orb.riding.is_none() && is_orb_on_mech_safe_zone(mi, &m_snap, orb.pos) {
                        let lc = m_snap.inv_transform_point(orb.pos);
                        let lu = m_snap.inv_transform_dir(orb.up);
                        let lr = m_rot_inv.mul(orb.rot).normalize();
                        orb.riding = Some(RiderState {
                            mech_idx: mi,
                            local_center: lc,
                            local_up: lu,
                            local_rot: lr,
                        });
                        orb.vel = Vec3::ZERO;
                        orb.speed = 0.0;
                        orb.clear_path();
                        world.mech_rides[mi] += 1;
                        if mi == 0 && orb.up.y < -0.5 {
                            world.m0_underside_rides += 1;
                        }
                    }
                }
                world.mechs[mi].phase = MechPhase::Moving;
            }
        }

        if world.mechs[mi].phase == MechPhase::Moving {
            let step_t = dt / world.mechs[mi].duration.max(0.1);
            let done = if world.mechs[mi].target_stop > world.mechs[mi].stop {
                world.mechs[mi].tau = (world.mechs[mi].tau + step_t).min(1.0);
                world.mechs[mi].tau >= 1.0
            } else {
                world.mechs[mi].tau = (world.mechs[mi].tau - step_t).max(0.0);
                world.mechs[mi].tau <= 0.0
            };
            world.mechs[mi].progress = smootherstep(world.mechs[mi].tau);

            let mech_copy = world.mechs[mi];
            for orb in &mut world.orbs {
                if orb.riding.is_some_and(|rd| rd.mech_idx == mi) {
                    step_riding_orb(orb, &mech_copy, dt);
                    world.rider_frames += 1;
                }
            }
            if done {
                let reached = world.mechs[mi].target_stop;
                world.mechs[mi].stop = reached;
                world.mechs[mi].tau = f32::from(reached);
                world.mechs[mi].progress = f32::from(reached);
                if let Some(ret) = world.mechs[mi].return_to {
                    if reached != ret {
                        world.mechs[mi].target_stop = ret;
                        world.mechs[mi].return_to = None;
                        continue;
                    }
                }
                world.mechs[mi].phase = MechPhase::Idle;
                for oi in 0..ORB_COUNT {
                    if !world.orbs[oi].riding.is_some_and(|rd| rd.mech_idx == mi) {
                        continue;
                    }
                    let mut best = None;
                    let mut best_d = 1e9_f32;
                    for ei in 0..world.edges.len() {
                        if matches!(world.edges[ei].kind, EdgeKind::OpticalSeam { .. })
                            || !world.is_edge_active(ei, avm_plan)
                        {
                            continue;
                        }
                        let (st_s, c, uv) = project_point_on_edge(world, ei, world.orbs[oi].pos);
                        if uv.dot(world.orbs[oi].up) < 0.70 {
                            continue;
                        }
                        let d = c.dist(world.orbs[oi].pos);
                        if d < best_d {
                            best_d = d;
                            best = Some((ei, st_s, c, uv));
                        }
                    }
                    if let Some((ei, st_s, c, uv)) = best {
                        world.orbs[oi].edge = ei;
                        world.orbs[oi].s = st_s;
                        world.orbs[oi].pos = c;
                        world.orbs[oi].up = uv;
                    }
                    world.orbs[oi].riding = None;
                    world.orbs[oi].speed = world.orbs[oi].base_speed;
                    world.orbs[oi].m1_hi_time = 0.0;
                    world.orbs[oi].ride_cd = 2.6;
                    world.orbs[oi].clear_path();

                    let cur_e = world.orbs[oi].edge;
                    if mi == 1 && reached == 1 && tv == 0 && (avm_plan & 1) != 0 {
                        world.orbs[oi].seam_cd = 0.0;
                        world.orbs[oi].dir = 1;
                        if cur_e == 24 {
                            world.orbs[oi].set_explicit_path(13, &[24, 15, 13], &[24, 69, 15]);
                        } else {
                            world.orbs[oi].set_explicit_path(13, &[23, 24, 15, 13], &[23, 24, 69, 15]);
                        }
                    } else if mi == 3 && reached == 1 && (tv == 0 || tv == 1) {
                        world.orbs[oi].dir = -1;
                        world.orbs[oi].set_explicit_path(19, &[21, 20, 19], &[22, 20, 19]);
                    } else if !((cur_e == 23 || cur_e == 24) && world.mechs[1].stop == 1)
                        && !world.in_core_edge(tv, cur_e)
                    {
                        world.reorient_orb_urgent(oi, tv, avm_plan);
                    }
                }
            }
        }
    }

    // 6. Selective Visibility Replanning + Priority-Inherited Causal-PIBT × Social Momentum L_AB
    let sb0 = world.current_state_bits();
    let sb1 = world.next_state_bits();
    for oi in 0..ORB_COUNT {
        let oe = world.orbs[oi].edge;
        if world.orbs[oi].riding.is_some() || !world.orbs[oi].has_path() || !world.in_core_edge(tv, oe) {
            continue;
        }
        let end = (world.orbs[oi].path_cursor + 2).min(world.orbs[oi].path_len);
        let mut stale = false;
        for k in world.orbs[oi].path_cursor..end {
            let pei = usize::from(world.orbs[oi].path_edges[k]);
            if world.vis_eff(tv, pei, sb0, sb1) < 0.99 {
                stale = true;
                break;
            }
        }
        if stale {
            world.orbs[oi].clear_path();
        }
    }

    let vdir_tv = world.views[tv].view_dir();
    let mut orb_is_urg = [false; ORB_COUNT];
    for (i, is_u) in orb_is_urg.iter_mut().enumerate() {
        let ei = world.orbs[i].edge;
        let out_core = !world.in_core_edge(tv, ei);
        let occ_now = cam_steady
            && (world.edge_vis_state[sb0][tv][ei] < 0.99
                || world.is_ray_occluded(world.orbs[i].pos, vdir_tv));
        *is_u = out_core || occ_now;
    }

    let rot_phase = (world.time / 4.0) as usize;
    let mut prio = [0_usize, 1, 2];
    prio.sort_by_key(|&i| {
        let urg_key = usize::from(!orb_is_urg[i]);
        let hero_key = usize::from(!(!world.hero_done && world.orbs[i].path_contains_seam(&world.edges)));
        (urg_key, hero_key, (i + rot_phase) % ORB_COUNT)
    });

    let (cam_r, cam_u, _) = view_basis_rolled(world.cam.view_dir(), world.cam.roll);
    let mut reserved_edges = [usize::MAX; ORB_COUNT];
    let mut reserved_cnt = 0_usize;

    for &oi in &prio {
        if world.orbs[oi].riding.is_some() {
            continue;
        }
        let ei = world.orbs[oi].edge;

        // M1 high-platform homing isolation (never invoke reorient across inactive e22!)
        let on_m1_hi_exit = (ei == 23 || ei == 24)
            && world.mechs[1].stop == 1
            && (tv != 0 || world.orbs[oi].m1_hi_time >= 0.55);
        if on_m1_hi_exit {
            world.orbs[oi].dir = if ei == 23 { 1 } else { -1 };
            world.orbs[oi].clear_path();
        }

        let mut urg = !on_m1_hi_exit && orb_is_urg[oi];
        if !on_m1_hi_exit
            && matches!(ei, 13..=15)
            && (tv == 0 || tv == 3)
            && world.mechs[0].stop == 1
            && world.mechs[0].phase != MechPhase::Moving
        {
            urg = true;
        }
        if !urg && !on_m1_hi_exit && world.orbs[oi].anchor_frames == 75 && world.orbs[oi].flip_cd <= 0.0 {
            world.orbs[oi].clear_path();
        }
        if !on_m1_hi_exit {
            if urg {
                if !world.orbs[oi].has_path() && world.orbs[oi].flip_cd <= 0.0 {
                    world.reorient_orb_urgent(oi, tv, avm_plan);
                }
            } else if !world.orbs[oi].has_path() {
                let e = world.edges[ei];
                let ahead = if world.orbs[oi].dir > 0 { e.b } else { e.a };
                let m3_invite = world.hero_done
                    && (tv == 0 || tv == 1)
                    && world.mech_rides[3] == 0
                    && world.mechs[3].phase == MechPhase::Idle
                    && world.mechs[3].stop == 0
                    && world.mechs[1].phase == MechPhase::Idle
                    && world.mechs[1].stop == 0
                    && oi == 1
                    && ahead != 10
                    && world.assign_orb_path(oi, ahead, 10, avm_plan, tv, DijkMode::StrictCore, Some(21));
                if !m3_invite {
                    world.pick_scenic_goal_for_orb(oi, ahead, avm_plan, tv, false);
                }
            }
        }

        let e = world.edges[ei];
        let (_, _, slope) = world.sample_edge(ei, world.orbs[oi].s);
        let hero_sprint = !world.hero_done && world.orbs[oi].path_contains_seam(&world.edges);
        let breath = 1.0 + 0.055 * (world.time * 1.618 + (oi as f32) * 2.094).sin();
        let mut target_spd = (if hero_sprint { 2.75 } else { world.orbs[oi].base_speed }) * breath;
        match e.kind {
            EdgeKind::BevelFlip { .. } => target_spd *= 0.74,
            EdgeKind::ConcaveFlip { .. } => target_spd *= 0.86,
            _ => target_spd -= 1.35 * slope * f32::from(world.orbs[oi].dir),
        }
        if urg {
            target_spd = 5.20;
        }
        for mi in 0..MECH_COUNT {
            if world.mechs[mi].phase == MechPhase::PendingMove {
                let p = world.orbs[oi].pos;
                let clear_dep = !is_orb_on_mech_safe_zone(mi, &world.mechs[mi], p)
                    && world.edge_requires_mech(ei, mi, world.mechs[mi].stop);
                if is_orb_in_mech_shear_zone(mi, &world.mechs[mi], p) || clear_dep {
                    target_spd = target_spd.max(4.65);
                }
            }
        }
        target_spd = target_spd.clamp(1.25, 5.20);

        let s_probe = (world.orbs[oi].s + 0.14 * f32::from(world.orbs[oi].dir)).clamp(0.0, e.len);
        let (p_probe, _, _) = world.sample_edge(ei, s_probe);
        let mut yield_orb: Option<usize> = None;
        for oj in 0..ORB_COUNT {
            if oj == oi {
                continue;
            }
            let dq0 = world.quotient_dist(world.orbs[oi].pos, world.orbs[oj].pos, avm_q);
            let dq1 = world.quotient_dist(p_probe, world.orbs[oj].pos, avm_q);
            if dq1 < 2.0 * r + 0.18 && dq1 < dq0 - 1e-5 {
                yield_orb = Some(oj);
                break;
            }
        }
        let yield_mech = yield_orb.is_none()
            && (0..MECH_COUNT).any(|mi| {
                world.mechs[mi].phase == MechPhase::Moving
                    && is_orb_in_mech_shear_zone(mi, &world.mechs[mi], p_probe)
            });

        if yield_orb.is_some() || yield_mech {
            world.orbs[oi].dir = -world.orbs[oi].dir;
            world.orbs[oi].flip_cd = 0.25;
            if let Some(oj) = yield_orb {
                let mut bad_e = if !world.in_core_edge(tv, ei) && world.orbs[oj].edge != ei {
                    ei
                } else {
                    world.orbs[oj].edge
                };
                if world.orbs[oi].has_path() {
                    let next_e = usize::from(world.orbs[oi].path_edges[world.orbs[oi].path_cursor]);
                    if matches!(world.edges[next_e].kind, EdgeKind::OpticalSeam { .. }) {
                        bad_e = next_e;
                        world.orbs[oi].seam_cd = world.orbs[oi].seam_cd.max(1.8);
                    }
                }
                world.orbs[oi].taboo_edge = Some(bad_e);
                world.orbs[oi].taboo_timer = 1.6;
            }
            world.orbs[oi].clear_path();
            world.orbs[oi].speed = world.orbs[oi].speed.max(1.55);
            world.uturn_count += 1;
        } else {
            let alpha = (dt * 14.0).min(1.0);
            world.orbs[oi].speed += (target_spd - world.orbs[oi].speed) * alpha;
        }

        let old_edge = world.orbs[oi].edge;
        let old_s = world.orbs[oi].s;
        let old_dir = world.orbs[oi].dir;
        let old_pos = world.orbs[oi].pos;
        let old_up = world.orbs[oi].up;
        let old_rot = world.orbs[oi].rot;
        let old_cur = world.orbs[oi].path_cursor;
        let old_plen = world.orbs[oi].path_len;
        let old_goal = world.orbs[oi].goal_node;

        let ds = world.orbs[oi].speed * dt * f32::from(world.orbs[oi].dir);
        world.orbs[oi].s += ds;

        let mut crossed_seam = false;
        let mut seam_exit_tan: Option<Vec3> = None;
        let mut hops = 0_u8;

        while (world.orbs[oi].s < 0.0 || world.orbs[oi].s > world.edges[world.orbs[oi].edge].len)
            && hops < 5
        {
            hops += 1;
            let ce = world.edges[world.orbs[oi].edge];
            let (over, arr) = if world.orbs[oi].s > ce.len {
                (world.orbs[oi].s - ce.len, ce.b)
            } else {
                (-world.orbs[oi].s, ce.a)
            };

            if world.orbs[oi].has_path()
                && usize::from(world.orbs[oi].path_nodes[world.orbs[oi].path_cursor]) == arr
            {
                world.orbs[oi].path_cursor += 1;
            }

            let cur_in_core = world.in_core_edge(tv, world.orbs[oi].edge);
            let mut next_ei = None;
            if world.orbs[oi].has_path() {
                let cand = usize::from(world.orbs[oi].path_edges[world.orbs[oi].path_cursor]);
                let ce2 = world.edges[cand];
                let ev_cd = world.vis_eff(tv, cand, sb0, sb1);
                if world.is_edge_active(cand, avm_plan)
                    && (ce2.a == arr || ce2.b == arr)
                    && !(cur_in_core && !urg && (!world.in_core_edge(tv, cand) || ev_cd < 0.99))
                {
                    next_ei = Some(cand);
                }
                if next_ei.is_none() {
                    world.orbs[oi].clear_path();
                }
            }

            let chosen = if let Some(ei_n) = next_ei {
                ei_n
            } else {
                let mut best_c = None;
                let mut best_sc = -1e9_f32;
                let p2x = world.nodes[arr].pos.dot(cam_r);
                let p2y = world.nodes[arr].pos.dot(cam_u);
                let tb_cur = if world.orbs[oi].taboo_timer > 0.0 {
                    world.orbs[oi].taboo_edge
                } else {
                    None
                };
                let adj_len = world.node_adj[arr].len();
                for k in 0..adj_len {
                    let (nn, ej) = world.node_adj[arr][k];
                    if ej == world.orbs[oi].edge || !world.is_edge_active(ej, avm_plan) {
                        continue;
                    }
                    let ev_j = world.vis_eff(tv, ej, sb0, sb1);
                    if cur_in_core && !urg && (!world.in_core_edge(tv, ej) || ev_j < 0.99) {
                        continue;
                    }
                    let mut sc = ev_j * 10.0
                        + world.hedac_heat[nn] * 3.0
                        + world.rng.range(-0.15, 0.15);
                    if reserved_edges[..reserved_cnt].contains(&ej) {
                        sc -= 3.5;
                    }
                    if tb_cur == Some(ej) {
                        sc -= 12.0;
                    }
                    // Social Momentum L_AB chiral braiding & occupied-corridor avoidance
                    let tg = world.nodes[nn].pos.sub(world.nodes[arr].pos).normalize();
                    let v2x = tg.dot(cam_r) * world.orbs[oi].speed;
                    let v2y = tg.dot(cam_u) * world.orbs[oi].speed;
                    let mut other_claimed_seam = false;
                    for (oj, orb_j) in world.orbs.iter().enumerate().take(ORB_COUNT) {
                        if oj == oi {
                            continue;
                        }
                        if orb_j.edge == ej {
                            sc -= 8.5;
                        }
                        if orb_j.path_has_edge_within(ej, 2) {
                            other_claimed_seam = true;
                        }
                        let qp = orb_j.pos;
                        let qv = orb_j.vel;
                        let rx2 = p2x - qp.dot(cam_r);
                        let ry2 = p2y - qp.dot(cam_u);
                        let d2 = rx2.hypot(ry2);
                        if d2 > 0.05 && d2 < 2.8 {
                            let l_ab = rx2 * (v2y - qv.dot(cam_u)) - ry2 * (v2x - qv.dot(cam_r));
                            sc += 0.65 * (l_ab / (d2 + 0.3)).tanh();
                        }
                    }
                    if matches!(world.edges[ej].kind, EdgeKind::OpticalSeam { .. })
                        && world.orbs[oi].seam_cd <= 0.0
                        && !other_claimed_seam
                    {
                        sc += 5.5;
                    }
                    if sc > best_sc {
                        best_sc = sc;
                        best_c = Some(ej);
                    }
                }
                best_c.unwrap_or(world.orbs[oi].edge)
            };

            let ne = world.edges[chosen];
            world.orbs[oi].edge = chosen;
            if ne.a == arr {
                world.orbs[oi].dir = 1;
                world.orbs[oi].s = over.min(ne.len);
            } else {
                world.orbs[oi].dir = -1;
                world.orbs[oi].s = (ne.len - over).max(0.0);
            }

            if matches!(ne.kind, EdgeKind::OpticalSeam { .. }) {
                crossed_seam = true;
                let arr2 = if world.orbs[oi].dir > 0 { ne.b } else { ne.a };
                if world.orbs[oi].has_path()
                    && usize::from(world.orbs[oi].path_nodes[world.orbs[oi].path_cursor]) == arr2
                {
                    world.orbs[oi].path_cursor += 1;
                }

                let mut exit_ei = None;
                if world.orbs[oi].has_path() {
                    let c2 = usize::from(world.orbs[oi].path_edges[world.orbs[oi].path_cursor]);
                    let e2 = world.edges[c2];
                    if world.is_edge_active(c2, avm_plan) && (e2.a == arr2 || e2.b == arr2) {
                        exit_ei = Some(c2);
                    }
                }
                if exit_ei.is_none() {
                    for &(_, ej) in &world.node_adj[arr2] {
                        if ej != chosen
                            && !matches!(world.edges[ej].kind, EdgeKind::OpticalSeam { .. })
                            && world.is_edge_active(ej, avm_plan)
                            && world.in_core_edge(tv, ej)
                            && world.vis_eff(tv, ej, sb0, sb1) >= 0.99
                        {
                            exit_ei = Some(ej);
                            break;
                        }
                    }
                }
                if exit_ei.is_none() {
                    for &(_, ej) in &world.node_adj[arr2] {
                        if ej != chosen
                            && !matches!(world.edges[ej].kind, EdgeKind::OpticalSeam { .. })
                            && world.is_edge_active(ej, avm_plan)
                        {
                            exit_ei = Some(ej);
                            break;
                        }
                    }
                }
                if let Some(ex) = exit_ei {
                    let ee2 = world.edges[ex];
                    world.orbs[oi].edge = ex;
                    let adv = over.max(0.02);
                    if ee2.a == arr2 {
                        world.orbs[oi].dir = 1;
                        world.orbs[oi].s = adv.min(ee2.len);
                        seam_exit_tan = Some(world.nodes[ee2.b].pos.sub(world.nodes[ee2.a].pos).normalize());
                    } else {
                        world.orbs[oi].dir = -1;
                        world.orbs[oi].s = (ee2.len - adv).max(0.0);
                        seam_exit_tan = Some(world.nodes[ee2.a].pos.sub(world.nodes[ee2.b].pos).normalize());
                    }
                }
                break;
            }
        }

        let (cand_pos, cand_up, _) = world.sample_edge(world.orbs[oi].edge, world.orbs[oi].s);
        let mut violated = matches!(world.edges[world.orbs[oi].edge].kind, EdgeKind::OpticalSeam { .. });
        if !violated {
            for oj in 0..ORB_COUNT {
                if oj == oi {
                    continue;
                }
                let dqn = world.quotient_dist(cand_pos, world.orbs[oj].pos, avm_q);
                let dqo = world.quotient_dist(old_pos, world.orbs[oj].pos, avm_q);
                if dqn < 2.0 * r + 0.06 && dqn <= dqo + 1e-4 {
                    violated = true;
                    break;
                }
            }
        }
        if !violated {
            let sd_c = world.min_signed_distance(cand_pos);
            if (r - sd_c > 0.005) || (sd_c - r > 0.025) {
                violated = true;
            } else {
                for (mi, mech) in world.mechs.iter().enumerate().take(MECH_COUNT) {
                    if mech.phase == MechPhase::Moving
                        && is_orb_in_mech_shear_zone(mi, mech, cand_pos)
                    {
                        violated = true;
                        break;
                    }
                }
            }
        }

        if violated {
            let bad_e = world.orbs[oi].edge;
            world.orbs[oi].edge = old_edge;
            world.orbs[oi].s = old_s;
            world.orbs[oi].dir = -old_dir;
            world.orbs[oi].pos = old_pos;
            world.orbs[oi].up = old_up;
            world.orbs[oi].rot = old_rot;
            world.orbs[oi].path_cursor = old_cur;
            world.orbs[oi].path_len = old_plen;
            world.orbs[oi].goal_node = old_goal;
            world.orbs[oi].flip_cd = 0.25;
            world.orbs[oi].taboo_edge = Some(bad_e);
            world.orbs[oi].taboo_timer = 1.6;
            if crossed_seam {
                world.orbs[oi].seam_cd = world.orbs[oi].seam_cd.max(1.8);
            }
            world.orbs[oi].clear_path();
            world.orbs[oi].speed = 1.5;
            world.orbs[oi].vel = Vec3::ZERO;
            world.uturn_count += 1;
        } else {
            if crossed_seam {
                world.seam_crossings += 1;
                world.seam_views_mask |= 1_u8 << tv;
                world.orbs[oi].seam_cd = 1.4;
                world.hero_done = true;
                world.seg_hero_hit = true;
            }
            let new_kind = world.edges[world.orbs[oi].edge].kind;
            world.orbs[oi].pos = cand_pos;
            world.orbs[oi].up = cand_up;
            world.orbs[oi].vel = if dt > 1e-5 { cand_pos.sub(old_pos).scale(1.0 / dt) } else { Vec3::ZERO };
            world.orbs[oi].net_travel += ds.abs();
            let seam_roll = if crossed_seam { seam_exit_tan.map(|t| (ds.abs(), t)) } else { None };
            world.orbs[oi].integrate_roll(old_pos, new_kind, seam_roll);
            if reserved_cnt < ORB_COUNT {
                reserved_edges[reserved_cnt] = world.orbs[oi].edge;
                reserved_cnt += 1;
            }
        }
    }

    // 7. Artin B3 topological screen-X braid permutation tracker
    if cam_steady {
        let mut xo = [0_usize, 1, 2];
        xo.sort_by(|&a, &b| {
            world.orbs[a]
                .pos
                .dot(cam_r)
                .total_cmp(&world.orbs[b].pos.dot(cam_r))
        });
        if let Some(prev) = world.last_x_order {
            if prev != xo {
                world.braid_swaps += 1;
            }
        }
        world.last_x_order = Some(xo);
    } else {
        world.last_x_order = None;
    }
}
