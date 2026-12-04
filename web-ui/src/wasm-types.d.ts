export interface HeartWasmExports {
  memory: WebAssembly.Memory;
  world_init(aspect: number): void;
  world_set_aspect(aspect: number): void;
  world_set_ssaa_scale(scale: number): void;
  world_step(dt: number): void;
  world_set_view(viewIdx: number): void;
  world_drag_orbit(dAz: number, dEl: number): void;
  world_toggle_mech(mechIdx: number): void;
  world_tap_ndc(ndcX: number, ndcY: number, aspect: number): number;
  world_bonk_ndc(ndcX: number, ndcY: number, aspect: number): number;
  world_orb_hit_count(orbIdx: number): number;
  world_orb_hit_local(orbIdx: number, hitIdx: number, axis: number): number;
  world_reset_orbs(): void;
  world_vbo_ptr(): number;
  world_vbo_f32_len(): number;
  world_frame_packet_ptr(): number;
  world_shader_ptr(id: number): number;
  world_shader_len(id: number): number;
}
