#!/usr/bin/env node
/**
 * Build standalone https://isui.ren/repo/ (index.html + snapshot.json).
 * Probes live GitHub API when online unless --offline is specified; falls back cleanly
 * to the checked-in snapshot.json when API calls fail or hit rate limits.
 */

import fs from "node:fs";
import path from "node:path";
import {
  fetchLiveInventory,
  mergeProjects,
  parseExclusions,
  sanitizeInventory,
} from "./inventory.mjs";
import { renderRepoPage } from "./render.mjs";

const HERE = import.meta.dirname;
const DEFAULT_CURATED = path.join(HERE, "curated.json");
const DEFAULT_EXCLUSIONS = path.join(HERE, "exclusions.txt");
const DEFAULT_SNAPSHOT = path.join(HERE, "snapshot.json");

function parseArgs(argv) {
  const flags = { offline: false, updateSnapshot: false };
  let i = 0;
  while (i < argv.length) {
    const arg = argv[i];
    if (arg === "--offline") {
      flags.offline = true;
      i += 1;
    } else if (arg === "--update-snapshot") {
      flags.updateSnapshot = true;
      i += 1;
    } else if (arg === "--help" || arg === "-h") {
      flags.help = true;
      i += 1;
    } else if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const val = argv[i + 1];
      if (val === undefined || val.startsWith("--")) {
        throw new Error(`Missing value for --${key}`);
      }
      flags[key] = val;
      i += 2;
    } else {
      i += 1;
    }
  }
  return flags;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

async function resolveInventory({ offline, exclusions, snapshotPath, updateSnapshot }) {
  if (!offline) {
    try {
      const live = await fetchLiveInventory({
        exclude: exclusions,
        token: process.env.GITHUB_TOKEN || "",
      });
      if (updateSnapshot) {
        fs.writeFileSync(snapshotPath, `${JSON.stringify(live, null, 2)}\n`, "utf8");
      }
      return { inventory: live, source: "live" };
    } catch (err) {
      console.warn(
        `[repo-index] live probe failed (${err instanceof Error ? err.message : String(err)}); using snapshot fallback`,
      );
    }
  }

  const fallback = sanitizeInventory(readJson(snapshotPath));
  if (!fallback) {
    throw new Error(`Invalid fallback snapshot at ${snapshotPath}`);
  }
  return { inventory: fallback, source: "snapshot" };
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  if (flags.help) {
    process.stdout.write(
      "Usage: node scripts/repo-index/build.mjs --out-dir <dir> [--offline] [--update-snapshot]\n",
    );
    return 0;
  }

  const outDir = path.resolve(flags["out-dir"] || "/tmp/repo-slot");
  const curated = readJson(flags.curated || DEFAULT_CURATED);
  const exclusions = parseExclusions(fs.readFileSync(flags.exclusions || DEFAULT_EXCLUSIONS, "utf8"));
  const snapshotPath = path.resolve(flags.snapshot || DEFAULT_SNAPSHOT);

  const { inventory, source } = await resolveInventory({
    offline: flags.offline,
    exclusions,
    snapshotPath,
    updateSnapshot: flags.updateSnapshot,
  });

  const items = mergeProjects({ curated, inventory, exclusions });
  const html = renderRepoPage({ items, generatedAt: inventory.generatedAt });

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "index.html"), html, "utf8");
  fs.writeFileSync(path.join(outDir, "snapshot.json"), `${JSON.stringify(inventory, null, 2)}\n`, "utf8");

  console.log(
    `[repo-index] built ${items.length} repositories (${source}) -> ${outDir}`,
  );
  return 0;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    console.error(`[repo-index] ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  },
);
