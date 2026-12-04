interface TypewriterProps {
  onTap: () => void;
}

export function Typewriter({ onTap }: TypewriterProps) {
  return (
    <button
      type="button"
      class="hero-title"
      onClick={onTap}
      aria-label="isui.ren monochrome sanctuary"
    >
      <span class="hero-motif" aria-hidden="true">
        ◇
      </span>
      <span class="hero-text">isui.ren</span>
    </button>
  );
}
