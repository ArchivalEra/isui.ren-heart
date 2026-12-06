/**
 * Build-time GitHub repository inventory & curated merge logic for isui.ren/repo/.
 * Pure ES module with zero external dependencies.
 */

const DEFAULTS = {
  owner: "ArchivalEra",
  mirrorRepo: "isui.ren-heart",
  mirrorBranch: "deploy",
  mirrorDir: "repo",
  api: "https://api.github.com",
};

const ICON_CANDIDATES = [
  "icon.svg",
  ".github/icon.svg",
  "docs/icon.svg",
  "assets/icon.svg",
  "public/icon.svg",
  "icon.png",
  "docs/icon.png",
  "assets/icon.png",
  "public/icon.png",
];

const ICON_MIME = {
  svg: "image/svg+xml",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  ico: "image/x-icon",
};

const CATEGORY_RULES = [
  { key: "site", test: (f) => f.hasPages && /\.ren$|isui/i.test(f.name) },
  {
    key: "tool",
    test: (f) => ["Shell", "C", "C++", "Assembly", "Makefile"].includes(f.language ?? ""),
  },
  {
    key: "app",
    test: (f) =>
      ["Rust", "TypeScript", "JavaScript", "Go", "Python", "C#", "Kotlin", "Swift"].includes(
        f.language ?? "",
      ),
  },
];

const SITE_ICON_TIMEOUT_MS = 8000;
const API_TIMEOUT_MS = 12000;
const MAX_ICON_BYTES = 256 * 1024;

export function parseExclusions(text) {
  return String(text || "")
    .split("\n")
    .map((line) => line.split("#")[0].trim())
    .filter(Boolean);
}

export function selectDiscovered(listing, exclude = []) {
  const excluded = new Set(exclude);
  return (listing || [])
    .filter((r) => r && typeof r.name === "string" && r.name && !r.private && !r.fork && !excluded.has(r.name))
    .map((r) => r.name);
}

export function classifyPages(hasPages, status) {
  if (!hasPages) return "absent";
  if (status === "building" || status === "errored") return "pending";
  return "ready";
}

export function inferCategory(facts) {
  for (const rule of CATEGORY_RULES) {
    if (rule.test(facts)) return rule.key;
  }
  return "other";
}

export function sanitizeInventory(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.entries)) {
    return null;
  }
  const entries = raw.entries
    .filter(
      (item) =>
        item &&
        typeof item.name === "string" &&
        item.name.trim() !== "" &&
        (item.pages === "ready" || item.pages === "absent" || item.pages === "pending"),
    )
    .map((item) => ({
      name: item.name,
      pages: item.pages,
      accelerated: Boolean(item.accelerated),
      pushedAt: typeof item.pushedAt === "string" ? item.pushedAt : "",
      status: typeof item.status === "string" ? item.status : null,
      description: typeof item.description === "string" ? item.description : "",
      language: typeof item.language === "string" ? item.language : null,
      url: typeof item.url === "string" ? item.url : "",
      icon: typeof item.icon === "string" ? item.icon : "",
      siteIcon: typeof item.siteIcon === "string" ? item.siteIcon : "",
      category: typeof item.category === "string" ? item.category : "other",
    }));

  return {
    generatedAt: typeof raw.generatedAt === "string" ? raw.generatedAt : new Date().toISOString(),
    acceleratedDirs: Array.isArray(raw.acceleratedDirs)
      ? raw.acceleratedDirs.filter((d) => typeof d === "string")
      : [],
    entries,
  };
}

export function safeHttpUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return "";
  if (rawUrl.startsWith("/")) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

export function safeDataOrHttpIcon(rawIcon) {
  if (typeof rawIcon !== "string" || !rawIcon.trim()) return "";
  if (rawIcon.startsWith("data:image/")) return rawIcon;
  return safeHttpUrl(rawIcon);
}

/**
 * Merge curated repository metadata with the inventory snapshot.
 */
export function mergeProjects({ curated = [], inventory, exclusions = [] }) {
  const excluded = new Set(exclusions);
  const byName = new Map();
  for (const item of curated) {
    if (item && typeof item.name === "string" && !excluded.has(item.name)) {
      byName.set(item.name, item);
    }
  }

  const invEntries = (inventory?.entries ?? []).filter((e) => !excluded.has(e.name));
  const merged = invEntries.map((entry) => {
    const copy = byName.get(entry.name);
    const mirrorUrl =
      entry.accelerated || entry.pages === "ready" ? `/repo/${entry.name}/` : "";
    const liveUrl = safeHttpUrl(copy?.website) || mirrorUrl;
    const pushedDate = entry.pushedAt ? entry.pushedAt.slice(0, 10) : copy?.year || "";

    return {
      name: entry.name,
      title: copy?.title || entry.name,
      summary: copy?.summary || entry.description || "",
      category: copy?.category || entry.category || "other",
      language: entry.language || null,
      technologies: Array.isArray(copy?.technologies)
        ? copy.technologies
        : entry.language
          ? [entry.language]
          : [],
      featured: Boolean(copy?.featured || entry.accelerated),
      pages: entry.pages,
      accelerated: Boolean(entry.accelerated),
      mirrorUrl,
      website: liveUrl,
      repository: safeHttpUrl(entry.url) || `https://github.com/${DEFAULTS.owner}/${entry.name}`,
      pushedAt: entry.pushedAt,
      pushedDate,
      year: copy?.year || (entry.pushedAt ? entry.pushedAt.slice(0, 4) : ""),
      icon: safeDataOrHttpIcon(entry.siteIcon || entry.icon || copy?.icon || ""),
      hasSiteIcon: Boolean(entry.siteIcon),
    };
  });

  // Sort: accelerated first, then featured, then most recently pushed.
  return merged.sort((a, b) => {
    if (a.accelerated !== b.accelerated) return a.accelerated ? -1 : 1;
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return b.pushedAt.localeCompare(a.pushedAt);
  });
}

export function formatUtcTimestamp(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return String(iso || "");
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(
    date.getUTCHours(),
  )}:${pad(date.getUTCMinutes())} UTC`;
}

function extractIconHref(html) {
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  for (const tag of linkTags) {
    const rel = /\brel\s*=\s*["']?([^"'>]+)["']?/i.exec(tag);
    if (!rel || !/icon/i.test(rel[1])) continue;
    const href = /\bhref\s*=\s*["']([^"']+)["']/i.exec(tag);
    if (href && !href[1].startsWith("data:")) return href[1];
  }
  return "";
}

async function inlineRemoteIcon(url) {
  try {
    const resp = await fetch(url, {
      headers: { "User-Agent": "isui-repo-index/1.0" },
      signal: AbortSignal.timeout(SITE_ICON_TIMEOUT_MS),
    });
    if (!resp.ok) return "";
    const mime = (resp.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!mime.startsWith("image/")) return "";
    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.byteLength > MAX_ICON_BYTES) return "";
    return `data:${mime};base64,${buf.toString("base64")}`;
  } catch {
    return "";
  }
}

async function readSiteIcon(owner, name, hasPages) {
  const shortName = name.replace(/^isui\.ren-/, "");
  const candidates = [
    `https://isui.ren/repo/${name}/`,
    ...(shortName !== name ? [`https://isui.ren/${shortName}/`] : []),
    ...(hasPages ? [`https://${owner.toLowerCase()}.github.io/${name}/`] : []),
  ];
  for (const pageUrl of candidates) {
    try {
      const resp = await fetch(pageUrl, {
        headers: { "User-Agent": "isui-repo-index/1.0", Accept: "text/html,*/*" },
        signal: AbortSignal.timeout(SITE_ICON_TIMEOUT_MS),
      });
      if (!resp.ok) continue;
      if (!/html/i.test(resp.headers.get("content-type") ?? "")) continue;
      const html = await resp.text();
      const href = extractIconHref(html);
      if (!href) continue;
      const iconUrl = new URL(href, pageUrl).toString();
      const inlined = await inlineRemoteIcon(iconUrl);
      if (inlined) return inlined;
    } catch {
      /* unreachable site is an omission */
    }
  }
  return "";
}

export async function fetchLiveInventory({
  owner = DEFAULTS.owner,
  mirrorRepo = DEFAULTS.mirrorRepo,
  mirrorBranch = DEFAULTS.mirrorBranch,
  mirrorDir = DEFAULTS.mirrorDir,
  api = DEFAULTS.api,
  exclude = [],
  token = "",
} = {}) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "isui-repo-index/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const getJson = async (endpoint) => {
    const resp = await fetch(`${api}${endpoint}`, {
      headers,
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    if (!resp.ok) {
      return { ok: false, status: resp.status, data: null };
    }
    return { ok: true, status: resp.status, data: await resp.json() };
  };

  const listingRes = await getJson(`/users/${owner}/repos?per_page=100&type=owner&sort=pushed`);
  if (!listingRes.ok || !Array.isArray(listingRes.data)) {
    throw new Error(`GitHub repository list failed (HTTP ${listingRes.status})`);
  }

  const names = selectDiscovered(listingRes.data, exclude);
  if (names.length === 0) {
    throw new Error("No repositories selected from GitHub listing");
  }

  const mirrorRes = await getJson(`/repos/${owner}/${mirrorRepo}/contents/${mirrorDir}?ref=${mirrorBranch}`);
  const acceleratedDirs =
    mirrorRes.ok && Array.isArray(mirrorRes.data)
      ? mirrorRes.data.filter((d) => d && d.type === "dir" && typeof d.name === "string").map((d) => d.name)
      : [];
  const acceleratedSet = new Set(acceleratedDirs);

  const readRepoIcon = async (name) => {
    for (const candidate of ICON_CANDIDATES) {
      const iconRes = await getJson(`/repos/${owner}/${name}/contents/${candidate}`);
      if (!iconRes.ok || !iconRes.data || iconRes.data.type !== "file" || typeof iconRes.data.content !== "string") {
        continue;
      }
      const ext = candidate.split(".").pop()?.toLowerCase() ?? "";
      const mime = ICON_MIME[ext] ?? "application/octet-stream";
      return `data:${mime};base64,${iconRes.data.content.replace(/\s+/g, "")}`;
    }
    return "";
  };

  const rawByName = new Map(listingRes.data.map((r) => [r.name, r]));
  const entries = [];
  for (const name of names) {
    const repo = rawByName.get(name);
    if (!repo) continue;
    const hasPages = Boolean(repo.has_pages);
    let pagesStatus = null;
    if (hasPages) {
      const pagesRes = await getJson(`/repos/${owner}/${name}/pages`);
      if (pagesRes.ok && pagesRes.data && typeof pagesRes.data.status === "string") {
        pagesStatus = pagesRes.data.status;
      }
    }
    const language = typeof repo.language === "string" ? repo.language : null;
    const description = typeof repo.description === "string" ? repo.description : "";
    entries.push({
      name,
      pages: classifyPages(hasPages, pagesStatus),
      accelerated: acceleratedSet.has(name),
      pushedAt: typeof repo.pushed_at === "string" ? repo.pushed_at : "",
      status: pagesStatus,
      description,
      language,
      url: typeof repo.html_url === "string" ? repo.html_url : "",
      icon: await readRepoIcon(name),
      siteIcon: await readSiteIcon(owner, name, hasPages),
      category: inferCategory({ name, hasPages, language, description }),
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    acceleratedDirs,
    entries,
  };
}
