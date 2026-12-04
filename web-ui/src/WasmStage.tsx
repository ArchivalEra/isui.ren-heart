import { useEffect, useRef } from "preact/hooks";
import wasmUrl from "./wasm/heart.wasm?url";
import type { HeartWasmExports } from "./wasm-types";
import {
  createWebGLStage,
  type OrbEvent,
  type StageController,
  type StageHudState,
} from "./webglStage";

export type { OrbEvent, StageController, StageHudState };

interface WasmStageProps {
  paused?: boolean;
  stageRef?: { current: StageController | null };
  containerRef?: { current: HTMLElement | null };
  onHudChange?: (hud: StageHudState) => void;
  onHud?: (hud: StageHudState) => void;
  onOrbEvent?: (ev: OrbEvent) => void;
  onReady?: (controller: StageController) => void;
  onError?: (err: string) => void;
}

async function loadWasm(): Promise<HeartWasmExports> {
  const resp = await fetch(wasmUrl);
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${wasmUrl}: ${resp.status}`);
  }
  if (WebAssembly.instantiateStreaming) {
    try {
      const { instance } = await WebAssembly.instantiateStreaming(resp.clone(), {});
      return instance.exports as unknown as HeartWasmExports;
    } catch {
      // Fallback if server MIME type is not application/wasm
    }
  }
  const bytes = await resp.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  return instance.exports as unknown as HeartWasmExports;
}

export function WasmStage({
  paused = false,
  stageRef,
  onHudChange,
  onHud,
  onOrbEvent,
  onReady,
  onError,
}: WasmStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctrlRef = useRef<StageController | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    ctrlRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const hudCb = onHudChange ?? onHud ?? (() => {});

    let disposed = false;
    let controller: StageController | null = null;
    let ro: ResizeObserver | null = null;

    let dragging = false;
    let moved = false;
    let lx = 0;
    let ly = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      moved = false;
      lx = e.clientX;
      ly = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || !controller) return;
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      if (Math.hypot(dx, dy) > 3) moved = true;
      lx = e.clientX;
      ly = e.clientY;
      controller.dragOrbit(dx, dy);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (!moved && controller) {
        controller.tap(e.clientX, e.clientY);
      }
    };

    loadWasm()
      .then((wasm) => {
        if (disposed) return;
        controller = createWebGLStage(canvas, wasm, hudCb, onOrbEvent);
        controller.setPaused(pausedRef.current);
        ctrlRef.current = controller;
        if (stageRef) stageRef.current = controller;
        onReady?.(controller);

        ro = new ResizeObserver((entries) => {
          for (const entry of entries) {
            const { width, height } = entry.contentRect;
            if (width > 0 && height > 0) {
              controller?.resize(width, height);
            }
          }
        });
        ro.observe(canvas);

        canvas.addEventListener("pointerdown", onPointerDown);
        window.addEventListener("pointermove", onPointerMove);
        window.addEventListener("pointerup", onPointerUp);
      })
      .catch((err) => {
        if (!disposed) {
          onError?.(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      disposed = true;
      ro?.disconnect();
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      ctrlRef.current = null;
      controller?.destroy();
    };
  }, [onHud, onHudChange, onOrbEvent, onReady, onError, stageRef]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: "100%",
        height: "100%",
        display: "block",
        touchAction: "pan-y",
      }}
    />
  );
}
