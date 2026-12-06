import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const WEB_UI_DIR = path.resolve(import.meta.dirname, "..");
const REPO_ROOT = path.resolve(WEB_UI_DIR, "..");
const DIST_DIR = path.join(WEB_UI_DIR, "dist");

const ALLOWED_DEP_LICENSES = new Map([
  ["MIT", "https://spdx.org/licenses/MIT.html"],
  ["ISC", "https://spdx.org/licenses/ISC.html"],
  ["Apache-2.0", "https://spdx.org/licenses/Apache-2.0.html"],
  ["BSD-2-Clause", "https://spdx.org/licenses/BSD-2-Clause.html"],
  ["BSD-3-Clause", "https://spdx.org/licenses/BSD-3-Clause.html"],
  ["AGPL-3.0-only", "https://spdx.org/licenses/AGPL-3.0-only.html"],
  ["AGPL-3.0-or-later", "https://spdx.org/licenses/AGPL-3.0-or-later.html"],
]);

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

function findLicenseFile(pkgDir) {
  const entries = fs.readdirSync(pkgDir);
  const match = entries.find((name) => /^licen[cs]e(\.(md|txt))?$/i.test(name));
  return match ? path.join(pkgDir, match) : null;
}

function normalizeRepoUrl(repo) {
  const raw = typeof repo === "string" ? repo : repo?.url;
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .trim()
    .replace(/^git\+/, "")
    .replace(/^ssh:\/\/git@github\.com\//, "https://github.com/")
    .replace(/^git:\/\/github\.com\//, "https://github.com/")
    .replace(/\.git$/, "");
  return cleaned.startsWith("https://") ? cleaned : null;
}

function extractCopyright(text) {
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (/^copyright\b/i.test(line) && line.length >= 10) {
      return line;
    }
  }
  return null;
}

function resolveImmutableSource() {
  const headSha = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: REPO_ROOT,
    encoding: "utf-8",
  }).trim();
  if (!/^[0-9a-f]{40}$/i.test(headSha)) {
    throw new Error(`Invalid git HEAD SHA for immutable l2 source pinning: ${headSha}`);
  }
  return `https://github.com/ArchivalEra/isui.ren-heart/commit/${headSha}`;
}

const pkg = readJson(path.join(WEB_UI_DIR, "package.json"));
const licenseId = String(pkg.license || "").trim();
if (licenseId !== "AGPL-3.0-only") {
  throw new Error(`Expected web-ui/package.json license AGPL-3.0-only, got: ${licenseId}`);
}

const rootLicensePath = path.join(REPO_ROOT, "LICENSE");
if (!fs.existsSync(rootLicensePath)) {
  throw new Error("Root LICENSE file missing");
}
fs.copyFileSync(rootLicensePath, path.join(DIST_DIR, "LICENSE"));

// Static-Contract l2 forbids legacy rights.json inside dist/
const legacyRightsPath = path.join(DIST_DIR, "rights.json");
if (fs.existsSync(legacyRightsPath)) {
  fs.rmSync(legacyRightsPath);
}

const runtimeDeps = Object.keys(pkg.dependencies || {});
const noticeChunks = [];
const components = {};

for (const dep of runtimeDeps.sort()) {
  const depDir = path.join(WEB_UI_DIR, "node_modules", dep);
  const depPkg = readJson(path.join(depDir, "package.json"));
  const depLicense = String(depPkg.license || "").trim();
  if (!ALLOWED_DEP_LICENSES.has(depLicense)) {
    throw new Error(`Incompatible or unapproved runtime dependency license: ${dep} (${depLicense})`);
  }
  const licFile = findLicenseFile(depDir);
  if (!licFile) {
    throw new Error(`Missing LICENSE file for runtime dependency ${dep}`);
  }
  const licText = fs.readFileSync(licFile, "utf-8").trim();
  noticeChunks.push(`=== ${dep}@${depPkg.version} (${depLicense}) ===\n\n${licText}\n`);

  const slug = dep
    .replace(/^@/, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const cp = extractCopyright(licText);
  const repoUrl = normalizeRepoUrl(depPkg.repository) || depPkg.homepage;
  components[slug] = {
    name: dep,
    version: String(depPkg.version || "").trim(),
    kind: "code",
    license: depLicense,
    licenseUrl: ALLOWED_DEP_LICENSES.get(depLicense),
    localLicense: "THIRD_PARTY_LICENSES.txt",
    ...(cp ? { copyright: cp } : {}),
    ...(typeof repoUrl === "string" && repoUrl.startsWith("https://") ? { source: repoUrl } : {}),
  };
}

if (noticeChunks.length > 0) {
  fs.writeFileSync(
    path.join(DIST_DIR, "THIRD_PARTY_LICENSES.txt"),
    noticeChunks.join("\n"),
    "utf-8",
  );
}

const l2Manifest = {
  schema: "l2.1",
  name: String(pkg.name || "isui-ren-web").trim(),
  version: String(pkg.version || "0.1.0").trim(),
  copyright: "Copyright (C) 2026 ArchivalEra",
  license: "AGPL-3.0-only",
  licenseUrl: "https://spdx.org/licenses/AGPL-3.0-only.html",
  localLicense: "LICENSE",
  source: resolveImmutableSource(),
  ...(Object.keys(components).length > 0 ? { components } : {}),
};

fs.writeFileSync(
  path.join(DIST_DIR, "licenses.json"),
  JSON.stringify(l2Manifest, null, 2) + "\n",
  "utf-8",
);
console.log("emit-rights: wrote dist/LICENSE, dist/THIRD_PARTY_LICENSES.txt, dist/licenses.json (l2.1)");
