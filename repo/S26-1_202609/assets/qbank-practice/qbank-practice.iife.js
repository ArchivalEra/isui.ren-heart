(() => {
"use strict";
/* --- web/practice-core.js --- */
/**
 * Pure, zero-dependency practice logic helpers for qbank-practice.
 * Directly importable in Node tests and concatenated into browser bundles.
 */

const VALID_MODES = ["practice", "hidden", "collapsed", "expanded"];
const SUBJECTIVE_TYPES = new Set(["fill", "short", "calc"]);
const PUBLIC_KEYS = [
  "id",
  "type",
  "question",
  "choices",
  "answer",
  "category",
  "tags",
  "hints",
  "explanation",
  "review",
  "source",
  "duplicates",
  "examOnly",
  "altAnswers",
];

/**
 * FNV-1a 32-bit hex hash for compact per-bank progress storage keys.
 */
function fnv1aHash(str) {
  let h = 2166136261;
  const s = String(str ?? "");
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

/**
 * Normalize a site-root path anchor (no trailing slash except root "/").
 */
function normalizeSiteRoot(siteRoot) {
  const raw = String(siteRoot ?? "").trim().replace(/\\/g, "/");
  if (!raw || raw === "/") return "/";
  const withLeading = raw.startsWith("/") ? raw : `/${raw}`;
  return withLeading.replace(/\/+$/g, "") || "/";
}

/**
 * Detect whether the current document is a standalone tool shell where
 * the course practice runtime must not auto-mount.
 */
function isToolShell(doc) {
  if (!doc) return false;
  const html = doc.documentElement;
  const body = doc.body;
  for (const el of [html, body]) {
    if (!el || typeof el.getAttribute !== "function") continue;
    if (el.getAttribute("data-slash-owner") === "tool") return true;
    if (el.getAttribute("data-shell-mode") === "tool") return true;
  }
  return false;
}

/**
 * Read explicit `data-qbank-practice="on"|"off"` directive if present.
 * Prefers `qbank`'s own attribute over `shirone-reader`'s `data-slash-owner`.
 */
function getPracticeDirective(doc) {
  if (!doc) return "";
  for (const el of [doc.body, doc.documentElement]) {
    if (!el || typeof el.getAttribute !== "function") continue;
    const raw = String(el.getAttribute("data-qbank-practice") || "").trim().toLowerCase();
    if (raw === "on" || raw === "off") return raw;
  }
  return "";
}

/**
 * Decide whether the practice runtime should mount on `doc`.
 * - Explicit `data-qbank-practice="off"` always skips.
 * - Explicit `data-qbank-practice="on"` always mounts.
 * - Pages hosting `.shirone-tool-qsearch` always mount (even under `data-slash-owner="tool"`).
 * - Other tool shells (`qbank-editor` / `qbank-stage` / generic tools) skip by default.
 */
function shouldAutoMountPractice(doc) {
  if (!doc) return false;
  const directive = getPracticeDirective(doc);
  if (directive === "off") return false;
  if (directive === "on") return true;
  if (typeof doc.querySelector === "function" && doc.querySelector(".shirone-tool-qsearch")) {
    return true;
  }
  return !isToolShell(doc);
}

/**
 * Normalize a practice mode for the current page scope and legacy fallback state.
 */
function normalizeMode(candidate, scope, isLegacyOnly) {
  const defaultForScope = scope === "qsearch" || isLegacyOnly ? "collapsed" : "practice";
  const mode = VALID_MODES.includes(candidate) ? candidate : defaultForScope;
  if (isLegacyOnly && mode === "practice") return "collapsed";
  return mode;
}

/**
 * Detect subscription catalog link entries (excluded from practice counts).
 */
function isCatalogLink(rec) {
  const s = typeof rec?.answer === "string" ? rec.answer.trim() : "";
  return /^https?:\/\//i.test(s) && /\.(?:jsonl|jsonl\.txt|txt)(?:[?#]|$)/i.test(s);
}

/**
 * Return a clean canonical qbank JSONL object without internal index fields.
 */
function stripIndexFields(rec) {
  const out = {};
  if (!rec || typeof rec !== "object") return out;
  for (const k of PUBLIC_KEYS) {
    if (Object.prototype.hasOwnProperty.call(rec, k) && rec[k] !== undefined) {
      out[k] = rec[k];
    }
  }
  return out;
}

/**
 * Strict order-independent integer index-set comparison.
 */
function sameIndexSet(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return false;
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  return sa.length === sb.length && sa.every((v, i) => v === sb[i]);
}

/**
 * Check an objective answer pick against `record.answer` and optional `record.altAnswers`.
 */
function isObjectiveCorrect(rec, picked) {
  if (!rec) return false;
  if (sameIndexSet(picked, rec.answer)) return true;
  if (Array.isArray(rec.altAnswers)) {
    return rec.altAnswers.some((alt) => sameIndexSet(picked, alt));
  }
  return false;
}

function isSubjectiveRecord(rec) {
  return Boolean(rec && SUBJECTIVE_TYPES.has(rec.type));
}

function computeStats(orderedIds, progress) {
  let done = 0;
  let correct = 0;
  let wrong = 0;
  for (const id of orderedIds) {
    const r = progress?.[id]?.result;
    if (r === "correct") {
      done += 1;
      correct += 1;
    } else if (r === "wrong") {
      done += 1;
      wrong += 1;
    }
  }
  const total = orderedIds.length;
  return { total, done, correct, wrong, left: Math.max(0, total - done) };
}

function buildJsonl(ids, recordsMap) {
  const lines = [];
  for (const id of ids) {
    const rec = recordsMap.get(id);
    if (rec) lines.push(JSON.stringify(stripIndexFields(rec)));
  }
  return lines.join("\n");
}

function buildProgressKey({ siteRoot, scope, pathKey, bankName, orderedIds }) {
  const root = normalizeSiteRoot(siteRoot);
  if (scope === "qsearch") {
    const sig = `${bankName || ""}:${orderedIds.length}:${orderedIds[0] || ""}`;
    return `qbank-progress:v1:${root}:qsearch:${fnv1aHash(sig)}`;
  }
  const normPath = String(pathKey || "/").replace(/\/+$/g, "") || "/";
  return `qbank-progress:v1:${root}:page:${fnv1aHash(normPath)}`;
}

function buildModeKey({ siteRoot, scope }) {
  const root = normalizeSiteRoot(siteRoot);
  return scope === "qsearch"
    ? `qbank-practice:mode:v1:${root}:qsearch`
    : `qbank-practice:mode:v1:${root}:article`;
}

function createProgressStore(key, storage) {
  const store = storage !== undefined ? storage : globalThis.localStorage ?? null;
  function load() {
    if (!store || typeof store.getItem !== "function") return {};
    try {
      const raw = JSON.parse(store.getItem(key) || "{}");
      return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    } catch {
      return {};
    }
  }
  function save(prog) {
    if (!store || typeof store.setItem !== "function") return false;
    try {
      store.setItem(key, JSON.stringify(prog));
      return true;
    } catch {
      return false;
    }
  }
  return { key, load, save };
}

/* --- web/practice-ui.js --- */
/**
 * Zero-framework, pure-DOM practice runtime UI controller for qbank-practice.
 * - Zero inline staging code: integrates optionally with `options.stage` / `globalThis.qbankStage`.
 * - Progressive compatibility:
 *     1) `qbank-search` mode (`.shirone-tool-qsearch` + `qbank:bank-change` / `qbank:results-rendered`)
 *     2) Article rich mode (`script.qbank-record` + `.qcard[data-qid]`)
 *     3) Legacy fallback mode (only `details[data-answer]` present)
 * - SPA lifecycle: `rescan()` and `destroy()`.
 * - Pure DOM APIs only (zero innerHTML).
 */


const MODE_LABELS = [
  { mode: "practice", label: "答题练习模式" },
  { mode: "hidden", label: "隐藏全部答案" },
  { mode: "collapsed", label: "收起全部答案" },
  { mode: "expanded", label: "展开全部答案" },
];

async function defaultCopyText(text) {
  if (globalThis.navigator?.clipboard && typeof globalThis.navigator.clipboard.writeText === "function") {
    try {
      await globalThis.navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through
    }
  }
  if (typeof document === "undefined") return false;
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  document.body?.appendChild(ta);
  ta.select?.();
  try {
    return typeof document.execCommand === "function" ? document.execCommand("copy") : false;
  } catch {
    return false;
  } finally {
    ta.remove?.();
  }
}

function defaultDownloadText(content, filename) {
  if (typeof Blob !== "function" || typeof URL?.createObjectURL !== "function") return false;
  const blob = new Blob([content], { type: "application/x-ndjson;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body?.appendChild(a);
  a.click?.();
  a.remove?.();
  globalThis.setTimeout?.(() => URL.revokeObjectURL(url), 1000);
  return true;
}

function sanitizeFilename(raw, fallback = "qbank-practice") {
  const s = String(raw || "")
    .trim()
    .replace(/[^\w.\-\u4e00-\u9fff]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || fallback;
}

function makeNoopApi(siteRoot) {
  return {
    active: false,
    siteRoot,
    getMode: () => "collapsed",
    setMode: () => {},
    getStats: () => ({ total: 0, done: 0, correct: 0, wrong: 0, left: 0 }),
    resetProgress: () => {},
    rescan: () => {},
    destroy: () => {},
    getHeaderElement: () => null,
    mountHeader: () => null,
  };
}

/**
 * Create a qbank-practice runtime instance.
 *
 * @param {{
 *   siteRoot?: string,
 *   headerMount?: Element | null,
 *   stage?: { stage: (records: object[], sourceLabel?: string) => any } | null,
 *   storage?: Storage | null,
 *   defaultMode?: "practice" | "hidden" | "collapsed" | "expanded",
 *   downloadPrefix?: string,
 *   copyFn?: (text: string) => Promise<boolean> | boolean,
 *   downloadFn?: (content: string, filename: string) => boolean,
 *   force?: boolean,
 *   instanceId?: string,
 * }} [options]
 */
function createQbankPractice(options = {}) {
  const doc = globalThis.document;
  const siteRoot = normalizeSiteRoot(
    options.siteRoot !== undefined ? options.siteRoot : doc?.body?.getAttribute?.("data-site-root") || "/",
  );

  if (!doc || (!options.force && !shouldAutoMountPractice(doc))) {
    return makeNoopApi(siteRoot);
  }

  const storage = options.storage !== undefined ? options.storage : globalThis.localStorage ?? null;
  const copyFn = typeof options.copyFn === "function" ? options.copyFn : defaultCopyText;
  const downloadFn = typeof options.downloadFn === "function" ? options.downloadFn : defaultDownloadText;
  const hasExplicitStage = options.stage !== undefined;
  const resolveStage = () => {
    const s = hasExplicitStage ? options.stage : globalThis.qbankStage;
    return s && typeof s.stage === "function" ? s : null;
  };

  let isQsearchPage = false;
  let isLegacyOnly = false;
  let activeIsCatalog = false;
  let activeBankName = "";
  let currentMode = options.defaultMode || "practice";
  let isBulkToggling = false;
  let toastTimer = 0;
  let progressStore = null;
  let progress = {};
  let orderedIds = [];
  const records = new Map();
  const cardCleanups = [];
  let destroyed = false;

  const menuId = `qbank-practice-menu-${options.instanceId || "main"}`;

  // --- Toast notification (pure DOM) ---
  const toastEl = doc.createElement("div");
  toastEl.className = "qbank-practice-toast";
  toastEl.setAttribute("role", "status");
  toastEl.setAttribute("aria-live", "polite");
  toastEl.hidden = true;
  doc.body?.appendChild?.(toastEl);

  function toast(msg, isError = false) {
    toastEl.classList.toggle("is-error", isError);
    toastEl.textContent = msg;
    toastEl.hidden = false;
    globalThis.clearTimeout?.(toastTimer);
    toastTimer =
      globalThis.setTimeout?.(() => {
        toastEl.hidden = true;
      }, isError ? 2800 : 2200) || 0;
  }

  function makeMenuButton(label, cls, attrs = {}) {
    const btn = doc.createElement("button");
    btn.type = "button";
    btn.className = cls;
    btn.textContent = label;
    for (const [k, v] of Object.entries(attrs)) btn.setAttribute(k, v);
    return btn;
  }

  // --- Build top-bar split button (`0/N 练习中 ▾`) ---
  const splitWrap = doc.createElement("div");
  splitWrap.className = "qbank-practice-split ans-split-wrap";
  splitWrap.hidden = true;

  const mainBtn = makeMenuButton("0/0 练习中", "ans-split-btn ans-split-main", {
    "data-state": "practice",
  });
  const caretBtn = makeMenuButton("▾", "ans-split-btn ans-split-caret", {
    "data-state": "practice",
    "aria-haspopup": "menu",
    "aria-expanded": "false",
    "aria-controls": menuId,
    "aria-label": "练习与答案菜单",
  });
  const menuEl = doc.createElement("div");
  menuEl.id = menuId;
  menuEl.className = "ans-split-menu";
  menuEl.setAttribute("role", "menu");
  menuEl.hidden = true;

  const statEl = doc.createElement("div");
  statEl.className = "ans-menu-stat";
  const divAfterStat = doc.createElement("div");
  divAfterStat.className = "split-divider";

  const modeButtons = new Map();
  for (const def of MODE_LABELS) {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "ans-menu-item";
    b.setAttribute("role", "menuitemradio");
    b.setAttribute("aria-checked", "false");
    b.setAttribute("data-ans-mode", def.mode);
    const labelSpan = doc.createElement("span");
    labelSpan.textContent = def.label;
    const checkSpan = doc.createElement("span");
    checkSpan.className = "ans-menu-check";
    checkSpan.setAttribute("aria-hidden", "true");
    checkSpan.textContent = "✓";
    b.append(labelSpan, checkSpan);
    modeButtons.set(def.mode, b);
  }

  const stageDivider = doc.createElement("div");
  stageDivider.className = "split-divider";
  const stageAllBtn = makeMenuButton("暂存本页所有题 JSONL (0 题)", "ans-menu-item", {
    role: "menuitem",
    "data-ans-act": "stage-all",
  });
  const stageWrongBtn = makeMenuButton("暂存错题 JSONL (0 题)", "ans-menu-item", {
    role: "menuitem",
    "data-ans-act": "stage-wrong",
  });

  const exportDivider = doc.createElement("div");
  exportDivider.className = "split-divider";
  const copyGroupLabel = doc.createElement("div");
  copyGroupLabel.className = "ans-menu-label";
  copyGroupLabel.setAttribute("role", "presentation");
  copyGroupLabel.textContent = "复制";
  const copyAllBtn = makeMenuButton("复制所有题 JSONL (0 题)", "ans-menu-item", {
    role: "menuitem",
    "data-ans-act": "copy-all",
  });
  const copyWrongBtn = makeMenuButton("复制错题 JSONL (0 题)", "ans-menu-item", {
    role: "menuitem",
    "data-ans-act": "copy-wrong",
  });
  const dlGroupLabel = doc.createElement("div");
  dlGroupLabel.className = "ans-menu-label";
  dlGroupLabel.setAttribute("role", "presentation");
  dlGroupLabel.textContent = "下载";
  const dlAllBtn = makeMenuButton("下载所有题 .jsonl (0 题)", "ans-menu-item", {
    role: "menuitem",
    "data-ans-act": "dl-all",
  });
  const dlWrongBtn = makeMenuButton("下载错题 .jsonl (0 题)", "ans-menu-item", {
    role: "menuitem",
    "data-ans-act": "dl-wrong",
  });
  const resetDivider = doc.createElement("div");
  resetDivider.className = "split-divider";
  const resetBtn = makeMenuButton("重置本页进度", "ans-menu-item", {
    role: "menuitem",
    "data-ans-act": "reset",
  });

  menuEl.append(
    statEl,
    divAfterStat,
    ...modeButtons.values(),
    stageDivider,
    stageAllBtn,
    stageWrongBtn,
    exportDivider,
    copyGroupLabel,
    copyAllBtn,
    copyWrongBtn,
    dlGroupLabel,
    dlAllBtn,
    dlWrongBtn,
    resetDivider,
    resetBtn,
  );
  splitWrap.append(mainBtn, caretBtn, menuEl);

  function closeMenu() {
    menuEl.hidden = true;
    caretBtn.setAttribute("aria-expanded", "false");
  }

  function currentDownloadPrefix() {
    if (options.downloadPrefix) return sanitizeFilename(options.downloadPrefix);
    return sanitizeFilename(activeBankName, "qbank-practice");
  }

  function updateHeader() {
    const hasStage = Boolean(resolveStage()) && !isLegacyOnly;
    const stats = computeStats(orderedIds, progress);
    const hasLegacyDetails = isLegacyOnly && doc.querySelectorAll?.("details[data-answer]").length > 0;
    const shouldShow = (isLegacyOnly && hasLegacyDetails) || (stats.total > 0 && !activeIsCatalog);
    splitWrap.hidden = !shouldShow;

    statEl.hidden = isLegacyOnly;
    divAfterStat.hidden = isLegacyOnly;
    const practiceBtn = modeButtons.get("practice");
    if (practiceBtn) practiceBtn.hidden = isLegacyOnly;

    stageDivider.hidden = !hasStage;
    stageAllBtn.hidden = !hasStage;
    stageWrongBtn.hidden = !hasStage;

    exportDivider.hidden = isLegacyOnly;
    copyGroupLabel.hidden = isLegacyOnly;
    copyAllBtn.hidden = isLegacyOnly;
    copyWrongBtn.hidden = isLegacyOnly;
    dlGroupLabel.hidden = isLegacyOnly;
    dlAllBtn.hidden = isLegacyOnly;
    dlWrongBtn.hidden = isLegacyOnly;
    resetDivider.hidden = isLegacyOnly;
    resetBtn.hidden = isLegacyOnly;

    if (isLegacyOnly) {
      const labelMap = {
        hidden: "答案：已隐藏",
        collapsed: "答案：已收起",
        expanded: "答案：已展开",
      };
      mainBtn.textContent = labelMap[currentMode] || "答案：已收起";
      mainBtn.title = "点击切换展开/收起答案";
    } else if (currentMode === "practice") {
      mainBtn.textContent = `${stats.done}/${stats.total} 练习中`;
      mainBtn.title = `已完成 ${stats.done}/${stats.total}（对 ${stats.correct} / 错 ${stats.wrong} / 未做 ${stats.left}）· 点击退出练习`;
    } else if (currentMode === "hidden") {
      mainBtn.textContent = `${stats.total}题 · 已隐藏`;
      mainBtn.title = "点击进入答题练习模式";
    } else if (currentMode === "collapsed") {
      mainBtn.textContent = `${stats.total}题 · 已收起`;
      mainBtn.title = "点击进入答题练习模式";
    } else {
      mainBtn.textContent = `${stats.total}题 · 已展开`;
      mainBtn.title = "点击进入答题练习模式";
    }

    mainBtn.setAttribute("data-state", currentMode);
    caretBtn.setAttribute("data-state", currentMode);
    statEl.textContent = `进度 ${stats.done}/${stats.total} · 对 ${stats.correct} · 错 ${stats.wrong} · 未完成 ${stats.left}`;
    stageAllBtn.textContent = `暂存本页所有题 JSONL (${stats.total} 题)`;
    stageWrongBtn.textContent = `暂存错题 JSONL (${stats.wrong} 题)`;
    copyAllBtn.textContent = `复制所有题 JSONL (${stats.total} 题)`;
    copyWrongBtn.textContent = `复制错题 JSONL (${stats.wrong} 题)`;
    dlAllBtn.textContent = `下载所有题 .jsonl (${stats.total} 题)`;
    dlWrongBtn.textContent = `下载错题 .jsonl (${stats.wrong} 题)`;

    for (const [m, b] of modeButtons.entries()) {
      b.setAttribute("aria-checked", String(m === currentMode));
    }
  }

  function renderArticleCardState(card) {
    const id = card.getAttribute("data-qid");
    const rec = records.get(id);
    if (!rec) return;
    const st = progress[id] || null;
    const badge = card.querySelector?.("[data-status-badge]");
    card.removeAttribute?.("data-result");
    if (badge) badge.hidden = true;

    const opts = Array.from(card.querySelectorAll?.(".qcard-opts li") || []);
    for (const li of opts) li.classList?.remove("is-selected", "is-correct", "is-wrong");

    if (currentMode === "practice" && st) {
      const picked = Array.isArray(st.picked) ? st.picked : [];
      if (Array.isArray(rec.answer)) {
        const correctSet = new Set(rec.answer);
        if (st.result) {
          opts.forEach((li, idx) => {
            if (correctSet.has(idx)) li.classList?.add("is-correct");
            else if (picked.includes(idx)) li.classList?.add("is-wrong");
          });
        } else {
          opts.forEach((li, idx) => {
            if (picked.includes(idx)) li.classList?.add("is-selected");
          });
        }
      }
      if (st.result) {
        card.setAttribute("data-result", st.result);
        if (badge) {
          badge.hidden = false;
          badge.className = st.result === "correct" ? "qchip qchip-ok" : "qchip qchip-err";
          badge.textContent = st.result === "correct" ? "✓ 已掌握" : "✗ 待复盘";
        }
      }
    }

    for (const b of card.querySelectorAll?.("[data-self-grade]") || []) {
      b.setAttribute("aria-pressed", String(st?.result === b.getAttribute("data-self-grade")));
    }
  }

  function renderQsearchCardState(card) {
    const id = card.getAttribute("data-qid");
    const rec = records.get(id);
    if (!rec || isCatalogLink(rec)) return;
    const st = progress[id] || null;
    const answered = Boolean(st?.result);
    const hideSpoiler = currentMode === "hidden" || (currentMode === "practice" && !answered);
    card.classList?.toggle("qp-hide-spoiler", hideSpoiler);

    const badge = card.querySelector?.("[data-status-badge]");
    card.removeAttribute?.("data-result");
    if (badge) badge.hidden = true;

    const opts = Array.from(card.querySelectorAll?.(".options > .option") || []);
    for (const li of opts) li.classList?.remove("qp-is-selected", "qp-is-correct", "qp-is-wrong");

    if (currentMode === "practice" && st) {
      const picked = Array.isArray(st.picked) ? st.picked : [];
      if (Array.isArray(rec.answer)) {
        const correctSet = new Set(rec.answer);
        if (st.result) {
          opts.forEach((li, idx) => {
            if (correctSet.has(idx)) li.classList?.add("qp-is-correct");
            else if (picked.includes(idx)) li.classList?.add("qp-is-wrong");
          });
        } else {
          opts.forEach((li, idx) => {
            if (picked.includes(idx)) li.classList?.add("qp-is-selected");
          });
        }
      }
      if (st.result) {
        card.setAttribute("data-result", st.result);
        if (badge) {
          badge.hidden = false;
          badge.className = st.result === "correct" ? "qchip qchip-ok" : "qchip qchip-err";
          badge.textContent = st.result === "correct" ? "✓ 已掌握" : "✗ 待复盘";
        }
      }
    }

    for (const b of card.querySelectorAll?.("[data-bool-pick]") || []) {
      const idx = Number(b.getAttribute("data-bool-pick"));
      b.classList?.remove("q-mini-btn-ok", "q-mini-btn-err");
      b.setAttribute("aria-pressed", "false");
      if (currentMode === "practice" && st?.result) {
        const isAns = Array.isArray(rec.answer) && rec.answer[0] === idx;
        const wasPicked = Array.isArray(st.picked) && st.picked[0] === idx;
        if (isAns) {
          b.classList?.add("q-mini-btn-ok");
          b.setAttribute("aria-pressed", "true");
        } else if (wasPicked) {
          b.classList?.add("q-mini-btn-err");
          b.setAttribute("aria-pressed", "true");
        }
      }
    }

    for (const b of card.querySelectorAll?.("[data-self-grade]") || []) {
      b.setAttribute("aria-pressed", String(st?.result === b.getAttribute("data-self-grade")));
    }

    const submitMulti = card.querySelector?.("[data-submit-multi]");
    if (submitMulti) submitMulti.hidden = answered;
    const redoBtn = card.querySelector?.("[data-redo]");
    if (redoBtn) redoBtn.hidden = !answered;
  }

  function enhanceQsearchCard(card) {
    if (card.dataset?.qpBound === "1") return;
    const id = card.getAttribute("data-qid");
    const rec = records.get(id);
    if (!rec || isCatalogLink(rec)) return;
    if (!card.dataset) card.dataset = {};
    card.dataset.qpBound = "1";

    const actions = card.querySelector?.(".card-actions");
    const meta = card.querySelector?.(".card-meta");
    if (meta && !card.querySelector?.("[data-status-badge]")) {
      const badge = doc.createElement("span");
      badge.className = "qchip";
      badge.setAttribute("data-status-badge", "");
      badge.hidden = true;
      meta.insertBefore?.(badge, actions || null);
    }

    const opts = Array.from(card.querySelectorAll?.(".options > .option") || []);
    opts.forEach((li, idx) => {
      li.addEventListener("click", () => {
        if (currentMode !== "practice") return;
        if (rec.type === "single") {
          const ok = isObjectiveCorrect(rec, [idx]);
          progress[id] = { picked: [idx], result: ok ? "correct" : "wrong" };
          progressStore?.save(progress);
          const det = card.querySelector?.('details[data-panel="answer"]');
          if (det) det.open = true;
          renderQsearchCardState(card);
          updateHeader();
        } else if (rec.type === "multi") {
          const prev = progress[id]?.result ? [] : [...(progress[id]?.picked || [])];
          const pos = prev.indexOf(idx);
          if (pos === -1) prev.push(idx);
          else prev.splice(pos, 1);
          prev.sort((a, b) => a - b);
          progress[id] = { picked: prev };
          progressStore?.save(progress);
          renderQsearchCardState(card);
        }
      });
    });

    const bar = doc.createElement("div");
    bar.className = "q-practice-bar";
    if (rec.type === "multi") {
      const btn = makeMenuButton("提交多选", "q-mini-btn q-mini-btn-primary", { "data-submit-multi": "" });
      btn.addEventListener("click", () => {
        const picked = [...(progress[id]?.picked || [])].sort((a, b) => a - b);
        if (picked.length === 0) {
          toast("请先选择至少一个选项", true);
          return;
        }
        const ok = isObjectiveCorrect(rec, picked);
        progress[id] = { picked, result: ok ? "correct" : "wrong" };
        progressStore?.save(progress);
        const det = card.querySelector?.('details[data-panel="answer"]');
        if (det) det.open = true;
        renderQsearchCardState(card);
        updateHeader();
      });
      bar.appendChild(btn);
    } else if (rec.type === "boolean") {
      ["正确", "错误"].forEach((label, idx) => {
        const b = makeMenuButton(label, "q-mini-btn", { "data-bool-pick": String(idx) });
        b.addEventListener("click", () => {
          if (currentMode !== "practice") return;
          const ok = isObjectiveCorrect(rec, [idx]);
          progress[id] = { picked: [idx], result: ok ? "correct" : "wrong" };
          progressStore?.save(progress);
          const det = card.querySelector?.('details[data-panel="answer"]');
          if (det) det.open = true;
          renderQsearchCardState(card);
          updateHeader();
        });
        bar.appendChild(b);
      });
    } else if (isSubjectiveRecord(rec)) {
      const okBtn = makeMenuButton("✓ 答对", "q-mini-btn q-mini-btn-ok", { "data-self-grade": "correct" });
      const errBtn = makeMenuButton("✗ 待复盘", "q-mini-btn q-mini-btn-err", { "data-self-grade": "wrong" });
      for (const b of [okBtn, errBtn]) {
        b.addEventListener("click", () => {
          progress[id] = { result: b.getAttribute("data-self-grade") };
          progressStore?.save(progress);
          const det = card.querySelector?.('details[data-panel="answer"]');
          if (det) det.open = true;
          renderQsearchCardState(card);
          updateHeader();
        });
      }
      bar.append(okBtn, errBtn);
    }

    if (rec.type === "single" || rec.type === "multi" || rec.type === "boolean") {
      const redoBtn = makeMenuButton("重新作答", "q-mini-btn", { "data-redo": "" });
      redoBtn.hidden = true;
      redoBtn.addEventListener("click", () => {
        delete progress[id];
        progressStore?.save(progress);
        const det = card.querySelector?.('details[data-panel="answer"]');
        if (det) det.open = false;
        renderQsearchCardState(card);
        updateHeader();
      });
      bar.appendChild(redoBtn);
    }

    if (bar.children.length > 0) {
      const firstDet = card.querySelector?.("details[data-panel]");
      card.insertBefore?.(bar, firstDet || null);
    }
  }

  function applyDetailsBulk(run) {
    if (isBulkToggling) return;
    isBulkToggling = true;
    const finish = () => {
      isBulkToggling = false;
    };
    try {
      run();
    } finally {
      if (typeof globalThis.requestAnimationFrame === "function") {
        globalThis.requestAnimationFrame(finish);
      } else {
        finish();
      }
    }
  }

  function applyMode(mode, persist = true) {
    const scope = isQsearchPage ? "qsearch" : "article";
    const next = normalizeMode(mode, scope, isLegacyOnly);
    currentMode = next;

    if (persist && storage && typeof storage.setItem === "function") {
      const mk = buildModeKey({ siteRoot, scope: isQsearchPage ? "qsearch" : "article" });
      try {
        storage.setItem(mk, next);
      } catch {
        // ignore quota
      }
    }

    const html = doc.documentElement;
    html?.classList?.toggle("answers-practice", next === "practice");
    html?.classList?.toggle("answers-hidden", next === "hidden");

    applyDetailsBulk(() => {
      if (isQsearchPage) {
        for (const card of doc.querySelectorAll?.(".shirone-tool-qsearch .card[data-qid]") || []) {
          const id = card.getAttribute("data-qid");
          const rec = records.get(id);
          if (!rec || isCatalogLink(rec)) continue;
          enhanceQsearchCard(card);
          const done = Boolean(progress[id]?.result);
          const ansDet = card.querySelector?.('details[data-panel="answer"]');
          if (ansDet) {
            ansDet.open = next === "expanded" || (next === "practice" && done);
          }
          if (next === "practice" && !done) {
            for (const d of card.querySelectorAll?.('details[data-panel="solution"], details[data-panel="review"]') || []) {
              d.open = false;
            }
          }
          renderQsearchCardState(card);
        }
      } else if (isLegacyOnly) {
        for (const det of doc.querySelectorAll?.("details[data-answer]") || []) {
          det.open = next === "expanded";
        }
      } else {
        for (const card of doc.querySelectorAll?.(".qcard") || []) {
          const det = card.querySelector?.("details[data-answer]");
          const id = card.getAttribute("data-qid");
          const done = Boolean(progress[id]?.result);
          if (det) det.open = next === "expanded" || (next === "practice" && done);
          renderArticleCardState(card);
        }
      }
    });
    updateHeader();
  }

  function clearArticleBindings() {
    while (cardCleanups.length > 0) {
      const fn = cardCleanups.pop();
      try {
        fn();
      } catch {
        // ignore
      }
    }
  }

  function bindArticleCards() {
    clearArticleBindings();
    for (const card of doc.querySelectorAll?.(".qcard") || []) {
      const id = card.getAttribute("data-qid");
      const rec = records.get(id);
      if (!rec) continue;

      const copyBtn = card.querySelector?.(".q-copy-btn");
      if (copyBtn) {
        const onCopy = async () => {
          const ok = await copyFn(JSON.stringify(stripIndexFields(rec)));
          toast(ok ? `已复制 ${id}（JSONL）` : "复制失败，请手动复制", !ok);
        };
        copyBtn.addEventListener("click", onCopy);
        cardCleanups.push(() => copyBtn.removeEventListener?.("click", onCopy));
      }

      const opts = Array.from(card.querySelectorAll?.(".qcard-opts li") || []);
      opts.forEach((li, idx) => {
        const onOpt = () => {
          if (currentMode !== "practice") return;
          if (rec.type === "single" || rec.type === "boolean") {
            const ok = isObjectiveCorrect(rec, [idx]);
            progress[id] = { picked: [idx], result: ok ? "correct" : "wrong" };
            progressStore?.save(progress);
            const det = card.querySelector?.("details[data-answer]");
            if (det) det.open = true;
            renderArticleCardState(card);
            updateHeader();
          } else if (rec.type === "multi") {
            const prev = progress[id]?.result ? [] : [...(progress[id]?.picked || [])];
            const pos = prev.indexOf(idx);
            if (pos === -1) prev.push(idx);
            else prev.splice(pos, 1);
            prev.sort((a, b) => a - b);
            progress[id] = { picked: prev };
            progressStore?.save(progress);
            renderArticleCardState(card);
          }
        };
        li.addEventListener("click", onOpt);
        cardCleanups.push(() => li.removeEventListener?.("click", onOpt));
      });

      const submitMulti = card.querySelector?.("[data-submit-multi]");
      if (submitMulti) {
        const onSubmit = () => {
          const picked = [...(progress[id]?.picked || [])].sort((a, b) => a - b);
          if (picked.length === 0) {
            toast("请先选择至少一个选项", true);
            return;
          }
          const ok = isObjectiveCorrect(rec, picked);
          progress[id] = { picked, result: ok ? "correct" : "wrong" };
          progressStore?.save(progress);
          const det = card.querySelector?.("details[data-answer]");
          if (det) det.open = true;
          renderArticleCardState(card);
          updateHeader();
        };
        submitMulti.addEventListener("click", onSubmit);
        cardCleanups.push(() => submitMulti.removeEventListener?.("click", onSubmit));
      }

      for (const btn of card.querySelectorAll?.("[data-self-grade]") || []) {
        const onGrade = () => {
          progress[id] = { result: btn.getAttribute("data-self-grade") };
          progressStore?.save(progress);
          const det = card.querySelector?.("details[data-answer]");
          if (det) det.open = true;
          renderArticleCardState(card);
          updateHeader();
        };
        btn.addEventListener("click", onGrade);
        cardCleanups.push(() => btn.removeEventListener?.("click", onGrade));
      }
    }
  }

  function loadSavedMode(scope) {
    const fallback = normalizeMode(options.defaultMode, scope, isLegacyOnly);
    if (!storage || typeof storage.getItem !== "function") return fallback;
    try {
      const v = storage.getItem(buildModeKey({ siteRoot, scope }));
      if (VALID_MODES.includes(v)) return normalizeMode(v, scope, isLegacyOnly);
    } catch {
      // ignore
    }
    return fallback;
  }

  function rescan() {
    if (destroyed) return;
    clearArticleBindings();
    records.clear();
    orderedIds = [];
    activeIsCatalog = false;
    isQsearchPage = Boolean(doc.querySelector?.(".shirone-tool-qsearch"));
    activeBankName = (doc.title || "").split("·")[0].trim() || globalThis.location?.pathname || "本页";

    if (isQsearchPage) {
      isLegacyOnly = false;
      currentMode = loadSavedMode("qsearch");
      applyMode(currentMode, false);
      return;
    }

    for (const s of doc.querySelectorAll?.("script.qbank-record") || []) {
      try {
        const rec = JSON.parse(s.textContent || "{}");
        if (rec && rec.id && !isCatalogLink(rec)) {
          records.set(rec.id, stripIndexFields(rec));
          orderedIds.push(rec.id);
        }
      } catch {
        // skip malformed record script
      }
    }

    if (orderedIds.length === 0) {
      isLegacyOnly = (doc.querySelectorAll?.("details[data-answer]").length || 0) > 0;
      progressStore = null;
      progress = {};
      currentMode = loadSavedMode("article");
      applyMode(currentMode, false);
      return;
    }

    isLegacyOnly = false;
    const pk = buildProgressKey({
      siteRoot,
      scope: "article",
      pathKey: globalThis.location?.pathname || "/",
      bankName: activeBankName,
      orderedIds,
    });
    progressStore = createProgressStore(pk, storage);
    progress = progressStore.load();
    currentMode = loadSavedMode("article");
    bindArticleCards();
    applyMode(currentMode, false);
  }

  // --- Wire top-bar split button & global listeners ---
  const onMainClick = () => {
    if (isLegacyOnly) {
      applyMode(currentMode === "expanded" ? "collapsed" : "expanded");
    } else {
      applyMode(currentMode === "practice" ? "collapsed" : "practice");
    }
  };
  const onCaretClick = (e) => {
    e.stopPropagation?.();
    const open = menuEl.hidden;
    if (open) updateHeader();
    menuEl.hidden = !open;
    caretBtn.setAttribute("aria-expanded", String(open));
  };
  const onMenuClick = async (e) => {
    const modeBtn = e.target?.closest?.("[data-ans-mode]");
    if (modeBtn) {
      applyMode(modeBtn.getAttribute("data-ans-mode"));
      closeMenu();
      return;
    }
    const actBtn = e.target?.closest?.("[data-ans-act]");
    const act = actBtn?.getAttribute("data-ans-act");
    if (!act) return;

    const total = orderedIds.length;
    const wrongIds = orderedIds.filter((id) => progress[id]?.result === "wrong");
    const prefix = currentDownloadPrefix();
    const stageApi = resolveStage();

    if (act === "stage-all") {
      if (!stageApi) {
        toast("未挂载 qbank-stage 暂存区", true);
      } else {
        try {
          stageApi.stage(orderedIds.map((id) => records.get(id)), activeBankName);
        } catch (err) {
          toast(`暂存失败：${err instanceof Error ? err.message : String(err)}`, true);
        }
      }
    } else if (act === "stage-wrong") {
      if (!stageApi) {
        toast("未挂载 qbank-stage 暂存区", true);
      } else if (wrongIds.length === 0) {
        toast("当前暂无错题可暂存");
      } else {
        try {
          stageApi.stage(wrongIds.map((id) => records.get(id)), `错题 · ${activeBankName}`);
        } catch (err) {
          toast(`暂存失败：${err instanceof Error ? err.message : String(err)}`, true);
        }
      }
    } else if (act === "copy-all") {
      const ok = await copyFn(buildJsonl(orderedIds, records));
      toast(ok ? `已复制所有题 ${total} 题（JSONL）` : "复制失败，请手动复制", !ok);
    } else if (act === "copy-wrong") {
      if (wrongIds.length === 0) {
        toast("当前暂无错题可复制");
      } else {
        const ok = await copyFn(buildJsonl(wrongIds, records));
        toast(ok ? `已复制 ${wrongIds.length} 道错题（JSONL）` : "复制失败，请手动复制", !ok);
      }
    } else if (act === "dl-all") {
      const fname = `${prefix}-all.jsonl`;
      const ok = downloadFn(`${buildJsonl(orderedIds, records)}\n`, fname);
      toast(ok ? `已下载所有题 ${total} 题（${fname}）` : "下载失败", !ok);
    } else if (act === "dl-wrong") {
      if (wrongIds.length === 0) {
        toast("当前暂无错题可下载");
      } else {
        const fname = `${prefix}-wrong.jsonl`;
        const ok = downloadFn(`${buildJsonl(wrongIds, records)}\n`, fname);
        toast(ok ? `已下载 ${wrongIds.length} 道错题（${fname}）` : "下载失败", !ok);
      }
    } else if (act === "reset") {
      progress = {};
      progressStore?.save(progress);
      applyMode(currentMode, false);
      toast(`已重置本页练习进度（0/${total}）`);
    }
    closeMenu();
  };

  const onDocClick = (e) => {
    if (!menuEl.hidden && !menuEl.contains?.(e.target) && e.target !== caretBtn) {
      closeMenu();
    }
  };
  const onDocKeydown = (e) => {
    if (e.key === "Escape" && !menuEl.hidden) {
      e.preventDefault?.();
      closeMenu();
      caretBtn.focus?.();
    }
  };
  const onBankChange = (e) => {
    if (!isQsearchPage) return;
    const detail = e?.detail;
    if (!detail || !Array.isArray(detail.items)) return;
    activeBankName = detail.bankName || "题库";
    activeIsCatalog = Boolean(detail.isCatalog) || (detail.items.length > 0 && detail.items.every(isCatalogLink));
    records.clear();
    orderedIds = [];
    for (const item of detail.items) {
      if (!item || !item.id || isCatalogLink(item)) continue;
      records.set(item.id, stripIndexFields(item));
      orderedIds.push(item.id);
    }
    const pk = buildProgressKey({
      siteRoot,
      scope: "qsearch",
      bankName: activeBankName,
      orderedIds,
    });
    progressStore = createProgressStore(pk, storage);
    progress = progressStore.load();
    applyMode(currentMode, false);
  };
  const onResultsRendered = () => {
    if (isQsearchPage) applyMode(currentMode, false);
  };

  mainBtn.addEventListener("click", onMainClick);
  caretBtn.addEventListener("click", onCaretClick);
  menuEl.addEventListener("click", onMenuClick);
  doc.addEventListener?.("click", onDocClick);
  doc.addEventListener?.("keydown", onDocKeydown);
  doc.addEventListener?.("qbank:bank-change", onBankChange);
  doc.addEventListener?.("qbank:results-rendered", onResultsRendered);

  function mountHeader(el) {
    if (el && typeof el.appendChild === "function") {
      el.appendChild(splitWrap);
      return splitWrap;
    }
    return null;
  }

  if (options.headerMount) {
    mountHeader(options.headerMount);
  }

  rescan();

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    clearArticleBindings();
    globalThis.clearTimeout?.(toastTimer);
    doc.removeEventListener?.("click", onDocClick);
    doc.removeEventListener?.("keydown", onDocKeydown);
    doc.removeEventListener?.("qbank:bank-change", onBankChange);
    doc.removeEventListener?.("qbank:results-rendered", onResultsRendered);
    doc.documentElement?.classList?.remove("answers-practice", "answers-hidden");
    splitWrap.remove?.();
    toastEl.remove?.();
  }

  return {
    active: true,
    siteRoot,
    getMode: () => currentMode,
    setMode: (mode) => applyMode(mode, true),
    getStats: () => computeStats(orderedIds, progress),
    resetProgress: () => {
      progress = {};
      progressStore?.save(progress);
      applyMode(currentMode, false);
    },
    rescan,
    destroy,
    getHeaderElement: () => splitWrap,
    mountHeader,
  };
}

const api = { createQbankPractice, shouldAutoMountPractice, getPracticeDirective, isToolShell, normalizeMode, isObjectiveCorrect, sameIndexSet, isCatalogLink, stripIndexFields, fnv1aHash, computeStats, buildJsonl, buildProgressKey, buildModeKey, normalizeSiteRoot };
globalThis.QbankPractice = api;
const cur = typeof document !== "undefined" ? document.currentScript : null;
const body = typeof document !== "undefined" ? document.body : null;
const autoEl = cur && cur.hasAttribute("data-qbank-practice-auto") ? cur : (body && body.hasAttribute("data-qbank-practice-auto") ? body : null);
if (autoEl && !globalThis.qbankPractice) {
  const force = autoEl.hasAttribute("data-force");
  if (force || shouldAutoMountPractice(document)) {
    const mountSel = autoEl.getAttribute("data-header-mount") || ".top-bar-right";
    globalThis.qbankPractice = createQbankPractice({
      siteRoot: autoEl.getAttribute("data-site-root") || (body && body.getAttribute("data-site-root")) || "/",
      downloadPrefix: autoEl.getAttribute("data-download-prefix") || "",
      headerMount: mountSel ? document.querySelector(mountSel) : null,
      force,
    });
  }
}
})();
