import type { HeartWasmExports } from "./wasm-types";

export const BALL_COLORS = ["#EB95A4", "#73BEDA", "#7DC4A6"] as const;

export interface StageHudState {
  paused?: boolean;
  panorama?: boolean;
  timePreview?: boolean;
  solarLabel?: string;
  activeFace: number;
  inspectPlaque?: number | null;
  ballNames?: string[];
  bgLuma: number;
  camMode: number;
  isNight: boolean;
  activePlaque: number;
  focusBall: number;
  previewNight: boolean;
  sourceQuad: { visible: boolean; x: number; y: number; w: number; h: number };
}

export type OrbEvent = {
  type: "crack" | "shatter";
  orbIndex: number;
  hits: number;
  clientX: number;
  clientY: number;
};

export interface StageController {
  resize(width: number, height: number): void;
  stepFace(delta: number): void;
  focusBall(slot: number): void;
  setPaused(nextPaused: boolean): void;
  togglePaused(): boolean;
  togglePanorama(): boolean;
  toggleTimePreview(): boolean;
  inspectPlaque(id: number | null): void;
  exitInspect(): void;
  tapCenter(): void;
  tap(sx: number, sy: number): number;
  resetOrbs(): void;
  destroy(): void;
}

const SHOT_LABELS = [
  "I · Dawn Citadel (0°)",
  "II · Sunlit Viaduct (-30°)",
  "III · Escher Diamond Belfry (+60°)",
  "IV · Inverted Moon Sanctuary (+180°)",
];

function buildUnitSphere(stacks = 20, slices = 36): Float32Array {
  const out: number[] = [];
  const pt = (i: number, j: number): [number, number, number] => {
    const phi = (i / stacks) * Math.PI;
    const th = (j / slices) * Math.PI * 2;
    return [Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)];
  };
  for (let i = 0; i < stacks; i++) {
    for (let j = 0; j < slices; j++) {
      const a = pt(i, j);
      const b = pt(i + 1, j);
      const c = pt(i + 1, j + 1);
      const d = pt(i, j + 1);
      out.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  return new Float32Array(out);
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new Error("Failed to create shader");
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) || "Shader compile error";
    gl.deleteShader(sh);
    throw new Error(log);
  }
  return sh;
}

function linkProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error("Failed to create program");
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || "Program link error";
    gl.deleteProgram(prog);
    throw new Error(log);
  }
  return prog;
}

export function createWebGLStage(
  canvas: HTMLCanvasElement,
  wasm: HeartWasmExports,
  onHud: (hud: StageHudState) => void,
  onOrbEvent?: (event: OrbEvent) => void,
): StageController {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: true });
  if (!gl) {
    throw new Error("WebGL2 unavailable");
  }

  const decoder = new TextDecoder();
  const readShader = (id: number): string => {
    const ptr = wasm.world_shader_ptr(id);
    const len = wasm.world_shader_len(id);
    return decoder.decode(new Uint8Array(wasm.memory.buffer, ptr, len));
  };

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let width = Math.max(1, Math.floor((canvas.clientWidth || window.innerWidth) * dpr));
  let height = Math.max(1, Math.floor((canvas.clientHeight || window.innerHeight) * dpr));
  canvas.width = width;
  canvas.height = height;

  wasm.world_init(width / height);

  const archProg = linkProgram(gl, readShader(0), readShader(1));
  const orbProg = linkProgram(gl, readShader(2), readShader(3));
  const postProg = linkProgram(gl, readShader(4), readShader(5));
  const fxaaProg = linkProgram(gl, readShader(4), readShader(6));

  const vboPtr = wasm.world_vbo_ptr();
  const vboLen = wasm.world_vbo_f32_len();
  const vboVerts = Math.floor(vboLen / 12);

  const archVao = gl.createVertexArray()!;
  gl.bindVertexArray(archVao);
  const archBuf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, archBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(wasm.memory.buffer, vboPtr, vboLen), gl.STATIC_DRAW);
  const STRIDE = 48; // 12 floats: pos(3), nrm(3), mat(4), uv(2)
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, STRIDE, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, STRIDE, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, STRIDE, 24);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 2, gl.FLOAT, false, STRIDE, 40);

  const sphereData = buildUnitSphere();
  const orbVao = gl.createVertexArray()!;
  gl.bindVertexArray(orbVao);
  const orbBuf = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, orbBuf);
  gl.bufferData(gl.ARRAY_BUFFER, sphereData, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);

  const postVao = gl.createVertexArray()!;

  let mrtFbo: WebGLFramebuffer | null = null;
  let rtColor: WebGLTexture | null = null;
  let rtNorm: WebGLTexture | null = null;
  let rbDepth: WebGLRenderbuffer | null = null;

  let inkFbo: WebGLFramebuffer | null = null;
  let rtInked: WebGLTexture | null = null;

  let ssW = width;
  let ssH = height;
  let activeSsaa = 0;

  const makeTex = (w: number, h: number, filter: number): WebGLTexture => {
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };

  const allocTargets = (w: number, h: number, ssaa: number) => {
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    ssW = Math.min(maxTex, Math.max(1, Math.round(w * ssaa)));
    ssH = Math.min(maxTex, Math.max(1, Math.round(h * ssaa)));
    activeSsaa = ssaa;

    if (mrtFbo) {
      gl.deleteFramebuffer(mrtFbo);
      gl.deleteTexture(rtColor);
      gl.deleteTexture(rtNorm);
      gl.deleteRenderbuffer(rbDepth);
    }
    if (inkFbo) {
      gl.deleteFramebuffer(inkFbo);
      gl.deleteTexture(rtInked);
    }

    mrtFbo = gl.createFramebuffer()!;
    rtColor = makeTex(ssW, ssH, gl.NEAREST);
    rtNorm = makeTex(ssW, ssH, gl.NEAREST);
    rbDepth = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, rbDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, ssW, ssH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, mrtFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rtColor, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, rtNorm, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbDepth);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);

    inkFbo = gl.createFramebuffer()!;
    rtInked = makeTex(ssW, ssH, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, inkFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rtInked, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
  };

  const initPkt = new Float32Array(wasm.memory.buffer, wasm.world_frame_packet_ptr(), 84);
  allocTargets(width, height, initPkt[81] || 1.5);

  const uArch = {
    vp: gl.getUniformLocation(archProg, "u_vp"),
    mechP: gl.getUniformLocation(archProg, "u_mech_p"),
    vdir: gl.getUniformLocation(archProg, "u_view_dir"),
    orbPhys: gl.getUniformLocation(archProg, "u_orb_phys"),
    orbGhosts: gl.getUniformLocation(archProg, "u_orb_ghosts"),
    orbColors: gl.getUniformLocation(archProg, "u_orb_colors"),
    time: gl.getUniformLocation(archProg, "u_time"),
  };
  const uOrb = {
    vp: gl.getUniformLocation(orbProg, "u_vp"),
    sph: gl.getUniformLocation(orbProg, "u_orb_phys_sphere"),
    quat: gl.getUniformLocation(orbProg, "u_orb_quat"),
    vdir: gl.getUniformLocation(orbProg, "u_view_dir"),
    lift: gl.getUniformLocation(orbProg, "u_orb_lift"),
    col: gl.getUniformLocation(orbProg, "u_orb_color"),
    gid: gl.getUniformLocation(orbProg, "u_orb_group_id"),
    crackCount: gl.getUniformLocation(orbProg, "u_crack_count"),
    crack0: gl.getUniformLocation(orbProg, "u_crack0"),
    crack1: gl.getUniformLocation(orbProg, "u_crack1"),
    crack2: gl.getUniformLocation(orbProg, "u_crack2"),
  };
  const uPost = {
    colTex: gl.getUniformLocation(postProg, "u_color_tex"),
    ngTex: gl.getUniformLocation(postProg, "u_normal_group_tex"),
    vp: gl.getUniformLocation(postProg, "u_vp"),
    vdir: gl.getUniformLocation(postProg, "u_view_dir"),
    texel: gl.getUniformLocation(postProg, "u_texel_size"),
    ink: gl.getUniformLocation(postProg, "u_ink_strength"),
    ssaa: gl.getUniformLocation(postProg, "u_ssaa_scale"),
  };
  const uFxaa = {
    inkedTex: gl.getUniformLocation(fxaaProg, "u_inked_tex"),
    invRes: gl.getUniformLocation(fxaaProg, "u_inv_res"),
  };

  let paused = false;
  let activeView = 0;
  let focusSlot = 0;
  let inspectPlaqueId: number | null = null;
  let rafId = 0;
  let lastTs = performance.now();

  const emitHud = () => {
    onHud({
      paused,
      panorama: false,
      timePreview: false,
      solarLabel: SHOT_LABELS[activeView] ?? SHOT_LABELS[0],
      activeFace: activeView,
      inspectPlaque: inspectPlaqueId,
      ballNames: ["Rose", "Sky", "Jade"],
      bgLuma: 0.90,
      camMode: inspectPlaqueId !== null ? 2 : 0,
      isNight: false,
      activePlaque: inspectPlaqueId ?? -1,
      focusBall: focusSlot,
      previewNight: false,
      sourceQuad: { visible: false, x: 0, y: 0, w: 0, h: 0 },
    });
  };
  emitHud();

  const drawFrame = (dt: number) => {
    if (dt > 0 && !paused) {
      wasm.world_step(dt);
    }

    const pkt = new Float32Array(wasm.memory.buffer, wasm.world_frame_packet_ptr(), 84);
    const vp = pkt.subarray(0, 16);
    const vdir = pkt.subarray(16, 19);
    const mechP = pkt.subarray(20, 24);
    const orbPhys = pkt.subarray(24, 36);
    const orbGhosts = pkt.subarray(36, 48);
    const orbLifts = pkt.subarray(48, 51);
    const orbColors = pkt.subarray(64, 76);
    const time = pkt[76];
    const inkStrength = pkt[80];
    const ssaaScale = pkt[81] || 1.5;

    if (Math.abs(ssaaScale - activeSsaa) > 0.01) {
      allocTargets(width, height, ssaaScale);
    }

    // === STAGE 1: NON-MSAA MRT GEOMETRY + C1 SPHERE AO/BOUNCE (AT SSAA RES) ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, mrtFbo);
    gl.viewport(0, 0, ssW, ssH);
    gl.enable(gl.DEPTH_TEST);
    gl.clearBufferfv(gl.COLOR, 0, [0.92, 0.92, 0.92, 0.0]);
    gl.clearBufferfv(gl.COLOR, 1, [0.5, 0.5, 0.5, 0.0]);
    gl.clearBufferfv(gl.DEPTH, 0, [1.0]);

    gl.useProgram(archProg);
    gl.bindVertexArray(archVao);
    gl.uniformMatrix4fv(uArch.vp, false, vp);
    gl.uniform1fv(uArch.mechP, mechP);
    gl.uniform3fv(uArch.vdir, vdir);
    gl.uniform4fv(uArch.orbPhys, orbPhys);
    gl.uniform4fv(uArch.orbGhosts, orbGhosts);
    gl.uniform4fv(uArch.orbColors, orbColors);
    gl.uniform1f(uArch.time, time);
    gl.drawArrays(gl.TRIANGLES, 0, vboVerts);

    gl.useProgram(orbProg);
    gl.bindVertexArray(orbVao);
    gl.uniformMatrix4fv(uOrb.vp, false, vp);
    gl.uniform3fv(uOrb.vdir, vdir);
    for (let i = 0; i < 3; i++) {
      const hits = wasm.world_orb_hit_count(i);
      if (hits >= 3) {
        continue;
      }
      gl.uniform4fv(uOrb.sph, pkt.subarray(24 + i * 4, 28 + i * 4));
      gl.uniform1f(uOrb.lift, orbLifts[i]);
      gl.uniform4fv(uOrb.quat, pkt.subarray(52 + i * 4, 56 + i * 4));
      gl.uniform3fv(uOrb.col, pkt.subarray(64 + i * 4, 67 + i * 4));
      gl.uniform1f(uOrb.gid, pkt[67 + i * 4]);
      gl.uniform1f(uOrb.crackCount, hits);
      if (hits > 0) {
        gl.uniform3f(
          uOrb.crack0,
          wasm.world_orb_hit_local(i, 0, 0),
          wasm.world_orb_hit_local(i, 0, 1),
          wasm.world_orb_hit_local(i, 0, 2),
        );
      }
      if (hits > 1) {
        gl.uniform3f(
          uOrb.crack1,
          wasm.world_orb_hit_local(i, 1, 0),
          wasm.world_orb_hit_local(i, 1, 1),
          wasm.world_orb_hit_local(i, 1, 2),
        );
      }
      if (hits > 2) {
        gl.uniform3f(
          uOrb.crack2,
          wasm.world_orb_hit_local(i, 2, 0),
          wasm.world_orb_hit_local(i, 2, 1),
          wasm.world_orb_hit_local(i, 2, 2),
        );
      }
      gl.drawArrays(gl.TRIANGLES, 0, sphereData.length / 3);
    }

    // === STAGE 2: GOOCH / VERGNE ZERO-DEPTH CURVATURE + 4-PHASE PASTEL SKY ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, inkFbo);
    gl.viewport(0, 0, ssW, ssH);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(postProg);
    gl.bindVertexArray(postVao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rtColor);
    gl.uniform1i(uPost.colTex, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, rtNorm);
    gl.uniform1i(uPost.ngTex, 1);
    gl.uniformMatrix4fv(uPost.vp, false, vp);
    gl.uniform3fv(uPost.vdir, vdir);
    gl.uniform2f(uPost.texel, 1 / ssW, 1 / ssH);
    gl.uniform1f(uPost.ink, inkStrength);
    gl.uniform1f(uPost.ssaa, ssaaScale);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // === STAGE 3: FXAA 3.11 + FILTERED SSAA DOWNSAMPLE TO SCREEN ===
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.useProgram(fxaaProg);
    gl.bindVertexArray(postVao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rtInked);
    gl.uniform1i(uFxaa.inkedTex, 0);
    gl.uniform2f(uFxaa.invRes, 1 / ssW, 1 / ssH);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const render = (ts: number) => {
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) * 0.001));
    lastTs = ts;
    drawFrame(dt);
    rafId = requestAnimationFrame(render);
  };
  rafId = requestAnimationFrame(render);

  return {
    resize(w: number, h: number) {
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.floor(w * nextDpr));
      const nextH = Math.max(1, Math.floor(h * nextDpr));
      if (nextW === width && nextH === height) {
        return;
      }
      width = nextW;
      height = nextH;
      canvas.width = width;
      canvas.height = height;
      wasm.world_set_aspect(width / height);
      allocTargets(width, height, activeSsaa || 1.5);
      // Redraw synchronously so buffer reallocation never flashes an empty frame.
      drawFrame(0);
    },
    stepFace(delta: number) {
      activeView = ((activeView + delta) % 4 + 4) % 4;
      wasm.world_set_view(activeView);
      emitHud();
    },
    focusBall(slot: number) {
      focusSlot = ((slot % 3) + 3) % 3;
      activeView = ((slot % 4) + 4) % 4;
      wasm.world_set_view(activeView);
      emitHud();
    },
    setPaused(nextPaused: boolean) {
      if (paused !== nextPaused) {
        paused = nextPaused;
        emitHud();
      }
    },
    togglePaused() {
      paused = !paused;
      emitHud();
      return paused;
    },
    togglePanorama() {
      return false;
    },
    toggleTimePreview() {
      return false;
    },
    inspectPlaque(id: number | null) {
      inspectPlaqueId = id;
      if (id !== null && id >= 0 && id <= 2) {
        activeView = id;
        wasm.world_set_view(activeView);
      }
      emitHud();
    },
    exitInspect() {
      inspectPlaqueId = null;
      emitHud();
    },
    tapCenter() {
      wasm.world_tap_ndc(0, 0, width / height);
    },
    tap(sx: number, sy: number) {
      const rect = canvas.getBoundingClientRect();
      const nx = ((sx - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = 1 - ((sy - rect.top) / Math.max(1, rect.height)) * 2;
      const bonk = wasm.world_bonk_ndc(nx, ny, width / height);
      if (bonk >= 300 && bonk <= 302) {
        const oi = bonk - 300;
        const hits = wasm.world_orb_hit_count(oi);
        onOrbEvent?.({ type: "crack", orbIndex: oi, hits, clientX: sx, clientY: sy });
        return bonk;
      }
      if (bonk >= 400 && bonk <= 402) {
        const oi = bonk - 400;
        onOrbEvent?.({ type: "shatter", orbIndex: oi, hits: 3, clientX: sx, clientY: sy });
        return bonk;
      }
      const res = wasm.world_tap_ndc(nx, ny, width / height);
      return res;
    },
    resetOrbs() {
      wasm.world_reset_orbs();
    },
    destroy() {
      cancelAnimationFrame(rafId);
      if (mrtFbo) {
        gl.deleteFramebuffer(mrtFbo);
        gl.deleteTexture(rtColor);
        gl.deleteTexture(rtNorm);
        gl.deleteRenderbuffer(rbDepth);
      }
      if (inkFbo) {
        gl.deleteFramebuffer(inkFbo);
        gl.deleteTexture(rtInked);
      }
      gl.deleteBuffer(archBuf);
      gl.deleteBuffer(orbBuf);
      gl.deleteVertexArray(archVao);
      gl.deleteVertexArray(orbVao);
      gl.deleteVertexArray(postVao);
      gl.deleteProgram(archProg);
      gl.deleteProgram(orbProg);
      gl.deleteProgram(postProg);
      gl.deleteProgram(fxaaProg);
    },
  };
}
