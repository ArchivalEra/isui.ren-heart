use crate::balls::DEFAULT_ORB_RADIUS;
use crate::math::{az_el_to_vdir, view_basis_rolled, Mat3, Mat4, Se3, Vec3};
use crate::mesh::{
    aabb_dist_to_point, eval_gooch_vergne_pixel, ray_aabb_hit, sphere_color_bounce,
    sphere_contact_ao, SEAM_AO_CLEAR_RADIUS, V10_ORN_ARCHES, V10_ORN_BOXES, VERTEX_STRIDE_F32,
};
use crate::tower::{
    EdgeKind, MonumentWorld, CANONICAL_STATES, DEFAULT_HALF_H, DEFAULT_TARGET, MECH_COUNT,
    ORB_COUNT, VIEW_COUNT,
};
use std::collections::VecDeque;
use std::time::Instant;

/// Solve single-state 100%-visible DEC Hodge decomposition `(d01^T d01) z* = d01^T zeta` in f64 via CG.
/// Returns `(||omega||_2, ||d01^T omega||_2, active_vis_edges, omega_vec)`.
fn solve_dec_hodge_visible_single_state(
    world: &MonumentWorld,
    vi: usize,
    state: [u8; MECH_COUNT],
) -> (f64, f64, Vec<usize>, Vec<f64>) {
    let avm = 1_u8 << vi;
    let vd = world.views[vi].view_dir();
    let active_vis: Vec<usize> = (0..world.edges.len())
        .filter(|&ei| {
            world.is_edge_active_in_state(ei, avm, state)
                && world.edge_vis_in_state(vi, state, ei) >= 0.99
        })
        .collect();

    let n = world.nodes.len();
    let m = active_vis.len();
    let mut zeta = vec![0.0_f64; m];
    for (k, &ei) in active_vis.iter().enumerate() {
        let e = world.edges[ei];
        if !matches!(e.kind, EdgeKind::OpticalSeam { .. }) {
            let (ca, _, _) = world.sample_edge(ei, 0.0);
            let (cb, _, _) = world.sample_edge(ei, e.len);
            let d = cb.sub(ca);
            zeta[k] = f64::from(d.x) * f64::from(vd.x)
                + f64::from(d.y) * f64::from(vd.y)
                + f64::from(d.z) * f64::from(vd.z);
        }
    }

    let mut b = vec![0.0_f64; n];
    for (k, &ei) in active_vis.iter().enumerate() {
        let e = world.edges[ei];
        b[e.a] -= zeta[k];
        b[e.b] += zeta[k];
    }

    let apply_lap = |x: &[f64], out: &mut [f64]| {
        out.fill(0.0);
        for &ei in &active_vis {
            let e = world.edges[ei];
            let diff = x[e.b] - x[e.a];
            out[e.a] -= diff;
            out[e.b] += diff;
        }
    };

    let mut z = vec![0.0_f64; n];
    let mut r = b;
    let mut p = r.clone();
    let mut ap = vec![0.0_f64; n];
    let mut rs_old: f64 = r.iter().map(|v| v * v).sum();

    for _ in 0..(n * 4) {
        if rs_old < 1e-26 {
            break;
        }
        apply_lap(&p, &mut ap);
        let p_ap: f64 = p.iter().zip(ap.iter()).map(|(u, v)| u * v).sum();
        if p_ap.abs() < 1e-26 {
            break;
        }
        let alpha = rs_old / p_ap;
        for i in 0..n {
            z[i] += alpha * p[i];
            r[i] -= alpha * ap[i];
        }
        let rs_new: f64 = r.iter().map(|v| v * v).sum();
        if rs_new < 1e-26 {
            break;
        }
        let beta = rs_new / rs_old;
        for i in 0..n {
            p[i] = r[i] + beta * p[i];
        }
        rs_old = rs_new;
    }

    let mut omega = vec![0.0_f64; m];
    for (k, &ei) in active_vis.iter().enumerate() {
        let e = world.edges[ei];
        omega[k] = zeta[k] - (z[e.b] - z[e.a]);
    }
    let mut div = vec![0.0_f64; n];
    for (k, &ei) in active_vis.iter().enumerate() {
        let e = world.edges[ei];
        div[e.a] -= omega[k];
        div[e.b] += omega[k];
    }

    let omega_norm = omega.iter().map(|v| v * v).sum::<f64>().sqrt();
    let div_norm = div.iter().map(|v| v * v).sum::<f64>().sqrt();
    (omega_norm, div_norm, active_vis, omega)
}

// =========================================================================
// SUITE 1: Single-State Visible DEC Hodge · Non-Abelian Klein · 6 Rolled Seams
// =========================================================================

#[test]
fn suite_1_1_single_state_visible_dec_hodge_all_views() {
    let world = MonumentWorld::build();
    for (vi, &canon) in CANONICAL_STATES.iter().enumerate().take(VIEW_COUNT) {
        let (omega_norm, div_norm, active_vis, omega) =
            solve_dec_hodge_visible_single_state(&world, vi, canon);
        assert!(
            omega_norm > 0.50,
            "View {vi} single-state visible DEC ||omega||={omega_norm:.4} <= 0.50"
        );
        assert!(
            div_norm < 1e-5,
            "View {vi} harmonic divergence ||d01^T omega||={div_norm:.2e} >= 1e-5"
        );

        let mut adj: Vec<Vec<(usize, usize, f64)>> = vec![Vec::new(); world.nodes.len()];
        for (k, &ei) in active_vis.iter().enumerate() {
            let e = world.edges[ei];
            if !matches!(e.kind, EdgeKind::OpticalSeam { .. }) {
                adj[e.a].push((e.b, k, 1.0));
                adj[e.b].push((e.a, k, -1.0));
            }
        }
        let mut verified_cycle = false;
        for (sk, &sei) in active_vis.iter().enumerate() {
            let se = world.edges[sei];
            if !matches!(se.kind, EdgeKind::OpticalSeam { .. }) {
                continue;
            }
            let mut prev: Vec<Option<(usize, usize, f64)>> = vec![None; world.nodes.len()];
            let mut visited = vec![false; world.nodes.len()];
            let mut q = VecDeque::new();
            visited[se.b] = true;
            q.push_back(se.b);
            while let Some(u) = q.pop_front() {
                if u == se.a {
                    break;
                }
                for &(nxt, ek, sgn) in &adj[u] {
                    if !visited[nxt] {
                        visited[nxt] = true;
                        prev[nxt] = Some((u, ek, sgn));
                        q.push_back(nxt);
                    }
                }
            }
            assert!(visited[se.a], "View {vi} seam e{sei} has no visible physical return cycle");
            let mut hol_sum = omega[sk];
            let mut cur = se.a;
            while cur != se.b {
                let (u, ek, sgn) = prev[cur].expect("bfs parent");
                hol_sum += sgn * omega[ek];
                cur = u;
            }
            assert!(
                hol_sum.abs() >= 2.50,
                "View {vi} explicit visible cycle |<omega, gamma>|={:.4} < 2.50",
                hol_sum.abs()
            );
            verified_cycle = true;
        }
        assert!(verified_cycle, "View {vi} had no active visible seam");
    }
}

#[test]
fn suite_1_2_single_view_gauge_invariant_non_abelian_klein() {
    let world = MonumentWorld::build();
    let state2 = CANONICAL_STATES[2];
    let avm2 = 1_u8 << 2;
    let r = DEFAULT_ORB_RADIUS;

    assert!(world.is_edge_active_in_state(71, avm2, state2) && world.edge_vis_in_state(2, state2, 71) >= 0.99);
    assert!(world.is_edge_active_in_state(72, avm2, state2) && world.edge_vis_in_state(2, state2, 72) >= 0.99);

    let t_2a = Vec3::NEG_Z;
    let f_in_a = Mat3::from_cols(t_2a, Vec3::Y, t_2a.cross(Vec3::Y));
    let f_out_a = Mat3::from_cols(t_2a, Vec3::NEG_X, t_2a.cross(Vec3::NEG_X));
    assert!((f_in_a.det() - 1.0).abs() < 1e-5 && (f_out_a.det() - 1.0).abs() < 1e-5);
    let ca_2a = world.nodes[12].pos.add(Vec3::Y.scale(r));
    let cb_2a = world.nodes[29].pos.add(Vec3::NEG_X.scale(r));
    let ca_2b = world.nodes[7].pos.add(Vec3::Y.scale(r));
    let cb_2b = world.nodes[34].pos.add(Vec3::Y.scale(r));

    let gauges = [
        Se3::IDENTITY,
        Se3::new(Mat3::from_cols(Vec3::Z, Vec3::Y, Vec3::NEG_X), world.nodes[8].pos.add(Vec3::Y.scale(r))),
        Se3::new(Mat3::from_cols(Vec3::NEG_Y, Vec3::NEG_Z, Vec3::X), Vec3::new(1.2, -3.4, 5.6)),
    ];
    for g0 in gauges {
        let hol_a = g0.inv().mul(Se3::new(f_in_a, ca_2a).mul(Se3::new(f_out_a, cb_2a).inv())).mul(g0);
        let hol_b = g0.inv().mul(Se3::new(Mat3::IDENTITY, ca_2b).mul(Se3::new(Mat3::IDENTITY, cb_2b).inv())).mul(g0);
        assert!((hol_a.r.trace() - 1.0).abs() < 1e-4);
        assert!((hol_b.r.trace() - 3.0).abs() < 1e-4);
        let comm = Se3::commutator(hol_a, hol_b);
        let comm_len = comm.t.len();
        assert!(
            (comm_len - 4.0).abs() < 1e-4,
            "Single-view View 2 commutator ||[hol(a),hol(b)]_t||={comm_len:.4} expected 4.0000"
        );
    }
}

#[test]
fn suite_1_3_to_1_4_all_six_rolled_seams_ndc_break_li_cut() {
    let world = MonumentWorld::build();
    let r = DEFAULT_ORB_RADIUS;
    let mut seam_cnt = 0_usize;

    for e in &world.edges {
        if let EdgeKind::OpticalSeam { view_idx, up_a, up_b, cut_nrm, .. } = e.kind {
            seam_cnt += 1;
            let vi = usize::from(view_idx);
            let gv = world.views[vi];
            let vdir = gv.view_dir();
            let vp = gv.vp(1.0);
            let ca = world.nodes[e.a].pos.add(up_a.scale(r));
            let cb = world.nodes[e.b].pos.add(up_b.scale(r));

            let pa = vp.project_ndc(ca);
            let pb = vp.project_ndc(cb);
            let ndc_err = (pa.x - pb.x).hypot(pa.y - pb.y);
            assert!(ndc_err < 1e-5, "Seam {}->{} V{vi} ndc_err={ndc_err:.2e}", e.a, e.b);

            let vp20 = Mat4::ortho_look_rolled(
                az_el_to_vdir(gv.az + 20.0_f32.to_radians(), gv.el),
                gv.roll,
                DEFAULT_TARGET,
                gv.half_h,
                1.0,
            );
            let p20a = vp20.project_ndc(ca);
            let p20b = vp20.project_ndc(cb);
            let brk20 = (p20a.x - p20b.x).hypot(p20a.y - p20b.y);
            assert!(brk20 >= 0.05, "Seam {}->{} brk20={brk20:.4} < 0.05", e.a, e.b);

            let li_dot = cut_nrm.dot(vdir);
            assert!(li_dot < -0.15, "Seam {}->{} Li_dot={li_dot:.4} >= -0.15", e.a, e.b);

            let depth_diff = cb.sub(ca).dot(vdir);
            assert!(depth_diff >= 2.50, "Seam {}->{} depth_diff={depth_diff:.4} < 2.50", e.a, e.b);
        }
    }
    assert_eq!(seam_cnt, 6, "Expected exactly 6 optical seams in v10");
}

#[test]
fn suite_1_5_core_stone_seam_zone_ao_unity() {
    let world = MonumentWorld::build();
    let mut seam_pts = Vec::new();
    for sm in &world.seam_metas {
        let e = world.edges[sm.edge_idx];
        seam_pts.push(world.nodes[e.a].pos);
        seam_pts.push(world.nodes[e.b].pos);
        seam_pts.push(sm.center_a);
        seam_pts.push(sm.center_b);
    }

    assert_eq!(world.vbo.len() % (VERTEX_STRIDE_F32 * 3), 0);
    let tri_cnt = world.vbo.len() / (VERTEX_STRIDE_F32 * 3);
    for t in 0..tri_cnt {
        let base = t * VERTEX_STRIDE_F32 * 3;
        let kind = world.vbo[base + 7];
        if kind >= 0.5 {
            continue;
        }
        let v = |k: usize| {
            let o = base + k * VERTEX_STRIDE_F32;
            (Vec3::new(world.vbo[o], world.vbo[o + 1], world.vbo[o + 2]), world.vbo[o + 9])
        };
        let (p0, ao0) = v(0);
        let (p1, ao1) = v(1);
        let (p2, ao2) = v(2);
        let samples = [p0, p1, p2, p0.lerp(p1, 0.5), p1.lerp(p2, 0.5), p2.lerp(p0, 0.5)];
        if samples
            .iter()
            .any(|&pt| seam_pts.iter().any(|&sp| pt.dist(sp) < SEAM_AO_CLEAR_RADIUS - 1e-3))
        {
            assert!(
                (ao0 - 1.0).abs() < 1e-5 && (ao1 - 1.0).abs() < 1e-5 && (ao2 - 1.0).abs() < 1e-5,
                "Core stone triangle {t} near seam has non-unity baked_ao=({ao0:.3}, {ao1:.3}, {ao2:.3})!"
            );
        }
    }
}

// =========================================================================
// SUITE 2: 26 Zero-Overlap Core Solids · 15 v10 Ornaments occ=0 · RH Plaques
// =========================================================================

#[test]
fn suite_2_1_zero_overlap_26_core_solids_and_connectivity() {
    let world = MonumentWorld::build();
    let solids = world.all_primary_solids_default();
    assert_eq!(solids.len(), 26, "v10 must have exactly 26 core solids");
    assert_eq!(world.nodes.len(), 68, "v10 must have exactly 68 rail nodes");
    assert_eq!(world.edges.len(), 80, "v10 must have exactly 80 rail edges");

    // Zero interior overlap among the 20 static core boxes
    for (i, &a) in world.static_boxes.iter().enumerate() {
        for (j, &b) in world.static_boxes.iter().enumerate().skip(i + 1) {
            let ox = a.max.x.min(b.max.x) - a.min.x.max(b.min.x);
            let oy = a.max.y.min(b.max.y) - a.min.y.max(b.min.y);
            let oz = a.max.z.min(b.max.z) - a.min.z.max(b.min.z);
            assert!(
                !(ox > 1e-4 && oy > 1e-4 && oz > 1e-4),
                "Static core boxes {i} and {j} overlap by ({ox:.3}, {oy:.3}, {oz:.3})"
            );
        }
    }

    for &(lo, hi, _, mdim) in &solids {
        assert!(mdim >= 0.50 - 1e-5, "Thin core stick detected: min_dim={mdim:.4} box={lo:?}..{hi:?}");
    }

    // 3D connectivity BFS over all 26 core solids
    let n = solids.len();
    let tol = 0.02_f32;
    let mut visited = vec![false; n];
    let mut q = VecDeque::new();
    visited[0] = true;
    q.push_back(0);
    while let Some(u) = q.pop_front() {
        let (lo1, hi1, _, _) = solids[u];
        for v in 0..n {
            if visited[v] {
                continue;
            }
            let (lo2, hi2, _, _) = solids[v];
            let touch = lo1.x <= hi2.x + tol
                && lo2.x <= hi1.x + tol
                && lo1.y <= hi2.y + tol
                && lo2.y <= hi1.y + tol
                && lo1.z <= hi2.z + tol
                && lo2.z <= hi1.z + tol;
            if touch {
                visited[v] = true;
                q.push_back(v);
            }
        }
    }
    assert_eq!(visited.iter().filter(|&&b| b).count(), n, "26-solid core is disconnected!");
}

#[test]
fn suite_2_2_to_2_3_static_contact_and_monolithic_ramps() {
    let mut world = MonumentWorld::build();
    let r = DEFAULT_ORB_RADIUS;
    let mut max_pen = 0.0_f32;
    let mut max_gap = 0.0_f32;

    for ei in 0..world.edges.len() {
        let e = world.edges[ei];
        if matches!(e.kind, EdgeKind::OpticalSeam { .. }) {
            continue;
        }
        let mut st = [0_u8; MECH_COUNT];
        for &(mid, req) in &e.mech_reqs {
            if mid >= 0 {
                st[mid as usize] = req;
            }
        }
        world.set_mechs_state_immediate(st);
        for k in 0..=24 {
            let s = (k as f32 / 24.0) * e.len;
            let (c, _, _) = world.sample_edge(ei, s);
            let sd = world.min_signed_distance(c);
            max_pen = max_pen.max((r - sd).max(0.0));
            max_gap = max_gap.max((sd - r).max(0.0));
        }
    }
    assert!(max_pen <= 1e-4, "Static contact max_pen={max_pen:.6} > 1e-4");
    assert!(max_gap <= 1e-4, "Static contact max_gap={max_gap:.6} > 1e-4");

    let vp0 = world.views[0].vp(1.0);
    let (_, _, m3_s0) = world.dynamic_solids_at([0.0, 0.0, 0.0, 0.0]);
    for rmp in [&world.static_ramps[0], &world.static_ramps[1], &m3_s0] {
        assert!(rmp.thick >= 0.50);
        let p0 = vp0.project_ndc(rmp.p0);
        let p1 = vp0.project_ndc(rmp.p1);
        let slope_deg = (p1.y - p0.y).abs().atan2((p1.x - p0.x).abs()).to_degrees();
        assert!(slope_deg >= 15.0, "Ramp V0 screen slope {slope_deg:.1} deg < 15 deg");
        for view in world.views.iter().take(3) {
            assert!(rmp.up_nrm.dot(view.view_dir()) > 0.10);
        }
    }
}

#[test]
fn suite_2_4_to_2_5_v10_15_ornaments_occ0_and_rh_plaques() {
    let mut world = MonumentWorld::build();

    // Collect interior physical rail samples & per-view 100%-visible samples (+ plaque grids)
    let mut rails = Vec::new();
    for ei in 0..world.edges.len() {
        if matches!(world.edges[ei].kind, EdgeKind::OpticalSeam { .. }) {
            continue;
        }
        let elen = world.edges[ei].len;
        for k in 1..=23 {
            let (c, _, _) = world.sample_edge(ei, (k as f32 / 24.0) * elen);
            rails.push(c);
        }
    }

    let mut vis100: [Vec<Vec3>; VIEW_COUNT] = [Vec::new(), Vec::new(), Vec::new(), Vec::new()];
    for vi in 0..VIEW_COUNT {
        let st = CANONICAL_STATES[vi];
        let avm = 1_u8 << vi;
        for ei in 0..world.edges.len() {
            if !matches!(world.edges[ei].kind, EdgeKind::OpticalSeam { .. })
                && world.is_edge_active_in_state(ei, avm, st)
                && world.edge_vis_in_state(vi, st, ei) >= 0.99
            {
                let elen = world.edges[ei].len;
                for k in 0..21 {
                    let t = 0.02 + 0.96 * (k as f32 / 20.0);
                    vis100[vi].push(world.sample_edge(ei, t * elen).0);
                }
            }
        }
    }

    // Verify 3 right-handed stone plaques: u x v == n, 9/9 unoccluded (core + 15 ornaments), hit_test_ndc
    for p in world.plaques {
        assert!(p.u_axis.cross(p.v_axis).dot(p.normal) > 0.99, "Plaque {} is not right-handed!", p.id);
        world.set_mechs_state_immediate(CANONICAL_STATES[p.view_idx]);
        let vdir = world.views[p.view_idx].view_dir();
        let vp = world.views[p.view_idx].vp(1.0);
        assert!(p.normal.dot(vdir) > 0.50);
        let mut vis = 0_u32;
        for ix in [-0.7_f32, 0.0, 0.7] {
            for iy in [-0.7_f32, 0.0, 0.7] {
                let pt = p
                    .center
                    .add(p.u_axis.scale(ix * p.half_w))
                    .add(p.v_axis.scale(iy * p.half_h))
                    .add(p.normal.scale(0.02));
                vis100[p.view_idx].push(pt);
                if !world.is_ray_occluded_with_ornaments(pt, vdir) {
                    vis += 1;
                }
            }
        }
        assert_eq!(vis, 9, "Plaque {} occluded: {vis}/9", p.id);
        let c_ndc = vp.project_ndc(p.center);
        assert!(p.hit_test_ndc(c_ndc.x, c_ndc.y, &vp, vdir), "Plaque {} hit_test_ndc failed", p.id);
    }

    // Verify all 12 V10_ORN_BOXES: rail clearance >= 0.46 u and 0/all occlusion!
    for ob in &V10_ORN_BOXES {
        let min_d = rails
            .iter()
            .map(|&c| aabb_dist_to_point(ob.min, ob.max, c))
            .fold(1e9_f32, f32::min);
        assert!(min_d >= 0.46, "Ornament {} clearance {min_d:.4} < 0.46 u", ob.name);
        let mut occ = 0_u32;
        for vi in 0..VIEW_COUNT {
            let vdir = world.views[vi].view_dir();
            for &pt in &vis100[vi] {
                if ray_aabb_hit(pt, vdir, ob.min, ob.max).is_some() {
                    occ += 1;
                }
            }
        }
        assert_eq!(occ, 0, "Ornament {} occluded {occ} visible rays!", ob.name);
    }

    // Verify all 3 V10_ORN_ARCHES: 0/all occlusion!
    for oa in &V10_ORN_ARCHES {
        let mut occ = 0_u32;
        for vi in 0..VIEW_COUNT {
            let vdir = world.views[vi].view_dir();
            for &pt in &vis100[vi] {
                if oa.ray_hit(pt, vdir) {
                    occ += 1;
                }
            }
        }
        assert_eq!(occ, 0, "Ornament arch {} occluded {occ} visible rays!", oa.name);
    }

    // Verify every plaque vertex in 12-float VBO has mech_id == -1.0 strictly isolated from a_uv
    let vert_cnt = world.vbo.len() / VERTEX_STRIDE_F32;
    let mut plaque_verts = 0_usize;
    for i in 0..vert_cnt {
        let o = i * VERTEX_STRIDE_F32;
        let kind = world.vbo[o + 7];
        if (1.95..=2.35).contains(&kind) {
            plaque_verts += 1;
            let mid = world.vbo[o + 8];
            assert!((mid + 1.0).abs() < 1e-5, "Plaque vertex {i} hijacked by mech_id={mid}!");
        }
    }
    assert_eq!(plaque_verts, 18, "Expected 3 plaques x 6 vertices = 18 plaque vertices");
}

// =========================================================================
// SUITE 3: Single-State Seam-Quotient BCC (beta_1 >= 2) & Z2 Bifurcations
// =========================================================================

#[test]
fn suite_3_1_single_state_seam_quotient_bcc_beta1_ge_2() {
    let world = MonumentWorld::build();
    for vi in 0..VIEW_COUNT {
        assert!(
            world.core_beta1[vi] >= 2 && world.core_len[vi] >= 18.0,
            "View {vi} quotient core BCC failed: beta1={}, len={:.2}",
            world.core_beta1[vi],
            world.core_len[vi]
        );
        let st = CANONICAL_STATES[vi];
        let avm = 1_u8 << vi;
        for sm in &world.seam_metas {
            if sm.view_idx == vi && world.is_edge_active_in_state(sm.edge_idx, avm, st) {
                assert!(
                    world.core_edge[vi][sm.edge_idx],
                    "View {vi} active signature seam e{} missing from core BCC!",
                    sm.edge_idx
                );
            }
        }
    }
}

#[test]
fn suite_3_2_four_hero_mech_z2_bifurcations_and_replan_speed() {
    let mut world = MonumentWorld::build();
    let cases = [
        ("M0 (V2 Klein<->Abelian)", 2_usize, [1, 0, 0, 0], [0, 0, 0, 0]),
        ("M1 (V0 Dawn Citadel)",    0_usize, [0, 0, 0, 0], [0, 1, 0, 0]),
        ("M2 (V1 Viaduct)",         1_usize, [1, 0, 0, 0], [1, 0, 1, 0]),
        ("M3 (V0 TiltRamp)",        0_usize, [0, 0, 0, 0], [0, 0, 0, 1]),
    ];
    for (name, vi, s0, s1) in cases {
        let (w0, _, _, _) = solve_dec_hodge_visible_single_state(&world, vi, s0);
        let (w1, _, _, _) = solve_dec_hodge_visible_single_state(&world, vi, s1);
        let delta = (w0 - w1).abs();
        assert!(delta >= 0.08, "{name} failed Z2 cohomology bifurcation: {w0:.4} -> {w1:.4}");
    }

    let t0 = Instant::now();
    for _ in 0..200 {
        let _ = world.plan_cost_only(0, 21, 1, 0);
    }
    let avg_ms = t0.elapsed().as_secs_f64() * 1000.0 / 200.0;
    assert!(avg_ms < 0.5, "Average zero-alloc Dijkstra replan {avg_ms:.4} ms >= 0.5 ms");
}

// =========================================================================
// SUITE 4B & SUITE 5B: 3 Seeds x 3,600 Frames Tour · Graph-HEDAC · B3 Braiding
// =========================================================================

#[test]
fn suite_4b_and_5b_three_seeds_3600_frames_tour_hedac_braiding() {
    let r = DEFAULT_ORB_RADIUS;
    let orb_diam_ndc = (2.0 * r) / DEFAULT_HALF_H;
    assert!(orb_diam_ndc >= 0.055, "Orb diameter {orb_diam_ndc:.4} NDC < 0.055");

    const TOUR: [usize; 8] = [0, 1, 2, 3, 0, 2, 3, 1];
    const SEG: usize = 450;
    const TOT: usize = SEG * TOUR.len();

    for seed in [101_u64, 202, 303] {
        let mut world = MonumentWorld::build_with_seed(seed);
        let dt = 1.0_f32 / 60.0;

        let mut min_3d = 1e9_f32;
        let mut min_quot = 1e9_f32;
        let mut max_jump = 0.0_f32;
        let mut max_pen = 0.0_f32;
        let mut max_gap = 0.0_f32;
        let mut max_m0_rot_err = 0.0_f32;
        let mut steady_frames = 0_u32;
        let mut steady_all_vis = 0_u32;
        let mut consec_occ = [0_u32; ORB_COUNT];
        let mut max_consec_occ = 0_u32;
        let mut grav_pos_y = false;
        let mut grav_neg_y = false;
        let mut grav_wall = false;
        let mut seg_idx = 0_usize;
        let mut seg_steady = 0_u32;
        let mut seg_lat: Option<u32> = None;
        let mut hero_lats = Vec::with_capacity(TOUR.len());
        let mut hist: [Vec<Vec3>; ORB_COUNT] = [
            Vec::with_capacity(TOT),
            Vec::with_capacity(TOT),
            Vec::with_capacity(TOT),
        ];

        for frame in 0..TOT {
            if frame > 0 && (frame % SEG) == 0 {
                hero_lats.push(seg_lat.unwrap_or(999));
                seg_idx += 1;
                world.switch_view(TOUR[seg_idx]);
                seg_steady = 0;
                seg_lat = None;
            }

            let prev_pos = [world.orbs[0].pos, world.orbs[1].pos, world.orbs[2].pos];
            let prev_seams = world.seam_crossings;
            world.step(dt);

            let avm = world.cam.active_view_mask(&world.views);
            let tv = world.cam.target_view;
            let cam_steady = (avm == (1_u8 << tv)) && (world.cam.t >= 0.999);
            let seam_crossed = world.seam_crossings > prev_seams;

            for i in 0..ORB_COUNT {
                let o = world.orbs[i];
                hist[i].push(o.pos);
                if !seam_crossed {
                    max_jump = max_jump.max(o.pos.dist(prev_pos[i]));
                }
                if o.up.y > 0.7 {
                    grav_pos_y = true;
                } else if o.up.y < -0.7 {
                    grav_neg_y = true;
                } else if o.up.y.abs() < 0.3 {
                    grav_wall = true;
                }
                if let Some(rd) = o.riding {
                    if rd.mech_idx == 0 {
                        let expected = world.mechs[0].rot_quat().mul(rd.local_rot).normalize();
                        max_m0_rot_err = max_m0_rot_err.max(o.rot.angle_between(expected));
                    }
                }
                let sd = world.min_signed_distance(o.pos);
                max_pen = max_pen.max((r - sd).max(0.0));
                max_gap = max_gap.max((sd - r).max(0.0));
                for j in (i + 1)..ORB_COUNT {
                    min_3d = min_3d.min(o.pos.dist(world.orbs[j].pos));
                    min_quot = min_quot.min(world.quotient_dist(o.pos, world.orbs[j].pos, avm));
                }
            }

            if cam_steady {
                steady_frames += 1;
                seg_steady += 1;
                if seg_lat.is_none() && world.seg_hero_hit {
                    seg_lat = Some(seg_steady);
                }
                let vdir = world.views[tv].view_dir();
                let mut all_vis = true;
                for i in 0..ORB_COUNT {
                    if world.is_ray_occluded(world.orbs[i].pos, vdir) {
                        all_vis = false;
                        consec_occ[i] += 1;
                        max_consec_occ = max_consec_occ.max(consec_occ[i]);
                    } else {
                        consec_occ[i] = 0;
                    }
                }
                if all_vis {
                    steady_all_vis += 1;
                }
            } else {
                consec_occ = [0; ORB_COUNT];
            }
        }
        hero_lats.push(seg_lat.unwrap_or(999));

        let mut min_3s_diam = 1e9_f32;
        for h in &hist {
            for s in (0..=(TOT - 180)).step_by(10) {
                let mut lo = Vec3::new(1e9, 1e9, 1e9);
                let mut hi = Vec3::new(-1e9, -1e9, -1e9);
                for &p in &h[s..(s + 180)] {
                    lo = lo.min(p);
                    hi = hi.max(p);
                }
                min_3s_diam = min_3s_diam.min(hi.sub(lo).len());
            }
        }

        let vis_pct = 100.0 * (steady_all_vis as f32) / (steady_frames.max(1) as f32);
        let seam_view_cnt = world.seam_views_mask.count_ones();
        let max_hero_lat = hero_lats.iter().copied().max().unwrap_or(999);

        assert!(min_3d >= 0.68, "Seed {seed}: min_3d={min_3d:.3} < 0.68");
        assert!(min_quot >= 0.68, "Seed {seed}: min_quot={min_quot:.3} < 0.68");
        assert!(max_jump <= 0.10, "Seed {seed}: max_jump={max_jump:.4} > 0.10");
        assert!(max_pen <= 5e-4, "Seed {seed}: max_pen={max_pen:.5} > 5e-4");
        assert!(max_gap <= 5e-4, "Seed {seed}: max_gap={max_gap:.5} > 5e-4");
        assert!(vis_pct >= 96.0, "Seed {seed}: steady 3/3 vis={vis_pct:.1}% < 96.0%");
        assert!(max_consec_occ <= 24, "Seed {seed}: max_consec_occ={max_consec_occ} > 24");
        assert!(grav_pos_y && grav_neg_y && grav_wall, "Seed {seed}: missed gravity domain");
        assert!(max_m0_rot_err < 1e-4, "Seed {seed}: M0 SO(3) rot err={max_m0_rot_err:.2e}");
        assert!(world.seam_crossings >= 8 && seam_view_cnt == 4, "Seed {seed}: seams={} views={seam_view_cnt}/4", world.seam_crossings);
        assert!(max_hero_lat <= 240, "Seed {seed}: hero_lats={hero_lats:?} exceeded 240 frames");
        for (mi, &rides) in world.mech_rides.iter().enumerate().take(MECH_COUNT) {
            assert!(rides >= 1, "Seed {seed}: Mech M{mi} had 0 rides");
        }
        assert!(world.m0_underside_rides >= 1, "Seed {seed}: M0 -Y underside had 0 rides");
        assert!(world.rider_frames >= 200, "Seed {seed}: rider_frames={} < 200", world.rider_frames);
        assert!(world.braid_swaps >= 10, "Seed {seed}: Artin B3 braid_swaps={} < 10", world.braid_swaps);
        assert!(min_3s_diam >= 1.50, "Seed {seed}: min_3s_diam={min_3s_diam:.2} < 1.50");
    }
}

// =========================================================================
// SUITE 6: Zero Clipping (Core + 15 Orns) · C1 AO/Bounce · Gooch/Vergne Kappa
// =========================================================================

#[test]
fn suite_6_1_decoupled_depth_lift_zero_clipping() {
    let mut world = MonumentWorld::build();
    let r = DEFAULT_ORB_RADIUS;

    for sm in world.seam_metas.clone() {
        let e = world.edges[sm.edge_idx];
        let mut st = CANONICAL_STATES[sm.view_idx];
        for &(mid, req) in &e.mech_reqs {
            if mid >= 0 {
                st[mid as usize] = req;
            }
        }
        world.set_mechs_state_immediate(st);

        let gv = world.views[sm.view_idx];
        let vdir = gv.view_dir();
        let vp = gv.vp(1.0);
        let (r_ax, u_ax, _) = view_basis_rolled(vdir, gv.roll);

        let app_ei = world.node_adj[e.a]
            .iter()
            .find(|&&(_, ej)| !matches!(world.edges[ej].kind, EdgeKind::OpticalSeam { .. }))
            .expect("approach edge")
            .1;
        let ae = world.edges[app_ei];
        let other = if ae.a == e.a { ae.b } else { ae.a };
        let app_dir = world.nodes[other].pos.sub(world.nodes[e.a].pos).normalize();

        let mut clipped = 0_u32;
        for d in [0.01_f32, 0.05, 0.15, 0.28, 0.40] {
            let c_phys = sm.center_a.add(app_dir.scale(d));
            let (lift, _, _) = world.compute_lift_and_ghost_for_point(c_phys, vdir);
            assert!(lift > 2.0, "Seam e{} lift={lift:.3} failed to activate", sm.edge_idx);
            let c_lift = c_phys.add(vdir.scale(lift));

            let p_phys = vp.project_ndc(c_phys);
            let p_lift = vp.project_ndc(c_lift);
            let ndc_shift = (p_lift.x - p_phys.x).hypot(p_lift.y - p_phys.y);
            assert!(ndc_shift < 1e-5, "Depth lift shifted 2D NDC by {ndc_shift:.2e}");

            for j in 0..72_usize {
                let phi = ((j as f32) + 0.5) / 72.0 * std::f32::consts::TAU;
                let cos_th = ((j % 9) as f32 + 0.5) / 9.0;
                let sin_th = (1.0 - cos_th * cos_th).sqrt();
                let hem = vdir
                    .scale(cos_th)
                    .add(r_ax.scale(sin_th * phi.cos()))
                    .add(u_ax.scale(sin_th * phi.sin()))
                    .normalize();
                if world.is_ray_occluded_with_ornaments(c_lift.add(hem.scale(r)), vdir) {
                    clipped += 1;
                }
            }
        }
        assert_eq!(clipped, 0, "Seam e{} clipped {clipped}/360 rays!", sm.edge_idx);
    }
}

#[test]
fn suite_6_2_c1_ao_and_bounce_continuity_across_lift_seam_ghost() {
    let mut world = MonumentWorld::build();
    let r = DEFAULT_ORB_RADIUS;

    let eval_both = |w: &MonumentWorld, c_phys: Vec3, vdir: Vec3, pa: Vec3, na: Vec3, pb: Vec3, nb: Vec3| {
        let (_, ghost, _) = w.compute_lift_and_ghost_for_point(c_phys, vdir);
        let gc = Vec3::new(ghost[0], ghost[1], ghost[2]);
        let gr = ghost[3];
        let ao_a = sphere_contact_ao(pa, na, c_phys, r).max(sphere_contact_ao(pa, na, gc, gr));
        let ao_b = sphere_contact_ao(pb, nb, c_phys, r).max(sphere_contact_ao(pb, nb, gc, gr));
        let bl_a = sphere_color_bounce(pa, na, c_phys, r).max(sphere_color_bounce(pa, na, gc, gr));
        let bl_b = sphere_color_bounce(pb, nb, c_phys, r).max(sphere_color_bounce(pb, nb, gc, gr));
        (ao_a, ao_b, bl_a, bl_b)
    };

    // 1) Seam 0A (+Y -> +Y) across 1.8R lift, seam cut, and 4.1R ghost cutoff
    world.set_mechs_state_immediate(CANONICAL_STATES[0]);
    let vdir0 = world.views[0].view_dir();
    let pa0 = Vec3::new(-2.505, 0.5, -3.0);
    let pb0 = Vec3::new(-0.495, 2.5, -1.0);
    let r52 = eval_both(&world, Vec3::new(-2.5 - 0.52, 0.5 + r, -3.0), vdir0, pa0, Vec3::Y, pb0, Vec3::Y);
    let r50 = eval_both(&world, Vec3::new(-2.5 - 0.50, 0.5 + r, -3.0), vdir0, pa0, Vec3::Y, pb0, Vec3::Y);
    assert!((r50.0 - r52.0).abs() < 0.03 && (r50.1 - r52.1).abs() < 0.03);
    assert!((r50.2 - r52.2).abs() < 0.01 && (r50.3 - r52.3).abs() < 0.01);

    let rm = eval_both(&world, Vec3::new(-2.51, 0.5 + r, -3.0), vdir0, pa0, Vec3::Y, pb0, Vec3::Y);
    let rp = eval_both(&world, Vec3::new(-0.49, 2.5 + r, -1.0), vdir0, pa0, Vec3::Y, pb0, Vec3::Y);
    assert!((rp.0 - rm.0).abs() < 0.02 && (rp.1 - rm.1).abs() < 0.02);
    assert!((rp.2 - rm.2).abs() < 0.01 && (rp.3 - rm.3).abs() < 0.01);

    let g_in = eval_both(&world, Vec3::new(-2.5 - 4.09 * r, 0.5 + r, -3.0), vdir0, pa0, Vec3::Y, pb0, Vec3::Y);
    let g_out = eval_both(&world, Vec3::new(-2.5 - 4.11 * r, 0.5 + r, -3.0), vdir0, pa0, Vec3::Y, pb0, Vec3::Y);
    assert!((g_out.3 - g_in.3).abs() < 1e-5, "4.1R ghost bounce step={:.5}", (g_out.3 - g_in.3).abs());

    // 2) Seam 2A (+Y -> -X gravity flip)
    world.set_mechs_state_immediate(CANONICAL_STATES[2]);
    let vdir2 = world.views[2].view_dir();
    let pa2 = Vec3::new(0.0, 0.5, -0.495);
    let pb2 = Vec3::new(-2.0 + r, 2.5 + r, -2.505);
    let r2m = eval_both(&world, Vec3::new(0.0, 0.5 + r, -0.49), vdir2, pa2, Vec3::Y, pb2, Vec3::NEG_X);
    let r2p = eval_both(&world, Vec3::new(-2.0, 2.5 + r, -2.51), vdir2, pa2, Vec3::Y, pb2, Vec3::NEG_X);
    assert!((r2p.0 - r2m.0).abs() < 0.02 && (r2p.1 - r2m.1).abs() < 0.02);
    assert!((r2p.2 - r2m.2).abs() < 0.01 && (r2p.3 - r2m.3).abs() < 0.01);
}

#[test]
fn suite_6_3_gooch_vergne_zero_depth_curvature_and_basis() {
    let world = MonumentWorld::build();

    // 1) Verify u_vp row 0/1 orthonormal basis extraction across all 4 rolled views
    for gv in &world.views {
        let vp = gv.vp(16.0 / 9.0);
        let (r_ext, u_ext) = vp.extract_screen_basis();
        let (r_true, u_true, _) = view_basis_rolled(gv.view_dir(), gv.roll);
        assert!(r_ext.dist(r_true) < 1e-5 && u_ext.dist(u_true) < 1e-5);
    }

    // 2) Verify 8/8 outer contour & exact kappa == 0.000000 on co-normal interior seam
    let (w, h) = (7_usize, 7_usize);
    let mut grid = vec![[0.0_f32; 4]; w * h];
    for y in 2..5 {
        for x in 2..5 {
            grid[y * w + x] = [0.5, 1.0, 0.5, 0.25];
        }
    }
    let outline = [(2, 2), (3, 2), (4, 2), (2, 3), (4, 3), (2, 4), (3, 4), (4, 4)];
    let mut sil_cnt = 0_usize;
    for (x, y) in outline {
        let (_, sil) = eval_gooch_vergne_pixel(&grid, w, h, x, y, Vec3::X, Vec3::Y);
        if sil > 0.90 {
            sil_cnt += 1;
        }
    }
    assert_eq!(sil_cnt, 8, "Only {sil_cnt}/8 outer contour pixels inked!");

    let (k_seam, s_seam) = eval_gooch_vergne_pixel(&grid, w, h, 3, 3, Vec3::X, Vec3::Y);
    assert!(k_seam.abs() < 1e-6 && s_seam.abs() < 1e-6, "Interior co-normal seam bleed: k={k_seam}, s={s_seam}");

    // 3) Verify convex ridge (kappa > 0) vs concave crease (kappa < 0)
    let enc = |n: Vec3| {
        let u = n.normalize();
        [u.x * 0.5 + 0.5, u.y * 0.5 + 0.5, u.z * 0.5 + 0.5, 0.25]
    };
    let mut g_conv = vec![enc(Vec3::Z); 9];
    g_conv[3] = enc(Vec3::new(-1.0, 0.0, 1.0)); // left pixel points left (-X)
    g_conv[5] = enc(Vec3::new( 1.0, 0.0, 1.0)); // right pixel points right (+X)
    let (k_conv, _) = eval_gooch_vergne_pixel(&g_conv, 3, 3, 1, 1, Vec3::X, Vec3::Y);
    assert!(k_conv > 0.5, "Convex ridge must have kappa > 0, got {k_conv}");

    let mut g_conc = vec![enc(Vec3::Z); 9];
    g_conc[3] = enc(Vec3::new( 1.0, 0.0, 1.0)); // left pixel points right (+X)
    g_conc[5] = enc(Vec3::new(-1.0, 0.0, 1.0)); // right pixel points left (-X)
    let (k_conc, _) = eval_gooch_vergne_pixel(&g_conc, 3, 3, 1, 1, Vec3::X, Vec3::Y);
    assert!(k_conc < -0.5, "Concave crease must have kappa < 0, got {k_conc}");
}
