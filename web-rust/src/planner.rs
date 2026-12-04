use crate::math::Vec3;
use crate::tower::{EdgeKind, MechPhase, MonumentWorld, CANONICAL_STATES, MECH_COUNT, ORB_COUNT};

pub const MAX_PATH_STEPS: usize = 64;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DijkMode {
    /// Active edges across whole graph, preferring visible core manifold.
    Core,
    /// Strictly active edges inside view's core BCC manifold with predictive visibility guidance.
    StrictCore,
    /// Emergency emergence allowing inactive physical edges with +4.0 penalty.
    Hard,
}

/// Pre-allocated zero-heap-allocation scratchpad for sub-0.01 ms single-source all-targets Dijkstra.
#[derive(Clone)]
pub struct ReplanScratch {
    pub dist: Vec<f32>,
    pub prev_node: Vec<u16>,
    pub prev_edge: Vec<u16>,
    pub visited: Vec<bool>,
    pub has_seam: Vec<bool>,
    pub seam_conflict: Vec<bool>,
    pub rev_nodes: Vec<u16>,
    pub rev_edges: Vec<u16>,
}

impl ReplanScratch {
    pub fn new(cap: usize) -> Self {
        Self {
            dist: vec![1e18; cap],
            prev_node: vec![u16::MAX; cap],
            prev_edge: vec![u16::MAX; cap],
            visited: vec![false; cap],
            has_seam: vec![false; cap],
            seam_conflict: vec![false; cap],
            rev_nodes: Vec::with_capacity(cap),
            rev_edges: Vec::with_capacity(cap),
        }
    }

    fn reset(&mut self, n: usize) {
        if self.dist.len() < n {
            self.dist.resize(n, 1e18);
            self.prev_node.resize(n, u16::MAX);
            self.prev_edge.resize(n, u16::MAX);
            self.visited.resize(n, false);
            self.has_seam.resize(n, false);
            self.seam_conflict.resize(n, false);
        }
        for i in 0..n {
            self.dist[i] = 1e18;
            self.prev_node[i] = u16::MAX;
            self.prev_edge[i] = u16::MAX;
            self.visited[i] = false;
            self.has_seam[i] = false;
            self.seam_conflict[i] = false;
        }
    }
}

impl MonumentWorld {
    /// Seam-quotient continuous configuration-space metric `d_quot(p1, p2; avm)` (`cut = 2.10 u`).
    pub fn quotient_dist(&self, p1: Vec3, p2: Vec3, avm: u8) -> f32 {
        const CUT: f32 = 2.10;
        let mut best = p1.dist(p2);
        for sm in &self.seam_metas {
            if (avm & (1_u8 << sm.view_idx)) == 0 {
                continue;
            }
            if p1.dist(sm.center_a) < CUT && p2.dist(sm.center_b) < CUT {
                best = best.min(p1.add(sm.shift).dist(p2));
            }
            if p2.dist(sm.center_a) < CUT && p1.dist(sm.center_b) < CUT {
                best = best.min(p2.add(sm.shift).dist(p1));
            }
        }
        best
    }

    /// Single-source all-targets zero-allocation Dijkstra with:
    /// 1) Predictive state-aware visibility guidance `vis_eff = min(vis(sb0), vis(sb1))`
    /// 2) Priority-inherited corridor & cross-seam reservation penalties
    /// 3) Pending-mechanism shear eviction penalty
    /// 4) Anti-pingpong `taboo_edge`, forward-momentum `anti_edge`, and exact `forbid_edge`.
    #[allow(clippy::too_many_arguments)]
    pub fn run_dijkstra_all_zero_alloc(
        &mut self,
        start: usize,
        stop_at_goal: Option<usize>,
        avm_plan: u8,
        tv: usize,
        skip_orb: usize,
        mode: DijkMode,
        prefer_edge: Option<usize>,
        taboo_edge: Option<usize>,
        anti_edge: Option<usize>,
        forbid_edge: Option<usize>,
    ) {
        let n = self.nodes.len();
        let sb0 = self.current_state_bits();
        let sb1 = self.next_state_bits();

        // Collect other orbs' live edges, 3-hop planned corridors & claimed seams on stack (zero alloc!)
        let mut occ_edges = [usize::MAX; ORB_COUNT];
        let mut plan_edges = [usize::MAX; ORB_COUNT * 3];
        let mut plan_cnt = 0_usize;
        let mut other_seams = [usize::MAX; ORB_COUNT * 3];
        let mut seam_cnt = 0_usize;

        for (j, orb) in self.orbs.iter().enumerate() {
            if j == skip_orb {
                continue;
            }
            occ_edges[j] = orb.edge;
            let rem = (orb.path_len.saturating_sub(orb.path_cursor)).min(3);
            for k in 0..rem {
                let pei = usize::from(orb.path_edges[orb.path_cursor + k]);
                if plan_cnt < plan_edges.len() {
                    plan_edges[plan_cnt] = pei;
                    plan_cnt += 1;
                }
                if matches!(self.edges[pei].kind, EdgeKind::OpticalSeam { .. })
                    && seam_cnt < other_seams.len()
                {
                    other_seams[seam_cnt] = pei;
                    seam_cnt += 1;
                }
            }
        }

        let mut pend_mechs = [false; MECH_COUNT];
        let mut any_pend = false;
        for (mi, m) in self.mechs.iter().enumerate() {
            if m.phase == MechPhase::PendingMove {
                pend_mechs[mi] = true;
                any_pend = true;
            }
        }

        self.scratch.reset(n);
        self.scratch.dist[start] = 0.0;

        for _ in 0..n {
            let mut u = usize::MAX;
            let mut best_d = 1e17_f32;
            for i in 0..n {
                if !self.scratch.visited[i] && self.scratch.dist[i] < best_d {
                    best_d = self.scratch.dist[i];
                    u = i;
                }
            }
            if u == usize::MAX || stop_at_goal == Some(u) {
                break;
            }
            self.scratch.visited[u] = true;
            let hu = self.scratch.has_seam[u];
            let cu = self.scratch.seam_conflict[u];

            let adj_len = self.node_adj[u].len();
            for k in 0..adj_len {
                let (v, ei) = self.node_adj[u][k];
                if self.scratch.visited[v] || forbid_edge == Some(ei) {
                    continue;
                }
                let e = self.edges[ei];
                let act_now = self.is_edge_active(ei, avm_plan);
                if mode != DijkMode::Hard && !act_now {
                    continue;
                }
                if mode == DijkMode::Hard
                    && matches!(e.kind, EdgeKind::OpticalSeam { .. })
                    && !act_now
                {
                    continue;
                }
                let ev = self.vis_eff(tv, ei, sb0, sb1);
                let ic = self.in_core_edge(tv, ei);
                if mode == DijkMode::StrictCore && !ic {
                    continue;
                }

                // Predictive Visibility-Aware Edge Cost (NEVER ignores `ev` even in Hard fallback!)
                let mut w = if mode == DijkMode::Hard {
                    let vis_pen = if ev >= 0.99 {
                        0.0
                    } else {
                        (1.0 - ev) * 10.0 * e.len + 5.0
                    };
                    e.len * (if ic && ev >= 0.99 { 0.85 } else { 1.0 })
                        + vis_pen
                        + (if act_now { 0.0 } else { 4.0 })
                } else {
                    let vis_pen = if ev >= 0.99 {
                        0.0
                    } else {
                        (1.0 - ev) * 26.0 * e.len + 10.0
                    };
                    e.len * (if ic { 0.55 } else { 1.0 + (1.0 - ev) * 18.0 }) + vis_pen
                };

                if prefer_edge == Some(ei) {
                    w *= 0.15;
                }
                if taboo_edge == Some(ei) {
                    w += if mode == DijkMode::Hard { 14.0 } else { 18.0 };
                }
                if anti_edge == Some(ei) {
                    w += 5.0;
                }
                if occ_edges.contains(&ei) {
                    w += if mode == DijkMode::Hard { 6.0 } else { 4.5 };
                }
                if plan_edges[..plan_cnt].contains(&ei) {
                    w += if matches!(e.kind, EdgeKind::OpticalSeam { .. }) {
                        14.0
                    } else {
                        2.8
                    };
                }
                if any_pend && prefer_edge != Some(ei) {
                    for (mi, &is_p) in pend_mechs.iter().enumerate() {
                        if is_p && self.edge_requires_mech(ei, mi, self.mechs[mi].stop) {
                            w += 20.0;
                        }
                    }
                }

                let nd = best_d + w;
                if nd < self.scratch.dist[v] {
                    self.scratch.dist[v] = nd;
                    self.scratch.prev_node[v] = u as u16;
                    self.scratch.prev_edge[v] = ei as u16;
                    self.scratch.has_seam[v] = hu || matches!(e.kind, EdgeKind::OpticalSeam { .. });
                    self.scratch.seam_conflict[v] = cu || other_seams[..seam_cnt].contains(&ei);
                }
            }
        }
    }

    fn extract_scratch_path(&mut self, start: usize, goal: usize) -> Option<(f32, bool)> {
        if start == goal {
            self.scratch.rev_nodes.clear();
            self.scratch.rev_edges.clear();
            return Some((0.0, false));
        }
        if self.scratch.dist[goal] >= 1e17 {
            return None;
        }
        self.scratch.rev_nodes.clear();
        self.scratch.rev_edges.clear();
        let mut cur = goal;
        let mut has_seam = false;
        while cur != start {
            let pn = self.scratch.prev_node[cur];
            let pe = self.scratch.prev_edge[cur];
            if pn == u16::MAX || pe == u16::MAX {
                return None;
            }
            if matches!(self.edges[usize::from(pe)].kind, EdgeKind::OpticalSeam { .. }) {
                has_seam = true;
            }
            self.scratch.rev_nodes.push(cur as u16);
            self.scratch.rev_edges.push(pe);
            cur = usize::from(pn);
        }
        Some((self.scratch.dist[goal], has_seam))
    }

    #[allow(clippy::too_many_arguments)]
    pub fn run_dijkstra_zero_alloc(
        &mut self,
        start: usize,
        goal: usize,
        avm_plan: u8,
        tv: usize,
        skip_orb: usize,
        mode: DijkMode,
        prefer_edge: Option<usize>,
        taboo_edge: Option<usize>,
        anti_edge: Option<usize>,
    ) -> Option<(f32, bool)> {
        if start == goal {
            self.scratch.rev_nodes.clear();
            self.scratch.rev_edges.clear();
            return Some((0.0, false));
        }
        self.run_dijkstra_all_zero_alloc(
            start,
            Some(goal),
            avm_plan,
            tv,
            skip_orb,
            mode,
            prefer_edge,
            taboo_edge,
            anti_edge,
            None,
        );
        self.extract_scratch_path(start, goal)
    }

    pub fn plan_cost_only(&mut self, start: usize, goal: usize, avm: u8, tv: usize) -> Option<f32> {
        self.run_dijkstra_zero_alloc(
            start,
            goal,
            avm,
            tv,
            usize::MAX,
            DijkMode::Core,
            None,
            None,
            None,
        )
        .map(|(c, _)| c)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn assign_orb_path_ex(
        &mut self,
        oi: usize,
        start: usize,
        goal: usize,
        avm_plan: u8,
        tv: usize,
        mode: DijkMode,
        prefer_edge: Option<usize>,
        taboo_edge: Option<usize>,
        anti_edge: Option<usize>,
    ) -> bool {
        if self
            .run_dijkstra_zero_alloc(
                start,
                goal,
                avm_plan,
                tv,
                oi,
                mode,
                prefer_edge,
                taboo_edge,
                anti_edge,
            )
            .is_none()
        {
            return false;
        }
        self.commit_scratch_path_to_orb(oi, goal);
        true
    }

    #[allow(clippy::too_many_arguments)]
    pub fn assign_orb_path(
        &mut self,
        oi: usize,
        start: usize,
        goal: usize,
        avm: u8,
        tv: usize,
        mode: DijkMode,
        prefer_edge: Option<usize>,
    ) -> bool {
        let tb = if self.orbs[oi].taboo_timer > 0.0 {
            self.orbs[oi].taboo_edge
        } else {
            None
        };
        self.assign_orb_path_ex(oi, start, goal, avm, tv, mode, prefer_edge, tb, None)
    }

    pub fn commit_scratch_path_to_orb(&mut self, oi: usize, goal: usize) {
        let len = self.scratch.rev_nodes.len().min(MAX_PATH_STEPS);
        self.orbs[oi].path_len = len;
        self.orbs[oi].path_cursor = 0;
        self.orbs[oi].goal_node = Some(goal);
        let rev_len = self.scratch.rev_nodes.len();
        for k in 0..len {
            let ri = rev_len - 1 - k;
            self.orbs[oi].path_nodes[k] = self.scratch.rev_nodes[ri];
            self.orbs[oi].path_edges[k] = self.scratch.rev_edges[ri];
        }
    }

    /// Instant Hero Seam Shot choreographer upon settling in any of the 4 Golden Views.
    pub fn dispatch_hero_seam(&mut self, tv: usize, avm_plan: u8) -> bool {
        let (sei, na, nb, pb, pa_exit) = match tv {
            0 => (68_usize, 1_usize, 16_usize, 19_usize, 0_usize),
            1 => (70, 14, 33, 34, 13),
            2 => (71, 12, 29, 31, 8),
            _ => (73, 57, 58, 61, 55),
        };
        if !self.is_edge_active(sei, avm_plan) {
            return false;
        }
        let sb0 = self.current_state_bits();
        let sb1 = self.next_state_bits();

        let mut best: Option<(f32, usize, i8, usize, usize, usize, usize)> = None;
        for oi in 0..ORB_COUNT {
            let oe = self.orbs[oi].edge;
            if self.orbs[oi].riding.is_some()
                || !self.in_core_edge(tv, oe)
                || self.vis_eff(tv, oe, sb0, sb1) < 0.99
            {
                continue;
            }
            let e = self.edges[oe];
            let s = self.orbs[oi].s;
            for (en, ds, rem) in [(e.b, 1_i8, e.len - s), (e.a, -1_i8, s)] {
                self.run_dijkstra_all_zero_alloc(
                    en,
                    None,
                    avm_plan,
                    tv,
                    oi,
                    DijkMode::StrictCore,
                    None,
                    None,
                    None,
                    None,
                );
                for (ent, ex, pg) in [(na, nb, pb), (nb, na, pa_exit)] {
                    let c1 = self.scratch.dist[ent];
                    if c1 >= 1e17 {
                        continue;
                    }
                    let tot = rem + c1;
                    if best.is_none_or(|b| tot < b.0) {
                        best = Some((tot, oi, ds, en, ent, ex, pg));
                    }
                }
            }
        }
        let Some((_, oi, ds, en, ent, ex, pg)) = best else {
            return false;
        };

        let mut pn = [0_u16; MAX_PATH_STEPS];
        let mut pe = [0_u16; MAX_PATH_STEPS];
        let mut len = 0_usize;

        if self
            .run_dijkstra_zero_alloc(en, ent, avm_plan, tv, oi, DijkMode::StrictCore, None, None, None)
            .is_some()
        {
            let rlen = self.scratch.rev_nodes.len();
            for k in 0..rlen {
                if len < MAX_PATH_STEPS {
                    let ri = rlen - 1 - k;
                    pn[len] = self.scratch.rev_nodes[ri];
                    pe[len] = self.scratch.rev_edges[ri];
                    len += 1;
                }
            }
        }
        if len < MAX_PATH_STEPS {
            pn[len] = ex as u16;
            pe[len] = sei as u16;
            len += 1;
        }
        if self
            .run_dijkstra_zero_alloc(ex, pg, avm_plan, tv, oi, DijkMode::StrictCore, None, None, None)
            .is_some()
        {
            let rlen = self.scratch.rev_nodes.len();
            for k in 0..rlen {
                if len < MAX_PATH_STEPS {
                    let ri = rlen - 1 - k;
                    pn[len] = self.scratch.rev_nodes[ri];
                    pe[len] = self.scratch.rev_edges[ri];
                    len += 1;
                }
            }
        }
        if len == 0 {
            return false;
        }
        self.orbs[oi].dir = ds;
        self.orbs[oi].seam_cd = 0.0;
        self.orbs[oi].set_explicit_path(usize::from(pn[len - 1]), &pn[..len], &pe[..len]);
        true
    }

    fn node_has_visible_core_edge(&self, tv: usize, g: usize, sb0: usize, sb1: usize) -> bool {
        self.node_adj[g]
            .iter()
            .any(|&(_, ej)| self.in_core_edge(tv, ej) && self.vis_eff(tv, ej, sb0, sb1) >= 0.99)
    }

    /// Visibility-Aware Graph-HEDAC × Calder Constellation Spacing × Forward-Momentum Choreographer.
    pub fn pick_scenic_goal_for_orb(
        &mut self,
        oi: usize,
        start_node: usize,
        avm_plan: u8,
        tv: usize,
        urgent: bool,
    ) -> bool {
        let tb = if self.orbs[oi].taboo_timer > 0.0 {
            self.orbs[oi].taboo_edge
        } else {
            None
        };
        let sb0 = self.current_state_bits();
        let sb1 = self.next_state_bits();

        // Clean exit from M1 high platform (nodes 22, 23, 24)
        if matches!(start_node, 22..=24) {
            if tv == 0
                && (avm_plan & 1) != 0
                && self.mechs[1].stop == 1
                && self.orbs[oi].m1_hi_time < 0.55
                && self.assign_orb_path_ex(oi, start_node, 13, avm_plan, tv, DijkMode::Core, None, tb, None)
            {
                return true;
            }
            if self.mechs[3].stop == 1
                && self.assign_orb_path_ex(oi, start_node, 20, avm_plan, tv, DijkMode::Core, None, tb, None)
            {
                return true;
            }
            if start_node != 23
                && self.assign_orb_path_ex(oi, start_node, 23, avm_plan, tv, DijkMode::Core, None, tb, None)
            {
                return true;
            }
        }

        // Urgent emergence back onto active view's visible core BCC manifold (single Dijkstra pass!)
        if urgent {
            self.run_dijkstra_all_zero_alloc(
                start_node,
                None,
                avm_plan,
                tv,
                oi,
                DijkMode::Hard,
                None,
                tb,
                None,
                None,
            );
            let mut best_g = None;
            let mut best_c = 1e18_f32;
            let n_core = self.core_nodes[tv].len();
            for k in 0..n_core {
                let g = self.core_nodes[tv][k];
                if g == start_node || self.scratch.dist[g] >= best_c {
                    continue;
                }
                if !self.node_has_visible_core_edge(tv, g, sb0, sb1) {
                    continue;
                }
                best_c = self.scratch.dist[g];
                best_g = Some(g);
            }
            if let Some(g) = best_g {
                if self.extract_scratch_path(start_node, g).is_some() {
                    self.commit_scratch_path_to_orb(oi, g);
                    return true;
                }
            }
            return false;
        }

        // Role-rotating Hero Mechanism Ferry invitations (strictly guarded by `phase == Idle`!)
        let role = (oi + ((self.time / 4.2) as usize)) % 3;
        let m0_pt = if self.mechs[0].stop == 0 {
            if self.orbs[oi].pos.x > 0.0 { (47, 56) } else { (50, 56) }
        } else if self.orbs[oi].pos.z > 0.0 {
            (63, 57)
        } else {
            (56, 57)
        };
        let candidates = [
            (
                tv == 3
                    && self.m0_underside_rides == 0
                    && self.mechs[0].phase == MechPhase::Idle
                    && (role == 1 || role == 2),
                m0_pt.0,
                m0_pt.1,
            ),
            (
                (tv == 0 || tv == 1)
                    && self.mech_rides[3] == 0
                    && self.mechs[3].phase == MechPhase::Idle
                    && self.mechs[3].stop == 0
                    && self.mechs[1].phase == MechPhase::Idle
                    && self.mechs[1].stop == 0
                    && role == 1,
                10,
                21,
            ),
            (
                tv == 0
                    && self.mech_rides[1] == 0
                    && self.mechs[1].phase == MechPhase::Idle
                    && self.mechs[1].stop == 0
                    && self.mechs[3].phase == MechPhase::Idle
                    && self.mechs[3].stop == 0
                    && role == 2,
                11,
                9,
            ),
            (
                (tv == 1 || tv == 2)
                    && self.mech_rides[2] == 0
                    && self.mechs[2].phase == MechPhase::Idle
                    && self.mechs[2].stop == 0
                    && role == 1,
                33,
                33,
            ),
            (
                tv == 0
                    && self.mech_rides[0] == 0
                    && self.mechs[0].phase == MechPhase::Idle
                    && role == 0,
                11,
                11,
            ),
        ];
        for (eligible, gt, pt) in candidates {
            if eligible
                && gt != start_node
                && self.assign_orb_path_ex(
                    oi,
                    start_node,
                    gt,
                    avm_plan,
                    tv,
                    DijkMode::StrictCore,
                    Some(pt),
                    tb,
                    None,
                )
            {
                return true;
            }
        }

        // Single-source all-targets Dijkstra with Forward-Momentum Continuity (`anti_edge = current edge`)
        let cur_edge = self.orbs[oi].edge;
        self.run_dijkstra_all_zero_alloc(
            start_node,
            None,
            avm_plan,
            tv,
            oi,
            DijkMode::StrictCore,
            None,
            tb,
            Some(cur_edge),
            None,
        );

        let vp_tv = self.views[tv].vp(1.0);
        let mut other_ndc = [Vec3::ZERO; 2];
        let mut other_goals = [None; 2];
        let mut idx = 0_usize;
        for (j, orb) in self.orbs.iter().enumerate() {
            if j != oi {
                other_ndc[idx] = vp_tv.project_ndc(orb.pos);
                other_goals[idx] = orb.goal_node;
                idx += 1;
            }
        }
        let anchor_pos = self.orbs[oi].anchor_pos;
        let anchor_frames = self.orbs[oi].anchor_frames;
        let orb_pos = self.orbs[oi].pos;
        let seam_ready = self.orbs[oi].seam_cd <= 0.0;

        let mut best_goal = None;
        let mut best_sc = 1e18_f32;
        let n_core = self.core_nodes[tv].len();
        for k in 0..n_core {
            let g = self.core_nodes[tv][k];
            if g == start_node
                || other_goals[0] == Some(g)
                || other_goals[1] == Some(g)
                || self.scratch.dist[g] >= 1e17
            {
                continue;
            }
            // Never pick an active degree-1 cul-de-sac (e.g., seam stub during camera rotation)
            let act_deg = self.node_adj[g]
                .iter()
                .filter(|&&(_, ej)| self.is_edge_active(ej, avm_plan) && self.in_core_edge(tv, ej))
                .count();
            if act_deg < 2 {
                continue;
            }
            let gn = vp_tv.project_ndc(self.nodes[g].pos);
            let d0 = (gn.x - other_ndc[0].x).hypot(gn.y - other_ndc[0].y);
            let d1 = (gn.x - other_ndc[1].x).hypot(gn.y - other_ndc[1].y);
            let min_sep = d0.min(d1);
            let da = self.nodes[g].pos.dist(anchor_pos);
            let dp_cur = self.nodes[g].pos.dist(orb_pos);
            let short_pen = if dp_cur < 2.0 { 4.5 } else { 0.0 };
            let anchor_bonus = if anchor_frames >= 45 {
                -6.5 * da.min(5.0) / 5.0
            } else if da >= 2.6 {
                -2.2
            } else {
                0.0
            };
            let has_seam = self.scratch.has_seam[g];
            let seam_conf = self.scratch.seam_conflict[g];
            let seam_bonus = if seam_ready && has_seam && !seam_conf {
                -5.5
            } else if seam_conf {
                3.5
            } else {
                0.0
            };
            let sc = self.scratch.dist[g] * 0.50
                - 5.5 * self.hedac_heat[g]
                - 3.2 * min_sep.min(0.85)
                + anchor_bonus
                + short_pen
                + seam_bonus
                + self.rng.range(0.0, 0.5);
            if sc < best_sc {
                best_sc = sc;
                best_goal = Some(g);
            }
        }
        if let Some(g) = best_goal {
            if self.extract_scratch_path(start_node, g).is_some() {
                self.commit_scratch_path_to_orb(oi, g);
                return true;
            }
        }
        false
    }

    /// Shortest-time dual-endpoint urgent reorientation with exact `forbid_edge = orb.edge`
    /// (zero self-edge bounce, never plans through departing-view seams when `avm_plan == 0`).
    pub fn reorient_orb_urgent(&mut self, oi: usize, tv: usize, avm_plan: u8) {
        let oe = self.orbs[oi].edge;
        let e = self.edges[oe];
        let s = self.orbs[oi].s;
        let sb0 = self.current_state_bits();
        let sb1 = self.next_state_bits();
        let tb = if self.orbs[oi].taboo_timer > 0.0 {
            self.orbs[oi].taboo_edge
        } else {
            None
        };

        let deg_a = self.node_adj[e.a]
            .iter()
            .filter(|&&(_, ej)| {
                ej != oe
                    && (self.is_edge_active(ej, avm_plan)
                        || !matches!(self.edges[ej].kind, EdgeKind::OpticalSeam { .. }))
            })
            .count();
        let deg_b = self.node_adj[e.b]
            .iter()
            .filter(|&&(_, ej)| {
                ej != oe
                    && (self.is_edge_active(ej, avm_plan)
                        || !matches!(self.edges[ej].kind, EdgeKind::OpticalSeam { .. }))
            })
            .count();

        let n_core = self.core_nodes[tv].len();
        let any_vis_core = (0..n_core)
            .any(|k| self.node_has_visible_core_edge(tv, self.core_nodes[tv][k], sb0, sb1));

        let mut best_a = (1e18_f32, None);
        if deg_a > 0 {
            self.run_dijkstra_all_zero_alloc(
                e.a,
                None,
                avm_plan,
                tv,
                oi,
                DijkMode::Hard,
                None,
                tb,
                None,
                Some(oe),
            );
            for k in 0..n_core {
                let g = self.core_nodes[tv][k];
                if any_vis_core && !self.node_has_visible_core_edge(tv, g, sb0, sb1) {
                    continue;
                }
                let tot = s + self.scratch.dist[g];
                if tot < best_a.0 {
                    best_a = (tot, Some(g));
                }
            }
        }

        let mut best_b = (1e18_f32, None);
        if deg_b > 0 {
            self.run_dijkstra_all_zero_alloc(
                e.b,
                None,
                avm_plan,
                tv,
                oi,
                DijkMode::Hard,
                None,
                tb,
                None,
                Some(oe),
            );
            for k in 0..n_core {
                let g = self.core_nodes[tv][k];
                if any_vis_core && !self.node_has_visible_core_edge(tv, g, sb0, sb1) {
                    continue;
                }
                let tot = (e.len - s) + self.scratch.dist[g];
                if tot < best_b.0 {
                    best_b = (tot, Some(g));
                }
            }
        }

        self.orbs[oi].flip_cd = 0.25;
        if best_a.0 < best_b.0 {
            if let Some(g) = best_a.1 {
                // Re-run fast single-source from e.a so scratch holds exact path tree
                self.run_dijkstra_all_zero_alloc(
                    e.a,
                    Some(g),
                    avm_plan,
                    tv,
                    oi,
                    DijkMode::Hard,
                    None,
                    tb,
                    None,
                    Some(oe),
                );
                if self.extract_scratch_path(e.a, g).is_some() {
                    self.orbs[oi].dir = -1;
                    self.commit_scratch_path_to_orb(oi, g);
                    return;
                }
            }
        }
        if let Some(g) = best_b.1 {
            // Scratch already holds exact tree from e.b!
            if self.extract_scratch_path(e.b, g).is_some() {
                self.orbs[oi].dir = 1;
                self.commit_scratch_path_to_orb(oi, g);
                return;
            }
        }
        if let Some(g) = best_a.1 {
            self.run_dijkstra_all_zero_alloc(
                e.a,
                Some(g),
                avm_plan,
                tv,
                oi,
                DijkMode::Hard,
                None,
                tb,
                None,
                Some(oe),
            );
            if self.extract_scratch_path(e.a, g).is_some() {
                self.orbs[oi].dir = -1;
                self.commit_scratch_path_to_orb(oi, g);
            }
        }
    }

    /// Predictive check: would switching mechanism `mi` to `nxt` shadow any non-riding orb?
    pub fn would_mech_move_shadow_orb(&self, tv: usize, mi: usize, nxt: u8, rider_mask: u8) -> bool {
        let mut st = [
            self.mechs[0].stop,
            self.mechs[1].stop,
            self.mechs[2].stop,
            self.mechs[3].stop,
        ];
        st[mi] = nxt;
        let sb_fut = Self::stops_to_bits(st);
        for (oj, o) in self.orbs.iter().enumerate() {
            if (rider_mask & (1_u8 << oj)) == 0 && self.edge_vis_state[sb_fut][tv][o.edge] < 0.99 {
                return true;
            }
        }
        false
    }

    /// Check if mechanism `mi` is holding a zombie non-canonical PendingMove with no riders.
    pub fn is_non_canonical_move(&self, tv: usize, mi: usize, target_stop: u8) -> bool {
        target_stop != CANONICAL_STATES[tv][mi]
    }
}
