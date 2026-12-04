// SPDX-License-Identifier: AGPL-3.0-only
// Corresponding Source: https://github.com/ArchivalEra/isui.ren-heart

import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { LlmShell } from "./LlmShell";
import {
  ShatterBurst,
  type ShatterBurstData,
  SpellCardBanner,
  type SpellCardReveal,
} from "./SpellCardBanner";
import { Typewriter } from "./Typewriter";
import {
  type OrbEvent,
  type StageController,
  type StageHudState,
  WasmStage,
} from "./WasmStage";
import { BALL_COLORS } from "./webglStage";

function generateRandomDigits(): [number, number, number] {
  return [
    Math.floor(Math.random() * 10),
    Math.floor(Math.random() * 10),
    Math.floor(Math.random() * 10),
  ];
}

const SHOT_ROMAN = ["I", "II", "III", "IV"] as const;
const SHOT_NAMES = [
  "Dawn Citadel (0°)",
  "Sunlit Viaduct (-30°)",
  "Escher Diamond Belfry (+60°)",
  "Inverted Moon Sanctuary (+180°)",
] as const;

const INITIAL_HUD: StageHudState = {
  bgLuma: 0.96,
  isNight: false,
  previewNight: false,
  camMode: 0,
  activeFace: 0,
  focusBall: 0,
  activePlaque: -1,
  sourceQuad: { x: 0, y: 0, w: 0, h: 0, visible: false },
};

export function Heart() {
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<StageHudState>(INITIAL_HUD);
  const [secretDigits, setSecretDigits] = useState<[number, number, number]>(() =>
    generateRandomDigits(),
  );
  const [revealedMask, setRevealedMask] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);
  const [shakeLevel, setShakeLevel] = useState<"none" | "light" | "hard">("none");
  const [spellReveal, setSpellReveal] = useState<SpellCardReveal | null>(null);
  const [bursts, setBursts] = useState<ShatterBurstData[]>([]);

  const stageRef = useRef<StageController | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const spellTimerRef = useRef<number | null>(null);
  const eventSeqRef = useRef(0);

  const handleOrbEvent = useCallback(
    (ev: OrbEvent) => {
      const seq = ++eventSeqRef.current;
      if (shakeTimerRef.current) window.clearTimeout(shakeTimerRef.current);
      setShakeLevel(ev.type === "shatter" ? "hard" : "light");
      shakeTimerRef.current = window.setTimeout(
        () => setShakeLevel("none"),
        ev.type === "shatter" ? 360 : 180,
      );

      if (ev.type === "crack") {
        return;
      }

      setRevealedMask((prev) => {
        const next: [boolean, boolean, boolean] = [...prev] as [boolean, boolean, boolean];
        if (ev.orbIndex >= 0 && ev.orbIndex < 3) {
          next[ev.orbIndex] = true;
        }
        return next;
      });

      const digit = secretDigits[ev.orbIndex] ?? 0;
      if (spellTimerRef.current) window.clearTimeout(spellTimerRef.current);
      setSpellReveal({ id: seq, orbIndex: ev.orbIndex, digit });
      spellTimerRef.current = window.setTimeout(() => {
        setSpellReveal((cur) => (cur?.id === seq ? null : cur));
      }, 2400);

      const heroRect = heroRef.current?.getBoundingClientRect();
      const bx = heroRect ? ev.clientX - heroRect.left : ev.clientX;
      const by = heroRect ? ev.clientY - heroRect.top : ev.clientY;
      const color = BALL_COLORS[ev.orbIndex] ?? BALL_COLORS[0];
      setBursts((prev) => [...prev, { id: seq, x: bx, y: by, color }]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== seq));
      }, 850);
    },
    [secretDigits],
  );

  const handleResetPuzzle = useCallback(() => {
    setSecretDigits(generateRandomDigits());
    setRevealedMask([false, false, false]);
    setSpellReveal(null);
    stageRef.current?.resetOrbs();
  }, []);

  const handleTapStage = useCallback(() => {
    stageRef.current?.tapCenter();
  }, []);

  const scrollToThreshold = useCallback(() => {
    document.getElementById("directory")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (e.key === "ArrowLeft") {
        stageRef.current?.stepFace(-1);
      } else if (e.key === "ArrowRight") {
        stageRef.current?.stepFace(1);
      } else if (e.key === "p" || e.key === "P") {
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <main class={`heart-shell shot-${hud.activeFace} ${hud.isNight ? "is-night" : "is-day"}`}>
      <h1 class="sr-only">isui.ren · Monumental Sanctuary</h1>
      <a href="#directory" class="skip-link">
        Skip to threshold
      </a>

      {/* Atmospheric full-bleed architectural diorama */}
      <section
        ref={heroRef}
        class={`hero-stage ${shakeLevel === "light" ? "is-shake-light" : ""} ${shakeLevel === "hard" ? "is-shake-hard" : ""}`}
        aria-label="Sanctuary architectural diorama"
      >
        <WasmStage
          paused={paused}
          stageRef={stageRef}
          containerRef={heroRef}
          onHudChange={setHud}
          onOrbEvent={handleOrbEvent}
        />

        <ShatterBurst bursts={bursts} />
        <SpellCardBanner reveal={spellReveal} />

        <header class="hero-top">
          <Typewriter onTap={handleTapStage} />

          <nav class="hud-actions" aria-label="Sanctuary camera controls">
            <div class="face-switch" role="group" aria-label="Active diorama shot">
              <button
                type="button"
                class="face-step"
                onClick={() => stageRef.current?.stepFace(-1)}
                aria-label="Previous diorama shot"
                title="Prev shot (←)"
              >
                ‹
              </button>
              <span
                class="face-tag"
                aria-label={`Shot ${hud.activeFace + 1} of 4: ${SHOT_NAMES[hud.activeFace] ?? "Dawn Citadel"}`}
                title={SHOT_NAMES[hud.activeFace] ?? "Shot"}
              >
                {SHOT_ROMAN[hud.activeFace] ?? "I"}
              </span>
              <button
                type="button"
                class="face-step"
                onClick={() => stageRef.current?.stepFace(1)}
                aria-label="Next diorama shot"
                title="Next shot (→)"
              >
                ›
              </button>
            </div>

            <button
              type="button"
              class={`pause-toggle ${paused ? "is-paused" : ""}`}
              onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
              aria-label={paused ? "Resume animation (P)" : "Pause animation (P)"}
              title={paused ? "Resume (P)" : "Pause (P)"}
            >
              {paused ? (
                <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <path d="M5 3.5l8 4.5-8 4.5V3.5z" />
                </svg>
              ) : (
                <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                  <rect x="4" y="3.5" width="2.4" height="9" rx="0.8" />
                  <rect x="9.6" y="3.5" width="2.4" height="9" rx="0.8" />
                </svg>
              )}
            </button>
          </nav>
        </header>

        <div class="hero-stage-foot">
          <button
            type="button"
            class="stage-thread-cue"
            onClick={scrollToThreshold}
            aria-label="Descend to threshold"
          >
            <span class="stage-thread-line" aria-hidden="true" />
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M4 6l4 4 4-4" />
            </svg>
          </button>
        </div>
      </section>

      {/* Cryptic threshold + hidden Gondel stdin & token-streaming Markdown directory */}
      <LlmShell
        secretDigits={secretDigits}
        revealedMask={revealedMask}
        onResetPuzzle={handleResetPuzzle}
      />
    </main>
  );
}
