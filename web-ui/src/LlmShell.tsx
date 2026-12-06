import { useCallback, useEffect, useId, useMemo, useRef, useState } from "preact/hooks";
import {
  SHELL_BACKSPACE_EVENT,
  SHELL_CHAR_EVENT,
  SHELL_SUBMIT_EVENT,
} from "./gondel/HiddenShellController";
import { useTyper } from "./useTyper";
import { BALL_COLORS } from "./webglStage";

export interface SiteEntry {
  title: string;
  url: string;
  route: string;
  desc: string;
  group: "station" | "channel";
}

interface SiteConfig {
  sites: SiteEntry[];
}

const FALLBACK_CONFIG: SiteConfig = {
  sites: [
    { title: "Repositories", url: "https://isui.ren/repo/", route: "/repo/", desc: "Public repositories, builds, and EdgeOne mirrors.", group: "station" },
    { title: "Mijo", url: "https://isui.ren/Mijo/", route: "/Mijo/", desc: "Curated works and visual catalogue.", group: "station" },
    { title: "Octave", url: "https://isui.ren/repo/Octave/", route: "/repo/Octave/", desc: "WebAudio & WASM music workstation.", group: "station" },
    { title: "Source", url: "https://github.com/ArchivalEra/isui.ren-heart", route: "AGPL-3.0-only", desc: "Corresponding source repository.", group: "channel" },
  ],
};

// Cryptic single-line threshold inscriptions (typed once with a real live cursor).
const ONE_LINERS = [
  "The tide has not fallen; the stone steps remain suspended.",
  "Three ceramic bells guard separate corners.",
  "What you see is only the back of the tower.",
  "Wind crosses the false seam without leaving an echo.",
  "There was only ever this one line here.",
] as const;

const UNLOCK_STORAGE_KEY = "isui-heart-shell-unlocked-v1";

interface LlmShellProps {
  secretDigits: readonly [number, number, number];
  revealedMask: readonly [boolean, boolean, boolean];
  onResetPuzzle: () => void;
}

type ShellPhase = "idle" | "fake" | "streaming" | "ready";

interface DirectoryRow {
  kind: "station" | "channel";
  idx: string;
  name: string;
  href: string;
  tag: string;
  note: string;
}

function buildDirectoryRows(cfg: SiteConfig): {
  header: string;
  rows: DirectoryRow[];
} {
  let stationNum = 0;
  let channelNum = 0;
  const rows: DirectoryRow[] = cfg.sites.map((s) => {
    const isStation = s.group !== "channel";
    if (isStation) stationNum += 1;
    else channelNum += 1;
    return {
      kind: isStation ? "station" : "channel",
      idx: isStation ? String(stationNum).padStart(2, "0") : `C${channelNum}`,
      name: s.title,
      href: s.url,
      tag: s.route,
      note: s.desc,
    };
  });
  return {
    header: "#     TARGET              ROUTE                  NOTE",
    rows,
  };
}

/**
 * Sole visual hint of the triad sequence: three carved isometric monolith facets
 * arranged as an architectural crest rather than candy-dot badges.
 */
function TriadicSealMark({ revealedMask }: { revealedMask: readonly [boolean, boolean, boolean] }) {
  const facets = [
    "3,13 9,3 11,13",
    "11,13 15,2 19,13",
    "19,13 23,5 27,13",
  ] as const;

  return (
    <svg
      class="triadic-seal"
      width="30"
      height="16"
      viewBox="0 0 30 16"
      role="img"
      aria-label="Triadic stone crest"
    >
      {facets.map((pts, idx) => {
        const cracked = revealedMask[idx];
        return (
          <polygon
            key={pts}
            points={pts}
            class={`triadic-facet ${cracked ? "is-cracked" : ""}`}
            style={{ fill: BALL_COLORS[idx] }}
          />
        );
      })}
    </svg>
  );
}

export function LlmShell({ secretDigits, revealedMask, onResetPuzzle }: LlmShellProps) {
  const inputId = useId();
  const captionId = useId();

  const [config, setConfig] = useState<SiteConfig>(FALLBACK_CONFIG);
  const [buffer, setBuffer] = useState("");
  const [phase, setPhase] = useState<ShellPhase>(() => {
    try {
      return window.localStorage.getItem(UNLOCK_STORAGE_KEY) === "1" ? "ready" : "idle";
    } catch {
      return "idle";
    }
  });
  const [statusMsg, setStatusMsg] = useState("");
  const [streamChars, setStreamChars] = useState(0);

  const hostRef = useRef<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const streamCursorRef = useRef<HTMLSpanElement | null>(null);
  const tableBoxRef = useRef<HTMLDivElement | null>(null);
  const lastStreamLinesRef = useRef(-1);

  const initialSentence = useMemo(
    () => ONE_LINERS[Math.floor(Math.random() * ONE_LINERS.length)],
    [],
  );
  const singleLinePool = useMemo(() => [initialSentence] as const, [initialSentence]);
  const typedLine = useTyper({
    items: singleLinePool,
    typeMs: 62,
    deleteMs: 0,
    holdMs: 9999999,
    pauseMs: 0,
    paused: false,
    loop: false,
  });

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}config.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: SiteConfig | null) => {
        if (data?.sites?.length) {
          setConfig(data);
        }
      })
      .catch(() => {
        // keep fallback
      });
  }, []);

  const expectedCode = `${secretDigits[0]}${secretDigits[1]}${secretDigits[2]}`;
  const tableData = useMemo(() => buildDirectoryRows(config), [config]);

  const rawRowStrings = useMemo(
    () =>
      tableData.rows.map(
        (r) => `${r.idx.padEnd(4)}  ${r.name.padEnd(18)}  ${r.tag.padEnd(21)}  ${r.note}`,
      ),
    [tableData],
  );
  const totalStreamLength = useMemo(
    () =>
      tableData.header.length +
      1 +
      rawRowStrings.reduce((sum, line) => sum + line.length + 1, 0),
    [tableData.header, rawRowStrings],
  );

  const unlockShell = useCallback(() => {
    setBuffer("");
    setStatusMsg("");
    setStreamChars(0);
    setPhase("streaming");
    try {
      window.localStorage.setItem(UNLOCK_STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  const submitBuffer = useCallback(
    (rawVal: string) => {
      const cmd = rawVal.trim().toLowerCase();
      if (!cmd) return;
      if (cmd === expectedCode || cmd === "ls" || cmd === "help" || cmd === "?") {
        unlockShell();
        return;
      }
      setBuffer("");
      setPhase("fake");
      setStatusMsg("Congratulations — decoy easter egg found.");
    },
    [expectedCode, unlockShell],
  );

  useEffect(() => {
    if (phase !== "streaming") return;
    if (streamChars >= totalStreamLength) {
      setPhase("ready");
      return;
    }
    const timer = window.setTimeout(() => {
      const step = Math.max(24, Math.ceil(totalStreamLength / 48) + Math.floor(Math.random() * 14));
      setStreamChars((prev) => Math.min(totalStreamLength, prev + step));
    }, 28);
    return () => window.clearTimeout(timer);
  }, [phase, streamChars, totalStreamLength]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const onChar = (ev: Event) => {
      const ch = (ev as CustomEvent<{ char: string }>).detail?.char;
      if (!ch) return;
      setBuffer((prev) => {
        const next = (prev + ch).slice(0, 8);
        if (/^\d{3}$/.test(next)) {
          window.setTimeout(() => submitBuffer(next), 120);
        }
        return next;
      });
    };

    const onBackspace = () => {
      setBuffer((prev) => prev.slice(0, -1));
    };

    const onSubmit = () => {
      setBuffer((prev) => {
        submitBuffer(prev);
        return prev;
      });
    };

    el.addEventListener(SHELL_CHAR_EVENT, onChar);
    el.addEventListener(SHELL_BACKSPACE_EVENT, onBackspace);
    el.addEventListener(SHELL_SUBMIT_EVENT, onSubmit);
    return () => {
      el.removeEventListener(SHELL_CHAR_EVENT, onChar);
      el.removeEventListener(SHELL_BACKSPACE_EVENT, onBackspace);
      el.removeEventListener(SHELL_SUBMIT_EVENT, onSubmit);
    };
  }, [submitBuffer]);

  const handleNativeInput = (e: Event) => {
    const val = (e.currentTarget as HTMLInputElement).value;
    setBuffer(val.slice(0, 8));
    if (/^\d{3}$/.test(val)) {
      window.setTimeout(() => submitBuffer(val), 120);
    }
  };

  const handleNativeKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      // IME-safe submit guard (prevents premature commit while composing CJK text)
      if (e.isComposing || e.keyCode === 229) {
        return;
      }
      submitBuffer(buffer);
    }
  };

  const handleReplay = () => {
    try {
      window.localStorage.removeItem(UNLOCK_STORAGE_KEY);
    } catch {
      // ignore
    }
    setBuffer("");
    setStatusMsg("");
    setStreamChars(0);
    setPhase("idle");
    onResetPuzzle();
  };

  const shownText = useMemo(() => {
    if (phase !== "streaming") return "";
    let rem = streamChars;
    const hSlice = tableData.header.slice(0, Math.min(rem, tableData.header.length));
    rem = Math.max(0, rem - tableData.header.length - 1);
    const rSlices: string[] = [];
    for (const raw of rawRowStrings) {
      if (rem <= 0) break;
      rSlices.push(raw.slice(0, Math.min(rem, raw.length)));
      rem = Math.max(0, rem - raw.length - 1);
    }
    return rSlices.length > 0 ? `${hSlice}\n${rSlices.join("\n")}\n` : `${hSlice}\n`;
  }, [phase, streamChars, tableData.header, rawRowStrings]);

  useEffect(() => {
    if (phase !== "streaming") {
      lastStreamLinesRef.current = -1;
      return;
    }
    const lineCount = shownText.split("\n").length;
    if (lineCount === lastStreamLinesRef.current) return;
    const isInitial = lastStreamLinesRef.current === -1;
    lastStreamLinesRef.current = lineCount;

    const raf = window.requestAnimationFrame(() => {
      const cursor = streamCursorRef.current;
      if (!cursor) return;
      const rect = cursor.getBoundingClientRect();
      const desiredBottom = window.innerHeight - 64;
      const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      let delta = 0;
      if (rect.bottom > desiredBottom) {
        delta = rect.bottom - desiredBottom + 28;
      } else if (isInitial) {
        const maxRemain = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight - window.scrollY,
        );
        delta = Math.min(88, maxRemain);
      }
      if (delta > 2) {
        window.scrollBy({ top: delta, behavior: reduced ? "auto" : "smooth" });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [phase, shownText]);

  useEffect(() => {
    if (phase !== "ready") return;
    const raf = window.requestAnimationFrame(() => {
      const box = tableBoxRef.current;
      if (!box) return;
      const rect = box.getBoundingClientRect();
      const overflow = rect.bottom - (window.innerHeight - 36);
      if (overflow > 4) {
        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        window.scrollBy({ top: Math.min(overflow, 140), behavior: reduced ? "auto" : "smooth" });
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [phase]);

  return (
    <section
      id="directory"
      ref={hostRef}
      class="shell-section"
      data-g-name="HiddenShell"
      data-shell-typing={buffer.length > 0 ? "1" : undefined}
      aria-label="Sanctuary threshold terminal"
    >
      <div class="shell-inner">
        <div class="shell-prompt-row">
          <TriadicSealMark revealedMask={revealedMask} />

          <label for={inputId} class="sr-only">
            Threshold sequence input
          </label>
          <div
            class="shell-oneliner"
            onClick={() => inputRef.current?.focus({ preventScroll: true })}
          >
            <span class="shell-typed">{typedLine}</span>
            {buffer && <span class="shell-input-echo">{buffer}</span>}
            <span class="hero-caret shell-caret" aria-hidden="true" />
            <input
              id={inputId}
              ref={inputRef}
              data-shell-input
              type="text"
              inputMode="numeric"
              autocomplete="off"
              autocapitalize="off"
              spellcheck={false}
              class="shell-hidden-input"
              value={buffer}
              onInput={handleNativeInput}
              onKeyDown={handleNativeKeyDown}
            />
          </div>
        </div>

        {phase === "fake" && statusMsg && (
          <div class="shell-fake-msg" role="status" aria-live="polite">
            <span class="shell-prompt-prefix">&gt;</span> {statusMsg}
          </div>
        )}

        {(phase === "streaming" || phase === "ready") && (
          <div class="shell-markdown-wrap">
            {phase === "streaming" ? (
              <pre class="shell-md-stream" aria-live="polite">
                {shownText}
                <span ref={streamCursorRef} class="shell-stream-cursor" aria-hidden="true">
                  ▍
                </span>
              </pre>
            ) : (
              <div ref={tableBoxRef} class="shell-md-table-box">
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby={captionId}
                  class="shell-table-wrapper"
                >
                  <table class="shell-md-table">
                    <caption id={captionId} class="sr-only">
                      isui.ren directory and channels
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">Target</th>
                        <th scope="col">Route</th>
                        <th scope="col">Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tableData.rows.map((row) => {
                        const external = row.href.startsWith("http");
                        return (
                          <tr key={`${row.idx}-${row.name}`}>
                            <td class="col-idx" data-label="#">
                              {row.idx}
                            </td>
                            <th scope="row" class="col-name">
                              <a
                                href={row.href}
                                target={external ? "_blank" : undefined}
                                rel={external ? "noopener noreferrer" : undefined}
                              >
                                {row.name}
                              </a>
                            </th>
                            <td class="col-route" data-label="Route">
                              <code>{row.tag}</code>
                            </td>
                            <td class="col-note" data-label="Note">
                              {row.note}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div class="shell-table-foot">
                  <button type="button" class="shell-replay-btn" onClick={handleReplay}>
                    [Shatter Again]
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <footer class="wall-rights">
          <a href={`${import.meta.env.BASE_URL}LICENSE`} target="_blank" rel="noopener noreferrer">
            AGPL-3.0-only
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="https://github.com/ArchivalEra/isui.ren-heart"
            target="_blank"
            rel="noopener noreferrer"
          >
            Corresponding Source
          </a>
          <span aria-hidden="true">·</span>
          <a href={`${import.meta.env.BASE_URL}licenses.json`} target="_blank" rel="noopener noreferrer">
            licenses.json
          </a>
        </footer>
      </div>
    </section>
  );
}
