import { BALL_COLORS } from "./webglStage";

export interface SpellCardReveal {
  id: number;
  orbIndex: number;
  digit: number;
}

export interface ShatterBurstData {
  id: number;
  x: number;
  y: number;
  color: string;
}

const SPELL_CARDS = [
  {
    tag: "Spell Sign",
    title: "Rose Ceramic Fracture",
    sub: "Facet // Carmine",
  },
  {
    tag: "Spell Sign",
    title: "Azure Vault Ephemeris",
    sub: "Facet // Cerulean",
  },
  {
    tag: "Spell Sign",
    title: "Celadon Echoes in Stone",
    sub: "Facet // Celadon",
  },
] as const;

interface SpellCardBannerProps {
  reveal: SpellCardReveal | null;
}

export function SpellCardBanner({ reveal }: SpellCardBannerProps) {
  if (!reveal) return null;
  const meta = SPELL_CARDS[reveal.orbIndex] ?? SPELL_CARDS[0];
  const color = BALL_COLORS[reveal.orbIndex] ?? BALL_COLORS[0];

  return (
    <div
      key={reveal.id}
      class="spell-cutin"
      style={{ "--spell-color": color } as Record<string, string>}
      role="status"
      aria-live="polite"
    >
      <div class="spell-ribbon">
        <div class="spell-lines" aria-hidden="true" />
        <div class="spell-meta">
          <span class="spell-tag">{meta.tag}</span>
          <strong class="spell-title">{meta.title}</strong>
          <span class="spell-sub">{meta.sub}</span>
        </div>
        <div class="spell-digit" aria-label={`Revealed digit ${reveal.digit}`}>
          {reveal.digit}
        </div>
      </div>
    </div>
  );
}

export function ShatterBurst({ bursts }: { bursts: ShatterBurstData[] }) {
  if (bursts.length === 0) return null;
  return (
    <div class="shatter-layer" aria-hidden="true">
      {bursts.map((b) => (
        <div
          key={b.id}
          class="shatter-burst"
          style={{ left: `${b.x}px`, top: `${b.y}px`, "--shard-color": b.color } as Record<string, string>}
        >
          {Array.from({ length: 10 }, (_, idx) => (
            <span key={idx} class={`shard shard-${idx}`} />
          ))}
        </div>
      ))}
    </div>
  );
}
