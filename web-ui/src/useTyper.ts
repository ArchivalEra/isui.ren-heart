import { useEffect, useState } from "preact/hooks";

interface UseTyperOptions {
  items: readonly string[];
  typeMs: number;
  deleteMs: number;
  holdMs: number;
  pauseMs: number;
  paused?: boolean;
  startIndex?: number;
  loop?: boolean;
}

export function useTyper({
  items,
  typeMs,
  deleteMs,
  holdMs,
  pauseMs,
  paused = false,
  startIndex = 0,
  loop = true,
}: UseTyperOptions): string {
  const [index, setIndex] = useState(startIndex % Math.max(1, items.length));
  const [chars, setChars] = useState(0);
  const [deleting, setDeleting] = useState(false);

  const current = items[index] ?? "";
  const glyphs = Array.from(current);

  useEffect(() => {
    if (paused || items.length === 0) {
      return;
    }

    if (!deleting && chars >= glyphs.length && !loop) {
      return;
    }

    let delay: number;
    if (!deleting && chars < glyphs.length) {
      delay = typeMs;
    } else if (!deleting && chars >= glyphs.length) {
      delay = holdMs;
    } else if (deleting && chars > 0) {
      delay = deleteMs;
    } else {
      delay = pauseMs;
    }

    const timer = window.setTimeout(() => {
      if (!deleting && chars < glyphs.length) {
        setChars((c) => c + 1);
      } else if (!deleting && chars >= glyphs.length) {
        setDeleting(true);
      } else if (deleting && chars > 0) {
        setChars((c) => c - 1);
      } else {
        setDeleting(false);
        setIndex((i) => (i + 1) % items.length);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [chars, deleting, glyphs.length, holdMs, items.length, loop, pauseMs, paused, typeMs, deleteMs]);

  return glyphs.slice(0, chars).join("");
}
