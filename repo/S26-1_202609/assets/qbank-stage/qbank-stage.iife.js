(() => {
"use strict";
globalThis.__QBANK_STAGE_BASE_EN_US__ = {"page.title":"qbank-stage","page.subtitle":"Zero-coupling, site-root-anchored JSONL staging area backed by <code>qbank-search</code> strict validation. Ships both a standalone manager and embeddable assets (<code>./qbank-stage.js</code>, <code>./qbank-stage.iife.js</code>, <code>./qbank-stage.css</code>).","page.boundaryLabel":"Storage boundary:","page.boundaryBody":"localStorage is shared only within the same origin (scheme, host, port). Multiple sites on one origin are isolated by qbank-staging:v1:<siteRoot> and stay synced across tabs via storage events. Cross-subdomain origins (e.g. isui.ren vs tool.isui.ren) do not share storage; use Copy all JSONL, Download .jsonl, or Copy & open qbank-editor.","core.jsonSyntaxError":"Line {lineno} JSON syntax error: {error}","core.emptyInput":"Paste at least one valid JSONL line first","core.noStorage":"localStorage is unavailable in this environment","core.manualPaste":"Manual paste","core.stageFailed":"Stage failed (storage quota may be full): {error}","core.removeFailed":"Remove failed: {error}","core.clearFailed":"Clear failed: {error}","type.single":"Single","type.multi":"Multi","type.tf":"True/False","type.short":"Short","type.calc":"Calc","type.proof":"Proof","type.essay":"Essay","type.fill":"Fill","ui.panelTitle.one":"JSONL Staging ({count} item)","ui.panelTitle.other":"JSONL Staging ({count} items)","ui.triggerLabel.one":"JSONL Staging ({count} item)","ui.triggerLabel.other":"JSONL Staging ({count} items)","ui.anchor":"Key: {key} (same-origin · cross-tab live sync)","ui.close":"Close","ui.closeAria":"Close staging panel","ui.pasteLabel":"Paste JSONL (single or multi-line; supports ```qbank fences, deduplicated by id)","ui.pastePlaceholder":"{\"id\":\"demo-99\",\"type\":\"single\",\"question\":\"...\",\"choices\":[\"A\",\"B\"],\"answer\":[0],\"category\":\"Demo\"}","ui.addBtn":"Validate & stage","ui.validateFailed":"Validation failed: {error}","ui.invalidLines":"Invalid lines found","ui.stagedToast":"Staged: +{added} added, {updated} updated ({total} total)","ui.copyAll":"Copy all JSONL","ui.download":"Download .jsonl","ui.empty":"Staging area is empty.","ui.emptyList":"Staging area is empty. Stage items from a practice page or paste valid JSONL above.","ui.copiedAll.one":"Copied {count} JSONL item","ui.copiedAll.other":"Copied all {count} JSONL items","ui.copyFailed":"Copy failed; copy manually","ui.downloaded.one":"Downloaded {count} item ({name})","ui.downloaded.other":"Downloaded {count} items ({name})","ui.downloadFailed":"Download failed","ui.copyAndOpenEditor":"Copy & open qbank-editor","ui.copiedOpeningEditor.one":"Copied {count} item, opening qbank-editor (paste to import)","ui.copiedOpeningEditor.other":"Copied {count} items, opening qbank-editor (paste to import)","ui.openSearch":"Open qbank-search","ui.clear":"Clear","ui.clearConfirm":"Click again to clear","ui.clearConfirmAria":"Click Clear again to confirm emptying staging","ui.cleared":"Staging area cleared","ui.copyLine":"Copy line JSONL","ui.copyLineAria":"Copy line JSONL for {id}","ui.copiedLine":"Copied {id} JSONL","ui.remove":"Remove","ui.removeAria":"Remove staged item {id}","ui.removed":"Removed {id}, {total} remaining"};
/* --- qbank-search/src/normalize.ts --- */
/**
 * Text normalization, source-offset mapping, and connector-preserving query tokenization.
 * Pure, zero-dependency, works identically in Node.js and browsers.
 */


const DASH_RE = /[–—－]/g;
const TILDE_RE = /～/g;
const MICRO_RE = /\u00b5/g;
const FRACTION_SLASH_RE = /[\u2044\u2215]/g;
const KEEP_CHAR_RE = /[\p{L}\p{N}%±×^]/u;
const CONN_CHAR_RE = /[./:\-~]/;
const ASCII_DIGIT_RE = /^\d$/;
const ALNUM_RE = /[\p{L}\p{N}]/u;
const COMBINING_RE = /\p{M}/u;
const HANGUL_JAMO_RE = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uD7B0-\uD7FF]/u;
const CASE_SENSITIVE_RUN_RE = /[\p{L}\p{M}]/u;


/**
 * Apply canonical Unicode folding rules to any string.
 * Maps Unicode fraction slashes (`\u2044`/`\u2215`) to `/` BEFORE separator stripping
 * so `½` becomes `1/2` instead of colliding with `12`.
 */
function foldText(input) {
  return String(input ?? "")
    .replaceAll("\x00", " ")
    .normalize("NFKC")
    .replace(FRACTION_SLASH_RE, "/")
    .replace(MICRO_RE, "μ")
    .replace(DASH_RE, "-")
    .replace(TILDE_RE, "~")
    .toLowerCase();
}

function foldPiece(piece) {
  return piece
    .replaceAll("\x00", " ")
    .normalize("NFKC")
    .replace(FRACTION_SLASH_RE, "/")
    .replace(MICRO_RE, "μ")
    .replace(DASH_RE, "-")
    .replace(TILDE_RE, "~");
}

function readSourceUnits(raw) {
  const cps = [];
  let offset = 0;
  for (const ch of raw) {
    const end = offset + ch.length;
    cps.push({ ch, start: offset, end });
    offset = end;
  }

  const units = [];
  let i = 0;
  while (i < cps.length) {
    const cur = cps[i];
    let text = cur.ch;
    let end = cur.end;
    const isJamo = HANGUL_JAMO_RE.test(cur.ch);
    i += 1;
    while (i < cps.length) {
      const next = cps[i];
      if (COMBINING_RE.test(next.ch) || (isJamo && HANGUL_JAMO_RE.test(next.ch))) {
        text += next.ch;
        end = next.end;
        i += 1;
      } else {
        break;
      }
    }
    units.push({ text, start: cur.start, end });
  }
  return units;
}

function mapFoldedUnits(raw) {
  const units = readSourceUnits(raw);
  const folded = [];
  let i = 0;

  while (i < units.length) {
    const isLetterRun = CASE_SENSITIVE_RUN_RE.test(units[i].text);
    if (!isLetterRun) {
      for (const ch of foldText(units[i].text)) {
        folded.push({ ch, start: units[i].start, end: units[i].end });
      }
      i += 1;
      continue;
    }

    // Fold contiguous letter+combining runs together so contextual casing (e.g. Greek final Σ → ς)
    // matches `foldText(raw)` identically.
    let runEnd = i + 1;
    while (runEnd < units.length && CASE_SENSITIVE_RUN_RE.test(units[runEnd].text)) {
      runEnd += 1;
    }
    const perUnit = units.slice(i, runEnd).map((u) => ({
      start: u.start,
      end: u.end,
      text: foldPiece(u.text),
    }));
    const lowerRun = perUnit.map((u) => u.text).join("").toLowerCase();
    const runFirst = units[i].start;
    const runLast = units[runEnd - 1].end;
    let pos = 0;
    const unitChars = perUnit.flatMap((u) =>
      [...u.text].map((ch) => ({ ch, start: u.start, end: u.end })),
    );
    const lowerChars = [...lowerRun];
    if (lowerChars.length === unitChars.length) {
      for (const lc of lowerChars) {
        folded.push({ ch: lc, start: unitChars[pos].start, end: unitChars[pos].end });
        pos += 1;
      }
    } else {
      for (const lc of lowerChars) {
        folded.push({ ch: lc, start: runFirst, end: runLast });
      }
    }
    i = runEnd;
  }

  return folded;
}

function isKeptPlus(chars, idx) {
  const prev = idx > 0 ? chars[idx - 1].ch : "";
  const next = idx + 1 < chars.length ? chars[idx + 1].ch : "";
  // Preserve `N+1`, `1+2`, `C++`, `a+b`, while dropping isolated spaced ` ＋ ` separators.
  if (ALNUM_RE.test(prev) && (ALNUM_RE.test(next) || next === "+")) return true;
  if (prev === "+") {
    const prev2 = idx > 1 ? chars[idx - 2].ch : "";
    return ALNUM_RE.test(prev2) || prev2 === "+" || ALNUM_RE.test(next);
  }
  return false;
}

function isKeptChar(chars, idx) {
  const ch = chars[idx].ch;
  if (KEEP_CHAR_RE.test(ch)) return true;
  if (ch === "+") return isKeptPlus(chars, idx);
  if (CONN_CHAR_RE.test(ch)) {
    const prev = idx > 0 ? chars[idx - 1].ch : "";
    const next = idx + 1 < chars.length ? chars[idx + 1].ch : "";
    return ASCII_DIGIT_RE.test(prev) && ASCII_DIGIT_RE.test(next);
  }
  return false;
}

/**
 * Single source of truth for normalization and character-span mapping.
 * Guarantees: normalizeWithMap(s).norm === splitSegments(s).join("") === normalizeText(s).
 */
function normalizeWithMap(input) {
  const raw = String(input ?? "");
  if (!raw) return { norm: "", charMap: [] };
  const chars = mapFoldedUnits(raw);
  let norm = "";
  const charMap = [];
  for (let i = 0; i < chars.length; i += 1) {
    if (!isKeptChar(chars, i)) continue;
    norm += chars[i].ch;
    charMap.push([chars[i].start, chars[i].end]);
  }
  return { norm, charMap };
}

/**
 * Split text into normalized non-empty segments.
 * Preserves numeric connectors (1.5, 1/2, 1:5000, 2-3, 200~500) and `+` terms (N+1, C++).
 */
function splitSegments(input) {
  const raw = String(input ?? "");
  if (!raw) return [];
  const chars = mapFoldedUnits(raw);
  const segments = [];
  let cur = "";
  for (let i = 0; i < chars.length; i += 1) {
    if (isKeptChar(chars, i)) {
      cur += chars[i].ch;
    } else if (cur) {
      segments.push(cur);
      cur = "";
    }
  }
  if (cur) segments.push(cur);
  return segments;
}

/**
 * Normalize text for contiguous substring matching.
 * Guaranteed invariant: normalizeText(s) === splitSegments(s).join("").
 */
function normalizeText(input) {
  return splitSegments(input).join("");
}

/**
 * Parse a raw query string once into its normalized contiguous form,
 * raw segment sequence (`parts`), and deduplicated segment list (`segments`).
 * When repeated tokens collapse to a single unique segment (e.g. "劳动 劳动"),
 * `norm` uses that single segment so exact-match ranking stays accurate.
 */
function parseQuery(rawQuery) {
  const raw = String(rawQuery ?? "");
  const parts = splitSegments(raw);
  const seen = new Set();
  const segments = [];
  for (const seg of parts) {
    if (!seen.has(seg)) {
      seen.add(seg);
      segments.push(seg);
    }
  }
  const norm = segments.length === 1 ? segments[0] : parts.join("");
  return { raw, norm, parts, segments };
}

/* --- qbank-search/src/parser.ts --- */
/**
 * Strict JSONL question-bank parser and validator.
 * Note: `.txt` / `.jsonl.txt` inputs must still contain strict UTF-8 JSONL (one JSON object per non-empty line);
 * arbitrary free-form plain-text question banks are NOT parsed.
 * Supports objective (`single` | `multi` | `boolean`) and subjective (`fill` | `short` | `calc`),
 * plus rich content metadata (`hints`, `explanation`, `review`, `source`, `tags`).
 */


const VALID_TYPES = new Set(["single", "multi", "boolean", "fill", "short", "calc"]);
const SUBJECTIVE_TYPES = new Set(["fill", "short", "calc"]);

const TYPE_LABELS = {
  single: "单选",
  multi: "多选",
  boolean: "判断",
  fill: "填空",
  short: "简答",
  calc: "计算",
};

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const BOOLEAN_CHOICES = ["正确", "错误"];
const FIELD_JOIN = "\x00";
const ALLOWED_KEYS = new Set([
  "id",
  "type",
  "question",
  "choices",
  "answer",
  "category",
  "duplicates",
  "examOnly",
  "altAnswers",
  "hints",
  "explanation",
  "review",
  "source",
  "tags",
]);

function isSubjectiveType(qtype) {
  return SUBJECTIVE_TYPES.has(qtype);
}

/**
 * Strip markdown image URLs (preserving alt text) so base64-encoded circuit diagrams
 * never pollute search indexing or slow down matching.
 */
function stripImageUrls(input) {
  return String(input ?? "").replace(/!\[([^\]]*)\]\([^)]*\)/g, " $1 ");
}

function fail(lineno, msg) {
  throw new Error(`第 ${lineno} 行无效: ${msg}`);
}

/**
 * Convert a 0-based choice index to its display key (`A`..`Z`, then `AA`..).
 */
function choiceKey(index) {
  let n = index;
  let out = "";
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

/**
 * Resolve answer text joined cleanly for display and full-text indexing.
 */
function formatAnswerText(
  choices,
  answer,
  type,
) {
  if (isSubjectiveType(type)) return typeof answer === "string" ? answer : "";
  if (!Array.isArray(answer)) return "";
  if (type === "boolean") return choices[answer[0]] ?? "";
  return answer
    .map((idx) => choices[idx])
    .filter(Boolean)
    .join(" / ");
}

/**
 * Return the set of correct choice indices directly from the canonical 0-based array.
 */
function getCorrectOptionIndices(item) {
  return new Set(Array.isArray(item.answer) ? item.answer : []);
}

function validateAnswerArray(
  value,
  choiceCount,
  qtype,
  lineno,
  label,
) {
  if (!Array.isArray(value) || value.length === 0) {
    fail(lineno, `${label} 必须是非空整数数组`);
  }
  const seen = new Set();
  for (const idx of value) {
    if (typeof idx !== "number" || !Number.isInteger(idx) || idx < 0 || idx >= choiceCount) {
      fail(lineno, `${label} 索引越界或非整数: ${String(idx)}（choices 长度 ${choiceCount}）`);
    }
    if (seen.has(idx)) {
      fail(lineno, `${label} 包含重复索引: ${idx}`);
    }
    seen.add(idx);
  }
  if ((qtype === "single" || qtype === "boolean") && value.length !== 1) {
    fail(lineno, `${qtype} 题型的 ${label} 长度必须为 1（当前 ${value.length}）`);
  }
  return [...value].sort((a, b) => a - b);
}

function validateOptionalFields(
  obj,
  choiceCount,
  qtype,
  lineno,
  out,
) {
  if (obj.duplicates !== undefined) {
    if (
      typeof obj.duplicates !== "number" ||
      !Number.isInteger(obj.duplicates) ||
      obj.duplicates < 1
    ) {
      fail(lineno, "duplicates 必须是 >= 1 的整数");
    }
    out.duplicates = obj.duplicates;
  }
  if (obj.examOnly !== undefined) {
    if (typeof obj.examOnly !== "boolean") fail(lineno, "examOnly 必须是布尔值");
    out.examOnly = obj.examOnly;
  }
  if (obj.altAnswers !== undefined) {
    if (!Array.isArray(obj.altAnswers)) fail(lineno, "altAnswers 必须是数组");
    if (isSubjectiveType(qtype)) {
      out.altAnswers = obj.altAnswers.map((alt) => {
        if (typeof alt !== "string" || !alt.trim()) {
          fail(lineno, "主观题 altAnswers 每项必须是非空字符串");
        }
        return alt.trim();
      });
    } else {
      out.altAnswers = obj.altAnswers.map((alt) =>
        validateAnswerArray(alt, choiceCount, qtype, lineno, "altAnswers"),
      );
    }
  }
  if (obj.hints !== undefined) {
    if (!Array.isArray(obj.hints) || obj.hints.some((h) => typeof h !== "string" || !h.trim())) {
      fail(lineno, "hints 必须是非空字符串数组");
    }
    const hints = (obj.hints).map((h) => h.trim()).filter(Boolean);
    if (hints.length > 0) out.hints = hints;
  }
  if (obj.explanation !== undefined) {
    if (typeof obj.explanation !== "string") fail(lineno, "explanation 必须是字符串");
    if (obj.explanation.trim()) out.explanation = obj.explanation.trim();
  }
  if (obj.review !== undefined) {
    if (typeof obj.review !== "string") fail(lineno, "review 必须是字符串");
    if (obj.review.trim()) out.review = obj.review.trim();
  }
  if (obj.source !== undefined) {
    if (typeof obj.source !== "string") fail(lineno, "source 必须是字符串");
    if (obj.source.trim()) out.source = obj.source.trim();
  }
  if (obj.tags !== undefined) {
    if (!Array.isArray(obj.tags) || obj.tags.some((t) => typeof t !== "string")) {
      fail(lineno, "tags 必须是字符串数组");
    }
    out.tags = (obj.tags).map((t) => t.trim()).filter(Boolean);
  }
}

/**
 * Validate a single parsed JSON value against the canonical JSONL record contract.
 * `lineno` defaults to `1` so external builders validating standalone records can call `validateJsonlRecord(obj)`.
 */
function validateJsonlRecord(raw, lineno = 1) {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    fail(lineno, "每行必须是一个 JSON 对象");
  }
  const obj = raw;
  for (const key of Object.keys(obj)) {
    if (!ALLOWED_KEYS.has(key)) fail(lineno, `未知字段 "${key}"`);
  }

  if (typeof obj.id !== "string" || !ID_RE.test(obj.id)) {
    fail(lineno, `id 无效: ${String(obj.id)}`);
  }
  if (typeof obj.type !== "string" || !VALID_TYPES.has(obj.type)) {
    fail(
      lineno,
      `type 无效: ${String(obj.type)}（仅允许 single | multi | boolean | fill | short | calc）`,
    );
  }
  const qtype = obj.type;
  if (typeof obj.question !== "string" || !obj.question.trim()) {
    fail(lineno, "question 必须是非空字符串");
  }

  let choices = [];
  let answer;
  if (isSubjectiveType(qtype)) {
    if (obj.choices !== undefined) {
      if (!Array.isArray(obj.choices)) fail(lineno, "choices 必须是字符串数组");
      choices = obj.choices.map((c) => {
        if (typeof c !== "string" || !c.trim()) fail(lineno, "choices 每项必须是非空字符串");
        return c.trim();
      });
    }
    if (typeof obj.answer !== "string" || !obj.answer.trim()) {
      fail(lineno, `${qtype} 题型的 answer 必须是非空字符串`);
    }
    answer = obj.answer.trim();
  } else {
    if (!Array.isArray(obj.choices) || obj.choices.length < 2) {
      fail(lineno, "choices 必须是至少含 2 项的字符串数组");
    }
    choices = obj.choices.map((c) => {
      if (typeof c !== "string" || !c.trim()) fail(lineno, "choices 每项必须是非空字符串");
      return c.trim();
    });
    if (
      qtype === "boolean" &&
      (choices.length !== 2 ||
        choices[0] !== BOOLEAN_CHOICES[0] ||
        choices[1] !== BOOLEAN_CHOICES[1])
    ) {
      fail(lineno, 'boolean 题型的 choices 必须为 ["正确", "错误"]');
    }
    answer = validateAnswerArray(obj.answer, choices.length, qtype, lineno, "answer");
  }

  if (typeof obj.category !== "string") {
    fail(lineno, "category 必须是字符串");
  }

  const record = {
    id: obj.id,
    type: qtype,
    question: obj.question.trim(),
    choices,
    answer,
    category: obj.category.trim(),
  };
  validateOptionalFields(obj, choices.length, qtype, lineno, record);
  return record;
}

/**
 * Build an indexed item ready for fast searching.
 */
function prepareItem(
  record,
  meta,
) {
  const answerText = formatAnswerText(record.choices, record.answer, record.type);
  const _id = normalizeText(record.id);
  const _question = normalizeText(stripImageUrls(record.question));
  const _answer = normalizeText(stripImageUrls(answerText));
  const _category = normalizeText(record.category);
  const _choices = record.choices.map((c) => normalizeText(stripImageUrls(c)));
  const _hints = Array.isArray(record.hints)
    ? normalizeText(stripImageUrls(record.hints.join(" ")))
    : "";
  const _explanation = record.explanation ? normalizeText(stripImageUrls(record.explanation)) : "";
  const _review = record.review ? normalizeText(stripImageUrls(record.review)) : "";
  const _source = record.source ? normalizeText(record.source) : "";
  const _tags = Array.isArray(record.tags) ? normalizeText(record.tags.join(" ")) : "";
  const richFields = [..._choices, _hints, _explanation, _review, _source, _tags];
  const item = {
    ...record,
    answerText,
    _id,
    _question,
    _answer,
    _category,
    _choices,
    _hints,
    _explanation,
    _review,
    _source,
    _tags,
    _all: [_id, _question, _answer, _category, ...richFields].join(FIELD_JOIN),
    _allNoCategory: [_id, _question, _answer, ...richFields].join(FIELD_JOIN),
  };
  if (meta?.lineno !== undefined) item.lineno = meta.lineno;
  if (meta?.raw !== undefined) item.raw = meta.raw;
  return item;
}

/**
 * Validate and normalize an array of canonical JSONL question records.
 */
function normalizeItems(records) {
  if (!Array.isArray(records)) {
    throw new TypeError("records must be an array");
  }
  const seenIds = new Set();
  return records.map((rec, idx) => {
    const validated = validateJsonlRecord(rec, idx + 1);
    if (seenIds.has(validated.id)) {
      fail(idx + 1, `id 重复: ${validated.id}`);
    }
    seenIds.add(validated.id);
    return prepareItem(validated, { lineno: idx + 1 });
  });
}

/**
 * Parse a strict JSONL question bank (one JSON object per non-empty line).
 * Rejects malformed JSON, invalid schema fields, and duplicate IDs.
 */
function parseBankJsonl(input) {
  const lines =
    typeof input === "string"
      ? input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n")
      : input;

  const items = [];
  const seenIds = new Set();
  let lineno = 0;

  for (const rawInput of lines) {
    lineno += 1;
    const raw = String(rawInput ?? "").replace(/\r?\n$/, "");
    const trimmed = raw.trim();
    if (!trimmed) continue;

    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      fail(lineno, `JSON 语法错误 (${err instanceof Error ? err.message : String(err)})`);
    }
    const record = validateJsonlRecord(parsed, lineno);
    if (seenIds.has(record.id)) {
      fail(lineno, `id 重复: ${record.id}`);
    }
    seenIds.add(record.id);
    items.push(prepareItem(record, { lineno, raw: trimmed }));
  }

  return { items };
}

/* --- web/i18n.js --- */
/**
 * Zero-dependency BCP 47 / POSIX + strict flat JSON locale runtime for qbank-stage.
 * Single source of truth: base en-US messages come from locales/en-US.json (injected at build time
 * as globalThis.__QBANK_STAGE_BASE_EN_US__, or passed via options.baseMessages).
 */

const QSTAGE_DEFAULT_LOCALE = "en-US";
const QSTAGE_PRIMARY_DEFAULTS = { en: "en-US", zh: "zh-CN" };
const QSTAGE_BCP47_RE = /^([a-z]{2,3})(?:-([a-z]{4}))?(?:-([a-z]{2}|\d{3}))?(?:-[a-z0-9]{2,8})*$/i;
const QSTAGE_PLURAL_SUFFIXES = new Set(["zero", "one", "two", "few", "many", "other"]);

function splitStagePluralKey(key) {
  const dot = key.lastIndexOf(".");
  if (dot <= 0) return null;
  const form = key.slice(dot + 1);
  if (!QSTAGE_PLURAL_SUFFIXES.has(form)) return null;
  return { base: key.slice(0, dot), form };
}

function getStagePluralCategories(lang) {
  const normalized = normalizeStageLocale(lang);
  try {
    return new Set(new Intl.PluralRules(normalized).resolvedOptions().pluralCategories);
  } catch {
    return new Set(["other"]);
  }
}

function normalizeStageLocale(lang, fallback = QSTAGE_DEFAULT_LOCALE) {
  const cleaned = String(lang || "")
    .trim()
    .replace(/[.@].*$/, "")
    .replace(/_/g, "-");
  if (!cleaned) return fallback;
  const lower = cleaned.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(QSTAGE_PRIMARY_DEFAULTS, lower)) {
    return QSTAGE_PRIMARY_DEFAULTS[lower];
  }
  const m = QSTAGE_BCP47_RE.exec(cleaned);
  if (m) {
    const base = m[1].toLowerCase();
    const script = m[2] ? `${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()}` : "";
    const region = m[3] ? m[3].toUpperCase() : "";
    if (!script && !region && Object.prototype.hasOwnProperty.call(QSTAGE_PRIMARY_DEFAULTS, base)) {
      return QSTAGE_PRIMARY_DEFAULTS[base];
    }
    return [base, script, region].filter(Boolean).join("-");
  }
  const primary = lower.split("-", 1)[0];
  if (Object.prototype.hasOwnProperty.call(QSTAGE_PRIMARY_DEFAULTS, primary)) {
    return QSTAGE_PRIMARY_DEFAULTS[primary];
  }
  return fallback;
}

function getStageFallbackChain(lang) {
  const normalized = normalizeStageLocale(lang);
  if (normalized === QSTAGE_DEFAULT_LOCALE) return [QSTAGE_DEFAULT_LOCALE];
  const parts = normalized.split("-");
  const chain = [];
  for (let i = parts.length; i >= 1; i -= 1) {
    const candidate = parts.slice(0, i).join("-");
    if (!chain.includes(candidate)) chain.push(candidate);
  }
  const primary = parts[0];
  if (Object.prototype.hasOwnProperty.call(QSTAGE_PRIMARY_DEFAULTS, primary)) {
    const primaryDefault = QSTAGE_PRIMARY_DEFAULTS[primary];
    if (!chain.includes(primaryDefault)) chain.push(primaryDefault);
  }
  if (!chain.includes(QSTAGE_DEFAULT_LOCALE)) chain.push(QSTAGE_DEFAULT_LOCALE);
  return chain;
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
  while (j < src.length && src[j] !== "," && src[j] !== "}" && !/\s/.test(src[j])) j += 1;
  return j;
}

function scanTopLevelJsonEntries(text) {
  const src = String(text ?? "").replace(/^\uFEFF/, "");
  const len = src.length;
  const skipWs = (idx) => {
    while (idx < len && /\s/.test(src[idx])) idx += 1;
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
    } catch {
      break;
    }
    i = skipWs(keyEnd);
    if (src[i] !== ":") break;
    i = skipWs(i + 1);
    const valEnd = findJsonValueEnd(src, i);
    let value;
    try {
      value = JSON.parse(src.slice(i, valEnd));
    } catch {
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

function findDuplicateJsonKeys(text) {
  const entries = scanTopLevelJsonEntries(text);
  if (!entries) return [];
  const seen = new Set();
  const duplicates = [];
  for (const [rawKey] of entries) {
    const key = rawKey.trim();
    if (!key) continue;
    if (seen.has(key)) duplicates.push(key);
    else seen.add(key);
  }
  return duplicates;
}

function parseStageLocaleJson(text, label = "locale.json", warn = (msg) => console.warn(msg)) {
  const clean = String(text ?? "").replace(/^\uFEFF/, "");
  let obj;
  try {
    obj = JSON.parse(clean);
  } catch (err) {
    throw new SyntaxError(`[i18n:qbank-stage:${label}] invalid JSON (${err instanceof Error ? err.message : String(err)})`);
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new TypeError(`[i18n:qbank-stage:${label}] expected a flat JSON object { "key": "text" }`);
  }

  const warnings = [];
  const entries = scanTopLevelJsonEntries(clean) ?? Object.entries(obj);
  const messages = Object.create(null);
  for (const [rawKey, value] of entries) {
    const key = rawKey.trim();
    if (!key) {
      throw new TypeError(`[i18n:qbank-stage:${label}] empty key is not allowed`);
    }
    if (typeof value !== "string") {
      throw new TypeError(`[i18n:qbank-stage:${label}] value for key "${key}" must be a string`);
    }
    if (Object.prototype.hasOwnProperty.call(messages, key)) {
      const msg = `[i18n:qbank-stage:${label}] duplicate key "${key}" (last value wins)`;
      warnings.push(msg);
      if (typeof warn === "function") warn(msg);
    }
    messages[key] = value;
  }
  return { messages, warnings };
}

function checkStageLocaleCoverage(baseMessages, targetMessages, label = "locale") {
  const base = baseMessages || {};
  const target = targetMessages || {};
  const baseKeys = Object.keys(base);
  const targetCats = getStagePluralCategories(label);
  const basePlainKeys = [];
  const basePluralBases = new Set();

  for (const key of baseKeys) {
    const sp = splitStagePluralKey(key);
    if (sp) basePluralBases.add(sp.base);
    else basePlainKeys.push(key);
  }

  const missing = [];
  const extra = [];
  const warnings = [];

  for (const key of basePlainKeys) {
    if (!Object.prototype.hasOwnProperty.call(target, key) || typeof target[key] !== "string") {
      missing.push(key);
      warnings.push(`[i18n:qbank-stage:${label}] missing key "${key}" (falling back to ${QSTAGE_DEFAULT_LOCALE})`);
    }
  }
  for (const pluralBase of basePluralBases) {
    for (const cat of targetCats) {
      const pk = `${pluralBase}.${cat}`;
      if (!Object.prototype.hasOwnProperty.call(target, pk) || typeof target[pk] !== "string") {
        missing.push(pk);
        warnings.push(`[i18n:qbank-stage:${label}] missing key "${pk}" (falling back to ${QSTAGE_DEFAULT_LOCALE})`);
      }
    }
  }

  for (const key of Object.keys(target)) {
    if (Object.prototype.hasOwnProperty.call(base, key)) continue;
    const sp = splitStagePluralKey(key);
    if (sp && basePluralBases.has(sp.base) && targetCats.has(sp.form)) continue;
    extra.push(key);
    warnings.push(`[i18n:qbank-stage:${label}] unknown key "${key}"`);
  }

  return { missing, extra, warnings };
}

function applyStageI18n(root, t) {
  if (!root || typeof root.querySelectorAll !== "function" || typeof t !== "function") return;
  for (const el of root.querySelectorAll("[data-i18n]")) {
    const key = el.getAttribute("data-i18n");
    if (key) el.textContent = t(key);
  }
  for (const el of root.querySelectorAll("[data-i18n-html]")) {
    const key = el.getAttribute("data-i18n-html");
    if (key) el.innerHTML = t(key);
  }
  for (const [attr, target] of [
    ["data-i18n-placeholder", "placeholder"],
    ["data-i18n-aria-label", "aria-label"],
    ["data-i18n-title", "title"],
  ]) {
    for (const el of root.querySelectorAll(`[${attr}]`)) {
      const key = el.getAttribute(attr);
      if (key) el.setAttribute(target, t(key));
    }
  }
}

function createStageI18n(options = {}) {
  const docLang = typeof document !== "undefined" ? document.documentElement?.lang : "";
  const cfg = globalThis.QBANK_STAGE_LOCALE && typeof globalThis.QBANK_STAGE_LOCALE === "object"
    ? globalThis.QBANK_STAGE_LOCALE
    : {};
  const warn = typeof options.warn === "function" ? options.warn : (msg) => console.warn(msg);
  const lang = normalizeStageLocale(options.lang || cfg.lang || docLang || QSTAGE_DEFAULT_LOCALE);
  const fallbackChain = getStageFallbackChain(lang);
  const base = options.baseMessages || globalThis.__QBANK_STAGE_BASE_EN_US__ || {};
  const warnings = [];
  const collectWarn = (msg) => {
    warnings.push(msg);
    warn(msg);
  };
  const pack = Object.create(null);
  let check = false;

  if (typeof cfg.localeJson === "string" && cfg.localeJson.trim()) {
    const parsed = parseStageLocaleJson(cfg.localeJson, lang, collectWarn);
    Object.assign(pack, parsed.messages);
    check = true;
  }
  if (cfg.messages && typeof cfg.messages === "object") {
    for (const [k, v] of Object.entries(cfg.messages)) {
      if (typeof v === "string") pack[k] = v;
    }
    if (Object.keys(cfg.messages).length > 0 && lang !== QSTAGE_DEFAULT_LOCALE) check = true;
  }
  if (typeof options.localeJson === "string" && options.localeJson.trim()) {
    const parsed = parseStageLocaleJson(options.localeJson, lang, collectWarn);
    Object.assign(pack, parsed.messages);
    check = true;
  }
  if (options.messages && typeof options.messages === "object") {
    for (const [k, v] of Object.entries(options.messages)) {
      if (typeof v === "string") pack[k] = v;
    }
    if (Object.keys(options.messages).length > 0 && lang !== QSTAGE_DEFAULT_LOCALE) check = true;
  }
  if (check && Object.keys(base).length > 0) {
    const cov = checkStageLocaleCoverage(base, pack, lang);
    for (const msg of cov.warnings) collectWarn(msg);
  }

  let pluralRules = null;
  try {
    pluralRules = new Intl.PluralRules(lang);
  } catch {
    pluralRules = null;
  }
  let enPluralRules = null;
  try {
    enPluralRules = lang === QSTAGE_DEFAULT_LOCALE ? pluralRules : new Intl.PluralRules(QSTAGE_DEFAULT_LOCALE);
  } catch {
    enPluralRules = null;
  }

  const messages = Object.assign({}, base, pack);
  const hasOwn = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);

  const selectPluralCategory = (rules, n) => {
    if (rules) {
      try {
        return rules.select(n);
      } catch {
        return n === 1 ? "one" : "other";
      }
    }
    return n === 1 ? "one" : "other";
  };

  const resolvePlural = (dict, key, rules, n) => {
    const cat = selectPluralCategory(rules, n);
    const pluralKey = `${key}.${cat}`;
    if (hasOwn(dict, pluralKey)) return dict[pluralKey];
    const otherKey = `${key}.other`;
    if (hasOwn(dict, otherKey)) return dict[otherKey];
    if (hasOwn(dict, key)) return dict[key];
    return undefined;
  };

  const t = (key, vars) => {
    const countVal = vars && typeof vars === "object"
      ? (typeof vars.count === "number" && Number.isFinite(vars.count)
          ? vars.count
          : (typeof vars.n === "number" && Number.isFinite(vars.n) ? vars.n : undefined))
      : undefined;

    let text;
    if (countVal !== undefined) {
      text = resolvePlural(pack, key, pluralRules, countVal);
      if (text === undefined) text = resolvePlural(base, key, enPluralRules, countVal);
      if (text === undefined) text = key;
    } else {
      text = hasOwn(pack, key) ? pack[key] : (hasOwn(base, key) ? base[key] : key);
    }

    if (vars && typeof vars === "object") {
      text = text.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) =>
        hasOwn(vars, name) && vars[name] !== undefined && vars[name] !== null
          ? String(vars[name])
          : match,
      );
    }
    return text;
  };

  return { lang, fallbackChain, messages, warnings, t };
}

/* --- web/stage-core.js --- */
/**
 * Pure site-root anchored JSONL staging store & validator for qbank-stage.
 * Reuses qbank-search's validateJsonlRecord — never maintains a second schema validator.
 */


const STAGING_KEY_PREFIX = "qbank-staging:v1:";

/**
 * Normalize a site-root path anchor so trailing slashes never fork storage keys.
 * Examples:
 *   "" | "/" | "///"         -> "/"
 *   "/S26-1_202703/"         -> "/S26-1_202703"
 *   "repo/S26-1_202703///"   -> "/repo/S26-1_202703"
 */
function normalizeSiteRoot(siteRoot) {
  const raw = String(siteRoot ?? "").trim().replace(/\\/g, "/");
  if (!raw || raw === "/") return "/";
  const withLeading = raw.startsWith("/") ? raw : `/${raw}`;
  const stripped = withLeading.replace(/\/+$/g, "");
  return stripped || "/";
}

/**
 * Compute the exact localStorage key scoped to one site root.
 */
function stagingStorageKey(siteRoot) {
  return `${STAGING_KEY_PREFIX}${normalizeSiteRoot(siteRoot)}`;
}

/**
 * Unwrap ```qbank fenced blocks while preserving 1-based line numbers
 * from the user's pasted input so validation errors point at the real line.
 * When no ```qbank fence is present, returns normalized plain text unchanged.
 */
function stripQbankFence(rawText) {
  const normalized = String(rawText ?? "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  let hasFence = false;
  let inFence = false;
  const out = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!inFence && /^```qbank(?:\s|$)/i.test(trimmed)) {
      hasFence = true;
      inFence = true;
      out.push("");
      continue;
    }
    if (inFence && /^```$/.test(trimmed)) {
      inFence = false;
      out.push("");
      continue;
    }
    out.push(inFence ? line : "");
  }

  return hasFence ? out.join("\n") : normalized;
}

/**
 * Strictly parse & validate single/multi-line JSONL (downward-compatible with ```qbank fences).
 * Reports every failing line with its 1-based line number and never drops invalid lines silently.
 *
 * @param {string} rawText
 * @returns {{ ok: boolean, records: object[], errors: Array<{ lineno: number, message: string, raw: string }> }}
 */
function parseAndValidateJsonl(rawText, i18n) {
  const t = (i18n && typeof i18n.t === "function" ? i18n : createStageI18n()).t;
  const unwrapped = stripQbankFence(rawText);
  const lines = unwrapped.split("\n");
  const records = [];
  const errors = [];

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    const lineno = i + 1;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      errors.push({
        lineno,
        message: t("core.jsonSyntaxError", { lineno, error: err instanceof Error ? err.message : String(err) }),
        raw: trimmed,
      });
      continue;
    }
    try {
      records.push(validateJsonlRecord(parsed, lineno));
    } catch (err) {
      errors.push({
        lineno,
        message: err instanceof Error ? err.message : String(err),
        raw: trimmed,
      });
    }
  }

  if (records.length === 0 && errors.length === 0) {
    errors.push({
      lineno: 1,
      message: t("core.emptyInput"),
      raw: "",
    });
  }

  return {
    ok: errors.length === 0 && records.length > 0,
    records: errors.length === 0 ? records : [],
    errors,
  };
}

function cloneEntry(entry) {
  return {
    record: JSON.parse(JSON.stringify(entry.record)),
    from: entry.from,
    savedAt: entry.savedAt,
  };
}

/**
 * Pure storage-backed staging store isolated by siteRoot.
 *
 * @param {{ siteRoot?: string, storage?: Storage | null, onChange?: (entries: any[], meta: object) => void }} [options]
 */
function createStagingStore(options = {}) {
  const i18n = options.i18n && typeof options.i18n.t === "function" ? options.i18n : createStageI18n(options);
  const t = i18n.t;
  const siteRoot = normalizeSiteRoot(options.siteRoot);
  const key = stagingStorageKey(siteRoot);
  const storage = options.storage !== undefined ? options.storage : globalThis.localStorage ?? null;
  const listeners = new Set();
  if (typeof options.onChange === "function") listeners.add(options.onChange);

  function loadRaw() {
    if (!storage || typeof storage.getItem !== "function") return [];
    try {
      const raw = storage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item) => item && typeof item === "object" && item.record && typeof item.record.id === "string" && item.record.id.length > 0,
      );
    } catch {
      return [];
    }
  }

  function saveRaw(entries) {
    if (!storage || typeof storage.setItem !== "function") {
      return { ok: false, error: t("core.noStorage") };
    }
    try {
      storage.setItem(key, JSON.stringify(entries));
      return { ok: true, error: "" };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  function notify(entries, meta) {
    const snapshot = entries.map(cloneEntry);
    for (const cb of listeners) {
      try {
        cb(snapshot, meta);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  function list() {
    return loadRaw().map(cloneEntry);
  }

  function stage(newRecords, sourceLabel = "") {
    if (!Array.isArray(newRecords) || newRecords.length === 0) {
      const cur = loadRaw();
      return { added: 0, updated: 0, total: cur.length };
    }
    // Validate every record BEFORE touching stored data so bad inputs never pollute the store.
    const validated = newRecords.map((rec, idx) => validateJsonlRecord(rec, idx + 1));

    const entries = loadRaw();
    const indexById = new Map(entries.map((e, idx) => [e.record.id, idx]));
    const now = new Date().toISOString();
    const from = String(sourceLabel || "").trim();
    let added = 0;
    let updated = 0;

    for (const rec of validated) {
      const nextEntry = {
        record: rec,
        from: from || t("core.manualPaste"),
        savedAt: now,
      };
      const existingIdx = indexById.get(rec.id);
      if (existingIdx !== undefined) {
        entries[existingIdx] = nextEntry;
        updated += 1;
      } else {
        indexById.set(rec.id, entries.length);
        entries.push(nextEntry);
        added += 1;
      }
    }

    const saved = saveRaw(entries);
    if (!saved.ok) {
      throw new Error(t("core.stageFailed", { error: saved.error }));
    }
    const result = { added, updated, total: entries.length };
    notify(entries, { reason: "stage", ...result });
    return result;
  }

  function remove(id) {
    const target = String(id ?? "");
    const entries = loadRaw();
    const next = entries.filter((e) => e.record.id !== target);
    const removed = next.length !== entries.length;
    if (!removed) return { removed: false, total: entries.length };
    const saved = saveRaw(next);
    if (!saved.ok) {
      throw new Error(t("core.removeFailed", { error: saved.error }));
    }
    notify(next, { reason: "remove", id: target, total: next.length });
    return { removed: true, total: next.length };
  }

  function clear() {
    const saved = saveRaw([]);
    if (!saved.ok) {
      throw new Error(t("core.clearFailed", { error: saved.error }));
    }
    notify([], { reason: "clear", total: 0 });
    return { total: 0 };
  }

  function toJsonl() {
    return loadRaw()
      .map((e) => JSON.stringify(e.record))
      .join("\n");
  }

  function subscribe(cb) {
    if (typeof cb !== "function") return () => {};
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  function handleStorageEvent(event) {
    if (!event) return false;
    if (event.key !== key && event.key !== null) return false;
    const entries = loadRaw();
    notify(entries, { reason: "storage", total: entries.length });
    return true;
  }

  return {
    siteRoot,
    key,
    list,
    stage,
    remove,
    clear,
    toJsonl,
    parseAndValidate: (raw) => parseAndValidateJsonl(raw, i18n),
    subscribe,
    handleStorageEvent,
  };
}

/* --- web/stage-ui.js --- */
/**
 * Zero-framework, pure-DOM UI controller for qbank-stage.
 * Supports both standalone inline rendering and a site-wide modal <dialog closedby="any">
 * triggered by a compact inbox icon button with count badge.
 */


let nextInstanceId = 1;

function summarizeStem(text, maxLen = 140) {
  const flat = String(text ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (flat.length <= maxLen) return flat;
  return `${flat.slice(0, maxLen - 1)}…`;
}

function makeButton(label, cls, onClick) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = cls;
  btn.textContent = label;
  if (typeof onClick === "function") btn.addEventListener("click", onClick);
  return btn;
}

function createInboxIconSvg() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const p1 = document.createElementNS(ns, "path");
  p1.setAttribute("d", "M22 12h-6l-2 3h-4l-2-3H2");
  const p2 = document.createElementNS(ns, "path");
  p2.setAttribute(
    "d",
    "M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z",
  );
  svg.append(p1, p2);
  return svg;
}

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

/**
 * Create a self-contained qbank-stage instance bound to one normalized site root.
 *
 * @param {{
 *   siteRoot?: string,
 *   editorUrl?: string,
 *   searchUrl?: string,
 *   downloadName?: string,
 *   storage?: Storage | null,
 *   inlineMount?: Element | null,
 *   headerMount?: Element | null,
 *   copyFn?: (text: string) => Promise<boolean> | boolean,
 *   downloadFn?: (content: string, filename: string) => boolean,
 * }} [options]
 */
function createQbankStage(options = {}) {
  const doc = globalThis.document;
  const instanceId = nextInstanceId++;
  const i18n = createStageI18n(options);
  const t = i18n.t;
  const hasRuntimeLocale = Boolean(
    (globalThis.QBANK_STAGE_LOCALE && typeof globalThis.QBANK_STAGE_LOCALE === "object") ||
    options.localeJson ||
    options.messages,
  );
  if (hasRuntimeLocale && doc) {
    applyStageI18n(doc, t);
  }
  const rawSiteRoot =
    options.siteRoot !== undefined
      ? options.siteRoot
      : doc?.body?.getAttribute?.("data-site-root") || "/";
  const editorUrl = String(options.editorUrl ?? "").trim();
  const searchUrl = String(options.searchUrl ?? "").trim();
  const downloadName = String(options.downloadName || "qbank-staging.jsonl").trim() || "qbank-staging.jsonl";
  const copyFn = typeof options.copyFn === "function" ? options.copyFn : defaultCopyText;
  const downloadFn = typeof options.downloadFn === "function" ? options.downloadFn : defaultDownloadText;

  const store = createStagingStore({
    siteRoot: rawSiteRoot,
    storage: options.storage,
    i18n,
  });

  const titleId = `qbank-stage-title-${instanceId}`;
  const pasteId = `qbank-stage-paste-${instanceId}`;
  const dialogId = `qbank-stage-dialog-${instanceId}`;

  const createdNodes = [];
  const triggerButtons = [];
  let toastTimer = 0;
  let clearArmTimer = 0;
  let clearArmed = false;

  // Shared live region + toast (pure DOM, zero innerHTML)
  const liveEl = doc.createElement("div");
  liveEl.className = "qbank-stage-live";
  liveEl.setAttribute("aria-live", "polite");

  const toastEl = doc.createElement("div");
  toastEl.className = "qbank-stage-toast";
  toastEl.setAttribute("role", "status");
  toastEl.hidden = true;

  function announce(msg) {
    liveEl.textContent = "";
    const raf = globalThis.requestAnimationFrame;
    if (typeof raf === "function") {
      raf(() => {
        liveEl.textContent = msg;
      });
    } else {
      liveEl.textContent = msg;
    }
  }

  function showToast(msg, isError = false) {
    announce(msg);
    toastEl.classList.toggle("is-error", isError);
    toastEl.textContent = msg;
    toastEl.hidden = false;
    globalThis.clearTimeout?.(toastTimer);
    toastTimer = globalThis.setTimeout?.(() => {
      toastEl.hidden = true;
    }, isError ? 3000 : 2200) || 0;
  }

  function buildPanelDom({ isDialog }) {
    const root = doc.createElement("div");
    root.className = isDialog ? "qbank-stage-surface" : "qbank-stage-surface qbank-stage-inline";

    const head = doc.createElement("div");
    head.className = "qbank-stage-head";
    const headMain = doc.createElement("div");
    const titleEl = doc.createElement(isDialog ? "h2" : "h2");
    titleEl.id = titleId;
    titleEl.className = "qbank-stage-title";
    const countSpan = doc.createElement("span");
    countSpan.setAttribute("data-qbank-stage-count", "");
    countSpan.textContent = "0";
    titleEl.appendChild(countSpan);

    const anchorEl = doc.createElement("div");
    anchorEl.className = "qbank-stage-anchor";
    anchorEl.textContent = t("ui.anchor", { key: store.key });
    headMain.append(titleEl, anchorEl);
    head.appendChild(headMain);

    if (isDialog) {
      const closeBtn = makeButton(t("ui.close"), "qbank-stage-btn", () => close());
      closeBtn.setAttribute("aria-label", t("ui.closeAria"));
      head.appendChild(closeBtn);
    }

    const body = doc.createElement("div");
    body.className = "qbank-stage-body";

    // Paste section
    const pasteBox = doc.createElement("div");
    pasteBox.className = "qbank-stage-paste-box";
    const pasteLabel = doc.createElement("label");
    pasteLabel.className = "qbank-stage-paste-label";
    pasteLabel.setAttribute("for", pasteId);
    pasteLabel.textContent = t("ui.pasteLabel");
    const pasteInput = doc.createElement("textarea");
    pasteInput.id = pasteId;
    pasteInput.className = "qbank-stage-textarea";
    pasteInput.setAttribute("rows", "4");
    pasteInput.setAttribute("spellcheck", "false");
    pasteInput.placeholder = t("ui.pastePlaceholder");

    const pasteRow = doc.createElement("div");
    pasteRow.className = "qbank-stage-paste-row";
    const errorBox = doc.createElement("div");
    errorBox.className = "qbank-stage-error";
    errorBox.setAttribute("role", "alert");
    errorBox.hidden = true;
    const addBtn = makeButton(t("ui.addBtn"), "qbank-stage-btn qbank-stage-btn-primary", () => {
      const parsed = store.parseAndValidate(pasteInput.value);
      if (!parsed.ok) {
        errorBox.textContent = parsed.errors.map((e) => e.message).join("\n");
        errorBox.hidden = false;
        announce(t("ui.validateFailed", { error: parsed.errors[0]?.message || t("ui.invalidLines") }));
        return;
      }
      errorBox.textContent = "";
      errorBox.hidden = true;
      try {
        const res = store.stage(parsed.records, t("core.manualPaste"));
        pasteInput.value = "";
        showToast(t("ui.stagedToast", { added: res.added, updated: res.updated, total: res.total }));
      } catch (err) {
        errorBox.textContent = err instanceof Error ? err.message : String(err);
        errorBox.hidden = false;
        showToast(errorBox.textContent, true);
      }
    });
    pasteRow.append(errorBox, addBtn);
    pasteBox.append(pasteLabel, pasteInput, pasteRow);

    const listMount = doc.createElement("div");
    listMount.className = "qbank-stage-list";
    listMount.setAttribute("role", "list");

    body.append(pasteBox, listMount);

    // Footer actions
    const foot = doc.createElement("div");
    foot.className = "qbank-stage-foot";
    const footGroup = doc.createElement("div");
    footGroup.className = "qbank-stage-foot-group";

    const copyAllBtn = makeButton(t("ui.copyAll"), "qbank-stage-btn qbank-stage-btn-primary", async () => {
      const jsonl = store.toJsonl();
      if (!jsonl) {
        showToast(t("ui.empty"), true);
        return;
      }
      const ok = await copyFn(jsonl);
      const count = store.list().length;
      showToast(ok ? t("ui.copiedAll", { count }) : t("ui.copyFailed"), !ok);
    });
    const dlBtn = makeButton(t("ui.download"), "qbank-stage-btn", () => {
      const jsonl = store.toJsonl();
      if (!jsonl) {
        showToast(t("ui.empty"), true);
        return;
      }
      const count = store.list().length;
      const ok = downloadFn(`${jsonl}\n`, downloadName);
      showToast(ok ? t("ui.downloaded", { count, name: downloadName }) : t("ui.downloadFailed"), !ok);
    });
    footGroup.append(copyAllBtn, dlBtn);

    if (editorUrl) {
      const openEditorBtn = makeButton(t("ui.copyAndOpenEditor"), "qbank-stage-btn", async () => {
        const jsonl = store.toJsonl();
        const count = store.list().length;
        if (jsonl) {
          await copyFn(jsonl);
          showToast(t("ui.copiedOpeningEditor", { count }));
        }
        globalThis.open?.(editorUrl, "_blank", "noopener,noreferrer");
      });
      footGroup.appendChild(openEditorBtn);
    }

    if (searchUrl) {
      const searchLink = doc.createElement("a");
      searchLink.className = "qbank-stage-btn qbank-stage-link";
      searchLink.href = searchUrl;
      searchLink.target = "_blank";
      searchLink.rel = "noopener noreferrer";
      searchLink.textContent = t("ui.openSearch");
      footGroup.appendChild(searchLink);
    }

    const clearBtn = makeButton(t("ui.clear"), "qbank-stage-btn qbank-stage-btn-danger", () => {
      const count = store.list().length;
      if (count === 0) return;
      if (!clearArmed) {
        clearArmed = true;
        clearBtn.textContent = t("ui.clearConfirm");
        globalThis.clearTimeout?.(clearArmTimer);
        clearArmTimer = globalThis.setTimeout?.(() => {
          clearArmed = false;
          clearBtn.textContent = t("ui.clear");
        }, 3000) || 0;
        announce(t("ui.clearConfirmAria"));
        return;
      }
      clearArmed = false;
      globalThis.clearTimeout?.(clearArmTimer);
      clearBtn.textContent = t("ui.clear");
      try {
        store.clear();
        showToast(t("ui.cleared"));
      } catch (err) {
        showToast(err instanceof Error ? err.message : String(err), true);
      }
    });

    foot.append(footGroup, clearBtn);
    root.append(head, body, foot);

    return { root, titleEl, countSpan, errorBox, pasteInput, listMount, clearBtn };
  }

  const isInline = Boolean(options.inlineMount);
  let dialogEl = null;
  let panel = null;

  if (isInline) {
    panel = buildPanelDom({ isDialog: false });
    options.inlineMount.replaceChildren(panel.root);
  } else {
    dialogEl = doc.createElement("dialog");
    dialogEl.id = dialogId;
    dialogEl.className = "qbank-stage-dialog";
    dialogEl.setAttribute("closedby", "any");
    dialogEl.setAttribute("aria-labelledby", titleId);
    panel = buildPanelDom({ isDialog: true });
    dialogEl.appendChild(panel.root);

    // Safari light-dismiss fallback when <dialog closedby="any"> is unsupported
    const hasClosedBy =
      typeof globalThis.HTMLDialogElement === "function" &&
      "closedBy" in globalThis.HTMLDialogElement.prototype;
    if (!hasClosedBy) {
      const isOutside = (e) => {
        if (typeof dialogEl.getBoundingClientRect !== "function") return false;
        const r = dialogEl.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dialogEl.addEventListener("pointerdown", (e) => {
        pressedOutside = isOutside(e);
      });
      dialogEl.addEventListener("pointerup", (e) => {
        if (pressedOutside && isOutside(e)) close();
      });
    }
    dialogEl.addEventListener("close", () => {
      dialogEl.returnValue = "";
    });
    doc.body?.appendChild(dialogEl);
    createdNodes.push(dialogEl);
  }

  doc.body?.appendChild(liveEl);
  doc.body?.appendChild(toastEl);
  createdNodes.push(liveEl, toastEl);

  function renderEntries(entries) {
    const count = entries.length;
    if (panel) {
      const titleText = t("ui.panelTitle", { count });
      const countStr = String(count);
      panel.countSpan.textContent = countStr;
      const idx = titleText.indexOf(countStr);
      if (idx >= 0) {
        panel.titleEl.replaceChildren(
          doc.createTextNode(titleText.slice(0, idx)),
          panel.countSpan,
          doc.createTextNode(titleText.slice(idx + countStr.length)),
        );
      } else {
        panel.titleEl.textContent = titleText;
      }
      panel.clearBtn.disabled = count === 0;
    }

    for (const ref of triggerButtons) {
      const label = t("ui.triggerLabel", { count });
      ref.button.setAttribute("aria-label", label);
      ref.button.title = label;
      ref.badge.textContent = String(count);
      ref.badge.hidden = count === 0;
    }

    if (!panel) return;
    if (count === 0) {
      const empty = doc.createElement("div");
      empty.className = "qbank-stage-empty";
      empty.textContent = t("ui.emptyList");
      panel.listMount.replaceChildren(empty);
      return;
    }

    const rows = entries.map((entry) => {
      const r = entry.record;
      const row = doc.createElement("div");
      row.className = "qbank-stage-item";
      row.setAttribute("role", "listitem");

      const info = doc.createElement("div");
      info.className = "qbank-stage-item-main";

      const meta = doc.createElement("div");
      meta.className = "qbank-stage-item-meta";
      const idEl = doc.createElement("strong");
      idEl.className = "qbank-stage-item-id";
      idEl.textContent = r.id;

      const typeChip = doc.createElement("span");
      typeChip.className = "qbank-stage-chip qbank-stage-chip-accent";
      typeChip.textContent = t(`type.${r.type}`) !== `type.${r.type}` ? t(`type.${r.type}`) : r.type;

      const fromChip = doc.createElement("span");
      fromChip.className = "qbank-stage-chip";
      fromChip.textContent = entry.from || t("core.manualPaste");
      meta.append(idEl, typeChip, fromChip);

      const qEl = doc.createElement("div");
      qEl.className = "qbank-stage-item-q";
      qEl.textContent = summarizeStem(r.question);
      info.append(meta, qEl);

      const actions = doc.createElement("div");
      actions.className = "qbank-stage-item-actions";
      const cpBtn = makeButton(t("ui.copyLine"), "qbank-stage-btn qbank-stage-btn-sm", async () => {
        const ok = await copyFn(JSON.stringify(r));
        showToast(ok ? t("ui.copiedLine", { id: r.id }) : t("ui.copyFailed"), !ok);
      });
      cpBtn.setAttribute("aria-label", t("ui.copyLineAria", { id: r.id }));
      const delBtn = makeButton(t("ui.remove"), "qbank-stage-btn qbank-stage-btn-sm qbank-stage-btn-danger", () => {
        try {
          const res = store.remove(r.id);
          if (res.removed) announce(t("ui.removed", { id: r.id, total: res.total }));
        } catch (err) {
          showToast(err instanceof Error ? err.message : String(err), true);
        }
      });
      delBtn.setAttribute("aria-label", t("ui.removeAria", { id: r.id }));
      actions.append(cpBtn, delBtn);

      row.append(info, actions);
      return row;
    });
    panel.listMount.replaceChildren(...rows);
  }

  function open() {
    renderEntries(store.list());
    if (panel) {
      panel.errorBox.textContent = "";
      panel.errorBox.hidden = true;
    }
    if (dialogEl && !dialogEl.open) {
      if (typeof dialogEl.showModal === "function") dialogEl.showModal();
      else dialogEl.setAttribute("open", "");
    } else if (isInline && panel) {
      panel.pasteInput.focus?.();
    }
  }

  function close() {
    if (!dialogEl) return;
    if (typeof dialogEl.close === "function") dialogEl.close();
    else dialogEl.removeAttribute("open");
  }

  function createTriggerButton() {
    const count = store.list().length;
    const btn = doc.createElement("button");
    btn.type = "button";
    btn.className = "m3-icon-btn qbank-stage-trigger";
    btn.setAttribute("aria-haspopup", "dialog");
    if (dialogEl) btn.setAttribute("aria-controls", dialogId);
    const label = t("ui.triggerLabel", { count });
    btn.setAttribute("aria-label", label);
    btn.title = label;

    const badge = doc.createElement("span");
    badge.className = "qbank-stage-badge";
    badge.textContent = String(count);
    badge.hidden = count === 0;

    btn.append(createInboxIconSvg(), badge);
    btn.addEventListener("click", open);
    triggerButtons.push({ button: btn, badge });
    return btn;
  }

  const unsubRender = store.subscribe((entries) => renderEntries(entries));
  const onStorage = (e) => store.handleStorageEvent(e);
  if (typeof globalThis.window?.addEventListener === "function") {
    globalThis.window.addEventListener("storage", onStorage);
  }

  if (options.headerMount && typeof options.headerMount.appendChild === "function") {
    const btn = createTriggerButton();
    options.headerMount.appendChild(btn);
    createdNodes.push(btn);
  }

  renderEntries(store.list());

  function stageWithToast(records, sourceLabel) {
    const res = store.stage(records, sourceLabel);
    showToast(t("ui.stagedToast", { added: res.added, updated: res.updated, total: res.total }));
    return res;
  }

  function destroy() {
    unsubRender();
    globalThis.clearTimeout?.(toastTimer);
    globalThis.clearTimeout?.(clearArmTimer);
    if (typeof globalThis.window?.removeEventListener === "function") {
      globalThis.window.removeEventListener("storage", onStorage);
    }
    for (const node of createdNodes) node.remove?.();
    createdNodes.length = 0;
    triggerButtons.length = 0;
  }

  return {
    siteRoot: store.siteRoot,
    key: store.key,
    list: store.list,
    stage: stageWithToast,
    remove: store.remove,
    clear: store.clear,
    toJsonl: store.toJsonl,
    parseAndValidate: store.parseAndValidate,
    open,
    close,
    subscribe: store.subscribe,
    createTriggerButton,
    destroy,
  };
}

const api = { createQbankStage, createStagingStore, createStageI18n, normalizeStageLocale, getStageFallbackChain, findDuplicateJsonKeys, parseStageLocaleJson, checkStageLocaleCoverage, applyStageI18n, parseAndValidateJsonl, normalizeSiteRoot, stagingStorageKey, stripQbankFence, validateJsonlRecord };
globalThis.QbankStage = api;
const cur = typeof document !== "undefined" ? document.currentScript : null;
const body = typeof document !== "undefined" ? document.body : null;
const autoEl = cur && cur.hasAttribute("data-qbank-stage-auto") ? cur : (body && body.hasAttribute("data-qbank-stage-auto") ? body : null);
if (autoEl && !globalThis.qbankStage) {
  const mountSel = autoEl.getAttribute("data-header-mount") || "";
  globalThis.qbankStage = createQbankStage({
    siteRoot: autoEl.getAttribute("data-site-root") || (body && body.getAttribute("data-site-root")) || "/",
    editorUrl: autoEl.getAttribute("data-editor-url") || "",
    searchUrl: autoEl.getAttribute("data-search-url") || "",
    downloadName: autoEl.getAttribute("data-download-name") || "qbank-staging.jsonl",
    headerMount: mountSel ? document.querySelector(mountSel) : null,
  });
}
})();
