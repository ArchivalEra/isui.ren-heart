import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  classifyPages,
  mergeProjects,
  parseExclusions,
  sanitizeInventory,
  selectDiscovered,
} from "./inventory.mjs";
import { escapeHtml, renderRepoPage } from "./render.mjs";

const HERE = import.meta.dirname;

test("parseExclusions strips comments and blanks", () => {
  const list = parseExclusions("# comment\nArchivalEra\n\n  utls  # inline comment\n");
  assert.deepEqual(list, ["ArchivalEra", "utls"]);
});

test("selectDiscovered skips private, fork, and excluded repos", () => {
  const names = selectDiscovered(
    [
      { name: "ArchivalEra", private: false, fork: false },
      { name: "secret-repo", private: true, fork: false },
      { name: "forked-repo", private: false, fork: true },
      { name: "isui.ren-heart", private: false, fork: false },
    ],
    ["ArchivalEra"],
  );
  assert.deepEqual(names, ["isui.ren-heart"]);
});

test("classifyPages distinguishes absent, pending, ready", () => {
  assert.equal(classifyPages(false, null), "absent");
  assert.equal(classifyPages(true, "building"), "pending");
  assert.equal(classifyPages(true, "errored"), "pending");
  assert.equal(classifyPages(true, "built"), "ready");
});

test("mergeProjects enriches inventory entries with curated metadata and siteIcon priority", () => {
  const inventory = sanitizeInventory({
    generatedAt: "2026-12-06T00:00:00Z",
    acceleratedDirs: ["S26-1_202609"],
    entries: [
      {
        name: "S26-1_202609",
        pages: "ready",
        accelerated: true,
        pushedAt: "2026-12-01T10:00:00Z",
        status: "built",
        description: "raw",
        language: "HTML",
        url: "https://github.com/ArchivalEra/S26-1_202609",
        icon: "data:image/png;base64,RAW",
        siteIcon: "data:image/png;base64,SITE",
        category: "app",
      },
      {
        name: "isui.ren-Bahnhof",
        pages: "absent",
        accelerated: false,
        pushedAt: "2026-11-01T10:00:00Z",
        status: null,
        description: "retired",
        language: "TypeScript",
        url: "https://github.com/ArchivalEra/isui.ren-Bahnhof",
        icon: "",
        siteIcon: "",
        category: "site",
      },
    ],
  });

  const merged = mergeProjects({
    curated: [
      {
        name: "S26-1_202609",
        title: "S26-1_202609",
        summary: "Curated summary",
        technologies: ["Node.js", "KaTeX"],
        website: "https://isui.ren/repo/S26-1_202609/",
      },
    ],
    inventory,
    exclusions: ["isui.ren-Bahnhof"],
  });

  assert.equal(merged.length, 1);
  assert.equal(merged[0].title, "S26-1_202609");
  assert.equal(merged[0].icon, "data:image/png;base64,SITE");
  assert.equal(merged[0].mirrorUrl, "/repo/S26-1_202609/");
});

test("renderRepoPage escapes untrusted fields and emits zero MangoMesa references", () => {
  const html = renderRepoPage({
    generatedAt: "2026-12-06T00:00:00Z",
    items: [
      {
        name: "demo-repo",
        title: "Demo <script>alert(1)</script>",
        summary: "Test </script><img src=x onerror=alert(1)>",
        category: "app",
        language: "Rust",
        technologies: ["Rust", "WASM"],
        featured: true,
        pages: "ready",
        accelerated: true,
        mirrorUrl: "/repo/demo-repo/",
        website: "https://isui.ren/repo/demo-repo/",
        repository: "https://github.com/ArchivalEra/demo-repo",
        pushedAt: "2026-12-06T00:00:00Z",
        pushedDate: "2026-12-06",
        year: "2026",
        icon: "",
        hasSiteIcon: false,
      },
    ],
  });

  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.ok(html.includes(escapeHtml("Demo <script>alert(1)</script>")));
  assert.ok(html.includes("/repo/demo-repo/"));
  assert.ok(!/mangomesa/i.test(html));
});

test("offline CLI build produces standalone index.html and valid snapshot.json", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "repo-index-test-"));
  try {
    execFileSync(
      process.execPath,
      [path.join(HERE, "build.mjs"), "--offline", "--out-dir", tmpDir],
      { encoding: "utf8" },
    );
    const html = fs.readFileSync(path.join(tmpDir, "index.html"), "utf8");
    const snap = JSON.parse(fs.readFileSync(path.join(tmpDir, "snapshot.json"), "utf8"));
    assert.ok(html.includes("<!doctype html>"));
    assert.ok(html.includes("S26-1_202609"));
    assert.ok(!/mangomesa/i.test(html));
    assert.ok(Array.isArray(snap.entries) && snap.entries.length >= 20);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
