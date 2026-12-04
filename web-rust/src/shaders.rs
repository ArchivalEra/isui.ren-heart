/// Pass 1 Architecture Vertex Shader (v10 Final):
/// - 12-float aligned VBO: a_mat = (luma, kind, mech_id, baked_ao), a_uv = (uv_x, uv_y).
/// - M0..M3 transform strictly rigidly (M3 scale == 1.000000, zero normal distortion).
pub const ARCH_VERT_GLSL: &str = r#"#version 300 es
precision highp float;

layout(location = 0) in vec3 a_pos;
layout(location = 1) in vec3 a_nrm;
layout(location = 2) in vec4 a_mat; // (luma, kind, mech_id, baked_ao)
layout(location = 3) in vec2 a_uv;

uniform mat4 u_vp;
uniform float u_mech_p[4];

out vec3 v_world_pos;
out vec3 v_world_nrm;
out float v_luma;
out float v_kind;
out float v_ao;
out vec2 v_uv;

void main() {
    vec3 p = a_pos;
    vec3 n = a_nrm;
    int mid = int(floor(a_mat.z + 0.5));

    if (mid == 0) {
        // Hero Mech 0: Double-Sided TurntableY rotating around (0, 0.15, 0) by +pi/2 * p0
        float ang = 1.57079632679 * u_mech_p[0];
        float s = sin(ang), c = cos(ang);
        p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
        n = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
    } else if (mid == 1) {
        // Hero Mech 1: ElevatorY translating +2.0 * p1 along +Y
        p.y += 2.0 * u_mech_p[1];
    } else if (mid == 2) {
        // Hero Mech 2: SlideXZ cantilevered balcony translating +1.0 * p2 along +X
        p.x += 1.0 * u_mech_p[2];
    } else if (mid == 3) {
        // Hero Mech 3: Pure Rigid TiltRamp around hinge (3.0, 1.5, -2.5)
        vec3 hinge = vec3(3.0, 1.5, -2.5);
        float p3 = u_mech_p[3];
        float ang = 0.9553283 * p3; // 2 * atan2(1.0, 2.0 - 0.0681741)
        float s = sin(ang), c = cos(ang);
        vec3 rel = p - hinge;
        p = hinge + vec3(rel.x, c * rel.y + s * rel.z, -s * rel.y + c * rel.z + p3 * 0.0681741);
        n = vec3(n.x, c * n.y + s * n.z, -s * n.y + c * n.z);
    }

    v_world_pos = p;
    v_world_nrm = normalize(n);
    v_luma = a_mat.x;
    v_kind = a_mat.y;
    v_ao = a_mat.w;
    v_uv = a_uv;
    gl_Position = u_vp * vec4(p, 1.0);
}
"#;

/// Pass 1 Architecture Fragment Shader (v10 Final):
/// - 4-phase Material You x Bofill pastel masonry blended smoothly by view direction.
/// - Non-core tall spires (v_ao < 0.995) gain +8% X-Toon zenith glow (zero seam mismatch!).
/// - GLSL-safe C1 sphere contact AO (1 - smoothstep(1.35r, 3r, l)) + C1 orb color bounce.
/// - Refined Scarpa carved stone plaques (I, II, III), turquoise water/moon pearl, warm bronze,
///   and parabolic waterfall / inverted spire tip mist alpha packed cleanly into `o_color.a`.
pub const ARCH_FRAG_GLSL: &str = r#"#version 300 es
precision highp float;

in vec3 v_world_pos;
in vec3 v_world_nrm;
in float v_luma;
in float v_kind;
in float v_ao;
in vec2 v_uv;

uniform vec3 u_view_dir;
uniform vec4 u_orb_phys[3];
uniform vec4 u_orb_ghosts[3];
uniform vec4 u_orb_colors[3];
uniform float u_time;

layout(location = 0) out vec4 o_color;
layout(location = 1) out vec4 o_normal_group;

float sphere_contact_ao(vec3 pos, vec3 nor, vec4 sph) {
    float r = sph.w;
    if (r <= 0.01) return 0.0;
    vec3 d = sph.xyz - pos;
    float l2 = dot(d, d);
    if (l2 > 9.0 * r * r || l2 < 1e-6) return 0.0;
    float l = sqrt(l2);
    float nd = dot(nor, d);
    if (nd <= -r * 0.25) return 0.0;
    float h = nd / l;
    float rl = min(r / l, 0.999);
    float full_ao = max(h, 0.0) * rl * rl;
    float horizon = smoothstep(-0.15, 0.35, h);
    // Strictly edge0 < edge1 per GLSL ES 3.00 spec!
    float fade = 1.0 - smoothstep(1.35 * r, 3.0 * r, l);
    return clamp(full_ao * horizon * fade, 0.0, 1.0);
}

float sphere_color_bounce(vec3 pos, vec3 nor, vec4 sph) {
    float r = sph.w;
    if (r <= 0.01) return 0.0;
    vec3 d = sph.xyz - pos;
    float l2 = dot(d, d);
    if (l2 > 16.0 * r * r || l2 < 1e-6) return 0.0;
    float l = sqrt(l2);
    float h = max(dot(nor, d) / l, 0.0);
    float fade = 1.0 - smoothstep(r, 4.0 * r, l);
    return 0.12 * fade * (0.35 + 0.65 * h);
}

vec4 view_blend_weights(vec3 vd) {
    vec3 v = normalize(vd);
    float inv_s3 = 0.57735027;
    float d0 = max(dot(v, vec3( inv_s3,  inv_s3,  inv_s3)), 0.0);
    float d1 = max(dot(v, vec3(-inv_s3,  inv_s3,  inv_s3)), 0.0);
    float d2 = max(dot(v, vec3(-inv_s3,  inv_s3, -inv_s3)), 0.0);
    float d3 = max(dot(v, vec3( inv_s3, -inv_s3,  inv_s3)), 0.0);
    vec4 w = vec4(d0 * d0, d1 * d1, d2 * d2, d3 * d3);
    w = w * w + vec4(1e-4);
    return w / (w.x + w.y + w.z + w.w);
}

vec3 bofill_stone_shade(vec3 n, vec4 w) {
    vec3 wp = max(n, vec3(0.0));
    vec3 wn = max(-n, vec3(0.0));
    float denom = max(dot(wp + wn, vec3(1.0)), 1e-5);

    vec3 c_py = w.x * vec3(0.98, 0.95, 0.91) + w.y * vec3(0.98, 0.96, 0.90)
              + w.z * vec3(0.97, 0.94, 0.95) + w.w * vec3(0.88, 0.92, 0.95);
    vec3 c_px = w.x * vec3(0.91, 0.84, 0.79) + w.y * vec3(0.80, 0.82, 0.85)
              + w.z * vec3(0.78, 0.77, 0.86) + w.w * vec3(0.82, 0.88, 0.92);
    vec3 c_pz = w.x * vec3(0.79, 0.78, 0.84) + w.y * vec3(0.92, 0.86, 0.78)
              + w.z * vec3(0.81, 0.78, 0.87) + w.w * vec3(0.76, 0.82, 0.89);
    vec3 c_nx = w.x * vec3(0.76, 0.74, 0.80) + w.y * vec3(0.90, 0.84, 0.77)
              + w.z * vec3(0.91, 0.85, 0.87) + w.w * vec3(0.78, 0.84, 0.90);
    vec3 c_nz = w.x * vec3(0.74, 0.75, 0.82) + w.y * vec3(0.75, 0.77, 0.82)
              + w.z * vec3(0.89, 0.83, 0.86) + w.w * vec3(0.75, 0.81, 0.88);
    vec3 c_ny = w.x * vec3(0.90, 0.89, 0.92) + w.y * vec3(0.89, 0.91, 0.91)
              + w.z * vec3(0.90, 0.88, 0.93) + w.w * vec3(0.96, 0.97, 0.98);

    return (wp.y * c_py + wp.x * c_px + wp.z * c_pz
          + wn.x * c_nx + wn.z * c_nz + wn.y * c_ny) / denom;
}

float sd_box2(vec2 p, vec2 b) {
    vec2 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

float plaque_sdf_engrave(vec2 uv, float kind) {
    float b1 = abs(sd_box2(uv, vec2(0.86, 0.78))) - 0.025;
    float b2 = abs(sd_box2(uv, vec2(0.76, 0.66))) - 0.016;
    float d = min(b1, b2);

    int idx = (kind < 2.05) ? 0 : ((kind < 2.15) ? 1 : 2);
    float bar_h = 0.30;
    float bar_w = 0.044;
    if (idx == 0) {
        d = min(d, sd_box2(uv, vec2(0.048, bar_h)));
        d = min(d, sd_box2(uv - vec2(0.0,  bar_h), vec2(0.16, 0.032)));
        d = min(d, sd_box2(uv - vec2(0.0, -bar_h), vec2(0.16, 0.032)));
    } else if (idx == 1) {
        d = min(d, sd_box2(uv - vec2(-0.12, 0.0), vec2(bar_w, bar_h)));
        d = min(d, sd_box2(uv - vec2( 0.12, 0.0), vec2(bar_w, bar_h)));
        d = min(d, sd_box2(uv - vec2(0.0,  bar_h), vec2(0.25, 0.032)));
        d = min(d, sd_box2(uv - vec2(0.0, -bar_h), vec2(0.25, 0.032)));
    } else {
        d = min(d, sd_box2(uv - vec2(-0.22, 0.0), vec2(bar_w, bar_h)));
        d = min(d, sd_box2(uv - vec2(-0.04, 0.0), vec2(bar_w, bar_h)));
        d = min(d, sd_box2(uv - vec2( 0.14, 0.0), vec2(bar_w, bar_h)));
        d = min(d, sd_box2(uv - vec2(-0.04,  bar_h), vec2(0.30, 0.032)));
        d = min(d, sd_box2(uv - vec2(-0.04, -bar_h), vec2(0.30, 0.032)));
        vec2 q = uv - vec2(0.52, 0.34);
        d = min(d, (abs(q.x) + abs(q.y)) * 0.7071 - 0.10);
    }
    return 1.0 - smoothstep(-0.015, 0.020, d);
}

void main() {
    vec3 n = normalize(v_world_nrm);
    vec4 vw = view_blend_weights(u_view_dir);

    float orb_ao = 0.0;
    vec3 bounce = vec3(0.0);
    for (int i = 0; i < 3; ++i) {
        float a_p = sphere_contact_ao(v_world_pos, n, u_orb_phys[i]);
        float b_p = sphere_color_bounce(v_world_pos, n, u_orb_phys[i]);
        float a_g = 0.0;
        float b_g = 0.0;
        if (u_orb_ghosts[i].w > 0.01) {
            a_g = sphere_contact_ao(v_world_pos, n, u_orb_ghosts[i]);
            b_g = sphere_color_bounce(v_world_pos, n, u_orb_ghosts[i]);
        }
        orb_ao = max(orb_ao, max(a_p, a_g));
        bounce += max(b_p, b_g) * u_orb_colors[i].rgb;
    }

    vec3 shade = bofill_stone_shade(n, vw);
    float xtoon = (v_ao < 0.995) ? (1.0 + 0.08 * clamp((v_world_pos.y + 1.0) / 6.0, 0.0, 1.0)) : 1.0;
    vec3 rgb = shade * (v_luma / 0.82) * (0.94 + 0.06 * v_ao) * xtoon;
    rgb = rgb * (1.0 - 0.34 * orb_ao) + bounce;

    float gid = 0.25;
    float mist_alpha = 0.0;

    if (v_kind >= 1.95 && v_kind <= 2.35) {
        // Scarpa warm recessed carved stone plaque (gid = 0.25 -> zero dark sticker frame)
        float eng = plaque_sdf_engrave(v_uv, v_kind);
        vec3 tablet = rgb * 0.84;
        rgb = mix(tablet, vec3(0.98, 0.96, 0.91), eng * 0.72);
    } else if (v_kind > 2.5 && v_kind < 3.5) {
        // Turquoise water basins & celadon moon pearl
        float rip = 0.5 + 0.5 * sin(v_world_pos.x * 5.5 + u_time * 1.4) * cos(v_world_pos.z * 5.5 - u_time * 1.1);
        vec3 wat = mix(vec3(0.52, 0.81, 0.85), vec3(0.66, 0.91, 0.94), vw.w);
        rgb = wat * (0.90 + 0.12 * rip) * (1.0 - 0.22 * orb_ao) + bounce * 0.5;
        gid = 0.34;
    } else if (v_kind > 5.5 && v_kind < 6.5) {
        // Parabolic waterfall ribbon (gid = 0.14 skips curvature & silhouette, fades into sky mist)
        float streak = 0.5 + 0.5 * sin(v_uv.x * 18.0 + (v_uv.y * 9.0 - u_time * 4.8));
        vec3 wf = mix(vec3(0.68, 0.88, 0.92), vec3(0.76, 0.93, 0.96), vw.w);
        rgb = wf * (0.92 + 0.08 * streak);
        gid = 0.14;
        mist_alpha = smoothstep(0.55, 1.0, v_uv.y) * 0.92;
    } else if (v_kind > 6.5 && v_kind < 7.5) {
        // Warm antique bronze craft accents (M0 compass, M3 hinge medallions, NE finial)
        vec3 l_dir = normalize(vec3(0.45, 0.82, 0.35));
        float spec = pow(max(dot(n, l_dir), 0.0), 2.0);
        rgb = vec3(0.78, 0.58, 0.38) * (0.72 + 0.35 * spec) + vec3(0.14 * spec);
        rgb = rgb * (1.0 - 0.25 * orb_ao) + bounce * 0.4;
        gid = 0.30;
    } else if (v_kind > 0.5 && v_kind < 1.5 && v_uv.y > 0.55) {
        // Aerial perspective mist fade on inverted spire tips (preserves exact ribbed normals!)
        mist_alpha = smoothstep(0.55, 1.0, v_uv.y) * 0.65;
    }

    o_color = vec4(clamp(rgb, 0.05, 0.99), mist_alpha);
    o_normal_group = vec4(n * 0.5 + 0.5, gid);
}
"#;

/// Pass 1 Orb Vertex Shader (v10 Final):
/// ONLY orb vertices apply orthographic view-axis depth lift -> 0/360 clipping & <1e-16 NDC shift!
pub const ORB_VERT_GLSL: &str = r#"#version 300 es
precision highp float;

layout(location = 0) in vec3 a_local;

uniform mat4 u_vp;
uniform vec4 u_orb_phys_sphere; // xyz = physical center (never pre-lifted), w = radius
uniform vec4 u_orb_quat;        // xyzw SO(3) non-slip rolling orientation
uniform vec3 u_view_dir;        // unit direction toward camera
uniform float u_orb_lift;       // decoupled depth lift along u_view_dir

out vec3 v_local;
out vec3 v_world_nrm;

vec3 qrot(vec4 q, vec3 v) {
    vec3 t = 2.0 * cross(q.xyz, v);
    return v + q.w * t + cross(q.xyz, t);
}

void main() {
    vec3 rn = normalize(qrot(u_orb_quat, a_local));
    vec3 wp = u_orb_phys_sphere.xyz + normalize(u_view_dir) * u_orb_lift + rn * u_orb_phys_sphere.w;
    v_local = a_local;
    v_world_nrm = rn;
    gl_Position = u_vp * vec4(wp, 1.0);
}
"#;

/// Pass 1 Ceramic Macaron Orb Fragment Shader (equatorial + meridian SO(3) roll bands + impact cracks).
pub const ORB_FRAG_GLSL: &str = r#"#version 300 es
precision highp float;

in vec3 v_local;
in vec3 v_world_nrm;

uniform vec3 u_orb_color;
uniform float u_orb_group_id;
uniform vec3 u_view_dir;
uniform float u_crack_count;
uniform vec3 u_crack0;
uniform vec3 u_crack1;
uniform vec3 u_crack2;

layout(location = 0) out vec4 o_color;
layout(location = 1) out vec4 o_normal_group;

float crack_intensity(vec3 p, vec3 c, float reach) {
    float dotc = clamp(dot(p, normalize(c)), -1.0, 1.0);
    float ang = acos(dotc);
    if (ang > reach) return 0.0;

    vec3 ref_axis = abs(c.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 t1 = normalize(cross(ref_axis, c));
    vec3 t2 = cross(c, t1);
    float theta = atan(dot(p, t2), dot(p, t1));

    float jag = sin(ang * 24.0 + sin(theta * 3.0) * 1.4) * 0.18;
    float spokes = abs(sin((theta + jag) * 2.5));
    float radial = smoothstep(0.11, 0.015, spokes * max(ang, 0.08));
    float core = smoothstep(0.11, 0.03, ang);
    float ring = smoothstep(0.03, 0.0, abs(ang - reach * 0.52 + sin(theta * 5.0) * 0.035)) * 0.65;
    float fade = 1.0 - smoothstep(reach * 0.45, reach, ang);
    return clamp(max(core, max(radial, ring)) * fade, 0.0, 1.0);
}

void main() {
    vec3 n = normalize(v_world_nrm);
    vec3 lp = normalize(v_local);
    vec3 l1 = normalize(vec3(0.45, 0.82, 0.35));
    float diff = 0.60 + 0.40 * max(dot(n, l1), 0.0);
    float rim = pow(1.0 - max(dot(n, normalize(u_view_dir)), 0.0), 2.4) * 0.16;
    float eq = 1.0 - smoothstep(0.045, 0.085, abs(v_local.y));
    float mer = (1.0 - smoothstep(0.035, 0.075, abs(v_local.x))) * 0.55;
    float stripe = max(eq, mer);
    vec3 col = mix(u_orb_color, u_orb_color * 0.78 + vec3(0.22), stripe * 0.42);
    col = clamp(col * diff + vec3(rim), 0.05, 0.99);

    float crack = 0.0;
    if (u_crack_count > 0.5) {
        crack = max(crack, crack_intensity(lp, u_crack0, 0.68));
    }
    if (u_crack_count > 1.5) {
        crack = max(crack, crack_intensity(lp, u_crack1, 0.92));
    }
    if (u_crack_count > 2.5) {
        crack = max(crack, crack_intensity(lp, u_crack2, 1.15));
    }
    col = mix(col, vec3(0.11, 0.10, 0.095), crack * 0.88);

    o_color = vec4(col, 0.0);
    o_normal_group = vec4(n * 0.5 + 0.5, u_orb_group_id);
}
"#;

/// Fullscreen Triangle Vertex Shader (shared by Pass 2 Gooch/Vergne & Pass 3 FXAA).
pub const POST_VERT_GLSL: &str = r#"#version 300 es
precision highp float;
out vec2 v_uv;
void main() {
    vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
    v_uv = p * 0.5 + 0.5;
    gl_Position = vec4(p, 0.0, 1.0);
}
"#;

/// Pass 2 Gooch / Vergne Zero-Depth Signed Screen Curvature + 4-Phase Pastel Sky Post-Process:
/// - Extracts orthonormal `(cam_right, cam_up)` directly from `u_vp` rows 0/1 (zero ABI change!).
/// - Strictly ZERO depth sampling -> co-normal optical seams evaluate `kappa == 0.000000`.
/// - Convex ridges (`kappa > 0`) receive +30% warm ivory highlight; concave creases (`kappa < 0`)
///   receive -19% cool violet shadow; group/outer silhouette gets a delicate 0.28 hairline.
/// - Waterfalls (`gid = 0.14`) and inverted spire tips smoothly dissolve into sky mist via `base.a`.
pub const POST_FRAG_GLSL: &str = r#"#version 300 es
precision highp float;

in vec2 v_uv;

uniform sampler2D u_color_tex;
uniform sampler2D u_normal_group_tex;
uniform mat4 u_vp;
uniform vec3 u_view_dir;
uniform vec2 u_texel_size;
uniform float u_ink_strength;
uniform float u_ssaa_scale;

out vec4 o_frag;

float paper_grain(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z) - 0.5;
}

vec4 view_blend_weights(vec3 vd) {
    vec3 v = normalize(vd);
    float inv_s3 = 0.57735027;
    float d0 = max(dot(v, vec3( inv_s3,  inv_s3,  inv_s3)), 0.0);
    float d1 = max(dot(v, vec3(-inv_s3,  inv_s3,  inv_s3)), 0.0);
    float d2 = max(dot(v, vec3(-inv_s3,  inv_s3, -inv_s3)), 0.0);
    float d3 = max(dot(v, vec3( inv_s3, -inv_s3,  inv_s3)), 0.0);
    vec4 w = vec4(d0 * d0, d1 * d1, d2 * d2, d3 * d3);
    w = w * w + vec4(1e-4);
    return w / (w.x + w.y + w.z + w.w);
}

vec3 eval_sky(vec2 uv, vec3 vd) {
    vec4 w = view_blend_weights(vd);
    vec3 top_c = w.x * vec3(0.74, 0.85, 0.96) + w.y * vec3(0.74, 0.89, 0.87)
               + w.z * vec3(0.82, 0.80, 0.94) + w.w * vec3(0.72, 0.82, 0.94);
    vec3 bot_c = w.x * vec3(0.97, 0.89, 0.83) + w.y * vec3(0.96, 0.92, 0.82)
               + w.z * vec3(0.96, 0.86, 0.90) + w.w * vec3(0.86, 0.94, 0.95);
    // WebGL2 v_uv.y = 1.0 at top, 0.0 at bottom
    return mix(bot_c, top_c, clamp(uv.y, 0.0, 1.0));
}

void main() {
    vec4 base = texture(u_color_tex, v_uv);
    vec4 ng_c = texture(u_normal_group_tex, v_uv);
    vec3 sky = eval_sky(v_uv, u_view_dir);
    float grain = paper_grain(gl_FragCoord.xy);

    if (ng_c.a < 0.05) {
        o_frag = vec4(clamp(sky + vec3(grain * 0.010), 0.0, 1.0), 1.0);
        return;
    }

    vec3 col = base.rgb;

    if (ng_c.a >= 0.20) {
        vec3 cam_r = normalize(vec3(u_vp[0][0], u_vp[1][0], u_vp[2][0]));
        vec3 cam_u = normalize(vec3(u_vp[0][1], u_vp[1][1], u_vp[2][1]));
        vec2 step_uv = u_texel_size * max(1.0, 0.75 * u_ssaa_scale);

        vec4 nb_r = texture(u_normal_group_tex, v_uv + vec2( step_uv.x, 0.0));
        vec4 nb_l = texture(u_normal_group_tex, v_uv + vec2(-step_uv.x, 0.0));
        vec4 nb_u = texture(u_normal_group_tex, v_uv + vec2(0.0,  step_uv.y));
        vec4 nb_d = texture(u_normal_group_tex, v_uv + vec2(0.0, -step_uv.y));

        vec3 nc = normalize(ng_c.rgb * 2.0 - 1.0);
        vec3 nr = (nb_r.a >= 0.20) ? normalize(nb_r.rgb * 2.0 - 1.0) : nc;
        vec3 nl = (nb_l.a >= 0.20) ? normalize(nb_l.rgb * 2.0 - 1.0) : nc;
        vec3 nu = (nb_u.a >= 0.20) ? normalize(nb_u.rgb * 2.0 - 1.0) : nc;
        vec3 nd = (nb_d.a >= 0.20) ? normalize(nb_d.rgb * 2.0 - 1.0) : nc;

        float kappa = 0.5 * (dot(nr - nl, cam_r) + dot(nu - nd, cam_u));
        float ridge  = smoothstep(0.16, 0.50,  kappa);
        float crease = smoothstep(0.16, 0.50, -kappa);

        float g_diff = max(max(abs(ng_c.a - nb_r.a), abs(ng_c.a - nb_l.a)),
                           max(abs(ng_c.a - nb_u.a), abs(ng_c.a - nb_d.a)));
        float sil = smoothstep(0.06, 0.12, g_diff);
        float ink_scale = clamp(u_ink_strength / 0.58, 0.0, 1.5);

        col = mix(col, vec3(1.00, 0.985, 0.945), 0.30 * ridge);
        col = mix(col, vec3(0.36, 0.34,  0.48),  0.19 * crease);
        col = mix(col, vec3(0.34, 0.35,  0.44),  0.28 * sil * ink_scale);
    }

    // Smooth atmospheric mist dissolve for waterfalls (gid=0.14) and inverted spire tips
    col = mix(col, sky, clamp(base.a, 0.0, 0.95));
    col += vec3(grain * 0.008);
    o_frag = vec4(clamp(col, 0.0, 1.0), 1.0);
}
"#;

/// Pass 3 Non-MSAA Luma FXAA 3.11 + Filtered Downsample (operates strictly on inked RGB texture).
pub const FXAA_FRAG_GLSL: &str = r#"#version 300 es
precision highp float;

in vec2 v_uv;

uniform sampler2D u_inked_tex;
uniform vec2 u_inv_res;

out vec4 o_frag;

float luma(vec3 rgb) {
    return dot(rgb, vec3(0.299, 0.587, 0.114));
}

void main() {
    vec3 rgbM  = texture(u_inked_tex, v_uv).rgb;
    vec3 rgbNW = texture(u_inked_tex, v_uv + vec2(-u_inv_res.x, -u_inv_res.y)).rgb;
    vec3 rgbNE = texture(u_inked_tex, v_uv + vec2( u_inv_res.x, -u_inv_res.y)).rgb;
    vec3 rgbSW = texture(u_inked_tex, v_uv + vec2(-u_inv_res.x,  u_inv_res.y)).rgb;
    vec3 rgbSE = texture(u_inked_tex, v_uv + vec2( u_inv_res.x,  u_inv_res.y)).rgb;

    float lM  = luma(rgbM);
    float lNW = luma(rgbNW);
    float lNE = luma(rgbNE);
    float lSW = luma(rgbSW);
    float lSE = luma(rgbSE);

    float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
    float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
    if (lMax - lMin < max(0.0312, lMax * 0.125)) {
        o_frag = vec4(rgbM, 1.0);
        return;
    }

    vec2 dir;
    dir.x = -((lNW + lNE) - (lSW + lSE));
    dir.y =  ((lNW + lSW) - (lNE + lSE));
    float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
    float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
    dir = clamp(dir * rcpDirMin, vec2(-8.0), vec2(8.0)) * u_inv_res;

    vec3 rgbA = 0.5 * (
        texture(u_inked_tex, v_uv + dir * (1.0 / 3.0 - 0.5)).rgb +
        texture(u_inked_tex, v_uv + dir * (2.0 / 3.0 - 0.5)).rgb
    );
    vec3 rgbB = rgbA * 0.5 + 0.25 * (
        texture(u_inked_tex, v_uv + dir * -0.5).rgb +
        texture(u_inked_tex, v_uv + dir *  0.5).rgb
    );
    float lB = luma(rgbB);
    vec3 out_rgb = (lB < lMin || lB > lMax) ? rgbA : rgbB;
    o_frag = vec4(clamp(out_rgb, 0.0, 1.0), 1.0);
}
"#;
