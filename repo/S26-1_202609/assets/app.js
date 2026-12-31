// Shirone M3E Reader Interactive Script (framework-agnostic, MIT)
// Built-in default locale is en-US; other locales pass cfg.messages / cfg.localeJson (with missing-key warnings).
(function () {
  const DEFAULT_LOCALE = "en-US";
  const PRIMARY_DEFAULTS = { en: "en-US", zh: "zh-CN" };
  const BCP47_TAG_RE = /^([a-z]{2,3})(?:-([a-z]{4}))?(?:-([a-z]{2}|\d{3}))?(?:-[a-z0-9]{2,8})*$/i;
  const PLURAL_KEY_RE = /^(.+)\.(zero|one|two|few|many|other)$/;
  const WS_RE = /\s/;

  const READER_BASE_EN_US = {
    expandAll: "Expand all",
    collapseAll: "Collapse all",
    copied: "Copied",
    copyFailed: "Copy failed",
    moduleContent: "content",
    moduleShell: "shell",
    moduleJs: "script",
    listSep: ", ",
    detailOpen: " (",
    detailClose: ")",
    staleMessage: "Viewing a cached page{detail}; click refresh to update",
    showAnswers: "Show answers",
    hideAnswers: "Hide answers",
    answerCount: "{n} items",
    "answerCount.one": "{n} item",
    "answerCount.other": "{n} items",
    answerMenuLabel: "Answer display options",
    answerHidden: "Hide all answers",
    answerCollapsed: "Collapse all answers",
    answerExpanded: "Expand all answers",
    hueLabel: "Hue",
  };

  function normalizeLocaleTag(lang, fallback = DEFAULT_LOCALE) {
    const cleaned = String(lang || "")
      .trim()
      .replace(/[.@].*$/, "")
      .replace(/_/g, "-");
    if (!cleaned) return fallback;
    const lower = cleaned.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(PRIMARY_DEFAULTS, lower)) return PRIMARY_DEFAULTS[lower];
    const m = BCP47_TAG_RE.exec(cleaned);
    if (m) {
      const base = m[1].toLowerCase();
      const script = m[2] ? `${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()}` : "";
      const region = m[3] ? m[3].toUpperCase() : "";
      if (!script && !region && Object.prototype.hasOwnProperty.call(PRIMARY_DEFAULTS, base)) {
        return PRIMARY_DEFAULTS[base];
      }
      return [base, script, region].filter(Boolean).join("-");
    }
    const primary = lower.split("-", 1)[0];
    if (Object.prototype.hasOwnProperty.call(PRIMARY_DEFAULTS, primary)) return PRIMARY_DEFAULTS[primary];
    return fallback;
  }

  function getPluralCategories(lang) {
    const norm = normalizeLocaleTag(lang, DEFAULT_LOCALE);
    try {
      return new Set(new Intl.PluralRules(norm).resolvedOptions().pluralCategories);
    } catch (_e) {
      return new Set(new Intl.PluralRules(DEFAULT_LOCALE).resolvedOptions().pluralCategories);
    }
  }

  function findJsonValueEnd(src, start) {
    const ch = src[start];
    if (ch === '"') {
      let j = start + 1;
      while (j < src.length) {
        if (src[j] === "\\") j += 2;
        else if (src[j] === '"') return j + 1;
        else j += 1;
      }
      return src.length;
    }
    if (ch === "{" || ch === "[") {
      let depth = 1;
      let j = start + 1;
      while (j < src.length && depth > 0) {
        const c = src[j];
        if (c === '"') {
          j = findJsonValueEnd(src, j);
          continue;
        }
        if (c === "{" || c === "[") depth += 1;
        else if (c === "}" || c === "]") depth -= 1;
        j += 1;
      }
      return j;
    }
    let j = start;
    while (j < src.length && src[j] !== "," && src[j] !== "}" && !WS_RE.test(src[j])) j += 1;
    return j;
  }

  function scanTopLevelJsonEntries(text) {
    const src = String(text ?? "").replace(/^\uFEFF/, "");
    const len = src.length;
    const skipWs = (idx) => {
      while (idx < len && WS_RE.test(src[idx])) idx += 1;
      return idx;
    };
    let i = skipWs(0);
    if (i >= len || src[i] !== "{") return null;
    i = skipWs(i + 1);
    const entries = [];
    while (i < len && src[i] !== "}") {
      if (src[i] !== '"') break;
      const keyEnd = findJsonValueEnd(src, i);
      if (keyEnd <= i || src[keyEnd - 1] !== '"') break;
      let rawKey;
      try {
        rawKey = JSON.parse(src.slice(i, keyEnd));
      } catch (_e) {
        break;
      }
      i = skipWs(keyEnd);
      if (src[i] !== ":") break;
      i = skipWs(i + 1);
      const valEnd = findJsonValueEnd(src, i);
      let value;
      try {
        value = JSON.parse(src.slice(i, valEnd));
      } catch (_e) {
        break;
      }
      entries.push([rawKey, value]);
      i = skipWs(valEnd);
      if (src[i] === ",") {
        i = skipWs(i + 1);
        continue;
      }
      break;
    }
    return entries;
  }

  function parseLocaleJson(text, sourceLabel = "locale.json") {
    const cleaned = String(text ?? "").replace(/^\uFEFF/, "");
    let obj;
    try {
      obj = JSON.parse(cleaned);
    } catch (err) {
      throw new SyntaxError(`[i18n:${sourceLabel}] invalid JSON (${err.message})`);
    }
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      throw new TypeError(`[i18n:${sourceLabel}] expected flat JSON object {"key":"text"}`);
    }
    const entries = scanTopLevelJsonEntries(cleaned) ?? Object.entries(obj);
    const out = Object.create(null);
    for (const [rawKey, value] of entries) {
      const key = rawKey.trim();
      if (!key) {
        throw new TypeError(`[i18n:${sourceLabel}] empty key is not allowed`);
      }
      if (typeof value !== "string") {
        throw new TypeError(`[i18n:${sourceLabel}] expected string value for key "${key}"`);
      }
      if (Object.prototype.hasOwnProperty.call(out, key)) {
        console.warn(`[i18n:${sourceLabel}] duplicate key "${key}" (last value wins)`);
      }
      out[key] = value;
    }
    return out;
  }

  function resolveReaderLang(cfg) {
    return normalizeLocaleTag(cfg.lang || document.documentElement?.lang || DEFAULT_LOCALE);
  }

  function resolveReaderMessages(lang, cfg) {
    const pack = Object.create(null);
    let hasPack = false;
    if (typeof cfg.localeJson === "string" && cfg.localeJson.trim()) {
      Object.assign(pack, parseLocaleJson(cfg.localeJson, lang));
      hasPack = true;
    }
    if (cfg.messages && typeof cfg.messages === "object") {
      for (const [k, v] of Object.entries(cfg.messages)) {
        if (typeof v === "string") pack[k] = v;
      }
      if (Object.keys(cfg.messages).length > 0 && lang !== DEFAULT_LOCALE) hasPack = true;
    }
    if (hasPack) {
      const pluralCats = getPluralCategories(lang);
      const baseKeys = Object.keys(READER_BASE_EN_US);
      const baseSet = new Set(baseKeys);
      const basePluralStems = new Set();
      for (const key of baseKeys) {
        const plural = PLURAL_KEY_RE.exec(key);
        if (plural) basePluralStems.add(plural[1]);
      }
      for (const key of baseKeys) {
        const plural = PLURAL_KEY_RE.exec(key);
        if (plural && !pluralCats.has(plural[2])) continue;
        if (!Object.prototype.hasOwnProperty.call(pack, key) || typeof pack[key] !== "string") {
          console.warn(`[i18n:shirone-reader:${lang}] missing key "${key}" (falling back to ${DEFAULT_LOCALE})`);
        }
      }
      for (const key of Object.keys(pack)) {
        if (key.startsWith("shell.")) continue;
        const plural = PLURAL_KEY_RE.exec(key);
        if (plural && basePluralStems.has(plural[1])) {
          if (pluralCats.has(plural[2])) continue;
          console.warn(`[i18n:shirone-reader:${lang}] unknown key "${key}"`);
          continue;
        }
        if (!baseSet.has(key)) {
          console.warn(`[i18n:shirone-reader:${lang}] unknown key "${key}"`);
        }
      }
    }
    return {
      msg: Object.assign({}, READER_BASE_EN_US, pack),
      pack,
    };
  }

  function selectPluralCategory(lang, num) {
    try {
      return new Intl.PluralRules(lang).select(num);
    } catch (_e) {
      return new Intl.PluralRules(DEFAULT_LOCALE).select(num);
    }
  }

  function lookupReaderTemplate(dict, lang, key, hasNum, num) {
    if (!dict || typeof dict !== "object") return null;
    if (hasNum) {
      const cat = selectPluralCategory(lang, num);
      const pluralKey = `${key}.${cat}`;
      if (Object.prototype.hasOwnProperty.call(dict, pluralKey) && typeof dict[pluralKey] === "string") {
        return dict[pluralKey];
      }
      if (Object.prototype.hasOwnProperty.call(dict, `${key}.other`) && typeof dict[`${key}.other`] === "string") {
        return dict[`${key}.other`];
      }
    }
    if (Object.prototype.hasOwnProperty.call(dict, key) && typeof dict[key] === "string") {
      return dict[key];
    }
    return null;
  }

  function formatReaderMessage(messages, lang, key, vars, fallbackMessages) {
    const hasCount = vars && typeof vars === "object" && typeof vars.count === "number" && Number.isFinite(vars.count);
    const hasN = vars && typeof vars === "object" && typeof vars.n === "number" && Number.isFinite(vars.n);
    const hasNum = hasCount || hasN;
    const num = hasCount ? vars.count : vars?.n;

    let template = lookupReaderTemplate(messages, lang, key, hasNum, num);
    if (template === null && fallbackMessages && typeof fallbackMessages === "object") {
      template = lookupReaderTemplate(fallbackMessages, DEFAULT_LOCALE, key, hasNum, num);
    }
    if (template === null) {
      template = key;
    }
    if (!vars || typeof vars !== "object") return template;
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) => (
      Object.prototype.hasOwnProperty.call(vars, name) && vars[name] !== undefined && vars[name] !== null
        ? String(vars[name])
        : match
    ));
  }

  function compileToolPattern(raw) {
    if (raw instanceof RegExp) return raw;
    if (typeof raw === "string" && raw) return new RegExp(raw, "i");
    return null;
  }

  function isStaleEnabled(sc) {
    if (sc.enabled === false) return false;
    return document.documentElement?.getAttribute?.("data-stale-check") !== "off";
  }

  function readStaleConfig(cfg) {
    const sc = (cfg.staleCheck && typeof cfg.staleCheck === "object") ? cfg.staleCheck : {};
    return {
      pageVerMeta: String(sc.pageVerMeta || "page-ver"),
      machineHashMeta: String(sc.machineHashMeta || "machine-hash"),
      jsVerSelector: String(sc.jsVerSelector || 'script[src*="assets/app.js?v="]'),
      missingMetaIsStale: sc.missingMetaIsStale !== false,
      enabled: isStaleEnabled(sc),
      toolRe: compileToolPattern(sc.toolPathPattern),
    };
  }

  function readReaderConfig() {
    const raw = window.SHIRONE_READER_CONFIG;
    const cfg = (raw && typeof raw === "object") ? raw : {};
    const lang = resolveReaderLang(cfg);
    const resolvedMsg = resolveReaderMessages(lang, cfg);
    return {
      lang,
      storagePrefix: String(cfg.storagePrefix || "shirone"),
      fonts: Array.isArray(cfg.fonts) ? cfg.fonts : [],
      externalFonts: Array.isArray(cfg.externalFonts) ? cfg.externalFonts : [],
      msg: resolvedMsg.msg,
      pack: resolvedMsg.pack,
      stale: readStaleConfig(cfg),
    };
  }

  const READER_RUNTIME = readReaderConfig();
  const READER_LANG = READER_RUNTIME.lang;
  const READER_MSG = READER_RUNTIME.msg;
  const READER_PACK = READER_RUNTIME.pack;
  const t = (key, vars) => (READER_LANG === DEFAULT_LOCALE
    ? formatReaderMessage(READER_MSG, READER_LANG, key, vars)
    : formatReaderMessage(READER_PACK, READER_LANG, key, vars, READER_BASE_EN_US));
  const STORAGE_PREFIX = READER_RUNTIME.storagePrefix;
  const PAGE_VER_META = READER_RUNTIME.stale.pageVerMeta;
  const MACHINE_HASH_META = READER_RUNTIME.stale.machineHashMeta;
  const JS_VER_SELECTOR = READER_RUNTIME.stale.jsVerSelector;
  const MISSING_META_IS_STALE = READER_RUNTIME.stale.missingMetaIsStale;
  const STALE_ENABLED = READER_RUNTIME.stale.enabled;
  const CUSTOM_TOOL_RE = READER_RUNTIME.stale.toolRe;

  function detectShellMode() {
    const explicit = document.body?.getAttribute?.("data-shell-mode");
    if (explicit === "tool" || explicit === "article") return explicit;
    if (document.body?.getAttribute?.("data-slash-owner") === "tool") return "tool";
    const p = location.pathname || "";
    if (/(?:^|\/)tool(?:\/|$)/.test(p)) return "tool";
    if (CUSTOM_TOOL_RE && CUSTOM_TOOL_RE.test(p)) return "tool";
    return "article";
  }

  const SHELL_MODE = detectShellMode();
  const IS_ARTICLE = SHELL_MODE === "article";
  const IS_FULLSCREEN_TOOL = SHELL_MODE === "tool" && document.body?.getAttribute?.("data-tool-layout") === "fullscreen";
  const HAS_SHELL_DRAWER = !IS_FULLSCREEN_TOOL;

  const SHARED_PREF_KEYS = new Set(["theme", "theme-hue", "font-size"]);

  function sharedPrefKey(base) {
    return `${STORAGE_PREFIX}:${base}`;
  }

  function scopedPrefKey(base) {
    return `${STORAGE_PREFIX}:${SHELL_MODE}:${base}`;
  }

  function prefKey(base) {
    return SHARED_PREF_KEYS.has(base) ? sharedPrefKey(base) : scopedPrefKey(base);
  }

  function readPref(base, legacyKey) {
    try {
      if (SHARED_PREF_KEYS.has(base)) {
        const shared = localStorage.getItem(sharedPrefKey(base));
        if (shared !== null) return shared;
        const scopedLegacy = localStorage.getItem(scopedPrefKey(base));
        if (scopedLegacy !== null) return scopedLegacy;
      } else {
        const scoped = localStorage.getItem(scopedPrefKey(base));
        if (scoped !== null) return scoped;
      }
      if (legacyKey) return localStorage.getItem(legacyKey);
    } catch (_e) { /* privacy mode */ }
    return null;
  }

  function writePref(base, value) {
    try {
      localStorage.setItem(prefKey(base), String(value));
    } catch (_e) { /* privacy mode */ }
  }

  function removePref(base, legacyKey) {
    try {
      localStorage.removeItem(prefKey(base));
      if (SHARED_PREF_KEYS.has(base)) localStorage.removeItem(scopedPrefKey(base));
      if (legacyKey) localStorage.removeItem(legacyKey);
    } catch (_e) { /* privacy mode */ }
  }

  const THEME_MODES = {
    light: "light",
    gray: "light",
    green: "light",
    cream: "light",
    dark: "dark",
  };
  const READING_WIDTH_SET = new Set(["default", "wide", "full"]);

  function resolveInitialTheme() {
    const saved = readPref("theme", "theme");
    if (saved && THEME_MODES[saved]) return saved;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyThemeAttrs(theme) {
    const next = THEME_MODES[theme] ? theme : "light";
    const mode = THEME_MODES[next];
    document.documentElement.setAttribute("data-theme", next);
    document.documentElement.setAttribute("data-mode", mode);
    return { theme: next, mode };
  }

  applyThemeAttrs(resolveInitialTheme());

  function syncThemeButtons() {
    const activeTheme = document.documentElement.getAttribute("data-theme") || "light";
    const activeMode = document.documentElement.getAttribute("data-mode") || THEME_MODES[activeTheme] || "light";
    document.querySelectorAll("[data-theme-set]").forEach((btn) => {
      const target = btn.getAttribute("data-theme-set");
      const isModeBtn = Boolean(btn.classList?.contains?.("palette-mode-btn"));
      const on = isModeBtn ? target === activeMode : target === activeTheme;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll("[data-paper-set]").forEach((btn) => {
      const on = btn.getAttribute("data-paper-set") === activeTheme;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function setTheme(next) {
    if (!THEME_MODES[next]) return;
    applyThemeAttrs(next);
    writePref("theme", next);
    syncThemeButtons();
    if (IS_ARTICLE && typeof updateAllImageContrast === "function") updateAllImageContrast();
  }

  syncThemeButtons();
  document.querySelectorAll("[data-theme-set]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      setTheme(btn.getAttribute("data-theme-set"));
    });
  });
  document.querySelectorAll("[data-paper-set]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      setTheme(btn.getAttribute("data-paper-set"));
    });
  });

  function syncLayoutPrefButtons() {
    const width = document.documentElement.getAttribute("data-reading-width") || "default";
    document.querySelectorAll("[data-reading-width-set]").forEach((btn) => {
      const on = btn.getAttribute("data-reading-width-set") === width;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll("[data-toggle-pref]").forEach((btn) => {
      const key = btn.getAttribute("data-toggle-pref");
      const on = document.documentElement.getAttribute(`data-${key}`) === "1";
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function setReadingWidth(next, save = true) {
    if (!IS_ARTICLE) return;
    const width = READING_WIDTH_SET.has(next) ? next : "default";
    document.documentElement.setAttribute("data-reading-width", width);
    if (save) writePref("reading-width", width);
    syncLayoutPrefButtons();
  }

  function setBooleanLayoutPref(base, enabled, save = true) {
    if (!IS_ARTICLE) return;
    const on = Boolean(enabled);
    const attr = `data-${base}`;
    if (on) document.documentElement.setAttribute(attr, "1");
    else document.documentElement.removeAttribute(attr);
    if (base === "hide-sidebar") document.body?.classList?.toggle?.("sidebar-collapsed", on);
    if (save) writePref(base, on ? "1" : "0");
    syncLayoutPrefButtons();
  }

  function initArticlePrefs() {
    if (!IS_ARTICLE) {
      document.documentElement.setAttribute("prefs-ready", "");
      return;
    }
    const savedWidth = readPref("reading-width");
    if (savedWidth && READING_WIDTH_SET.has(savedWidth)) {
      document.documentElement.setAttribute("data-reading-width", savedWidth);
    }
    const savedHideSidebar = readPref("hide-sidebar");
    if (savedHideSidebar === "1") {
      document.documentElement.setAttribute("data-hide-sidebar", "1");
      document.body?.classList?.add?.("sidebar-collapsed");
    }
    const savedHideToc = readPref("hide-toc");
    if (savedHideToc === "1") {
      document.documentElement.setAttribute("data-hide-toc", "1");
    }
    document.documentElement.setAttribute("prefs-ready", "");
    syncLayoutPrefButtons();
    document.querySelectorAll("[data-reading-width-set]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        setReadingWidth(btn.getAttribute("data-reading-width-set"), true);
      });
    });
    document.querySelectorAll("[data-toggle-pref]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const key = btn.getAttribute("data-toggle-pref");
        if (key !== "hide-sidebar" && key !== "hide-toc") return;
        const next = document.documentElement.getAttribute(`data-${key}`) !== "1";
        setBooleanLayoutPref(key, next, true);
      });
    });
  }
  initArticlePrefs();

  window.__readerPrefs = {
    mode: SHELL_MODE,
    key: prefKey,
    get: (base, legacyKey) => readPref(base, legacyKey),
    set: (base, value) => writePref(base, value),
    setTheme,
    setReadingWidth,
    setHideSidebar: (on) => setBooleanLayoutPref("hide-sidebar", on, true),
    setHideToc: (on) => setBooleanLayoutPref("hide-toc", on, true),
  };

  const drawerToggleBtn = HAS_SHELL_DRAWER ? document.getElementById("drawer-toggle") : null;
  const drawer = HAS_SHELL_DRAWER ? document.getElementById("m3-drawer") : null;
  const backdrop = HAS_SHELL_DRAWER ? document.getElementById("drawer-backdrop") : null;

  function toggleDrawer() {
    if (!HAS_SHELL_DRAWER) return;
    if (window.innerWidth > 860) {
      const collapsed = document.body.classList.toggle("sidebar-collapsed");
      if (IS_ARTICLE) setBooleanLayoutPref("hide-sidebar", collapsed, true);
      return;
    }
    if (!drawer) return;
    const isOpen = drawer.classList.contains("open");
    drawer.classList.toggle("open", !isOpen);
    if (backdrop) backdrop.classList.toggle("open", !isOpen);
  }

  if (drawerToggleBtn) drawerToggleBtn.addEventListener("click", toggleDrawer);
  if (backdrop) backdrop.addEventListener("click", toggleDrawer);

  // Desktop Brand Collapse Button
  const drawerCollapseBtn = HAS_SHELL_DRAWER ? document.getElementById("drawer-collapse-btn") : null;
  if (drawerCollapseBtn) {
    drawerCollapseBtn.addEventListener("click", () => {
      const collapsed = document.body.classList.toggle("sidebar-collapsed");
      if (IS_ARTICLE) setBooleanLayoutPref("hide-sidebar", collapsed, true);
    });
  }

  // Keyboard shortcut: "[" to toggle sidebar (disabled on fullscreen tools)
  if (HAS_SHELL_DRAWER) {
    window.addEventListener("keydown", (e) => {
      if (e.key === "[" && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        toggleDrawer();
      }
    });
  }

  function initSidebarResizer() {
    if (!HAS_SHELL_DRAWER) return;
    const resizer = document.getElementById("sidebar-resizer");
    const DEFAULT_SIDEBAR_WIDTH = 320;
    const MIN_SIDEBAR_WIDTH = 240;
    const MAX_SIDEBAR_WIDTH = 580;

    const savedWidth = readPref("sidebar-width", "shirone-sidebar-width");
    if (savedWidth && window.innerWidth > 860) {
      const num = parseInt(savedWidth, 10);
      if (!isNaN(num) && num >= MIN_SIDEBAR_WIDTH && num <= MAX_SIDEBAR_WIDTH) {
        document.documentElement.style.setProperty("--sidebar-width", num + "px");
      }
    }
    if (!resizer) return;
    let isResizing = false;
    let startX = 0;
    let startWidth = 0;

    resizer.addEventListener("mousedown", (e) => {
      if (window.innerWidth <= 860) return;
      isResizing = true;
      startX = e.clientX;
      startWidth = drawer ? drawer.getBoundingClientRect().width : DEFAULT_SIDEBAR_WIDTH;
      resizer.classList.add("resizing");
      document.body.classList.add("sidebar-resizing");
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
      e.preventDefault();
    });

    window.addEventListener("mousemove", (e) => {
      if (!isResizing) return;
      const newWidth = Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, Math.round(startWidth + e.clientX - startX)));
      document.documentElement.style.setProperty("--sidebar-width", newWidth + "px");
    });

    window.addEventListener("mouseup", () => {
      if (!isResizing) return;
      isResizing = false;
      resizer.classList.remove("resizing");
      document.body.classList.remove("sidebar-resizing");
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      if (drawer) writePref("sidebar-width", Math.round(drawer.getBoundingClientRect().width));
    });

    resizer.addEventListener("dblclick", () => {
      document.documentElement.style.setProperty("--sidebar-width", DEFAULT_SIDEBAR_WIDTH + "px");
      writePref("sidebar-width", DEFAULT_SIDEBAR_WIDTH);
    });
  }
  initSidebarResizer();

  function initNavGroups() {
    const toggleAllBtn = document.getElementById("toggle-all-groups-btn");
    const toggleAllText = document.getElementById("toggle-all-text");
    const getNavGroups = () => document.querySelectorAll(".drawer-nav-group");

    function updateToggleAllButtonState() {
      if (!toggleAllBtn || !toggleAllText) return;
      const hasExpanded = Array.from(getNavGroups()).some(g => g.classList.contains("expanded"));
      toggleAllText.textContent = hasExpanded ? READER_MSG.collapseAll : READER_MSG.expandAll;
    }

    function toggleGroup(group) {
      if (!group) return;
      group.setAttribute("data-nav-manual", "1");
      if (group.classList.contains("expanded")) {
        group.classList.remove("expanded");
        group.classList.add("collapsed");
        updateToggleAllButtonState();
        return;
      }
      group.classList.remove("collapsed");
      group.classList.add("expanded");
      updateToggleAllButtonState();
      if (group.hasAttribute("data-nav-lazy") && window.__navStructure?.ensureHydrated) {
        window.__navStructure.ensureHydrated(group);
      }
    }

    if (drawer) {
      drawer.addEventListener("click", (e) => {
        const btn = e.target?.closest(".nav-collapse-btn") || null;
        if (btn) { e.stopPropagation(); toggleGroup(btn.closest(".drawer-nav-group")); return; }
        const header = e.target?.closest(".nav-group-header.nav-header-clickable") || null;
        if (header) { e.stopPropagation(); toggleGroup(header.closest(".drawer-nav-group")); }
      });
    }

    if (toggleAllBtn) {
      toggleAllBtn.addEventListener("click", () => {
        const groups = Array.from(getNavGroups());
        if (groups.some(g => g.classList.contains("expanded"))) {
          groups.forEach(g => { g.classList.remove("expanded"); g.classList.add("collapsed"); });
          updateToggleAllButtonState();
          return;
        }
        const applyExpandAll = () => {
          getNavGroups().forEach(g => { g.classList.remove("collapsed"); g.classList.add("expanded"); });
          updateToggleAllButtonState();
        };
        if (document.querySelector("li[data-nav-lazy='1']") && window.__navStructure?.hydrateAll) {
          window.__navStructure.hydrateAll().then(applyExpandAll);
        } else applyExpandAll();
      });
    }
    updateToggleAllButtonState();
  }
  initNavGroups();

  // 侧栏水波（2026-12-18 v2：照 material-web `md-ripple` 的按压水波复刻）。
  //   · 起点＝按下的那个点（键盘回车/空格没有坐标，才从正中起）；
  //   · 初始是栏长边 20% 的小软圆，450ms 内一边放大一边**向栏中心漂移**，
  //     放到盖满整栏（对角线 + 10px + 软边）；
  //   · 软边：radial-gradient 外圈渐隐，再被栏的圆角裁切——看上去不是硬边正圆；
  //   · 松手后至少按满 225ms，再 375ms 淡出并移除；若先到了新页面
  //     （SPA 换页会重写 body[data-site-path]，见 spa-router ③c）则 150ms 快速收掉。
  // 自始至终只有一圈：新的按压先清掉上一圈。取色 M3E primary（见 CSS .drawer-ripple）。
  // 不新增任何全局接口/事件：换页信号复用 spa-router 已有的那次属性写入。
  // 承载栏的优先级：链接本身 → 无索引页的可点组标题（整行）→ 单独的折叠按钮。
  function initDrawerRipple() {
    if (!drawer || typeof Element.prototype.animate !== "function") return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const GROW_MS = 450;
    const MIN_PRESS_MS = 225;
    const FADE_MS = 375;
    const ARRIVE_FADE_MS = 150;
    const STANDARD = "cubic-bezier(0.2, 0, 0, 1)";
    let current = null; // { layer, startedAt, released, fading }

    function fadeOut(r, ms) {
      if (!r || r.fading) return;
      r.fading = true;
      const out = r.layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: "linear", fill: "forwards" });
      const done = () => { r.layer.remove(); if (current === r) current = null; };
      out.onfinish = done;
      out.oncancel = done;
    }

    function release(r) {
      if (!r || r.released) return;
      r.released = true;
      const wait = Math.max(0, MIN_PRESS_MS - (performance.now() - r.startedAt));
      setTimeout(() => fadeOut(r, FADE_MS), wait);
    }

    // 逐级 closest 才是「优先级」：逗号并列选择器只会返回**最近**的匹配，
    // 无索引页组里点折叠钮会只亮钮、不亮整行（drawer-ripple.test.mjs 守着）。
    function hostOf(t) {
      if (!t?.closest) return null;
      return t.closest(".drawer-nav-link")
        || t.closest(".nav-group-header.nav-header-clickable")
        || t.closest(".nav-collapse-btn");
    }

    // 几何与 md-ripple 同款：size=长边×0.2，scale=(对角线+10+软边)/size，
    // 软边=max(长边×0.35, 75px)；起点为按压点、终点为栏中心（均取圆心）。
    function geometry(rect, x, y) {
      const maxDim = Math.max(rect.width, rect.height);
      const size = Math.max(1, Math.floor(maxDim * 0.2));
      const softEdge = Math.max(maxDim * 0.35, 75);
      const scale = (Math.hypot(rect.width, rect.height) + 10 + softEdge) / size;
      const from = `translate(${x - size / 2}px, ${y - size / 2}px) scale(1)`;
      const to = `translate(${(rect.width - size) / 2}px, ${(rect.height - size) / 2}px) scale(${scale})`;
      return { size, from, to };
    }

    function press(host, clientX, clientY) {
      if (current) { current.layer.remove(); current = null; }
      const rect = host.getBoundingClientRect();
      const keyboard = typeof clientX !== "number";
      const g = geometry(rect,
        keyboard ? rect.width / 2 : clientX - rect.left,
        keyboard ? rect.height / 2 : clientY - rect.top);
      const layer = document.createElement("span");
      layer.className = "drawer-ripple";
      layer.setAttribute("aria-hidden", "true");
      const wave = document.createElement("span");
      wave.style.width = wave.style.height = g.size + "px";
      layer.appendChild(wave);
      host.appendChild(layer);
      wave.animate([{ transform: g.from }, { transform: g.to }], { duration: GROW_MS, easing: STANDARD, fill: "forwards" });
      layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 105, easing: "linear", fill: "forwards" });
      current = { layer, startedAt: performance.now(), released: false, fading: false };
      return current;
    }

    function pressTarget(e) {
      if (reduceMotion?.matches) return null;
      const host = hostOf(e.target);
      return host && drawer.contains(host) ? host : null;
    }

    drawer.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.isPrimary === false) return;
      const host = pressTarget(e);
      if (host) press(host, e.clientX, e.clientY);
    });
    window.addEventListener("pointerup", () => release(current));
    window.addEventListener("pointercancel", () => release(current));
    // 键盘激活（click.detail === 0，无指针坐标）：从正中起，按下即松开
    drawer.addEventListener("click", (e) => {
      if (e.detail !== 0) return;
      const host = pressTarget(e);
      if (host) release(press(host));
    });

    new MutationObserver(() => fadeOut(current, ARRIVE_FADE_MS))
      .observe(document.body, { attributes: true, attributeFilter: ["data-site-path"] });
  }
  initDrawerRipple();

  // Copy Code —— **事件委托**（2026-10-31 修 issue #17）。
  //
  // 旧实现是启动时 `querySelectorAll(".copy-btn").forEach(绑定)`：只在首屏那一次
  // 生效，而 copy-btn 在 `.article-content` **内**——SPA 换页换掉正文 DOM 之后，
  // 新页的按钮没有监听器，点了没反应（首屏直达正常，站内跳转后失效）。
  // 委托到 document 上就没有「换页要重绑」这回事，与 spa-router 的点击委托同一套手法。
  //
  // ⚠️ 用 closest 而不是 e.target.classList：按钮里可能有子节点，
  // 点到的可能是子节点而不是按钮本身。
  document.addEventListener("click", async (e) => {
    if (!IS_ARTICLE) return;
    const btn = e.target?.closest(".copy-btn") || null;
    if (!btn || btn.closest?.(".not-content")) return;
    const wrap = btn.closest(".code-fence-wrapper");
    const codeBlock = wrap?.querySelector("code");
    if (!codeBlock) return;
    try {
      await navigator.clipboard.writeText(codeBlock.innerText);
      const originalText = btn.textContent;
      btn.textContent = READER_MSG.copied;
      btn.style.color = "var(--md-sys-color-primary)";
      setTimeout(() => {
        btn.textContent = originalText;
        btn.style.color = "";
      }, 1800);
    } catch (err) {
      console.error(READER_MSG.copyFailed, err);
    }
  });

  function initPalette() {
    const DEFAULT_HUE = 248;
    const paletteToggleBtn = document.getElementById("palette-toggle");
    const palettePopover = document.getElementById("palette-popover");
    const hueSlider = document.getElementById("hue-slider");
    const hueBadge = document.getElementById("palette-hue-badge");
    const swatchButtons = document.querySelectorAll(".palette-swatch-item");

    function applyHue(hue, save = true) {
      const val = parseInt(hue, 10);
      document.documentElement.style.setProperty("--hue", val);
      document.documentElement.style.setProperty("--primary-h", val);
      if (hueBadge) hueBadge.textContent = `${READER_MSG.hueLabel} ${val}°`;
      if (hueSlider) hueSlider.value = val;
      swatchButtons.forEach(btn => {
        btn.classList.toggle("active", parseInt(btn.getAttribute("data-hue"), 10) === val);
      });
      if (save) writePref("theme-hue", val);
    }

    const savedHue = readPref("theme-hue", "theme-hue");
    applyHue(savedHue !== null ? savedHue : DEFAULT_HUE, false);

    const setExpanded = (open) => {
      if (paletteToggleBtn) paletteToggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
    };
    if (paletteToggleBtn && palettePopover) {
      const closeSearchIfOpen = () => {
        const sp = document.getElementById("search-panel");
        const sb = document.getElementById("search-toggle");
        if (sp && !sp.hidden) sp.hidden = true;
        document.body.classList.remove("search-open");
        if (sb) sb.setAttribute("aria-expanded", "false");
      };
      paletteToggleBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = !palettePopover.classList.contains("open");
        if (willOpen) closeSearchIfOpen();
        palettePopover.classList.toggle("open", willOpen);
        setExpanded(willOpen);
      });
      palettePopover.addEventListener("click", (e) => e.stopPropagation());
    }
    return { applyHue, hueSlider, DEFAULT_HUE, swatchButtons, setExpanded };
  }
  const fontSlider = document.getElementById("font-size-slider");
  const fontSizeValue = document.getElementById("font-size-value");
  const fontSample = document.getElementById("font-sample");
  const resetBtn = document.getElementById("palette-reset-btn");
  const { applyHue, hueSlider, DEFAULT_HUE, swatchButtons, setExpanded } = initPalette();
  const paletteToggleBtn = document.getElementById("palette-toggle");
  const palettePopover = document.getElementById("palette-popover");
  function initPaletteEvents() {
    if (paletteToggleBtn && palettePopover) {
      document.addEventListener("click", () => {
        palettePopover.classList.remove("open");
        setExpanded(false);
      });
    }
    if (hueSlider) {
      hueSlider.addEventListener("input", (e) => applyHue(e.target.value, true));
    }
    swatchButtons.forEach(btn => {
      btn.addEventListener("click", () => {
        const hue = btn.getAttribute("data-hue");
        if (hue) applyHue(hue, true);
      });
    });
    const randomBtn = document.getElementById("palette-random-btn");
    if (randomBtn) {
      randomBtn.addEventListener("click", () => {
        applyHue(Math.floor(Math.random() * 360), true);
      });
    }
  }
  initPaletteEvents();

  const FONT_KEY = "site-font-size";
  const FONT_DEFAULT = 16;

  function initFontSize() {
    const FONT_MIN = 14;
    const FONT_MAX = 25;
    const syncFontSizeUi = (n) => {
      const pct = ((n - FONT_MIN) / (FONT_MAX - FONT_MIN)) * 100;
      if (fontSizeValue) fontSizeValue.textContent = n + "px";
      if (fontSlider) {
        fontSlider.value = n;
        fontSlider.style.setProperty("--font-pct", pct.toFixed(1) + "%");
      }
      if (fontSample) fontSample.style.fontSize = n + "px";
    };
    return function applyFontSize(px, save = true) {
      const n = Math.max(FONT_MIN, Math.min(FONT_MAX, parseInt(px, 10) || FONT_DEFAULT));
      document.documentElement.style.fontSize = n + "px";
      document.documentElement.style.setProperty("--base-font-size", n + "px");
      syncFontSizeUi(n);
      if (save) writePref("font-size", String(n));
      if (IS_ARTICLE && typeof scheduleInlineMathOverflow === "function") scheduleInlineMathOverflow();
    };
  }
  const applyFontSize = initFontSize();

  // 窄屏超宽行内公式兜底：仅对单块 .base 仍超出所在行宽的 .katex 挂 .katex-inline-scroll，
  // 使其就地横向可滑，避免被 .layout-container 的 overflow-x: clip 裁断，同时不动正常折行的公式。
  let mathOverflowQueued = false;
  function syncInlineMathOverflow() {
    if (!IS_ARTICLE) return;
    const art = document.querySelector(".article-content");
    if (!art) return;
    const nodes = Array.from(art.querySelectorAll(".katex")).filter(
      (k) => !k.closest(".katex-scroll-container, thead, .not-content")
    );
    nodes.forEach((k) => {
      k.classList.remove("katex-inline-scroll");
    });
    const artRight = art.getBoundingClientRect().right;
    const toScroll = [];
    for (const k of nodes) {
      const box = k.closest("td, th, blockquote, li, p, h1, h2, h3, h4") || art;
      const cs = getComputedStyle(box);
      const limitRight = Math.min(artRight, box.getBoundingClientRect().right - (parseFloat(cs.paddingRight) || 0));
      const bases = k.querySelectorAll(".base");
      for (const base of bases) {
        if (base.getBoundingClientRect().right > limitRight + 1) {
          toScroll.push(k);
          break;
        }
      }
    }
    for (const k of toScroll) {
      k.classList.add("katex-inline-scroll");
    }
  }
  function scheduleInlineMathOverflow() {
    if (mathOverflowQueued) return;
    mathOverflowQueued = true;
    requestAnimationFrame(() => {
      mathOverflowQueued = false;
      syncInlineMathOverflow();
    });
  }
  scheduleInlineMathOverflow();
  function initMathOverflow() {
    if (!IS_ARTICLE) return;
    scheduleInlineMathOverflow();
    if (document.fonts && typeof document.fonts.ready?.then === "function") {
      document.fonts.ready.then(scheduleInlineMathOverflow);
    }
    window.addEventListener("resize", scheduleInlineMathOverflow);
    document.addEventListener("toggle", scheduleInlineMathOverflow, true);
  }
  initMathOverflow();

  function initFontAndReset() {
    const savedFont = readPref("font-size", FONT_KEY);
    applyFontSize(savedFont !== null ? savedFont : FONT_DEFAULT, false);
    if (fontSlider) {
      fontSlider.addEventListener("input", (e) => applyFontSize(e.target.value, true));
    }
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        removePref("theme-hue", "theme-hue");
        applyHue(DEFAULT_HUE, false);
        removePref("font-size", FONT_KEY);
        applyFontSize(FONT_DEFAULT, false);
        if (IS_ARTICLE) {
          removePref("reading-width");
          setReadingWidth("default", false);
          removePref("hide-sidebar");
          setBooleanLayoutPref("hide-sidebar", false, false);
          removePref("hide-toc");
          setBooleanLayoutPref("hide-toc", false, false);
        }
      });
    }
  }
  initFontAndReset();

  function initStorageSync() {
    window.addEventListener("storage", (e) => {
      const k = e?.key;
      if (!k) return;
      if (k === sharedPrefKey("theme") || k === "theme") {
        applyThemeAttrs(resolveInitialTheme());
        syncThemeButtons();
        if (IS_ARTICLE && typeof updateAllImageContrast === "function") updateAllImageContrast();
        return;
      }
      if (k === sharedPrefKey("theme-hue") || k === "theme-hue") {
        const savedHue = readPref("theme-hue", "theme-hue");
        applyHue(savedHue !== null ? savedHue : DEFAULT_HUE, false);
        return;
      }
      if (k === sharedPrefKey("font-size") || k === FONT_KEY) {
        const savedFont = readPref("font-size", FONT_KEY);
        applyFontSize(savedFont !== null ? savedFont : FONT_DEFAULT, false);
        return;
      }
      if (k === scopedPrefKey("sidebar-width") || k === "shirone-sidebar-width") {
        if (window.innerWidth > 860 && e.newValue) {
          const num = parseInt(e.newValue, 10);
          if (!isNaN(num) && num >= 240 && num <= 580) {
            document.documentElement.style.setProperty("--sidebar-width", num + "px");
          }
        }
        return;
      }
      if (!IS_ARTICLE) return;
      if (k === scopedPrefKey("reading-width")) {
        const w = e.newValue && READING_WIDTH_SET.has(e.newValue) ? e.newValue : "default";
        document.documentElement.setAttribute("data-reading-width", w);
        syncLayoutPrefButtons();
      } else if (k === scopedPrefKey("hide-sidebar")) {
        setBooleanLayoutPref("hide-sidebar", e.newValue === "1", false);
      } else if (k === scopedPrefKey("hide-toc")) {
        setBooleanLayoutPref("hide-toc", e.newValue === "1", false);
      }
    });
  }
  initStorageSync();

  // Table of Contents ScrollSpy + Click-Jump Follow
  // SPA 换页钩子（2026-10-17）：tocLinks/headings 换页后要重扫。
  let tocLinks = [];
  let headings = [];
  let tocPinned = null;
  let lastActiveTocId = null;
  let lastFocusKey = "";
  let lastFocusAt = 0;

  function decodeHashId(raw) {
    const cleaned = String(raw || "").replace(/^#/, "").split(":~:")[0];
    if (!cleaned) return "";
    try {
      return decodeURIComponent(cleaned);
    } catch {
      return cleaned;
    }
  }

  function rescanTocRefs() {
    if (!IS_ARTICLE) {
      tocLinks = [];
      headings = [];
      return;
    }
    tocLinks = document.querySelectorAll(".toc-item a");
    headings = Array.from(document.querySelectorAll(".article-content h2, .article-content h3"))
      .filter((h) => h.id && !h.closest?.(".not-content"));
  }
  rescanTocRefs();
  // 透明底黑线配图自动对比度检测与反色呈现
  function parseAlpha(raw) {
    if (raw === undefined) return 1;
    const a = raw.endsWith("%") ? parseFloat(raw) / 100 : parseFloat(raw);
    return Number.isFinite(a) ? a : 1;
  }

  function parseCssColor(str) {
    if (!str || str === "transparent") return null;
    const s = String(str).trim();
    const mRgb = /^rgba?\(\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/i.exec(s);
    if (mRgb) {
      return { r: Number(mRgb[1]), g: Number(mRgb[2]), b: Number(mRgb[3]), a: parseAlpha(mRgb[4]) };
    }
    const mSrgb = /^color\(\s*srgb\s+([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)(?:\s*\/\s*([0-9.]+%?))?\s*\)$/i.exec(s);
    if (mSrgb) {
      return { r: Number(mSrgb[1]) * 255, g: Number(mSrgb[2]) * 255, b: Number(mSrgb[3]) * 255, a: parseAlpha(mSrgb[4]) };
    }
    return null;
  }

  function relLuminance(r, g, b) {
    const ch = [r, g, b].map((v) => {
      const c = Math.max(0, Math.min(255, v)) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }

  function contrastRatio(l1, l2) {
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function resolveBgRgb(el) {
    const layers = [];
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const parsed = parseCssColor(window.getComputedStyle(cur).backgroundColor);
      if (parsed && parsed.a > 0.01) {
        layers.push(parsed);
        if (parsed.a >= 0.99) break;
      }
      cur = cur.parentElement;
    }
    const isDark = (document.documentElement.getAttribute("data-mode") || document.documentElement.getAttribute("data-theme")) === "dark";
    let acc = isDark ? { r: 18, g: 17, b: 23 } : { r: 255, g: 255, b: 255 };
    for (let i = layers.length - 1; i >= 0; i--) {
      const top = layers[i];
      const a = Math.max(0, Math.min(1, top.a));
      acc = {
        r: top.r * a + acc.r * (1 - a),
        g: top.g * a + acc.g * (1 - a),
        b: top.b * a + acc.b * (1 - a),
      };
    }
    return acc;
  }

  function summarizeSamples(rgba) {
    let transparentCount = 0;
    let inkWeight = 0;
    let fgLumSum = 0;
    let invLumSum = 0;
    for (let i = 0; i < rgba.length; i += 4) {
      const a = rgba[i + 3] / 255;
      if (a < 0.1) { transparentCount++; continue; }
      inkWeight += a;
      fgLumSum += a * relLuminance(rgba[i], rgba[i + 1], rgba[i + 2]);
      invLumSum += a * relLuminance(255 - rgba[i], 255 - rgba[i + 1], 255 - rgba[i + 2]);
    }
    return { transparentCount, inkWeight, fgLumSum, invLumSum };
  }

  function shouldInvertSamples(rgba, bgRgb) {
    if (!rgba || rgba.length < 4 || !bgRgb) return false;
    const { transparentCount, inkWeight, fgLumSum, invLumSum } = summarizeSamples(rgba);
    if (inkWeight === 0 || transparentCount / (rgba.length / 4) < 0.08) return false;
    const bgLum = relLuminance(bgRgb.r, bgRgb.g, bgRgb.b);
    const curContrast = contrastRatio(fgLumSum / inkWeight, bgLum);
    const invContrast = contrastRatio(invLumSum / inkWeight, bgLum);
    return curContrast < 3.0 && invContrast > curContrast * 1.5;
  }

  let sampleCanvas = null;
  function sampleImageData(img) {
    const w = Math.max(16, Math.min(64, img.naturalWidth));
    const h = Math.max(16, Math.min(64, img.naturalHeight));
    if (!sampleCanvas) sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = w;
    sampleCanvas.height = h;
    const ctx = sampleCanvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  }

  function evaluateImageContrast(img) {
    if (!img?.complete || !(img.naturalWidth > 0)) return;
    const bgRgb = resolveBgRgb(img);
    try {
      const data = sampleImageData(img);
      if (data) img.classList.toggle("img-auto-invert", shouldInvertSamples(data, bgRgb));
    } catch (_) {
      const isSvg = /\.svg(?:[?#]|$)/i.test(img.getAttribute("src") || "");
      const isDarkBg = relLuminance(bgRgb.r, bgRgb.g, bgRgb.b) < 0.25;
      img.classList.toggle("img-auto-invert", isSvg && isDarkBg);
    }
  }

  function updateAllImageContrast() {
    if (!IS_ARTICLE) return;
    document.querySelectorAll(".article-content img").forEach((img) => {
      if (img.closest?.(".not-content")) return;
      if (!img.dataset.contrastBound) {
        img.dataset.contrastBound = "1";
        img.addEventListener("load", () => evaluateImageContrast(img));
      }
      if (img.complete && img.naturalWidth > 0) evaluateImageContrast(img);
    });
  }

  window.__contrastInvert = {
    parseCssColor: parseCssColor,
    relLuminance: relLuminance,
    contrastRatio: contrastRatio,
    shouldInvertSamples: shouldInvertSamples,
    updateAllImageContrast: updateAllImageContrast,
  };

  function initThemeObservers() {
    if (typeof MutationObserver === "function") {
      new MutationObserver(() => {
        updateAllImageContrast();
      }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-mode"] });
    }
    if (window.matchMedia) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      if (typeof mq.addEventListener === "function") {
        mq.addEventListener("change", () => {
          if (!readPref("theme", "theme")) {
            applyThemeAttrs(mq.matches ? "dark" : "light");
            syncThemeButtons();
          }
          updateAllImageContrast();
        });
      }
    }
    updateAllImageContrast();
  }
  initThemeObservers();

  function getScrollY() {
    return window.scrollY || window.pageYOffset || 0;
  }

  function isHiddenInDetails(el) {
    let cur = el?.closest ? el.closest("details") : null;
    while (cur) {
      if (!cur.open) return true;
      cur = cur.parentElement ? cur.parentElement.closest("details") : null;
    }
    return false;
  }

  function getTocIdSet() {
    const ids = new Set();
    tocLinks.forEach((link) => {
      const id = decodeHashId(link.getAttribute("href"));
      if (id) ids.add(id);
    });
    return ids;
  }

  function matchesSectionTarget(h, rawEl) {
    const mask = Node.DOCUMENT_POSITION_FOLLOWING | Node.DOCUMENT_POSITION_CONTAINED_BY;
    return h === rawEl || (h.compareDocumentPosition(rawEl) & mask) !== 0;
  }

  function resolveTocHeadingId(rawEl) {
    if (!rawEl || tocLinks.length === 0) return "";
    const tocIds = getTocIdSet();
    const visible = headings.filter((h) => tocIds.has(h.id) && !isHiddenInDetails(h));
    let bestId = "";
    for (const h of visible) {
      if (matchesSectionTarget(h, rawEl)) bestId = h.id;
    }
    return bestId;
  }

  function ensureTocItemVisible(item) {
    const tocEl = item?.closest(".m3-toc");
    if (!tocEl || tocEl.scrollHeight <= tocEl.clientHeight) return;
    const ir = item.getBoundingClientRect();
    const tr = tocEl.getBoundingClientRect();
    if (ir.top < tr.top + 12 || ir.bottom > tr.bottom - 12) {
      tocEl.scrollTop += (ir.top + ir.height / 2) - (tr.top + tr.height / 2);
    }
  }

  function applyTocActive(headingId) {
    let activeItem = null;
    tocLinks.forEach((link) => {
      const item = link.closest(".toc-item");
      if (!item) return;
      const matched = Boolean(headingId) && decodeHashId(link.getAttribute("href")) === headingId;
      item.classList.toggle("active", matched);
      if (matched) activeItem = item;
    });
    if (headingId !== lastActiveTocId) {
      lastActiveTocId = headingId;
      ensureTocItemVisible(activeItem);
    }
  }

  function isAtPageBottom(scrollY, lastRect) {
    if (scrollY <= 0 || !lastRect) return false;
    const vh = getViewportHeight();
    const docH = document.documentElement.scrollHeight;
    return docH > vh + 2 && scrollY + vh >= docH - 2 && lastRect.top < vh;
  }

  function findVisibleHeadingOffsets(scrollY) {
    let currentId = "";
    let currentTop = -Infinity;
    let lastVisible = null;
    for (const h of headings) {
      if (isHiddenInDetails(h)) continue;
      const rect = h.getBoundingClientRect();
      lastVisible = { id: h.id, rect };
      const top = rect.top + scrollY - 90;
      if (scrollY >= top && top > currentTop) {
        currentTop = top;
        currentId = h.id;
      }
    }
    return { currentId, lastVisible };
  }

  function computeScrollSpyHeadingId(allowBottomFallback) {
    const scrollY = getScrollY();
    const { currentId, lastVisible } = findVisibleHeadingOffsets(scrollY);
    if (allowBottomFallback && lastVisible && isAtPageBottom(scrollY, lastVisible.rect)) {
      return lastVisible.id;
    }
    return currentId;
  }

  function hasSpyPassedPin(pinHeadingId, spyId) {
    if (!spyId) return false;
    if (!pinHeadingId) return true;
    const spyIdx = headings.findIndex((h) => h.id === spyId);
    const pinIdx = headings.findIndex((h) => h.id === pinHeadingId);
    return spyIdx >= 0 && pinIdx >= 0 && spyIdx >= pinIdx;
  }

  function isScrolledAboveTarget(pin, scrollY) {
    const anchorTop = pin.anchorEl.getBoundingClientRect().top;
    return scrollY < pin.settleY - 100 && anchorTop >= getViewportHeight() * 0.78;
  }

  function isPinAlive(pin) {
    return Boolean(pin && pin.anchorEl && pin.anchorEl.isConnected);
  }

  function shouldKeepPinned(pin, spyId) {
    if (!isPinAlive(pin)) return false;
    if (pin.inFlight) return true;
    const scrollY = getScrollY();
    if (Math.abs(scrollY - pin.settleY) > 12) pin.userScrolled = true;
    if (!pin.userScrolled) return true;
    return !hasSpyPassedPin(pin.headingId, spyId) && !isScrolledAboveTarget(pin, scrollY);
  }

  function syncTocHighlight() {
    if (tocLinks.length === 0) return;
    const allowBottom = !tocPinned || tocPinned.userScrolled;
    const spyId = computeScrollSpyHeadingId(allowBottom);
    if (shouldKeepPinned(tocPinned, spyId)) {
      applyTocActive(tocPinned.headingId);
      return;
    }
    tocPinned = null;
    applyTocActive(spyId);
  }

  function getAnswerDetails() {
    if (!IS_ARTICLE) return [];
    return Array.from(document.querySelectorAll(".article-content details[data-answer]"))
      .filter((el) => !el.closest?.(".not-content"));
  }

  const ANSWER_STATES = new Set(["hidden", "collapsed", "expanded"]);

  function getAnswerState(answers) {
    if (document.documentElement.classList?.contains?.("answers-hidden")) return "hidden";
    if (answers.length > 0 && answers.every((el) => Boolean(el.open))) return "expanded";
    return "collapsed";
  }

  function closeAnswerMenu() {
    const menu = document.getElementById("answer-menu");
    const menuBtn = document.getElementById("answer-menu-btn");
    if (menu) menu.hidden = true;
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
  }

  function syncAnswerToggleButton() {
    const btn = document.getElementById("answer-toggle-btn");
    const control = document.getElementById("answer-control");
    if (!btn && !control) return;
    const answers = getAnswerDetails();
    const countEl = document.getElementById("answer-toggle-count");
    const menuItems = document.querySelectorAll("[data-answer-state]");
    if (answers.length === 0) {
      if (control) {
        control.hidden = true;
        control.setAttribute("aria-hidden", "true");
      }
      if (btn) {
        btn.hidden = true;
        btn.setAttribute("aria-hidden", "true");
        btn.setAttribute("aria-pressed", "false");
      }
      closeAnswerMenu();
      return;
    }
    const state = getAnswerState(answers);
    if (control) {
      control.hidden = false;
      control.removeAttribute("aria-hidden");
      control.setAttribute("data-answer-state-current", state);
    }
    if (countEl) {
      countEl.textContent = t("answerCount", { n: answers.length });
    }
    if (btn) {
      btn.hidden = false;
      btn.removeAttribute("aria-hidden");
      const isExpanded = state === "expanded";
      btn.setAttribute("aria-pressed", isExpanded ? "true" : "false");
      btn.setAttribute("aria-label", isExpanded ? READER_MSG.hideAnswers : READER_MSG.showAnswers);
      btn.classList.toggle("active", isExpanded);
    }
    menuItems.forEach((item) => {
      const target = item.getAttribute("data-answer-state");
      if (!target) return;
      const checked = target === state;
      item.setAttribute("aria-checked", checked ? "true" : "false");
      item.classList.toggle("active", checked);
    });
  }

  function setAnswerState(next) {
    if (!IS_ARTICLE || !ANSWER_STATES.has(next)) return;
    const answers = getAnswerDetails();
    if (next === "hidden") {
      document.documentElement.classList?.add?.("answers-hidden");
      answers.forEach((el) => { el.open = false; });
    } else {
      document.documentElement.classList?.remove?.("answers-hidden");
      const shouldOpen = next === "expanded";
      answers.forEach((el) => { el.open = shouldOpen; });
    }
    syncAnswerToggleButton();
    syncTocHighlight();
    scheduleInlineMathOverflow();
  }

  function initAnswerToggle() {
    if (!IS_ARTICLE) return;
    const btn = document.getElementById("answer-toggle-btn");
    const control = document.getElementById("answer-control");
    const menuBtn = document.getElementById("answer-menu-btn");
    const menu = document.getElementById("answer-menu");
    if (!btn && !control) return;
    syncAnswerToggleButton();
    if (btn) {
      btn.addEventListener("click", (e) => {
        e?.stopPropagation?.();
        const answers = getAnswerDetails();
        if (answers.length === 0) return;
        const cur = getAnswerState(answers);
        setAnswerState(cur === "expanded" ? "collapsed" : "expanded");
      });
    }
    if (menuBtn && menu) {
      menuBtn.addEventListener("click", (e) => {
        e?.stopPropagation?.();
        const willOpen = Boolean(menu.hidden);
        if (willOpen) {
          const pp = document.getElementById("palette-popover");
          const pt = document.getElementById("palette-toggle");
          if (pp) pp.classList.remove("open");
          if (pt) pt.setAttribute("aria-expanded", "false");
        }
        menu.hidden = !willOpen;
        menuBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
      });
      menu.addEventListener("click", (e) => e?.stopPropagation?.());
      document.querySelectorAll("[data-answer-state]").forEach((item) => {
        item.addEventListener("click", (e) => {
          e?.stopPropagation?.();
          const state = item.getAttribute("data-answer-state");
          setAnswerState(state);
          closeAnswerMenu();
        });
      });
      document.addEventListener("click", closeAnswerMenu);
      window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !menu.hidden) {
          closeAnswerMenu();
          menuBtn.focus?.();
        }
      });
    }
    const paletteBtn = document.getElementById("palette-toggle");
    if (paletteBtn) paletteBtn.addEventListener("click", closeAnswerMenu);
    document.addEventListener("toggle", syncAnswerToggleButton, true);
    window.__readerAnswers = {
      getState: () => getAnswerState(getAnswerDetails()),
      setState: setAnswerState,
      sync: syncAnswerToggleButton,
      count: () => getAnswerDetails().length,
    };
  }
  initAnswerToggle();

  const LATIN_UNICODE_RANGE =
    "U+0000-00FF, U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, "
    + "U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+2070-20CF, U+2100-218F, "
    + "U+2190-21FF, U+2200-22FF, U+FEFF, U+FFFD";

  function excludeGeneralPunctRange(raw) {
    const text = String(raw || "").trim();
    if (!text) return LATIN_UNICODE_RANGE;
    const out = [];
    for (const part of text.split(",")) {
      const m = /^U\+([0-9A-Fa-f]{1,6})(?:-([0-9A-Fa-f]{1,6}))?$/.exec(part.trim());
      if (!m) { if (part.trim()) out.push(part.trim()); continue; }
      const s = parseInt(m[1], 16);
      const e = m[2] ? parseInt(m[2], 16) : s;
      if (e < 0x2000 || s > 0x206f) { out.push(part.trim()); continue; }
      if (s < 0x2000) out.push(`U+${s.toString(16).toUpperCase().padStart(4, "0")}-${(0x1fff).toString(16).toUpperCase().padStart(4, "0")}`);
      if (e > 0x206f) out.push(`U+${(0x2070).toString(16).toUpperCase().padStart(4, "0")}-${e.toString(16).toUpperCase().padStart(4, "0")}`);
    }
    return out.join(", ");
  }

  let fontsLoaded = false;
  function loadReaderFonts() {
    if (fontsLoaded) return;
    fontsLoaded = true;
    document.querySelectorAll('link[data-lazy-font][media="print"]').forEach((link) => {
      link.media = "all";
    });
    if (typeof document.createElement === "function" && document.head) {
      READER_RUNTIME.externalFonts.forEach((href) => {
        if (!href || document.querySelector(`link[href="${href}"]`)) return;
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = href;
        link.setAttribute("data-lazy-font", "");
        document.head.appendChild(link);
      });
    }
    if (typeof FontFace === "function" && document.fonts?.add) {
      READER_RUNTIME.fonts.forEach((font) => {
        if (!font || !font.family || !font.src) return;
        const desc = {
          weight: font.weight || "400",
          style: font.style || "normal",
          display: font.display || "swap",
        };
        if (font.cjk !== true) desc.unicodeRange = excludeGeneralPunctRange(font.unicodeRange);
        else if (font.unicodeRange) desc.unicodeRange = font.unicodeRange;
        try {
          const ff = new FontFace(font.family, `url("${font.src}")`, desc);
          document.fonts.add(ff);
          ff.load().catch(() => {});
        } catch (_e) { /* ignore unsupported font descriptors */ }
      });
    }
  }

  window.__loadReaderFonts = loadReaderFonts;
  if (document.querySelectorAll('link[data-lazy-font]').length > 0 || READER_RUNTIME.fonts.length > 0 || READER_RUNTIME.externalFonts.length > 0) {
    const scheduleFonts = () => {
      if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(loadReaderFonts);
      else setTimeout(loadReaderFonts, 0);
    };
    if (document.readyState === "complete") scheduleFonts();
    else window.addEventListener("load", scheduleFonts, { once: true });
  }

  window.__readerRescan = function () {
    tocPinned = null;
    lastActiveTocId = null;
    rescanTocRefs();
    syncTocHighlight();
    syncAnswerToggleButton();
    scheduleInlineMathOverflow();
    updateAllImageContrast();
  };

  function initTocScrollSpy() {
    if (!IS_ARTICLE) return;
    window.addEventListener("hashchange", syncTocHighlight);
    document.addEventListener("toggle", syncTocHighlight, true);
    let scrollQueued = false;
    window.addEventListener("scroll", () => {
      if (scrollQueued) return;
      scrollQueued = true;
      requestAnimationFrame(() => { scrollQueued = false; syncTocHighlight(); });
    }, { passive: true });
    syncTocHighlight();
  }
  initTocScrollSpy();

  const ANCHOR_FLASH_MS = 6200;
  let activeFlashEl = null;
  let anchorFlashTimer = null;
  let activeRunController = null;
  let pendingHashFrame = 0;

  function clearAnchorFlash() {
    if (anchorFlashTimer) {
      clearTimeout(anchorFlashTimer);
      anchorFlashTimer = null;
    }
    if (activeFlashEl) {
      activeFlashEl.classList.remove("anchor-flash");
      activeFlashEl = null;
    }
  }

  function startAnchorFlash(el) {
    if (!el || !el.isConnected) return;
    clearAnchorFlash();
    activeFlashEl = el;
    void el.offsetWidth;
    el.classList.add("anchor-flash");
    anchorFlashTimer = setTimeout(() => {
      if (activeFlashEl === el) {
        el.classList.remove("anchor-flash");
        activeFlashEl = null;
      }
      anchorFlashTimer = null;
    }, ANCHOR_FLASH_MS);
  }

  function findTargetByHash(rawHash) {
    const cleaned = String(rawHash || "").replace(/^#/, "").split(":~:")[0];
    if (!cleaned) return null;
    const decoded = decodeHashId(cleaned);
    return document.getElementById(decoded) || document.getElementById(cleaned);
  }

  function expandHiddenAncestors(rawEl) {
    let changed = false;
    let cur = rawEl.parentElement;
    while (cur) {
      if (cur.tagName === "DETAILS" && !cur.open) {
        cur.open = true;
        changed = true;
      }
      if (cur.getAttribute("hidden") === "until-found") {
        cur.removeAttribute("hidden");
        changed = true;
      }
      cur = cur.parentElement;
    }
    return changed;
  }

  function hasSize(el) {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function resolveVisualTarget(rawEl) {
    if (hasSize(rawEl)) return rawEl;
    const semantic = rawEl.closest(
      "tr, h1, h2, h3, h4, h5, h6, summary, li, p, dt, dd, blockquote, pre, figure, .m3-disclosure"
    );
    if (semantic && hasSize(semantic)) return semantic;
    let cur = rawEl.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (hasSize(cur)) return cur;
      cur = cur.parentElement;
    }
    return rawEl;
  }

  function getViewportHeight() {
    const vv = window.visualViewport;
    if (vv && vv.scale <= 1.01 && vv.height > 0) return vv.height;
    return window.innerHeight || document.documentElement.clientHeight;
  }

  function getMinTopOffset(el) {
    const smt = parseFloat(getComputedStyle(el).scrollMarginTop);
    if (Number.isFinite(smt) && smt > 0) return smt;
    const headerHeight = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue("--header-height")
    );
    return (Number.isFinite(headerHeight) ? headerHeight : 0) + 12;
  }

  function computeAlignment(el) {
    const rect = el.getBoundingClientRect();
    const vh = getViewportHeight();
    const minTop = getMinTopOffset(el);
    const usableHeight = Math.max(0, vh - minTop);
    const desiredTop =
      rect.height >= usableHeight
        ? minTop
        : minTop + (usableHeight - rect.height) / 2;
    const delta = rect.top - desiredTop;
    const targetY = Math.max(0, Math.round(window.scrollY + delta));
    return { rect, vh, minTop, desiredTop, delta, targetY };
  }

  function scrollInstantTo(y) {
    try {
      window.scrollTo({ top: y, left: window.scrollX, behavior: "instant" });
    } catch {
      const root = document.documentElement;
      const prev = root.style.scrollBehavior;
      root.style.scrollBehavior = "auto";
      window.scrollTo(window.scrollX, y);
      root.style.scrollBehavior = prev;
    }
  }

  function waitForScrollSettle(signal, { maxWait = 1100, idleMs = 120, startWaitMs = 120 } = {}) {
    return new Promise((resolve) => {
      if (signal.aborted) return resolve(false);
      let doneFlag = false;
      let sawScroll = false;
      let idleTimer = null;
      let startTimer = null;
      let maxTimer = null;

      const finish = (ok) => {
        if (doneFlag) return;
        doneFlag = true;
        clearTimeout(idleTimer);
        clearTimeout(startTimer);
        clearTimeout(maxTimer);
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("scrollend", onScrollEnd);
        signal.removeEventListener("abort", onAbort);
        resolve(ok);
      };

      const onAbort = () => finish(false);
      const onScrollEnd = () => finish(true);
      const onScroll = () => {
        sawScroll = true;
        clearTimeout(startTimer);
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => finish(true), idleMs);
      };

      signal.addEventListener("abort", onAbort, { once: true });
      window.addEventListener("scroll", onScroll, { passive: true });
      if ("onscrollend" in window) {
        window.addEventListener("scrollend", onScrollEnd, { once: true });
      }

      startTimer = setTimeout(() => {
        if (!sawScroll) finish(true);
      }, startWaitMs);
      maxTimer = setTimeout(() => finish(true), maxWait);
    });
  }

  function isElementInView(el) {
    const r = el.getBoundingClientRect();
    const vh = getViewportHeight();
    return r.bottom > 0 && r.top < vh;
  }

  function bindUserAbort(controller, signal, onUserAbort) {
    requestAnimationFrame(() => {
      if (signal.aborted) return;
      const onUserIntent = () => {
        if (typeof onUserAbort === "function") onUserAbort();
        controller.abort();
      };
      const abortKeys = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
      const onKey = (e) => { if (abortKeys.has(e.key)) onUserIntent(); };
      ["wheel", "touchstart", "pointerdown"].forEach((ev) =>
        window.addEventListener(ev, onUserIntent, { passive: true, once: true, signal })
      );
      window.addEventListener("keydown", onKey, { passive: true, signal });
    });
  }

  function markPinArrived(pin) {
    if (tocPinned !== pin) return;
    pin.inFlight = false;
    pin.settleY = getScrollY();
  }

  function finalizeFocusPin(pin, endReason) {
    if (tocPinned !== pin || endReason === "replaced") return;
    if (endReason === "user") {
      if (pin.inFlight) tocPinned = null;
      else pin.userScrolled = true;
      syncTocHighlight();
      return;
    }
    markPinArrived(pin);
    applyTocActive(pin.headingId);
  }

  async function focusAnchorTarget(rawHash, options = {}) {
    const mode = options.mode === "arrival" ? "arrival" : "inpage";
    const rawEl = findTargetByHash(rawHash);
    if (!rawEl) return;

    lastFocusKey = decodeHashId(rawHash);
    lastFocusAt = performance.now();

    activeRunController?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    activeRunController = controller;

    expandHiddenAncestors(rawEl);
    rescanTocRefs();
    const el = resolveVisualTarget(rawEl);
    const pin = {
      headingId: resolveTocHeadingId(rawEl),
      anchorEl: rawEl,
      inFlight: true,
      settleY: getScrollY(),
      userScrolled: false,
    };
    tocPinned = pin;
    applyTocActive(pin.headingId);

    const root = document.documentElement;
    const prevOverflowAnchor = root.style.overflowAnchor;
    root.style.overflowAnchor = "none";

    const observers = [];
    let cleanupTimer = null;
    let endReason = "replaced";
    signal.addEventListener("abort", () => {
      clearTimeout(cleanupTimer);
      observers.forEach((o) => o.disconnect());
      observers.length = 0;
      root.style.overflowAnchor = prevOverflowAnchor;
      if (activeRunController === controller) activeRunController = null;
      finalizeFocusPin(pin, endReason);
    }, { once: true });

    bindUserAbort(controller, signal, () => { endReason = "user"; });

    let flashed = false;
    const ensureFlash = () => {
      if (flashed || signal.aborted) return;
      if (isElementInView(el)) {
        flashed = true;
        startAnchorFlash(el);
      }
    };

    let programmaticUntil = 0;
    let corrections = 0;
    const alignInstant = () => {
      if (signal.aborted || !el.isConnected || corrections >= 18) return false;
      const a = computeAlignment(el);
      if (Math.abs(a.delta) <= 5) {
        ensureFlash();
        return true;
      }
      const beforeY = window.scrollY;
      programmaticUntil = performance.now() + 80;
      corrections += 1;
      scrollInstantTo(a.targetY);
      if (tocPinned === pin && !pin.userScrolled) pin.settleY = getScrollY();
      const afterY = window.scrollY;
      ensureFlash();
      return Math.abs(afterY - beforeY) >= 1 || Math.abs(a.targetY - afterY) <= 5;
    };

    let alignRaf = 0;
    const scheduleAlign = () => {
      if (signal.aborted || alignRaf) return;
      alignRaf = requestAnimationFrame(() => {
        alignRaf = 0;
        alignInstant();
      });
    };

    const attachStabilizers = (windowMs) => {
      if (signal.aborted) return;
      if (typeof ResizeObserver === "function") {
        const ro = new ResizeObserver(() => scheduleAlign());
        ro.observe(document.querySelector(".article-content") || document.body);
        ro.observe(el);
        observers.push(ro);
      }
      window.visualViewport?.addEventListener("resize", scheduleAlign, { signal });
      document.fonts?.ready?.then(() => !signal.aborted && scheduleAlign());
      if (document.readyState !== "complete") {
        window.addEventListener("load", () => {
          scheduleAlign();
          clearTimeout(cleanupTimer);
          cleanupTimer = setTimeout(() => { endReason = "settled"; controller.abort(); }, 900);
        }, { once: true, signal });
      }
      cleanupTimer = setTimeout(() => { endReason = "settled"; controller.abort(); }, windowMs);
    };

    const runArrivalMode = () => {
      alignInstant();
      requestAnimationFrame(() => {
        alignInstant();
        markPinArrived(pin);
      });
      const nativeGuardEnd = performance.now() + 500;
      window.addEventListener("scroll", () => {
        if (signal.aborted || performance.now() < programmaticUntil || performance.now() > nativeGuardEnd) return;
        const a = computeAlignment(el);
        if (Math.abs(a.rect.top - a.minTop) <= 20 && Math.abs(a.delta) > 12) scheduleAlign();
      }, { passive: true, signal });
      attachStabilizers(document.readyState === "complete" ? 1200 : 3500);
      setTimeout(() => { if (!flashed && !signal.aborted) { flashed = true; startAnchorFlash(el); } }, 150);
    };

    const runInpageMode = async () => {
      const first = computeAlignment(el);
      if (Math.abs(first.delta) <= 5) {
        markPinArrived(pin);
        startAnchorFlash(el);
        flashed = true;
        attachStabilizers(450);
        return;
      }
      programmaticUntil = performance.now() + 1200;
      window.scrollTo({ top: first.targetY, left: window.scrollX, behavior: "smooth" });
      const ok = await waitForScrollSettle(signal, { maxWait: 1100, idleMs: 120, startWaitMs: 120 });
      if (!ok || signal.aborted) return;
      alignInstant();
      markPinArrived(pin);
      if (!flashed) { flashed = true; startAnchorFlash(el); }
      attachStabilizers(450);
    };

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (mode === "arrival" || reduceMotion) { runArrivalMode(); return; }
    await runInpageMode();
  }

  function isSamePageAnchorLink(link) {
    if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return null;
    try {
      const url = new URL(link.href, window.location.href);
      const sameDoc = ["origin", "pathname", "search"].every((k) => url[k] === window.location[k]);
      return sameDoc && url.hash ? url.hash : null;
    } catch {
      return null;
    }
  }

  function isPlainLeftClick(e) {
    return !e.defaultPrevented && e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
  }

  function pushAnchorHistory(displayHash) {
    if (decodeHashId(window.location.hash) === decodeHashId(displayHash)) return;
    try {
      const prev = Object.assign({}, history.state || {}, { spa: true, scrollY: getScrollY() });
      history.replaceState(prev, "", window.location.href);
    } catch { /* ignore history restrictions */ }
    history.pushState({ spa: true, scrollY: 0 }, "", displayHash);
  }

  function handleAnchorLinkClick(e) {
    if (!isPlainLeftClick(e)) return;
    const link = e.target?.closest ? e.target.closest("a[href]") : null;
    const hash = isSamePageAnchorLink(link);
    if (!hash || !findTargetByHash(hash)) return;
    e.preventDefault();
    let displayHash = hash;
    try { displayHash = decodeURIComponent(hash); } catch { /* keep raw hash */ }
    pushAnchorHistory(displayHash);
    focusAnchorTarget(displayHash, { mode: "inpage" });
  }

  function clearFocusPinAndSync() {
    tocPinned = null;
    syncTocHighlight();
    requestAnimationFrame(syncTocHighlight);
  }

  function initAnchorFocus() {
    if (!IS_ARTICLE) return;
    window.__focusAnchorTarget = focusAnchorTarget;
    document.addEventListener("click", handleAnchorLinkClick);

    const scheduleHashFocus = () => {
      if (!window.location?.hash) {
        clearFocusPinAndSync();
        return;
      }
      const key = decodeHashId(window.location.hash);
      if (key === lastFocusKey && performance.now() - lastFocusAt < 250) return;
      if (pendingHashFrame) cancelAnimationFrame(pendingHashFrame);
      pendingHashFrame = requestAnimationFrame(() => {
        pendingHashFrame = 0;
        focusAnchorTarget(window.location.hash, { mode: "inpage" });
      });
    };
    window.addEventListener("hashchange", scheduleHashFocus);
    window.addEventListener("popstate", scheduleHashFocus);
    window.navigation?.addEventListener("navigatesuccess", scheduleHashFocus);

    window.addEventListener("pageshow", (e) => {
      if (e.persisted && window.location?.hash) {
        focusAnchorTarget(window.location.hash, { mode: "arrival" });
      }
    });

    if (window.location?.hash) {
      const boot = () => focusAnchorTarget(window.location.hash, { mode: "arrival" });
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot, { once: true });
      } else {
        boot();
      }
    }
  }
  initAnchorFocus();

  const STALE_SCROLL_KEY = "stale-reload-scroll-y";

  function extractQueryVer(url) {
    const s = String(url || "");
    const i = s.indexOf("?v=");
    return i < 0 ? "" : s.slice(i + 3).split("&")[0].split("#")[0];
  }

  function readMetaVal(doc, name) {
    return doc?.querySelector?.(`meta[name="${name}"]`)?.getAttribute("content") || "";
  }

  function readAttr(doc, sel, attr) {
    const el = doc?.querySelector?.(sel);
    return el ? (el.getAttribute(attr) || "") : "";
  }

  function readVersionFromDoc(doc) {
    return {
      pageVer: readMetaVal(doc, PAGE_VER_META),
      machineHash: readMetaVal(doc, MACHINE_HASH_META),
      jsVer: extractQueryVer(readAttr(doc, JS_VER_SELECTOR, "src")),
    };
  }

  function matchAttr(html, re) {
    const m = re.exec(html || "");
    return m ? m[1] : "";
  }

  function escapeMetaRe(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function parseTagAttrs(tag) {
    const attrs = {};
    const re = /\b([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let m;
    while ((m = re.exec(tag)) !== null) {
      attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
    }
    return attrs;
  }

  function matchesScriptSelector(attrs, selector) {
    const s = String(selector || "").trim();
    if (!s) return false;
    const idMatch = /#([a-zA-Z0-9_-]+)/.exec(s);
    if (idMatch && attrs.id !== idMatch[1]) return false;
    const attrRe = /\[([a-zA-Z_:][a-zA-Z0-9_.:-]*)(?:([*^$]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]]+)))?\]/g;
    let matchedAny = Boolean(idMatch);
    let m;
    while ((m = attrRe.exec(s)) !== null) {
      matchedAny = true;
      const name = m[1].toLowerCase();
      if (!(name in attrs)) return false;
      const op = m[2];
      if (!op) continue;
      const expected = m[3] ?? m[4] ?? (m[5] || "").trim();
      const actual = attrs[name];
      if (op === "=" && actual !== expected) return false;
      if (op === "*=" && !actual.includes(expected)) return false;
      if (op === "^=" && !actual.startsWith(expected)) return false;
      if (op === "$=" && !actual.endsWith(expected)) return false;
    }
    return matchedAny;
  }

  function matchScriptSrcFromHtml(html, selector) {
    const tagRe = /<script\b([^>]*)>/gi;
    let m;
    while ((m = tagRe.exec(html || "")) !== null) {
      const attrs = parseTagAttrs(m[1]);
      if (attrs.src && matchesScriptSelector(attrs, selector)) return attrs.src;
    }
    return "";
  }

  function readVersionFromHtml(html) {
    const pv = escapeMetaRe(PAGE_VER_META);
    const mh = escapeMetaRe(MACHINE_HASH_META);
    return {
      pageVer: matchAttr(html, new RegExp(`<meta\\s+name="${pv}"\\s+content="([^"]+)"`, "i")),
      machineHash: matchAttr(html, new RegExp(`<meta\\s+name="${mh}"\\s+content="([^"]+)"`, "i")),
      jsVer: extractQueryVer(matchScriptSrcFromHtml(html, JS_VER_SELECTOR)),
    };
  }

  // 只用两个量判定：html 自哈希（page-ver）管「内容」，Birthright 哈希（machine-hash）管「非内容」。
  function isJsChanged(cached, remote) {
    return Boolean(cached.jsVer && remote.jsVer && cached.jsVer !== remote.jsVer);
  }

  function isContentChanged(cached, remote, hasBothMachine) {
    if (cached.pageVer && remote.pageVer) return cached.pageVer !== remote.pageVer;
    return MISSING_META_IS_STALE && !hasBothMachine;
  }

  function diffVersionModules(cached, remote) {
    const changed = [];
    const hasBothMachine = Boolean(cached.machineHash && remote.machineHash);
    if (isContentChanged(cached, remote, hasBothMachine)) changed.push("content");
    if (hasBothMachine && cached.machineHash !== remote.machineHash) changed.push("shell");
    if (isJsChanged(cached, remote)) changed.push("js");
    return changed;
  }

  function isToolPage() {
    if (document.body?.getAttribute?.("data-shell-mode") === "tool") return true;
    if (document.body?.getAttribute?.("data-slash-owner") === "tool") return true;
    const p = location.pathname || "";
    if (/(?:^|\/)tool(?:\/|$)/.test(p)) return true;
    return CUSTOM_TOOL_RE ? CUSTOM_TOOL_RE.test(p) : false;
  }

  const MODULE_LABELS = {
    content: READER_MSG.moduleContent,
    shell: READER_MSG.moduleShell,
    js: READER_MSG.moduleJs,
  };

  function buildStaleLabel(changed) {
    const sep = READER_MSG.listSep || ", ";
    const parts = changed.map((m) => MODULE_LABELS[m]).filter(Boolean);
    const detail = parts.length
      ? `${READER_MSG.detailOpen || " ("}${parts.join(sep)}${READER_MSG.detailClose || ")"}`
      : "";
    return t("staleMessage", { detail });
  }

  function saveReloadScroll() {
    try { sessionStorage.setItem(STALE_SCROLL_KEY, String(window.scrollY || 0)); } catch (_e) { return; }
  }

  function restoreReloadScroll() {
    try {
      const saved = sessionStorage.getItem(STALE_SCROLL_KEY);
      if (saved === null) return;
      sessionStorage.removeItem(STALE_SCROLL_KEY);
      const y = Number(saved);
      if (Number.isFinite(y) && y > 0) {
        requestAnimationFrame(() => window.scrollTo(0, y));
      }
    } catch (_e) { return; }
  }

  function needsHardReload(changed) {
    if (changed.includes("js")) return true;
    if (isToolPage() && changed.includes("content")) return true;
    return false;
  }

  function applyModularRefresh(state, btn) {
    const { changed, html, path } = state;
    const stillSame = (location.pathname + location.search) === path;
    if (needsHardReload(changed) || !stillSame || !html || typeof window.__spaApplyHtml !== "function") {
      saveReloadScroll();
      location.reload();
      return;
    }
    btn.classList.add("is-spinning");
    Promise.resolve(window.__spaApplyHtml(html, { keepScroll: true, modules: changed }))
      .then((ok) => {
        if (!ok) {
          saveReloadScroll();
          location.reload();
          return;
        }
        state.changed = [];
        state.html = "";
        updateStaleIndicator(state);
      })
      .finally(() => btn.classList.remove("is-spinning"));
  }

  function updateStaleIndicator(state) {
    const bar = document.getElementById("stale-page-indicator");
    if (!bar) return;
    const textEl = bar.querySelector(".stale-top-indicator__text");
    const show = state.changed.length > 0;
    bar.hidden = !show;
    if (show && textEl) textEl.textContent = buildStaleLabel(state.changed);
  }

  function initStaleCheck() {
    if (!STALE_ENABLED) return;
    restoreReloadScroll();
    const state = { changed: [], html: "", path: "" };
    const btn = document.getElementById("stale-refresh-btn");
    if (btn) btn.addEventListener("click", () => applyModularRefresh(state, btn));
    if (typeof fetch !== "function") return;

    let lastCheckAt = 0;
    let inFlight = false;
    const checkLocalMissing = () => {
      const cached = readVersionFromDoc(document);
      if (MISSING_META_IS_STALE && !cached.pageVer && !cached.machineHash) {
        state.changed = ["content"];
        state.html = "";
        state.path = location.pathname + location.search;
        updateStaleIndicator(state);
      }
      return cached;
    };
    const setStaleState = (changed, html, checkPath) => {
      state.changed = changed;
      state.html = changed.length ? html : "";
      state.path = checkPath;
      updateStaleIndicator(state);
    };
    const clearState = () => setStaleState([], "", location.pathname + location.search);
    // 只有非内容（shell）变化时始终静默原地替换，不打扰读者；
    // SPA 切页刚进入时连 content 也一并无感应用。js 变更和工具页正文变更只提示不强刷。
    const canSilentApply = (changed, opts) => {
      if (!changed.length || needsHardReload(changed) || typeof window.__spaApplyHtml !== "function") return false;
      const shellOnly = changed.every((m) => m === "shell");
      return shellOnly || Boolean(opts?.autoApply);
    };
    const handleRemoteHtml = (html, cached, checkPath, opts) => {
      if (!html || (location.pathname + location.search) !== checkPath) return;
      const remote = readVersionFromHtml(html);
      const changed = diffVersionModules(cached, remote);
      if (canSilentApply(changed, opts)) {
        Promise.resolve(window.__spaApplyHtml(html, { keepScroll: true, modules: changed }))
          .then((ok) => (ok ? clearState() : setStaleState(changed, html, checkPath)));
        return;
      }
      setStaleState(changed, html, checkPath);
    };
    const run = (force, opts) => {
      const now = Date.now();
      if (inFlight || (!force && now - lastCheckAt < 15000)) return;
      const cached = checkLocalMissing();
      const checkPath = location.pathname + location.search;
      inFlight = true;
      lastCheckAt = now;
      fetch(checkPath, { cache: "reload", credentials: "same-origin" })
        .then((r) => (r.ok ? r.text() : ""))
        .then((html) => handleRemoteHtml(html, cached, checkPath, opts))
        .catch(() => {})
        .finally(() => { inFlight = false; });
    };
    window.__staleCheck = (force, opts) => run(Boolean(force), opts);
    window.__staleDiffModules = diffVersionModules;
    const schedule = () => setTimeout(() => run(true), 1500);
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") run(false);
    });
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) run(true);
    });
  }
  initStaleCheck();
})();

;
(/* disclosure-anchor: 深链接到收起面板时自动展开（独立插件模块，构建期内联） */
function () {
  "use strict";
  function openTarget(explicitHash) {
    var raw = explicitHash !== undefined && explicitHash !== null
      ? String(explicitHash).replace(/^#/, "")
      : window.location.hash.slice(1);
    if (!raw) return;
    var id;
    try { id = decodeURIComponent(raw); } catch (e) { id = raw; }
    var el = document.getElementById(id);
    if (!el) return;
    // 目标面板与它的祖先面板都要展开，否则目标仍然不可见
    var opened = false;
    for (var node = el; node; node = node.parentElement) {
      if (node.tagName === "DETAILS" && !node.open) { node.open = true; opened = true; }
    }
    // 展开改变了布局：原生锚点滚动按「展开前」几何算的落点已经不准，重滚一次。
    // rAF 等一帧，确保 <details> 展开（含 accordion 同组兄弟收起）的布局已完成；
    // 顶栏留白由 CSS 的 scroll-margin-top 提供。面板本就开着时不抢用户的滚动。
    if (opened) {
      requestAnimationFrame(function () {
        try { el.scrollIntoView({ block: "start" }); } catch (e) { el.scrollIntoView(); }
      });
    }
  }

  // SPA 换页钩子：只展开目标面板与祖先，不改写 location.hash（避免产生多余历史记录，spa-router 已 pushState）
  window.__disclosureOpen = function (hash) {
    openTarget(hash);
  };
  window.addEventListener("DOMContentLoaded", openTarget);
  window.addEventListener("hashchange", openTarget);
}());
;
// site-root.mjs —— 运行时探测部署根，修正部署在子路径时的相对链接。
//
// ## 为什么需要（2026-10-20 线上实测的 bug）
//
// 站点部署在 https://isui.ren/repo/S26-1_202609/，但托管层（EdgeOne）同时让
// **无前缀**路径 https://isui.ren/课程/电机学/index.html 也返回 200（同一份
// 文件两个 URL）。用户从搜索引擎/历史记录进入无前缀版本时：
//
//   · 页面里所有相对链接（../../../index.html）按**当前 URL** 解析；
//   · 在无前缀路径下，三级 ../ 一路退到域名根；
//   · 域名根是站长**另一个站点**（isui.ren/ 跳 /heart/）——
//     于是「首页」按钮把用户送出了课程站。
//
// ## 探测原理
//
// 每页构建期都埋了 body[data-site-path]（本页的**仓库相对路径**，如
// 课程/电机学/index.html）。把它与 location.pathname 做后缀对齐：
//
//   pathname = /repo/S26-1_202609/课程/电机学/index.html
//   sitePath =                课程/电机学/index.html
//   ⇒ 部署根 = /repo/S26-1_202609/
//
//   pathname = /课程/电机学/index.html（无前缀入口）
//   sitePath = 课程/电机学/index.html
//   ⇒ 实际根 = /——链接的相对解析虽然自洽，但用户此刻在**镜像入口**上：
//     侧栏「首页」(../../../index.html) 会退到域名根，命中站长另一个站。
//
// 所以光探测实际根不够，还要知道**正式根**（构建期由 CANONICAL_BASE 埋进
// <html data-canonical-root>）。实际根 ≠ 正式根时，把站内链接全部规范到
// 正式根——顺带把镜像入口的用户带回主入口，URL 统一后 SW 缓存、历史记录、
// 分享链接也不再分裂成两套。
//
// ## 用法（构建期注入，首次加载最早执行）
//
//   fixSiteRoot();            // 探测 + 重写链接 + 给 <html data-root> 换绝对值
//   siteRoot()                // → "/repo/S26-1_202609/"（恒以 / 开头，恒以 / 结尾）
//
// SPA 换页后 data-site-path 会更新，但部署根不变——探测一次即可。
// 幂等：重复调用无副作用。
//
// ## 可拆卸
//
// 删掉本文件与 build.mjs 注入行即回退。部署在域名根（GitHub Pages 项目页之外
// 的场景）时探测结果为 "/"，全部操作退化为 no-op。

/**
 * 探测部署根。
 * 返回以 / 开头、以 / 结尾的绝对路径；无法探测时返回 null。
 */
function detectSiteRoot() {
  const decodePathname = () => {
    try { return decodeURIComponent(location.pathname); } catch { return location.pathname; }
  };
  const matchDirFallback = (pathname, sp) => {
    const dir = sp.replace(/[^/]*$/, '');
    const di = dir ? pathname.lastIndexOf(dir) : -1;
    return di >= 0 ? ensureSlash(pathname.slice(0, di)) : null;
  };
  const sp = document.body?.getAttribute('data-site-path') || '';
  if (!sp) return null;
  const pathname = decodePathname();
  const idx = pathname.lastIndexOf(sp);
  if (idx >= 0 && idx + sp.length === pathname.length) return ensureSlash(pathname.slice(0, idx));
  if (/^index\.html$/.test(sp)) return ensureSlash(pathname);
  return matchDirFallback(pathname, sp);
}

function ensureSlash(s) {
  if (!s) return '/';
  if (s.charAt(s.length - 1) !== '/') s += '/';
  return s;
}

/** 惰性缓存（部署根在一次加载内不变）。 */
let cached = null;
let detected = false;

/** 部署根（探测不出时回退到 /，即"部署在域名根"的原行为）。 */
function siteRoot() {
  if (!detected) { cached = detectSiteRoot() || '/'; detected = true; }
  return cached;
}

/**
 * 重写页面里的站内链接为「部署根 + 仓库相对路径」。
 *
 * 只动三类**本站**元素（其它一律不碰）：
 *   · <a data-path=…>        侧栏导航项（构建期带仓库相对路径）
 *   · a[href^=相对路径] 内的 .sidebar-brand / .top-bar-mobile-title / 面包屑
 *     —— 这些没有 data-path，用「当前 data-root 相对值 + 本页深度」反推
 *   · <html data-root>        改成绝对根，SPA 与 drawer-sync 后续直接用
 *
 * 为什么不改所有 <a>：正文里的链接可能指外站、锚点、下载——批量改会误伤。
 * 只改构建期知道语义的那些。
 */
function fixSiteRoot() {
  const canonical = document.documentElement.getAttribute('data-canonical-root') || '/';
  const actual = siteRoot();
  // 实际根与正式根一致 → 一切正常，构建期相对链接本来就是对的
  if (actual === canonical) {
    if (canonical === '/') return;  // 部署在域名根，无镜像问题
    // 一致但仍把 data-root 换成绝对值：SPA/drawer-sync 拼路径更稳
    document.documentElement.setAttribute('data-root', canonical);
    rewriteLinks(canonical);
    return;
  }
  // 实际根 ≠ 正式根 = 用户在镜像入口（如无前缀路径）。
  // 规范到正式根：链接全部指向主入口，点击即回到正确路径。
  document.documentElement.setAttribute('data-root', canonical);
  rewriteLinks(canonical);
}

/**
 * 把站内链接重写为「部署根 + 仓库相对路径」。
 * 只动构建期知道语义的三类元素，不碰正文链接（可能指外站/锚点/下载）。
 */
function rewriteLinks(root) {
  const rewriteRelativeNav = (a, actual) => {
    const href = a.getAttribute('href');
    if (!href || /^(https?:|mailto:|#|javascript:)/i.test(href)) return;
    try {
      const abs = new URL(href, location.href);
      if (abs.origin !== location.origin) return;
      let rel = abs.pathname;
      if (actual && actual !== '/' && rel.startsWith(actual)) rel = rel.slice(actual.length);
      a.setAttribute('href', root + rel.replace(/^\/+/, ''));
    } catch (_e) { /* 坏 href 跳过 */ }
  };
  for (const link of document.querySelectorAll('a[data-path]')) {
    const dp = link.getAttribute('data-path');
    if (dp) link.setAttribute('href', root + dp);
  }
  const navs = document.querySelectorAll('.sidebar-brand, .top-bar-mobile-title, .top-bar-breadcrumbs a:not([data-path]), .paging-card:not([data-path])');
  const actual = siteRoot();
  for (const a of navs) rewriteRelativeNav(a, actual);
}

// 全局暴露（写盘为 <script defer>，非 module；构建期、首屏延迟执行与测试都可调用）
if (typeof window !== 'undefined') {
  window.__siteRoot = { detectSiteRoot: detectSiteRoot, siteRoot: siteRoot, fixSiteRoot: fixSiteRoot };
  window.fixSiteRoot = fixSiteRoot;
  window.siteRoot = siteRoot;
  if (typeof document !== 'undefined' && document.body) {
    try { fixSiteRoot(); } catch (_e) { /* 探测失败保持构建期相对路径 */ }
  }
}

;
(function () {
"use strict";
if (typeof window === "undefined" || window.__navStructure) return;
var NAV_JSON_ID = "nav-structure-json";
var PAGES_JSON_ID = "site-pages-json";
var nodeKey = function nodeKey(node, htmlSpace) {
  return htmlSpace ? node.href : node.path;
};
var isActive = function isActive(node, target, htmlSpace) {
  const key = nodeKey(node, htmlSpace);
  return Boolean(key && key === target);
};
var isExpanded = function isExpanded(node, target, htmlSpace) {
  if (!node) return false;
  if (node.depth === 0 && node.label === '课程总览') return true;
  if (isActive(node, target, htmlSpace)) return true;
  if (node.children) return node.children.some((c) => isExpanded(c, target, htmlSpace));
  return false;
};
var collectActive = function collectActive(nodes, target, htmlSpace) {
  const activeIds = [];
  const expandedIds = [];
  (function walk(arr) {
    for (const n of arr || []) {
      if (isActive(n, target, htmlSpace)) activeIds.push(n.id);
      if (isExpanded(n, target, htmlSpace)) expandedIds.push(n.id);
      if (n.children) walk(n.children);
    }
  })(nodes);
  return { activeIds, expandedIds };
};
var navPromise = null;
var pagesPromise = null;

function escAttr(s) {
  return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function resolveSiteUrl(attrName) {
  var docEl = document.documentElement;
  if (!docEl) return null;
  var rel = docEl.getAttribute(attrName);
  if (!rel) return null;
  var root = docEl.getAttribute("data-root") || "./";
  return new URL(root + rel, location.href).href;
}

function readNavJson() {
  if (window.__siteNavData && Array.isArray(window.__siteNavData.nodes)) {
    return window.__siteNavData;
  }
  try {
    var tag = document.getElementById(NAV_JSON_ID);
    if (!tag) return null;
    var data = JSON.parse(tag.textContent || "");
    if (data && Array.isArray(data.nodes)) {
      window.__siteNavData = data;
      return data;
    }
    return null;
  } catch (e) { return null; }
}

function readPagesJson() {
  if (Array.isArray(window.__sitePagesData)) return window.__sitePagesData;
  try {
    var tag = document.getElementById(PAGES_JSON_ID);
    if (!tag) return null;
    var data = JSON.parse(tag.textContent || "");
    if (Array.isArray(data)) {
      window.__sitePagesData = data;
      return data;
    }
    return null;
  } catch (e) { return null; }
}

function loadNavJson() {
  var sync = readNavJson();
  if (sync) return Promise.resolve(sync);
  if (navPromise) return navPromise;
  var url = resolveSiteUrl("data-nav-path");
  if (!url) return Promise.resolve(null);
  navPromise = fetch(url, { credentials: "same-origin" })
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (data) {
      if (data && Array.isArray(data.nodes)) {
        window.__siteNavData = data;
        return data;
      }
      navPromise = null;
      return null;
    })
    .catch(function () { navPromise = null; return null; });
  return navPromise;
}

function loadPagesJson() {
  var sync = readPagesJson();
  if (sync) return Promise.resolve(sync);
  if (pagesPromise) return pagesPromise;
  var url = resolveSiteUrl("data-pages-path");
  if (!url) return Promise.resolve(null);
  pagesPromise = fetch(url, { credentials: "same-origin" })
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (data) {
      if (Array.isArray(data)) {
        window.__sitePagesData = data;
        return data;
      }
      pagesPromise = null;
      return null;
    })
    .catch(function () { pagesPromise = null; return null; });
  return pagesPromise;
}

function findNode(nodes, id) {
  for (var i = 0; i < (nodes || []).length; i++) {
    var n = nodes[i];
    if (n.id === id) return n;
    if (n.children) {
      var hit = findNode(n.children, id);
      if (hit) return hit;
    }
  }
  return null;
}

function renderListHtml(nodes, target, rootRel, recursive, expandedSet) {
  var out = '<ul class="drawer-nav-list">';
  for (var i = 0; i < (nodes || []).length; i++) {
    var node = nodes[i];
    var hasChildren = !!(node.children && node.children.length > 0);
    var nodeActive = target != null ? isActive(node, target, true) : false;
    var nodeExpanded = expandedSet ? !!expandedSet[node.id] : (target != null ? isExpanded(node, target, true) : false);
    if (hasChildren) {
      var titleHtml = node.indexHref
        ? '<a href="' + escAttr(rootRel + node.indexHref) + '" data-path="' + escAttr(node.indexHref) + '" class="drawer-nav-link"><span>' + node.label + '</span></a>'
        : '<span class="drawer-section-title-text">' + node.label + '</span>';
      var eager = recursive || nodeExpanded;
      var innerHtml = eager ? renderListHtml(node.children, target, rootRel, recursive, expandedSet) : "";
      var lazyAttr = eager ? "" : ' data-nav-lazy="1"';
      out += '<li class="drawer-nav-group ' + (nodeActive ? "active " : "") + (nodeExpanded ? "expanded" : "collapsed") + '" data-node-id="' + escAttr(node.id) + '"' + lazyAttr + '>'
        + '<div class="nav-group-header ' + (node.indexHref ? "" : "nav-header-clickable") + '">'
        + titleHtml
        + '<button class="nav-collapse-btn" aria-label="折叠或展开 ' + escAttr(node.label) + '" title="折叠/展开">'
        + '<svg class="chevron-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M9 18l6-6-6-6"/></svg>'
        + '</button></div>'
        + '<div class="nav-nested-wrapper"><div class="nav-nested">' + innerHtml + '</div></div></li>';
    } else if (node.href) {
      out += '<li class="drawer-nav-item ' + (nodeActive ? "active" : "") + '" data-node-id="' + escAttr(node.id) + '">'
        + '<a href="' + escAttr(rootRel + node.href) + '" data-path="' + escAttr(node.href) + '" class="drawer-nav-link">'
        + '<span>' + node.label + '</span></a></li>';
    } else {
      out += '<li class="drawer-section-title" data-node-id="' + escAttr(node.id) + '">' + node.label + '</li>';
    }
  }
  out += "</ul>";
  return out;
}

function hydrateGroupEl(groupLi, nodes, recursive, expandedSet) {
  if (!groupLi || !nodes) return false;
  if (!groupLi.hasAttribute("data-nav-lazy")) {
    if (recursive) {
      var nestedLazies = groupLi.querySelectorAll("li[data-nav-lazy='1']");
      for (var k = 0; k < nestedLazies.length; k++) {
        hydrateGroupEl(nestedLazies[k], nodes, true, expandedSet);
      }
    }
    return true;
  }
  var id = groupLi.getAttribute("data-node-id");
  var node = findNode(nodes, id);
  var container = groupLi.querySelector(":scope > .nav-nested-wrapper > .nav-nested");
  if (!node || !node.children || !container) {
    groupLi.removeAttribute("data-nav-lazy");
    return false;
  }
  var target = document.body ? (document.body.getAttribute("data-site-path") || "") : "";
  var rootRel = (document.documentElement && document.documentElement.getAttribute("data-root")) || "./";
  container.innerHTML = renderListHtml(node.children, target, rootRel, recursive, expandedSet);
  groupLi.removeAttribute("data-nav-lazy");
  return true;
}

function hydrateIdsSync(nodes, ids) {
  if (!nodes || !ids || !ids.length) return;
  var expSet = {};
  for (var i = 0; i < ids.length; i++) expSet[ids[i]] = 1;
  // 按从外到内顺序水合（数组里祖先先于后代），确保父级渲染出子级 DOM 后再继续向下。
  var progress = true;
  while (progress) {
    progress = false;
    for (var j = 0; j < ids.length; j++) {
      var el = document.querySelector('li[data-node-id="' + ids[j].replace(/"/g, '\"') + '"][data-nav-lazy="1"]');
      if (el && hydrateGroupEl(el, nodes, false, expSet)) progress = true;
    }
  }
}

function ensureHydrated(groupLi) {
  if (!groupLi || !groupLi.hasAttribute("data-nav-lazy")) return Promise.resolve(true);
  return loadNavJson().then(function (data) {
    if (!data || !data.nodes) return false;
    return hydrateGroupEl(groupLi, data.nodes, false, null);
  });
}

function hydrateAll() {
  return loadNavJson().then(function (data) {
    if (!data || !data.nodes) return false;
    var lazies = document.querySelectorAll("li[data-nav-lazy='1']");
    for (var i = 0; i < lazies.length; i++) {
      hydrateGroupEl(lazies[i], data.nodes, true, null);
    }
    return true;
  });
}

function resetCache() {
  window.__siteNavData = null;
  window.__sitePagesData = null;
  navPromise = null;
  pagesPromise = null;
}

window.__navStructure = {
  NAV_JSON_ID: NAV_JSON_ID,
  PAGES_JSON_ID: PAGES_JSON_ID,
  readNavJson: readNavJson,
  readPagesJson: readPagesJson,
  loadNavJson: loadNavJson,
  loadPagesJson: loadPagesJson,
  resetCache: resetCache,
  collectActive: collectActive,
  hydrateIdsSync: hydrateIdsSync,
  ensureHydrated: ensureHydrated,
  hydrateAll: hydrateAll
};
})();
;
(function () {
"use strict";
if (typeof window === "undefined" || window.__drawerSync) return;

var MOBILE_MAX = 860; // 与 shirone-reader.css 的断点一致

/** active/expanded 重算：读 JSON + 按需水合新激活分支 + 对齐 data-node-id。 */
function applyJson(json) {
  var nav = window.__navStructure;
  if (!json || !json.nodes) return undefined; // 无侧栏形状 ⇒ 不动（保留烘焙态）
  var here = document.body.getAttribute("data-site-path") || "";
  // 共享判定（html 空间）——与构建期 activeIds 同一份实现。
  var state = nav.collectActive(json.nodes, here, true);
  if (typeof nav.hydrateIdsSync === "function") {
    nav.hydrateIdsSync(json.nodes, state.expandedIds);
  }
  var activeIds = {}; for (var i = 0; i < state.activeIds.length; i++) activeIds[state.activeIds[i]] = 1;
  var expandedIds = {}; for (var k = 0; k < state.expandedIds.length; k++) expandedIds[state.expandedIds[k]] = 1;

  var lis = document.querySelectorAll("li[data-node-id]");
  var hit = null;
  for (var j = 0; j < lis.length; j++) {
    var li = lis[j];
    var id = li.getAttribute("data-node-id");
    var on = !!activeIds[id];
    var isGroup = li.classList.contains("drawer-nav-group");
    var liActive = on;
    var liExpanded = isGroup && !!expandedIds[id];
    li.classList.toggle("active", liActive);
    if (isGroup) {
      if (!li.hasAttribute("data-nav-manual")) {
        li.classList.toggle("expanded", liExpanded);
        li.classList.toggle("collapsed", !liExpanded);
      } else if (liExpanded) {
        li.classList.add("expanded");
        li.classList.remove("collapsed");
      }
    }
    if (liActive && !hit) hit = li.querySelector("a.drawer-nav-link");
  }
  return hit;
}

function recompute() {
  var nav = window.__navStructure;
  var json = nav?.readNavJson ? nav.readNavJson() : null;
  if (json && json.nodes) return applyJson(json);
  return undefined;
}

/** 抽屉滚动到 active 链接可见（居中最佳，clamp 兜底）。 */
function scrollIntoView(link) {
  if (!link) return;
  var area = document.querySelector(".drawer-nav-scroll-area");
  if (!area) return;
  var lr = link.getBoundingClientRect();
  var ar = area.getBoundingClientRect();
  // 链接不在抽屉视口内 ⇒ 滚到居中
  if (lr.top < ar.top || lr.bottom > ar.bottom) {
    area.scrollTop += (lr.top + lr.height / 2) - (ar.top + ar.height / 2);
  }
}

function isMobile() { return window.innerWidth <= MOBILE_MAX; }

/** SPA 换页后：手机关抽屉 → 重算并按需水合新路径 → （重开时）滚到高亮。 */
function onNavigate() {
  if (isMobile()) {
    var d = document.querySelector(".m3-drawer");
    var b = document.querySelector(".drawer-backdrop");
    if (d && d.classList.contains("open")) {
      d.classList.remove("open");
      if (b) b.classList.remove("open");
    }
  }
  var nav = window.__navStructure;
  var finish = function (hit) {
    if (isMobile() && hit) scrollIntoView(hit);
  };
  var cached = nav?.readNavJson ? nav.readNavJson() : null;
  if (cached && cached.nodes) {
    finish(applyJson(cached));
  } else if (nav?.loadNavJson) {
    nav.loadNavJson().then(function (data) { finish(applyJson(data)); });
  }
}

/** 手动刷新：重算 + 滚动（无论端）。 */
function sync() {
  var nav = window.__navStructure;
  var cached = nav?.readNavJson ? nav.readNavJson() : null;
  if (cached && cached.nodes) {
    scrollIntoView(applyJson(cached));
  } else if (nav?.loadNavJson) {
    nav.loadNavJson().then(function (data) { scrollIntoView(applyJson(data)); });
  }
}

window.__drawerSync = { onNavigate: onNavigate, sync: sync };

// 首屏仅当 nav JSON 已同步可用（内嵌块或测试）时自调；正常访问已由构建期按当前页直出 active/expanded，不触发额外网络请求。
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", function () {
    try { recompute(); } catch (e) { /* 不动 */ }
  });
} else {
  try { recompute(); } catch (e) { /* 不动 */ }
}
})();
;
(function () {
"use strict";
try {
  if (localStorage.getItem("sw_killed") === "1") return;
} catch (e) { /* 无 localStorage（隐私模式）——每次都扫，无害 */ }

// 无 ServiceWorker API 的环境（老浏览器/非安全上下文）只剩 caches 可清
var sweep = [];

if ("serviceWorker" in navigator && navigator.serviceWorker.getRegistrations) {
  sweep.push(navigator.serviceWorker.getRegistrations().then(function (regs) {
    return Promise.all(regs.map(function (r) {
      return r.unregister().catch(function () { /* 单个失败不挡其余 */ });
    }));
  }));
}

if ("caches" in window && window.caches.keys) {
  sweep.push(window.caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) {
      return window.caches.delete(k).catch(function () { /* 同上 */ });
    }));
  }));
}

Promise.all(sweep).then(function () {
  try { localStorage.setItem("sw_killed", "1"); } catch (e) { /* 标记失败就下次再扫 */ }
}).catch(function () { /* 清理失败不打扰页面 */ });
})();