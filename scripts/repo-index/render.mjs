/**
 * Self-contained HTML renderer for https://isui.ren/repo/.
 * Stone-paper editorial design aligned with /heart/, zero external runtime requests.
 */

import { formatUtcTimestamp } from "./inventory.mjs";

const CATEGORY_LABELS = {
  all: "全部",
  site: "站点",
  app: "应用",
  tool: "工具",
  other: "其他",
};

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeJsonScript(data) {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

function fallbackIconSvg() {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>`;
}

function renderCard(item) {
  const showSlug = item.title !== item.name;
  const searchHaystack = [
    item.name,
    item.title,
    item.summary,
    item.language || "",
    ...(item.technologies || []),
  ]
    .join(" ")
    .toLowerCase();

  const iconHtml = item.icon
    ? `<img src="${escapeHtml(item.icon)}" alt="" width="24" height="24" loading="lazy" decoding="async" />`
    : fallbackIconSvg();

  const mirrorBadge = item.accelerated
    ? `<a class="badge badge-acc" href="${escapeHtml(item.mirrorUrl)}">⚡ /repo/${escapeHtml(item.name)}/</a>`
    : item.pages === "ready"
      ? `<a class="badge badge-pages" href="${escapeHtml(item.mirrorUrl)}">Pages /repo/${escapeHtml(item.name)}/</a>`
      : item.pages === "pending"
        ? `<span class="badge badge-pending">Pages 构建中</span>`
        : "";

  const langTag = item.language
    ? `<span class="meta-pill">${escapeHtml(item.language)}</span>`
    : "";

  const techHtml = (item.technologies || [])
    .slice(0, 4)
    .map((t) => `<span class="tech-tag">${escapeHtml(t)}</span>`)
    .join("");

  const visitBtn =
    item.website && item.website !== item.repository
      ? `<a class="action-link action-primary" href="${escapeHtml(item.website)}"${
          item.website.startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : ""
        }>访问 ↗</a>`
      : "";

  return `<article class="repo-card${item.featured ? " is-featured" : ""}" data-category="${escapeHtml(
    item.category,
  )}" data-mirror="${item.accelerated || item.pages === "ready" ? "1" : "0"}" data-search="${escapeHtml(
    searchHaystack,
  )}">
  <div class="card-head">
    <div class="card-id">
      <span class="card-icon">${iconHtml}</span>
      <div>
        <h2 class="card-title"><a href="${escapeHtml(item.repository)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
          item.title,
        )}</a></h2>
        ${showSlug ? `<div class="card-slug">${escapeHtml(item.name)}</div>` : ""}
      </div>
    </div>
    ${mirrorBadge}
  </div>
  <p class="card-summary">${escapeHtml(item.summary || "Public repository under ArchivalEra.")}</p>
  <div class="card-meta">
    <div class="meta-left">
      ${langTag}
      ${item.pushedDate ? `<span class="meta-date" title="Last pushed">${escapeHtml(item.pushedDate)}</span>` : ""}
    </div>
    <div class="card-actions">
      ${visitBtn}
      <a class="action-link" href="${escapeHtml(item.repository)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
    </div>
  </div>
  ${techHtml ? `<div class="card-tech">${techHtml}</div>` : ""}
</article>`;
}

export function renderRepoPage({ items, generatedAt }) {
  const readyCount = items.filter((i) => i.accelerated || i.pages === "ready").length;
  const accCount = items.filter((i) => i.accelerated).length;
  const categories = ["all", ...new Set(items.map((i) => i.category))];
  const counts = new Map([["all", items.length]]);
  for (const item of items) {
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }

  const filterButtons = categories
    .map((key) => {
      const label = CATEGORY_LABELS[key] || key;
      const count = counts.get(key) ?? 0;
      const active = key === "all" ? " is-active" : "";
      const pressed = key === "all" ? "true" : "false";
      return `<button type="button" class="filter-pill${active}" data-cat="${escapeHtml(
        key,
      )}" aria-pressed="${pressed}">${escapeHtml(label)} <span class="pill-count">${count}</span></button>`;
    })
    .join("");

  const cardsHtml = items.map(renderCard).join("\n");
  const updatedLabel = formatUtcTimestamp(generatedAt);

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Repositories · isui.ren/repo</title>
  <meta name="description" content="ArchivalEra public repositories, builds, and EdgeOne /repo/ mirrors." />
  <link rel="icon" href="/logo.svg" type="image/svg+xml" />
  <style>
    :root {
      --bg: #f6efe7;
      --surface: rgba(255, 252, 248, 0.78);
      --surface-hover: rgba(255, 253, 250, 0.96);
      --ink: #1e1d24;
      --ink-muted: #65626d;
      --line: rgba(30, 29, 36, 0.12);
      --line-strong: rgba(30, 29, 36, 0.28);
      --accent: #2c4a6b;
      --accent-soft: rgba(44, 74, 107, 0.1);
      --ok: #1f6b47;
      --ok-soft: rgba(31, 107, 71, 0.12);
      --warn: #8c5a18;
      --warn-soft: rgba(140, 90, 24, 0.12);
      --font-sans: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #141418;
        --surface: rgba(28, 28, 34, 0.85);
        --surface-hover: rgba(36, 36, 44, 0.96);
        --ink: #ebe7e0;
        --ink-muted: #9e9aa5;
        --line: rgba(235, 231, 224, 0.12);
        --line-strong: rgba(235, 231, 224, 0.28);
        --accent: #8cb4e0;
        --accent-soft: rgba(140, 180, 224, 0.14);
        --ok: #70cf9c;
        --ok-soft: rgba(112, 207, 156, 0.14);
        --warn: #e2b165;
        --warn-soft: rgba(226, 177, 101, 0.14);
      }
    }
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100svh;
      background: var(--bg);
      color: var(--ink);
      font-family: var(--font-sans);
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; }
    :where(a, button, input):focus-visible {
      outline: 2px solid var(--ink);
      outline-offset: 2px;
      border-radius: 6px;
    }
    .wrap {
      max-width: 1040px;
      margin: 0 auto;
      padding: clamp(24px, 4vw, 48px) clamp(16px, 3vw, 28px) 64px;
    }
    .topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding-bottom: 18px;
      border-bottom: 1px solid var(--line);
      font-family: var(--font-mono);
      font-size: 13px;
      color: var(--ink-muted);
    }
    .nav-links {
      display: flex;
      gap: 16px;
      align-items: center;
    }
    .nav-links a {
      text-decoration: none;
      padding: 4px 8px;
      border-radius: 6px;
      transition: background-color 140ms ease, color 140ms ease;
    }
    .nav-links a:hover, .nav-links a.is-current {
      color: var(--ink);
      background: var(--line);
    }
    .hero {
      padding: 28px 0 22px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      flex-wrap: wrap;
      gap: 18px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: clamp(24px, 3.6vw, 34px);
      font-weight: 650;
      letter-spacing: -0.02em;
    }
    .subtitle {
      margin: 0;
      color: var(--ink-muted);
      font-size: 15px;
      line-height: 1.6;
    }
    .stats {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--ink-muted);
    }
    .stat-chip {
      padding: 5px 10px;
      border: 1px solid var(--line);
      border-radius: 999px;
      background: var(--surface);
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      justify-content: space-between;
      margin: 8px 0 24px;
    }
    .filter-group {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
    }
    .filter-pill {
      appearance: none;
      font: inherit;
      font-size: 13px;
      color: var(--ink-muted);
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 999px;
      padding: 6px 13px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: border-color 140ms ease, color 140ms ease, background-color 140ms ease;
    }
    .filter-pill:hover {
      border-color: var(--line-strong);
      color: var(--ink);
    }
    .filter-pill.is-active {
      background: var(--ink);
      color: var(--bg);
      border-color: var(--ink);
    }
    .pill-count {
      font-family: var(--font-mono);
      font-size: 11px;
      opacity: 0.78;
    }
    .search-controls {
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
    }
    .search-input {
      font: inherit;
      font-size: 13px;
      padding: 7px 12px;
      min-width: 210px;
      border-radius: 10px;
      border: 1px solid var(--line);
      background: var(--surface);
      color: var(--ink);
    }
    .search-input::placeholder { color: var(--ink-muted); }
    .mirror-toggle {
      font-size: 13px;
      color: var(--ink-muted);
      display: inline-flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      user-select: none;
    }
    .repo-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 14px;
    }
    .repo-card {
      background: var(--surface);
      border: 1px solid var(--line);
      border-radius: 14px;
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      transition: border-color 150ms ease, background-color 150ms ease, transform 150ms ease;
    }
    .repo-card:hover {
      border-color: var(--line-strong);
      background: var(--surface-hover);
      transform: translateY(-1px);
    }
    .repo-card[hidden] { display: none; }
    .card-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
    }
    .card-id {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .card-icon {
      width: 34px;
      height: 34px;
      flex: 0 0 34px;
      border-radius: 9px;
      border: 1px solid var(--line);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--bg);
      color: var(--ink-muted);
      overflow: hidden;
    }
    .card-icon img {
      width: 22px;
      height: 22px;
      object-fit: contain;
    }
    .card-title {
      margin: 0;
      font-size: 16px;
      font-weight: 600;
      line-height: 1.3;
      word-break: break-word;
    }
    .card-title a { text-decoration: none; }
    .card-title a:hover { text-decoration: underline; text-underline-offset: 3px; }
    .card-slug {
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--ink-muted);
      margin-top: 2px;
    }
    .badge {
      font-family: var(--font-mono);
      font-size: 11px;
      padding: 3px 8px;
      border-radius: 999px;
      text-decoration: none;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .badge-acc { background: var(--ok-soft); color: var(--ok); }
    .badge-pages { background: var(--accent-soft); color: var(--accent); }
    .badge-pending { background: var(--warn-soft); color: var(--warn); }
    .card-summary {
      margin: 0;
      font-size: 13.5px;
      line-height: 1.6;
      color: var(--ink-muted);
      flex: 1 1 auto;
    }
    .card-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      font-family: var(--font-mono);
      font-size: 12px;
    }
    .meta-left {
      display: flex;
      gap: 8px;
      align-items: center;
      color: var(--ink-muted);
    }
    .meta-pill {
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--line);
      color: var(--ink);
    }
    .card-actions {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .action-link {
      text-decoration: none;
      color: var(--ink-muted);
      font-weight: 500;
    }
    .action-link:hover { color: var(--ink); }
    .action-primary { color: var(--accent); }
    .card-tech {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding-top: 8px;
      border-top: 1px dashed var(--line);
    }
    .tech-tag {
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--ink-muted);
    }
    .tech-tag + .tech-tag::before {
      content: "·";
      margin-right: 6px;
      opacity: 0.6;
    }
    .empty-state {
      margin: 28px 0;
      padding: 28px;
      text-align: center;
      border: 1px dashed var(--line);
      border-radius: 14px;
      color: var(--ink-muted);
      font-size: 14px;
    }
    .site-foot {
      margin-top: 44px;
      padding-top: 18px;
      border-top: 1px solid var(--line);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--ink-muted);
    }
    .foot-links { display: flex; gap: 12px; flex-wrap: wrap; }
    .foot-links a { text-decoration: none; }
    .foot-links a:hover { color: var(--ink); }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="topbar">
      <span>isui.ren / repo</span>
      <nav class="nav-links" aria-label="Primary destinations">
        <a href="/heart/">/heart/</a>
        <a href="/repo/" class="is-current">/repo/</a>
        <a href="/tool/">/tool/</a>
        <a href="/Mijo/">/Mijo/</a>
        <a href="https://github.com/ArchivalEra" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
      </nav>
    </header>

    <section class="hero">
      <div>
        <h1>Repositories</h1>
        <p class="subtitle">ArchivalEra 公开代码仓与 EdgeOne <code>/repo/&lt;name&gt;/</code> 镜像总览。</p>
      </div>
      <div class="stats">
        <span class="stat-chip">${items.length} 仓库</span>
        <span class="stat-chip">${readyCount} 站点就绪</span>
        <span class="stat-chip">${accCount} 直连加速</span>
        <span class="stat-chip">更新于 ${escapeHtml(updatedLabel)}</span>
      </div>
    </section>

    <div class="toolbar">
      <div class="filter-group" id="category-filters" role="group" aria-label="Category filter">
        ${filterButtons}
      </div>
      <div class="search-controls">
        <input id="repo-search" class="search-input" type="search" placeholder="筛选仓库名、语言或简介..." aria-label="筛选仓库" />
        <label class="mirror-toggle">
          <input id="mirror-only" type="checkbox" />
          仅看可访问镜像
        </label>
      </div>
    </div>

    <main>
      <div class="repo-grid" id="repo-grid">
        ${cardsHtml}
      </div>
      <div id="empty-state" class="empty-state" hidden>没有匹配当前条件的仓库。</div>
    </main>

    <footer class="site-foot">
      <span>EdgeOne static index · mirror proxy via /repo/&lt;name&gt;/</span>
      <div class="foot-links">
        <a href="/heart/">Sanctuary</a>
        <a href="/Mijo/">Mijo</a>
        <a href="https://github.com/ArchivalEra/isui.ren-heart" target="_blank" rel="noopener noreferrer">Corresponding Source (AGPL-3.0)</a>
      </div>
    </footer>
  </div>

  <script id="repo-inventory-data" type="application/json">${escapeJsonScript({
    generatedAt,
    count: items.length,
  })}</script>
  <script>
    (function () {
      var activeCat = "all";
      var cards = Array.prototype.slice.call(document.querySelectorAll(".repo-card"));
      var pills = Array.prototype.slice.call(document.querySelectorAll(".filter-pill"));
      var searchInput = document.getElementById("repo-search");
      var mirrorOnly = document.getElementById("mirror-only");
      var emptyState = document.getElementById("empty-state");

      function applyFilters() {
        var q = (searchInput && searchInput.value || "").trim().toLowerCase();
        var onlyMirror = Boolean(mirrorOnly && mirrorOnly.checked);
        var visible = 0;

        for (var i = 0; i < cards.length; i++) {
          var card = cards[i];
          var catOk = activeCat === "all" || card.getAttribute("data-category") === activeCat;
          var mirrorOk = !onlyMirror || card.getAttribute("data-mirror") === "1";
          var hay = card.getAttribute("data-search") || "";
          var qOk = !q || hay.indexOf(q) !== -1;
          var show = catOk && mirrorOk && qOk;
          card.hidden = !show;
          if (show) visible++;
        }
        if (emptyState) emptyState.hidden = visible > 0;
      }

      for (var j = 0; j < pills.length; j++) {
        pills[j].addEventListener("click", function () {
          activeCat = this.getAttribute("data-cat") || "all";
          for (var k = 0; k < pills.length; k++) {
            var isAct = pills[k] === this;
            pills[k].classList.toggle("is-active", isAct);
            pills[k].setAttribute("aria-pressed", isAct ? "true" : "false");
          }
          applyFilters();
        });
      }

      if (searchInput) searchInput.addEventListener("input", applyFilters);
      if (mirrorOnly) mirrorOnly.addEventListener("change", applyFilters);
    })();
  </script>
</body>
</html>
`;
}
