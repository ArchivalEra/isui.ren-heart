(() => {
"use strict";
/* --- src/normalize.ts --- */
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

/* --- src/parser.ts --- */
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
  single: "Single",
  multi: "Multi",
  boolean: "True/False",
  fill: "Fill",
  short: "Short",
  calc: "Calc",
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
  throw new Error(`Invalid line ${lineno}: ${msg}`);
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
    fail(lineno, `${label} must be a non-empty integer array`);
  }
  const seen = new Set();
  for (const idx of value) {
    if (typeof idx !== "number" || !Number.isInteger(idx) || idx < 0 || idx >= choiceCount) {
      fail(lineno, `${label} index out of range or non-integer: ${String(idx)} (choices length ${choiceCount})`);
    }
    if (seen.has(idx)) {
      fail(lineno, `${label} contains duplicate index: ${idx}`);
    }
    seen.add(idx);
  }
  if ((qtype === "single" || qtype === "boolean") && value.length !== 1) {
    fail(lineno, `${qtype} ${label} must have length 1 (got ${value.length})`);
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
      fail(lineno, "duplicates must be an integer >= 1");
    }
    out.duplicates = obj.duplicates;
  }
  if (obj.examOnly !== undefined) {
    if (typeof obj.examOnly !== "boolean") fail(lineno, "examOnly must be a boolean");
    out.examOnly = obj.examOnly;
  }
  if (obj.altAnswers !== undefined) {
    if (!Array.isArray(obj.altAnswers)) fail(lineno, "altAnswers must be an array");
    if (isSubjectiveType(qtype)) {
      out.altAnswers = obj.altAnswers.map((alt) => {
        if (typeof alt !== "string" || !alt.trim()) {
          fail(lineno, "subjective altAnswers items must be non-empty strings");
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
      fail(lineno, "hints must be an array of non-empty strings");
    }
    const hints = (obj.hints).map((h) => h.trim()).filter(Boolean);
    if (hints.length > 0) out.hints = hints;
  }
  if (obj.explanation !== undefined) {
    if (typeof obj.explanation !== "string") fail(lineno, "explanation must be a string");
    if (obj.explanation.trim()) out.explanation = obj.explanation.trim();
  }
  if (obj.review !== undefined) {
    if (typeof obj.review !== "string") fail(lineno, "review must be a string");
    if (obj.review.trim()) out.review = obj.review.trim();
  }
  if (obj.source !== undefined) {
    if (typeof obj.source !== "string") fail(lineno, "source must be a string");
    if (obj.source.trim()) out.source = obj.source.trim();
  }
  if (obj.tags !== undefined) {
    if (!Array.isArray(obj.tags) || obj.tags.some((t) => typeof t !== "string")) {
      fail(lineno, "tags must be an array of strings");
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
    fail(lineno, "each line must be a JSON object");
  }
  const obj = raw;
  for (const key of Object.keys(obj)) {
    if (!ALLOWED_KEYS.has(key)) fail(lineno, `unknown field "${key}"`);
  }

  if (typeof obj.id !== "string" || !ID_RE.test(obj.id)) {
    fail(lineno, `invalid id: ${String(obj.id)}`);
  }
  if (typeof obj.type !== "string" || !VALID_TYPES.has(obj.type)) {
    fail(
      lineno,
      `invalid type: ${String(obj.type)} (expected single | multi | boolean | fill | short | calc)`,
    );
  }
  const qtype = obj.type;
  if (typeof obj.question !== "string" || !obj.question.trim()) {
    fail(lineno, "question must be a non-empty string");
  }

  let choices = [];
  let answer;
  if (isSubjectiveType(qtype)) {
    if (obj.choices !== undefined) {
      if (!Array.isArray(obj.choices)) fail(lineno, "choices must be an array of strings");
      choices = obj.choices.map((c) => {
        if (typeof c !== "string" || !c.trim()) fail(lineno, "each choice must be a non-empty string");
        return c.trim();
      });
    }
    if (typeof obj.answer !== "string" || !obj.answer.trim()) {
      fail(lineno, `${qtype} answer must be a non-empty string`);
    }
    answer = obj.answer.trim();
  } else {
    if (!Array.isArray(obj.choices) || obj.choices.length < 2) {
      fail(lineno, "choices must be an array with at least 2 strings");
    }
    choices = obj.choices.map((c) => {
      if (typeof c !== "string" || !c.trim()) fail(lineno, "each choice must be a non-empty string");
      return c.trim();
    });
    if (
      qtype === "boolean" &&
      (choices.length !== 2 ||
        choices[0] !== BOOLEAN_CHOICES[0] ||
        choices[1] !== BOOLEAN_CHOICES[1])
    ) {
      fail(lineno, 'boolean choices must be ["正确", "错误"]');
    }
    answer = validateAnswerArray(obj.answer, choices.length, qtype, lineno, "answer");
  }

  if (typeof obj.category !== "string") {
    fail(lineno, "category must be a string");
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
      fail(idx + 1, `duplicate id: ${validated.id}`);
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
      fail(lineno, `JSON syntax error (${err instanceof Error ? err.message : String(err)})`);
    }
    const record = validateJsonlRecord(parsed, lineno);
    if (seenIds.has(record.id)) {
      fail(lineno, `duplicate id: ${record.id}`);
    }
    seenIds.add(record.id);
    items.push(prepareItem(record, { lineno, raw: trimmed }));
  }

  return { items };
}

/* --- src/search.ts --- */
/**
 * Pure, framework-free multi-segment ranking search engine for question banks.
 * Includes exact single-token ID lookup (rank 0, strength 100) aligned with S26-1.
 */


const VALID_MODES = new Set(["all", "question", "answer"]);


function isPrepared(item) {
  const candidate = item;
  return (
    typeof candidate._question === "string" &&
    typeof candidate._answer === "string" &&
    typeof candidate._category === "string" &&
    Array.isArray(candidate._choices) &&
    typeof candidate._all === "string"
  );
}

function detectUniformCategory(items) {
  if (items.length < 2) return false;
  const first = items[0]._category;
  if (!first) return false;
  for (let i = 1; i < items.length; i += 1) {
    if (items[i]._category !== first) return false;
  }
  return true;
}

function shouldAllowCategory(
  mode,
  uniformCategory,
  searchCategory,
) {
  if (mode !== "all") return false;
  if (typeof searchCategory === "boolean") return searchCategory;
  return !uniformCategory;
}

function candidateFieldsForMode(
  item,
  mode,
  allowCategory,
) {
  if (mode === "question") {
    return {
      id: "",
      question: item._question,
      answer: "",
      choices: [],
      category: "",
      hints: "",
      explanation: "",
      review: "",
      source: "",
      tags: "",
      hay: item._question,
    };
  }
  if (mode === "answer") {
    return {
      id: "",
      question: "",
      answer: item._answer,
      choices: [],
      category: "",
      hints: "",
      explanation: "",
      review: "",
      source: "",
      tags: "",
      hay: item._answer,
    };
  }
  const id = typeof item._id === "string" ? item._id : normalizeText(item.id);
  const category = allowCategory ? item._category : "";
  const hints =
    typeof item._hints === "string"
      ? item._hints
      : Array.isArray(item.hints)
        ? normalizeText(stripImageUrls(item.hints.join(" ")))
        : "";
  const explanation =
    typeof item._explanation === "string"
      ? item._explanation
      : item.explanation
        ? normalizeText(stripImageUrls(item.explanation))
        : "";
  const review =
    typeof item._review === "string"
      ? item._review
      : item.review
        ? normalizeText(stripImageUrls(item.review))
        : "";
  const source =
    typeof item._source === "string"
      ? item._source
      : item.source
        ? normalizeText(item.source)
        : "";
  const tags =
    typeof item._tags === "string"
      ? item._tags
      : Array.isArray(item.tags)
        ? normalizeText(item.tags.join(" "))
        : "";
  const hay = allowCategory
    ? item._all
    : typeof item._allNoCategory === "string"
      ? item._allNoCategory
      : [id, item._question, item._answer, ...item._choices, hints, explanation, review, source, tags].join("\x00");
  return {
    id,
    question: item._question,
    answer: item._answer,
    choices: item._choices,
    category,
    hints,
    explanation,
    review,
    source,
    tags,
    hay,
  };
}

function anyIncludes(list, needle) {
  return list.some((s) => s.includes(needle));
}

function anyIncludesSome(list, needles) {
  return needles.some((n) => anyIncludes(list, n));
}

function primaryHasExact(fields, qNorm) {
  return Boolean(
    (fields.id && fields.id.includes(qNorm)) ||
      (fields.question && fields.question.includes(qNorm)) ||
      (fields.answer && fields.answer.includes(qNorm)) ||
      anyIncludes(fields.choices, qNorm),
  );
}

function categoryHasExact(fields, qNorm) {
  return Boolean(fields.category && fields.category.includes(qNorm));
}

function computeRank(fields, qNorm, segments) {
  if (fields.id && fields.id.includes(qNorm)) return 0;
  if (fields.question && fields.question.includes(qNorm)) return 0;
  if (fields.answer && fields.answer.includes(qNorm)) return 1;
  if (anyIncludes(fields.choices, qNorm)) return 1;
  if (categoryHasExact(fields, qNorm)) return 1.5;
  if (fields.id && segments.some((s) => fields.id.includes(s))) return 2;
  if (fields.question && segments.some((s) => fields.question.includes(s))) return 2;
  if (fields.answer && segments.some((s) => fields.answer.includes(s))) return 3;
  if (anyIncludesSome(fields.choices, segments)) return 3;
  return 3.5;
}

function computeHitFields(fields, segments) {
  const hit = [];
  if (fields.id && segments.some((s) => fields.id.includes(s))) hit.push("id");
  if (fields.question && segments.some((s) => fields.question.includes(s))) hit.push("question");
  if (fields.answer && segments.some((s) => fields.answer.includes(s))) hit.push("answer");
  if (anyIncludesSome(fields.choices, segments)) hit.push("choices");
  if (fields.category && segments.some((s) => fields.category.includes(s))) hit.push("category");
  if (fields.hints && segments.some((s) => fields.hints.includes(s))) hit.push("hints");
  if (fields.explanation && segments.some((s) => fields.explanation.includes(s))) hit.push("explanation");
  if (fields.review && segments.some((s) => fields.review.includes(s))) hit.push("review");
  if (fields.source && segments.some((s) => fields.source.includes(s))) hit.push("source");
  if (fields.tags && segments.some((s) => fields.tags.includes(s))) hit.push("tags");
  return hit;
}

function dropSubsumed(segments) {
  const sorted = [...new Set(segments)].sort((a, b) => b.length - a.length);
  const kept = [];
  for (const seg of sorted) {
    if (!kept.some((longer) => longer.includes(seg))) kept.push(seg);
  }
  return kept;
}

function mergedCoverageLength(field, needles) {
  const ranges = [];
  for (const needle of needles) {
    if (!needle) continue;
    let from = 0;
    while (from < field.length) {
      const idx = field.indexOf(needle, from);
      if (idx === -1) break;
      ranges.push([idx, idx + needle.length]);
      from = idx + 1;
    }
  }
  if (ranges.length === 0) return 0;
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let total = 0;
  let [curStart, curEnd] = ranges[0];
  for (let i = 1; i < ranges.length; i += 1) {
    const [nextStart, nextEnd] = ranges[i];
    if (nextStart <= curEnd) {
      if (nextEnd > curEnd) curEnd = nextEnd;
    } else {
      total += curEnd - curStart;
      curStart = nextStart;
      curEnd = nextEnd;
    }
  }
  return total + (curEnd - curStart);
}

function fieldCover(field, qNorm, segments) {
  if (!field) return 0;
  const effective = segments.length > 0 ? segments : [qNorm];
  return Math.min(1, mergedCoverageLength(field, effective) / qNorm.length);
}

function computeCoverRatio(
  fields,
  qNorm,
  segments,
  isCategoryOnly,
) {
  if (!qNorm) return 0;
  if (isCategoryOnly) return fieldCover(fields.category, qNorm, segments);
  const pool = [fields.id, fields.question, fields.answer, ...fields.choices];
  let best = 0;
  for (const field of pool) {
    const ratio = fieldCover(field, qNorm, segments);
    if (ratio > best) best = ratio;
  }
  return best;
}

function allSegmentsInOneField(fields, segments) {
  const pool = [
    fields.id,
    fields.question,
    fields.answer,
    ...fields.choices,
    fields.category,
    fields.hints,
    fields.explanation,
    fields.review,
    fields.source,
    fields.tags,
  ];
  return pool.some((f) => Boolean(f) && segments.every((s) => f.includes(s)));
}

function classifyMatch(
  fields,
  qNorm,
  effectiveSegments,
  hitEffective,
  isCategoryOnly,
  hitRatio,
) {
  if (primaryHasExact(fields, qNorm) || (isCategoryOnly && categoryHasExact(fields, qNorm))) {
    return { matchKind: "exact", strength: 100 };
  }
  if (hitEffective.length === effectiveSegments.length) {
    const sameField = allSegmentsInOneField(fields, effectiveSegments);
    return {
      matchKind: sameField ? "field-segments" : "cross-field",
      strength: sameField ? 90 : 80,
    };
  }
  return { matchKind: "partial", strength: Math.round(hitRatio * 75) };
}

function evaluateCandidate(
  item,
  parsedQuery,
  effectiveSegments,
  mode,
  allowCategory,
) {
  const qNorm = parsedQuery.norm;
  const fields = candidateFieldsForMode(item, mode, allowCategory);
  const matchedSegments = parsedQuery.segments.filter((s) => fields.hay.includes(s));
  const hitEffective = effectiveSegments.filter((s) => fields.hay.includes(s));
  if (hitEffective.length === 0 && !fields.hay.includes(qNorm)) return null;

  const hitLen = hitEffective.reduce((sum, s) => sum + s.length, 0);
  const effLen = effectiveSegments.reduce((sum, s) => sum + s.length, 0) || qNorm.length;
  const hitRatio = Math.min(1, hitLen / effLen);
  const rank = computeRank(fields, qNorm, parsedQuery.segments);
  const hitFields = computeHitFields(fields, parsedQuery.segments);
  const isCategoryOnly = hitFields.length === 1 && hitFields[0] === "category";
  const coverRatio = computeCoverRatio(fields, qNorm, effectiveSegments, isCategoryOnly);
  const { matchKind, strength } = classifyMatch(
    fields,
    qNorm,
    effectiveSegments,
    hitEffective,
    isCategoryOnly,
    hitRatio,
  );

  return {
    item,
    rank,
    strength,
    coverRatio,
    hitRatio,
    hitLen,
    matchKind,
    hitFields,
    hitSegments: matchedSegments,
  };
}

function tallyHits(matches) {
  let question = 0;
  let answerOrChoice = 0;
  let category = 0;
  let extra = 0;
  for (const m of matches) {
    if (m.hitFields.includes("id") || m.hitFields.includes("question")) question += 1;
    else if (m.hitFields.includes("answer") || m.hitFields.includes("choices")) answerOrChoice += 1;
    else if (m.hitFields.includes("category")) category += 1;
    else extra += 1;
  }
  return { question, answerOrChoice, category, extra };
}

function compareMatches(a, b) {
  return (
    b.strength - a.strength ||
    b.coverRatio - a.coverRatio ||
    a.rank - b.rank ||
    b.hitRatio - a.hitRatio ||
    b.hitLen - a.hitLen ||
    (a.item.lineno ?? 0) - (b.item.lineno ?? 0) ||
    a.item.id.localeCompare(b.item.id)
  );
}

function validateSearchArgs(
  items,
  mode,
  limit,
) {
  if (!Array.isArray(items)) throw new TypeError("items must be an array");
  if (!VALID_MODES.has(mode)) {
    throw new RangeError(`Invalid search mode: ${mode}. Expected "all", "question", or "answer".`);
  }
  if (!Number.isInteger(limit) || limit < 0) {
    throw new RangeError(`Invalid limit: ${limit}. Expected a non-negative integer.`);
  }
}

function emptyResult(query, mode) {
  const counts = { question: 0, answerOrChoice: 0, category: 0, extra: 0 };
  return {
    query,
    mode,
    total: 0,
    shown: 0,
    counts,
    shownCounts: { ...counts },
    results: [],
  };
}

function passesTypeFilter(typeSet, type) {
  if (!typeSet) return true;
  if (!VALID_TYPES.has(type)) return false;
  return typeSet.has(type);
}

/**
 * Search question bank items with multi-segment ranking and exact ID lookup.
 */
function searchBank(
  items,
  query,
  options = {},
) {
  const { mode = "all", types = null, limit = 0, searchCategory } = options;
  validateSearchArgs(items, mode, limit);

  const parsed = parseQuery(query);
  if (!parsed.norm) return emptyResult(parsed.raw, mode);

  const prepared = items.map((rawItem) => (isPrepared(rawItem) ? rawItem : prepareItem(rawItem)));
  const uniformCategory = mode === "all" && detectUniformCategory(prepared);
  const allowCategory = shouldAllowCategory(mode, uniformCategory, searchCategory);
  const effectiveSegments = dropSubsumed(parsed.segments);
  const typeSet = types ? new Set(types) : null;
  const matched = [];

  const trimmedRaw = parsed.raw.trim();
  const looksLikeSingleId =
    mode === "all" && /^\S+$/.test(trimmedRaw) && ID_RE.test(trimmedRaw);
  const exactIdMatches = looksLikeSingleId
    ? prepared.filter(
        (item) =>
          passesTypeFilter(typeSet, item.type) &&
          item.id.toLowerCase() === trimmedRaw.toLowerCase(),
      )
    : [];

  if (exactIdMatches.length > 0) {
    for (const item of exactIdMatches) {
      matched.push({
        item,
        rank: 0,
        strength: 100,
        coverRatio: 1,
        hitRatio: 1,
        hitLen: parsed.norm.length,
        matchKind: "exact",
        hitFields: ["id"],
        hitSegments: parsed.segments,
      });
    }
  } else {
    for (const item of prepared) {
      if (!passesTypeFilter(typeSet, item.type)) continue;
      const evaluation = evaluateCandidate(item, parsed, effectiveSegments, mode, allowCategory);
      if (evaluation) matched.push(evaluation);
    }
  }

  matched.sort(compareMatches);
  const results = limit > 0 ? matched.slice(0, limit) : matched;
  return {
    query: parsed.raw,
    mode,
    total: matched.length,
    shown: results.length,
    counts: tallyHits(matched),
    shownCounts: tallyHits(results),
    ...(uniformCategory && !allowCategory ? { categoryIgnored: true } : {}),
    results,
  };
}

/* --- locales/en-US.json --- */
globalThis.__QBANK_SEARCH_BASE_EN_US__ = {"bank.customName":"qbank-search","bank.builtinName":"Question Bank","bank.customNote":"Local-only parsing; nothing leaves your browser","bank.builtinNote":"Single-source JSONL (offline built-in)","bank.emptyWithBuiltin":"No bank loaded · Choose a built-in bank, or import/drop a local .jsonl file","bank.emptyCustom":"No bank loaded · Choose or drop a .jsonl / .jsonl.txt file","bank.count.one":"{count} item","bank.count.other":"{count} items","bank.loading":"Loading \"{label}\"…","bank.switched.one":"Switched to \"{label}\" ({count} item)","bank.switched.other":"Switched to \"{label}\" ({count} items)","bank.loaded.one":"Loaded \"{label}\" ({count} item)","bank.loaded.other":"Loaded \"{label}\" ({count} items)","bank.loadedSimple.one":"Loaded {count} item","bank.loadedSimple.other":"Loaded {count} items","bank.loadFailed":"Failed to load \"{label}\": {error}","bank.notFound":"Built-in bank not found: {id}","bank.noItemsParsed":"No valid items parsed","bank.localImport":"Local import: {name}","bank.remoteBank":"Remote bank: {url}","bank.catalog":"Subscription catalog","bank.catalogNote.one":"Subscription catalog ({count} entry) · Click \"Open bank\" on a card","bank.catalogNote.other":"Subscription catalog ({count} entries) · Click \"Open bank\" on a card","bank.catalogCount.one":"{count} entry","bank.catalogCount.other":"{count} entries","bank.corsHint":" (target server may lack CORS headers or be unreachable)","bank.urlLoadFailed":"Failed to load URL: {error}{hint}","bank.invalidUrl":"Only http(s) or relative UTF-8 JSONL (.jsonl / .txt) URLs are supported","bank.invalidFile":"Only UTF-8 JSONL files (.jsonl / .txt / .jsonl.txt) are supported","bank.fileTooLarge":"File exceeds the 25 MB local import limit","bank.fileReadError":"Failed to read file; please retry","bank.importFailed":"Import failed: {error}","bank.cleared":"Bank cleared","bank.reset":"Reset","bank.downloaded":"Downloaded {name}","bank.downloadedExample":"Downloaded example-bank.jsonl","bank.exportedAnki.one":"Exported {count} item to {name}","bank.exportedAnki.other":"Exported {count} items to {name}","bank.customOpt":"Custom","bank.selectBuiltin":"Select built-in bank…","bank.builtinCount":"{label} ({count})","bank.offlineNote":"Built-in offline bank (loaded on demand)","display.hint":"Hints","display.answer":"Answers","display.solution":"Solutions","display.review":"Review","type.single":"Single","type.multi":"Multi","type.boolean":"True/False","type.fill":"Fill","type.short":"Short","type.calc":"Calc","type.all":"All ({count})","hit.id":"ID","hit.question":"Question","hit.answer":"Answer","hit.choices":"Choices","hit.category":"Category","hit.hints":"Hints","hit.explanation":"Explanation","hit.review":"Review","hit.source":"Source","hit.tags":"Tags","match.crossField":"Cross-field {strength}%","match.segments":"Segments {strength}%","match.default":"Match {strength}%","card.openBank":"Open bank","card.openBankAria":"Open bank, {title}","card.copyAnswer":"Copy answer","card.copyAnswerAria":"Copy answer for {id}","card.copyAnswerLabel":"answer","card.copyAll":"Copy item","card.copyAllAria":"Copy full item {id}","card.copyAllLabel":"item","card.copyJsonl":"Copy line JSONL","card.copyJsonlAria":"Copy line JSONL for {id}","card.copyExampleLabel":"example JSONL","card.hintsPrefix":"Hints: ","card.answerPrefix":"Answer: ","card.explanationPrefix":"Explanation: ","card.reviewPrefix":"Review: ","card.sourcePrefix":"Source: ","card.altPrefix":"Alt answer: ","card.altLabel":"⚠ Alt answer","card.duplicates":"Duplicates ×{count}","card.examOnly":"Exam-only · verify","card.hitPrefix":"Matched: {fields}","card.hitSuffix":" (query hit)","card.correctSr":"Correct answer: ","card.hintSingle":"Hint","card.hintNth":"Hint {n}","card.solution":"Solution","card.review":"Review","card.lightboxFallback":"Figure preview","card.blockedImage":"[Blocked unsafe image]","card.blockedImageAlt":"[Blocked unsafe image: {alt}]","card.tableAria":"Question table","sheet.openBtn":"Answer sheet","sheet.title":"Answer sheet","sheet.sortedById":"Sorted by ID","sheet.countVisible":"Showing {shown} / {total} total","sheet.countAll.one":"{count} item","sheet.countAll.other":"{count} items","sheet.typeMeta":"Type: {label}","sheet.queryMeta":"Query: \"{query}\"","sheet.scopeAria":"Answer sheet scope","sheet.scopeVisible":"Visible ({count})","sheet.scopeAll":"All matches ({count})","sheet.print":"Print sheet","sheet.close":"Collapse","sheet.empty":"No matching items for the answer sheet.","sheet.seeAlso":"Alt: ","sheet.seeAlsoTitle":"Alt answer: {text}","search.invalidQuery":"No searchable characters","search.invalidQueryMsg":"\"{query}\" contains only punctuation or whitespace. Enter a keyword, number, or ID.","search.browseSummary.one":"Browse mode: {count} item{note}","search.browseSummary.other":"Browse mode: {count} items{note}","search.shownNote":", showing first {shown}","search.hitSummary.one":"{count} match{note}{breakdown}","search.hitSummary.other":"{count} matches{note}{breakdown}","search.breakdown":" ({parts})","search.bdQuestion":"question {count}","search.bdAnswer":"answer/choice {count}","search.bdCategory":"category only {count}","search.bdExtra":"extra fields {count}","search.noMatches":"No items matched \"{query}\". Try shorter keywords or space-separated terms.","search.emptyBank":"No items in the current bank.","search.loadMore":"Show more ({count} remaining)","toast.copied":"Copied {label}","toast.copyFailed":"Copy failed; select and copy manually","anki.alt":"Alt answers: {text}","anki.review":"Review: {text}","anki.source":"Source: {text}","ui.skipToResults":"Skip to results","ui.initialSubtitle":"No bank loaded · Import or drop a UTF-8 JSONL (.jsonl / .jsonl.txt) file","ui.selectBuiltinLabel":"Select built-in bank","ui.downloadBank":"Download bank (.jsonl)","ui.exportAnki":"Export Anki (.txt)","ui.catalogBtn":"Catalog","ui.importBtn":"Import (.jsonl / .jsonl.txt)","ui.resetBtn":"Clear bank","ui.searchControlsAria":"Question search controls","ui.queryLabel":"Search questions","ui.queryPlaceholder":"Search by ID, keyword, or space-separated terms","ui.clearBtn":"Clear","ui.scopeLabel":"Search scope","ui.scopeAll":"All fields","ui.scopeQuestion":"Question only","ui.scopeAnswer":"Answer only","ui.typeChipsAria":"Filter by type","ui.displayChipsAria":"Display toggles","ui.hintShortcutsPrefix":"Shortcuts: ","ui.hintSearch":" search · ","ui.hintClear":" clear","ui.hintSiteSep":" · ","ui.hintSiteSearch":" site search","ui.hintDrop":" · Drop UTF-8 JSONL (.jsonl / .jsonl.txt)","ui.hintSrcParam":" or open with ?src=","ui.urlFormAria":"Load bank from URL","ui.urlInputLabel":"Remote UTF-8 JSONL (.jsonl or .txt) URL","ui.urlInputPlaceholder":"Paste UTF-8 JSONL URL (.jsonl / .jsonl.txt, or open via ?src=\u003curl>)","ui.urlLoadBtn":"Load URL","ui.specSummary":"JSONL format spec & examples (UTF-8, one item per line, local-only parsing)","ui.specLeadHtml":"Uses standard \u003ccode>.jsonl\u003c/code> (JSON Lines): one JSON object per line, no outer array, unknown keys rejected. \u003ccode>.txt\u003c/code> / \u003ccode>.jsonl.txt\u003c/code> only carry UTF-8 JSONL text — free-form prose banks are not parsed. Supports \u003ccode>LaTeX\u003c/code> math (offline KaTeX), images (\u003ccode>![alt](src)\u003c/code> via relative paths, HTTPS, \u003ccode>data:image/webp\u003c/code>, or \u003ccode>data:image/svg+xml\u003c/code>), Markdown tables, and code blocks.","ui.specColField":"Field","ui.specColRequired":"Required","ui.specColType":"Type / constraint","ui.specReqYes":"Yes","ui.specReqObjective":"Objective","ui.specReqNo":"No","ui.specIdDescHtml":"Stable unique string (\u003ccode>^[A-Za-z0-9][A-Za-z0-9._-]*$\u003c/code>)","ui.specQuestionDescHtml":"Non-empty string (supports \u003ccode>$...$\u003c/code>, \u003ccode>$$...$$\u003c/code>, \u003ccode>![alt](src)\u003c/code>, tables, code fences)","ui.specChoicesDescHtml":"String array (2+ items); \u003ccode>boolean\u003c/code> uses \u003ccode>[\"正确\",\"错误\"]\u003c/code>; subjective may omit or pass \u003ccode>[]\u003c/code>","ui.specAnswerDescHtml":"0-based ascending integer array for objective; non-empty string for \u003ccode>fill\u003c/code> / \u003ccode>short\u003c/code> / \u003ccode>calc\u003c/code>","ui.specCategoryDescHtml":"Category string (may be empty \u003ccode>\"\"\u003c/code>)","ui.specHintsDesc":"Optional extensions (collapsed by default): hint string array, full solution, review note","ui.specSourceDesc":"Optional extensions: provenance string and tag array","ui.specExtDescHtml":"Optional extensions: duplicate count, exam-only flag, alternate answers (\u003ccode>number[][]\u003c/code> or \u003ccode>string[]\u003c/code>)","ui.copyExampleBtn":"Copy example JSONL","ui.downloadExampleBtn":"Download example (.jsonl)","ui.resultsHeading":"Search results","ui.showMoreBtn":"Show more","ui.lightboxClose":"Close","ui.dropOverlay":"Drop to load UTF-8 JSONL bank locally (.jsonl / .jsonl.txt)"};
/* --- web/i18n.js --- */
/**
 * Zero-dependency BCP 47 / POSIX + strict flat JSON locale runtime for qbank-search.
 * Single source of truth: base en-US messages come from locales/en-US.json (injected at build time
 * as globalThis.__QBANK_SEARCH_BASE_EN_US__, or passed via options.baseMessages).
 */

const QSEARCH_DEFAULT_LOCALE = "en-US";
const QSEARCH_PRIMARY_DEFAULTS = { en: "en-US", zh: "zh-CN" };
const QSEARCH_BCP47_RE = /^([a-z]{2,3})(?:-([a-z]{4}))?(?:-([a-z]{2}|\d{3}))?(?:-[a-z0-9]{2,8})*$/i;
const QSEARCH_PLURAL_CATEGORIES = new Set(["zero", "one", "two", "few", "many", "other"]);
const QSEARCH_CJK_RE = /[\u4e00-\u9fff]/;

function normalizeSearchLocale(lang, fallback = QSEARCH_DEFAULT_LOCALE) {
  const cleaned = String(lang || "")
    .trim()
    .replace(/[.@].*$/, "")
    .replace(/_/g, "-");
  if (!cleaned) return fallback;
  const lower = cleaned.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(QSEARCH_PRIMARY_DEFAULTS, lower)) {
    return QSEARCH_PRIMARY_DEFAULTS[lower];
  }
  const m = QSEARCH_BCP47_RE.exec(cleaned);
  if (m) {
    const base = m[1].toLowerCase();
    const script = m[2] ? `${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()}` : "";
    const region = m[3] ? m[3].toUpperCase() : "";
    if (!script && !region && Object.prototype.hasOwnProperty.call(QSEARCH_PRIMARY_DEFAULTS, base)) {
      return QSEARCH_PRIMARY_DEFAULTS[base];
    }
    return [base, script, region].filter(Boolean).join("-");
  }
  const primary = lower.split("-", 1)[0];
  if (Object.prototype.hasOwnProperty.call(QSEARCH_PRIMARY_DEFAULTS, primary)) {
    return QSEARCH_PRIMARY_DEFAULTS[primary];
  }
  return fallback;
}

function getSearchFallbackChain(lang) {
  const normalized = normalizeSearchLocale(lang);
  if (normalized === QSEARCH_DEFAULT_LOCALE) return [QSEARCH_DEFAULT_LOCALE];
  const parts = normalized.split("-");
  const chain = [];
  for (let i = parts.length; i >= 1; i -= 1) {
    const candidate = parts.slice(0, i).join("-");
    if (!chain.includes(candidate)) chain.push(candidate);
  }
  const primaryDefault = Object.prototype.hasOwnProperty.call(QSEARCH_PRIMARY_DEFAULTS, parts[0])
    ? QSEARCH_PRIMARY_DEFAULTS[parts[0]]
    : "";
  if (primaryDefault && !chain.includes(primaryDefault)) {
    chain.push(primaryDefault);
  }
  if (!chain.includes(QSEARCH_DEFAULT_LOCALE)) {
    chain.push(QSEARCH_DEFAULT_LOCALE);
  }
  return chain;
}

function getPluralRulesSafe(lang) {
  try {
    return new Intl.PluralRules(normalizeSearchLocale(lang));
  } catch {
    return new Intl.PluralRules(QSEARCH_DEFAULT_LOCALE);
  }
}

function splitPluralKey(key) {
  const dot = key.lastIndexOf(".");
  if (dot > 0) {
    const category = key.slice(dot + 1);
    if (QSEARCH_PLURAL_CATEGORIES.has(category)) {
      return { stem: key.slice(0, dot), category };
    }
  }
  return null;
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

function parseSearchLocaleJson(text, label = "locale.json", warn = (msg) => console.warn(msg)) {
  const raw = String(text ?? "").replace(/^\uFEFF/, "");
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new SyntaxError(`[i18n:qbank-search:${label}] invalid JSON (${err instanceof Error ? err.message : String(err)})`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new TypeError(`[i18n:qbank-search:${label}] expected a flat JSON object mapping keys to strings`);
  }
  const warnings = [];
  const entries = scanTopLevelJsonEntries(raw) ?? Object.entries(parsed);
  const messages = Object.create(null);
  for (const [rawKey, value] of entries) {
    if (typeof rawKey !== "string" || !rawKey.trim()) {
      throw new TypeError(`[i18n:qbank-search:${label}] empty key is not allowed`);
    }
    const key = rawKey.trim();
    if (typeof value !== "string") {
      throw new TypeError(`[i18n:qbank-search:${label}] key "${key}" must map to a string`);
    }
    if (Object.prototype.hasOwnProperty.call(messages, key)) {
      const msg = `[i18n:qbank-search:${label}] duplicate key "${key}" (last value wins)`;
      warnings.push(msg);
      if (typeof warn === "function") warn(msg);
    }
    messages[key] = value;
  }
  return { messages, warnings };
}

function checkSearchLocaleCoverage(baseMessages, targetMessages, label = "locale") {
  const baseKeys = Object.keys(baseMessages || {});
  const baseNonPluralKeys = [];
  const baseNonPluralSet = new Set();
  const basePluralStems = new Set();

  for (const key of baseKeys) {
    const split = splitPluralKey(key);
    if (split) {
      basePluralStems.add(split.stem);
    } else {
      baseNonPluralKeys.push(key);
      baseNonPluralSet.add(key);
    }
  }

  const targetCategories = getPluralRulesSafe(label).resolvedOptions().pluralCategories;
  const targetCatSet = new Set(targetCategories);
  const requiredKeys = [...baseNonPluralKeys];
  for (const stem of basePluralStems) {
    for (const cat of targetCategories) {
      requiredKeys.push(`${stem}.${cat}`);
    }
  }

  const target = targetMessages || {};
  const missing = [];
  const extra = [];
  const warnings = [];

  for (const key of requiredKeys) {
    if (!Object.prototype.hasOwnProperty.call(target, key) || typeof target[key] !== "string") {
      missing.push(key);
      warnings.push(`[i18n:qbank-search:${label}] missing key "${key}" (falling back to ${QSEARCH_DEFAULT_LOCALE})`);
    }
  }

  for (const key of Object.keys(target)) {
    if (baseNonPluralSet.has(key)) continue;
    const split = splitPluralKey(key);
    if (split && basePluralStems.has(split.stem) && targetCatSet.has(split.category)) continue;
    extra.push(key);
    warnings.push(`[i18n:qbank-search:${label}] unknown key "${key}"`);
  }

  return { missing, extra, warnings };
}

function applySearchI18n(root, t) {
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

function lookupMessage(table, key, pluralCat) {
  if (pluralCat !== null) {
    const catKey = `${key}.${pluralCat}`;
    if (Object.prototype.hasOwnProperty.call(table, catKey)) return table[catKey];
    const otherKey = `${key}.other`;
    if (Object.prototype.hasOwnProperty.call(table, otherKey)) return table[otherKey];
  }
  if (Object.prototype.hasOwnProperty.call(table, key)) return table[key];
  return undefined;
}

function createSearchI18n(options = {}) {
  const rootEl = typeof document !== "undefined" ? document.querySelector?.(".shirone-tool-qsearch") : null;
  const docLang = typeof document !== "undefined" ? document.documentElement?.lang : "";
  const cfg = globalThis.QBANK_SEARCH_LOCALE && typeof globalThis.QBANK_SEARCH_LOCALE === "object"
    ? globalThis.QBANK_SEARCH_LOCALE
    : {};
  const warn = typeof options.warn === "function" ? options.warn : (msg) => console.warn(msg);
  const lang = normalizeSearchLocale(options.lang || rootEl?.dataset?.lang || cfg.lang || docLang || QSEARCH_DEFAULT_LOCALE);
  const base = options.baseMessages || globalThis.__QBANK_SEARCH_BASE_EN_US__ || {};
  const warnings = [];
  const collectWarn = (msg) => {
    warnings.push(msg);
    warn(msg);
  };
  const pack = Object.create(null);
  let check = false;

  if (typeof cfg.localeJson === "string" && cfg.localeJson.trim()) {
    const parsed = parseSearchLocaleJson(cfg.localeJson, lang, collectWarn);
    Object.assign(pack, parsed.messages);
    check = true;
  }
  if (cfg.messages && typeof cfg.messages === "object") {
    for (const [k, v] of Object.entries(cfg.messages)) {
      if (typeof v === "string") pack[k] = v;
    }
    if (Object.keys(cfg.messages).length > 0 && lang !== QSEARCH_DEFAULT_LOCALE) check = true;
  }
  if (typeof options.localeJson === "string" && options.localeJson.trim()) {
    const parsed = parseSearchLocaleJson(options.localeJson, lang, collectWarn);
    Object.assign(pack, parsed.messages);
    check = true;
  }
  if (options.messages && typeof options.messages === "object") {
    for (const [k, v] of Object.entries(options.messages)) {
      if (typeof v === "string") pack[k] = v;
    }
    if (Object.keys(options.messages).length > 0 && lang !== QSEARCH_DEFAULT_LOCALE) check = true;
  }
  if (check && Object.keys(base).length > 0) {
    const cov = checkSearchLocaleCoverage(base, pack, lang);
    for (const msg of cov.warnings) collectWarn(msg);
  }

  const messages = Object.assign({}, base, pack);
  const pluralRules = getPluralRulesSafe(lang);
  const basePluralRules = getPluralRulesSafe(QSEARCH_DEFAULT_LOCALE);

  const t = (key, vars) => {
    const countVal = vars && typeof vars === "object"
      ? (typeof vars.count === "number" && Number.isFinite(vars.count)
          ? vars.count
          : (typeof vars.n === "number" && Number.isFinite(vars.n) ? vars.n : null))
      : null;
    const packCat = countVal !== null ? pluralRules.select(countVal) : null;
    const baseCat = countVal !== null ? basePluralRules.select(countVal) : null;
    let text = lookupMessage(pack, key, packCat);
    if (text === undefined) text = lookupMessage(base, key, baseCat);
    if (text === undefined) text = key;
    if (vars && typeof vars === "object") {
      text = text.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) =>
        Object.prototype.hasOwnProperty.call(vars, name) && vars[name] !== undefined && vars[name] !== null
          ? String(vars[name])
          : match,
      );
    }
    return text;
  };

  const markTextLang = (el, text) => {
    if (!el || typeof el.setAttribute !== "function" || lang.toLowerCase().startsWith("zh")) return;
    if (QSEARCH_CJK_RE.test(String(text || ""))) {
      el.setAttribute("lang", "zh-CN");
    }
  };

  return { lang, messages, warnings, t, markTextLang };
}

/* --- web/rich.js --- */
/**
 * Pure, zero-dependency rich-content renderer shared by qbank-search and qbank-editor.
 * Uses DOM APIs only (zero HTML string sinks, zero inline style writes, zero globals).
 * Supports KaTeX math (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`), GFM pipe tables,
 * fenced code blocks, bold, inline code, and safe standalone/inline images.
 *
 * Optional `opts` hooks:
 * - `highlight(parent, text)`: append plain text with custom search highlighting.
 * - `isHit(tex)`: return true if a math formula matches an active query.
 * - `onImageClick(safeSrc, alt, rawSrc)`: handle image clicks (e.g. lightbox / edit).
 * - `resolveImageSrc(rawSrc)`: map editor placeholders (e.g. `fig:1`) before validation.
 * - `t(key, vars)`: optional localizer for `card.blockedImage`, `card.blockedImageAlt`, and `card.tableAria`.
 */

const DATA_IMG_RE =
  /^data:image\/(?:webp|png|jpeg|jpg|gif|svg\+xml);(?:base64,[A-Za-z0-9+/=\s]+|charset=utf-8,[^#]+)$/i;

const STANDALONE_IMG_RE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

function encodeSvgDataUrl(svgText) {
  const encoded = encodeURIComponent(String(svgText ?? ""))
    .replace(/\(/g, "%28")
    .replace(/\)/g, "%29");
  return `data:image/svg+xml;charset=utf-8,${encoded}`;
}

function safeImageUrl(rawUrl) {
  const url = String(rawUrl ?? "").trim();
  if (!url || /[\x00-\x1f\x7f]/.test(url)) return null;
  if (url.startsWith("data:")) {
    return DATA_IMG_RE.test(url) ? url : null;
  }
  if (url.startsWith("//")) return null;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url)) {
    return /^https?:\/\//i.test(url) ? url : null;
  }
  return url;
}

function appendPlain(parent, text, opts) {
  const raw = String(text ?? "");
  if (!raw) return;
  if (opts && typeof opts.highlight === "function") {
    opts.highlight(parent, raw);
  } else {
    parent.appendChild(document.createTextNode(raw));
  }
}

function resolveImageUrl(rawUrl, opts) {
  const mapped =
    opts && typeof opts.resolveImageSrc === "function" ? opts.resolveImageSrc(rawUrl) : rawUrl;
  return safeImageUrl(mapped);
}

function renderMathNode(tex, displayMode, opts) {
  const wrap = document.createElement(displayMode ? "div" : "span");
  wrap.className = displayMode
    ? "math-display katex-scroll-container qbank-math-display"
    : "qbank-math-inline";
  if (opts && typeof opts.isHit === "function" && opts.isHit(tex)) {
    wrap.classList.add("qbank-math-hit");
  }
  const katexApi =
    globalThis.katex || (typeof window !== "undefined" ? window.katex : undefined);
  if (katexApi && typeof katexApi.render === "function") {
    try {
      katexApi.render(tex, wrap, {
        displayMode,
        throwOnError: false,
        trust: false,
        strict: "ignore",
      });
      return wrap;
    } catch (err) {
      console.warn("KaTeX render failed:", tex, err);
    }
  }
  const fallback = document.createElement("code");
  fallback.className = "qbank-math-fallback";
  fallback.textContent = displayMode ? `$$${tex}$$` : `$${tex}$`;
  wrap.appendChild(fallback);
  return wrap;
}

function richLabel(opts, key, vars, fallback) {
  if (opts && typeof opts.t === "function") {
    const val = opts.t(key, vars);
    if (typeof val === "string" && val && val !== key) return val;
  }
  return fallback;
}

function makeImageEl(src, alt, isInline, opts) {
  const safe = resolveImageUrl(src, opts);
  if (!safe) {
    const blocked = document.createElement("span");
    blocked.className = "qbank-img-blocked";
    blocked.textContent = alt
      ? richLabel(opts, "card.blockedImageAlt", { alt }, `[Blocked unsafe image: ${alt}]`)
      : richLabel(opts, "card.blockedImage", undefined, "[Blocked unsafe image]");
    return blocked;
  }
  const img = document.createElement("img");
  img.src = safe;
  img.alt = alt || "";
  img.loading = "lazy";
  img.decoding = "async";
  if (isInline) img.className = "qbank-inline-img";
  if (opts && typeof opts.onImageClick === "function") {
    img.addEventListener("click", () => opts.onImageClick(safe, alt, src));
  }
  return img;
}

function makeFigureEl(src, alt, opts) {
  const safe = resolveImageUrl(src, opts);
  if (!safe) {
    return makeImageEl(src, alt, true, opts);
  }
  const fig = document.createElement("figure");
  fig.className = "qbank-figure";
  fig.appendChild(makeImageEl(src, alt, false, opts));
  if (alt) {
    const cap = document.createElement("figcaption");
    cap.textContent = alt;
    fig.appendChild(cap);
  }
  return fig;
}

function findInlineDollarClose(text, start) {
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "\\") {
      i += 1;
      continue;
    }
    if (ch === "$") {
      if (i === start) return -1;
      if (/\s/.test(text[i - 1])) continue;
      if (i + 1 < text.length && /\d/.test(text[i + 1])) continue;
      return i;
    }
  }
  return -1;
}

function findDelimClose(text, closeToken, start) {
  let i = start;
  while (i < text.length) {
    if (text[i] === "\\" && closeToken !== "\\)" && closeToken !== "\\]") {
      i += 2;
      continue;
    }
    if (text.startsWith(closeToken, i)) return i;
    i += 1;
  }
  return -1;
}

function appendInline(parent, text, opts) {
  const s = String(text ?? "");
  let i = 0;
  let buf = "";

  const flush = () => {
    if (buf) {
      appendPlain(parent, buf, opts);
      buf = "";
    }
  };

  while (i < s.length) {
    // Escaped markdown/math punctuation
    if (
      s[i] === "\\" &&
      i + 1 < s.length &&
      (s[i + 1] === "$" || s[i + 1] === "`" || s[i + 1] === "*")
    ) {
      buf += s[i + 1];
      i += 2;
      continue;
    }

    // Inline code `...`
    if (s[i] === "`") {
      const end = s.indexOf("`", i + 1);
      if (end !== -1) {
        flush();
        const code = document.createElement("code");
        code.className = "qbank-inline-code";
        appendPlain(code, s.slice(i + 1, end), opts);
        parent.appendChild(code);
        i = end + 1;
        continue;
      }
    }

    // Inline image ![alt](src)
    if (s[i] === "!" && s[i + 1] === "[") {
      const altEnd = s.indexOf("]", i + 2);
      if (altEnd !== -1 && s[altEnd + 1] === "(") {
        const urlEnd = s.indexOf(")", altEnd + 2);
        if (urlEnd !== -1) {
          flush();
          parent.appendChild(
            makeImageEl(s.slice(altEnd + 2, urlEnd), s.slice(i + 2, altEnd), true, opts),
          );
          i = urlEnd + 1;
          continue;
        }
      }
    }

    // Display math $$...$$ or \[...\]
    if (s.startsWith("$$", i)) {
      const end = findDelimClose(s, "$$", i + 2);
      if (end !== -1) {
        flush();
        parent.appendChild(renderMathNode(s.slice(i + 2, end).trim(), true, opts));
        i = end + 2;
        continue;
      }
    }
    if (s.startsWith("\\[", i)) {
      const end = findDelimClose(s, "\\]", i + 2);
      if (end !== -1) {
        flush();
        parent.appendChild(renderMathNode(s.slice(i + 2, end).trim(), true, opts));
        i = end + 2;
        continue;
      }
    }

    // Inline math \(...\)
    if (s.startsWith("\\(", i)) {
      const end = findDelimClose(s, "\\)", i + 2);
      if (end !== -1) {
        flush();
        parent.appendChild(renderMathNode(s.slice(i + 2, end).trim(), false, opts));
        i = end + 2;
        continue;
      }
    }

    // Inline math $...$ (Pandoc-style guard against currency like "$5 and $10")
    if (s[i] === "$" && s[i + 1] !== "$" && i + 1 < s.length && !/\s/.test(s[i + 1])) {
      const prev = i > 0 ? s[i - 1] : "";
      if (!/\d/.test(prev)) {
        const end = findInlineDollarClose(s, i + 1);
        if (end !== -1) {
          flush();
          parent.appendChild(renderMathNode(s.slice(i + 1, end).trim(), false, opts));
          i = end + 1;
          continue;
        }
      }
    }

    // Bold **...**
    if (s.startsWith("**", i)) {
      const end = s.indexOf("**", i + 2);
      if (end !== -1 && end > i + 2) {
        flush();
        const strong = document.createElement("strong");
        appendInline(strong, s.slice(i + 2, end), opts);
        parent.appendChild(strong);
        i = end + 2;
        continue;
      }
    }

    buf += s[i];
    i += 1;
  }

  flush();
}

function splitTableCells(line) {
  let trimmed = String(line ?? "").trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|") && !trimmed.endsWith("\\|")) trimmed = trimmed.slice(0, -1);

  const cells = [];
  let cur = "";
  let inCode = false;
  let inDollar = false;
  let inParenMath = false;
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === "\\" && i + 1 < trimmed.length) {
      if (trimmed[i + 1] === "|" && !inCode && !inDollar && !inParenMath) {
        cur += "|";
        i += 1;
        continue;
      }
      if (trimmed[i + 1] === "(" && !inCode && !inDollar) inParenMath = true;
      else if (trimmed[i + 1] === ")" && inParenMath) inParenMath = false;
      cur += ch + trimmed[i + 1];
      i += 1;
      continue;
    }
    if (ch === "`" && !inDollar && !inParenMath) {
      inCode = !inCode;
      cur += ch;
      continue;
    }
    if (ch === "$" && !inCode && !inParenMath) {
      inDollar = !inDollar;
      cur += ch;
      continue;
    }
    if (ch === "|" && !inCode && !inDollar && !inParenMath) {
      cells.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

function isTableSeparatorRow(line) {
  const cells = splitTableCells(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseTableAlignments(line) {
  return splitTableCells(line).map((c) => {
    if (c.startsWith(":") && c.endsWith(":")) return "align-center";
    if (c.endsWith(":")) return "align-right";
    return "align-left";
  });
}

function buildTableEl(headerLine, sepLine, bodyLines, opts) {
  const wrap = document.createElement("div");
  wrap.className = "table-scroll-container t-matrix qbank-table-wrap";
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-label", richLabel(opts, "card.tableAria", undefined, "Question table"));
  wrap.setAttribute("tabindex", "0");
  const table = document.createElement("table");
  table.className = "qbank-table";

  const aligns = parseTableAlignments(sepLine);
  const thead = document.createElement("thead");
  const hrow = document.createElement("tr");
  splitTableCells(headerLine).forEach((cell, idx) => {
    const th = document.createElement("th");
    th.className = aligns[idx] || "align-left";
    appendInline(th, cell, opts);
    hrow.appendChild(th);
  });
  thead.appendChild(hrow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  for (const line of bodyLines) {
    const tr = document.createElement("tr");
    const cells = splitTableCells(line);
    for (let idx = 0; idx < aligns.length; idx += 1) {
      const td = document.createElement("td");
      td.className = aligns[idx] || "align-left";
      appendInline(td, cells[idx] ?? "", opts);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  return wrap;
}

function appendRichBlock(parent, text, opts) {
  const raw = String(text ?? "").replace(/\r\n?/g, "\n");
  if (!raw) return;

  const container = document.createElement("div");
  container.className = "qbank-rich";

  const lines = raw.split("\n");
  let i = 0;
  let paraLines = [];

  const flushPara = () => {
    if (paraLines.length === 0) return;
    const p = document.createElement("p");
    p.className = "qbank-rich-p";
    paraLines.forEach((ln, idx) => {
      if (idx > 0) p.appendChild(document.createElement("br"));
      appendInline(p, ln, opts);
    });
    container.appendChild(p);
    paraLines = [];
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      flushPara();
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = /^```([^\s`]*)\s*$/.exec(trimmed);
    if (fenceMatch) {
      flushPara();
      const lang = fenceMatch[1] || "";
      const codeLines = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i].trim())) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      const pre = document.createElement("pre");
      pre.className = "qbank-code";
      const code = document.createElement("code");
      if (lang) code.setAttribute("data-lang", lang);
      appendPlain(code, codeLines.join("\n"), opts);
      pre.appendChild(code);
      container.appendChild(pre);
      continue;
    }

    // Standalone display math block $$...$$ or \[...\]
    if (trimmed.startsWith("$$")) {
      const sameLineEnd = trimmed.indexOf("$$", 2);
      if (sameLineEnd !== -1 && sameLineEnd === trimmed.length - 2) {
        flushPara();
        container.appendChild(renderMathNode(trimmed.slice(2, sameLineEnd).trim(), true, opts));
        i += 1;
        continue;
      }
      if (trimmed === "$$") {
        flushPara();
        const mathLines = [];
        i += 1;
        while (i < lines.length && lines[i].trim() !== "$$") {
          mathLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) i += 1;
        container.appendChild(renderMathNode(mathLines.join("\n").trim(), true, opts));
        continue;
      }
    }
    if (trimmed.startsWith("\\[")) {
      if (trimmed.endsWith("\\]") && trimmed.length >= 4) {
        flushPara();
        container.appendChild(renderMathNode(trimmed.slice(2, -2).trim(), true, opts));
        i += 1;
        continue;
      }
      if (trimmed === "\\[") {
        flushPara();
        const mathLines = [];
        i += 1;
        while (i < lines.length && lines[i].trim() !== "\\]") {
          mathLines.push(lines[i]);
          i += 1;
        }
        if (i < lines.length) i += 1;
        container.appendChild(renderMathNode(mathLines.join("\n").trim(), true, opts));
        continue;
      }
    }

    // Markdown pipe table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      lines[i + 1].includes("|") &&
      isTableSeparatorRow(lines[i + 1])
    ) {
      flushPara();
      const headerLine = line;
      const sepLine = lines[i + 1];
      const bodyLines = [];
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        bodyLines.push(lines[i]);
        i += 1;
      }
      container.appendChild(buildTableEl(headerLine, sepLine, bodyLines, opts));
      continue;
    }

    // Standalone image / circuit diagram
    const imgMatch = STANDALONE_IMG_RE.exec(trimmed);
    if (imgMatch) {
      flushPara();
      container.appendChild(makeFigureEl(imgMatch[2], imgMatch[1], opts));
      i += 1;
      continue;
    }

    paraLines.push(line);
    i += 1;
  }

  flushPara();
  parent.appendChild(container);
}

/* --- web/app.ts --- */
/**
 * Zero-dependency browser controller for the JSONL question-bank search tool slot
 * rendered inside the S26 shirone-reader shell.
 * Theme, hue (0-360°), font-size, top bar, breadcrumbs, sidebar, and footer are
 * governed exclusively by shirone-reader.
 * Strictly uses DOM APIs only — zero HTML string sinks, zero inline style writes.
 */

const rootEl = document.querySelector(".shirone-tool-qsearch");
const IS_CUSTOM_MODE = rootEl?.dataset.bankMode === "custom";
const srcParamAttr = rootEl?.dataset.srcParam;
const urlFormAttr = rootEl?.dataset.urlForm;
const catalogAttr = rootEl?.dataset.catalog;
const siteSearchHintAttr = rootEl?.dataset.siteSearchHint;
const ALLOW_SRC_PARAM = srcParamAttr === "on" || (IS_CUSTOM_MODE && srcParamAttr !== "off");
const ALLOW_URL_FORM = urlFormAttr === "on" || (IS_CUSTOM_MODE && urlFormAttr !== "off");
const ALLOW_CATALOG = catalogAttr === "on" || (IS_CUSTOM_MODE && catalogAttr !== "off");
const { lang: UI_LANG, t, markTextLang } = createSearchI18n();
if (globalThis.QBANK_SEARCH_LOCALE) {
  applySearchI18n(rootEl, t);
}
const LOCAL_TYPE_LABEL = (key) => t(`type.${key}`);
const LOCAL_HIT_LABEL = (raw) => t(`hit.${raw}`);
const DEFAULT_BANK_NAME = IS_CUSTOM_MODE ? t("bank.customName") : t("bank.builtinName");
const DEFAULT_BANK_NOTE = IS_CUSTOM_MODE ? t("bank.customNote") : t("bank.builtinNote");
const INITIAL_TITLE = document.title;
const PAGE_SIZE = 50;
const DEFER_AFTER_INDEX = 6;
const LIVE_DEBOUNCE_MS = 220;
const MAX_IMPORT_BYTES = 25 * 1024 * 1024;

const bankDataEl = document.getElementById("bank-data");
const BUILTIN_ITEMS = IS_CUSTOM_MODE
  ? []
  : parseBankJsonl(bankDataEl?.textContent ?? "").items;

const builtinBanksEl = document.getElementById("builtin-banks");
function readBuiltinBanksManifest() {
  if (!builtinBanksEl) return [];
  try {
    const parsed = JSON.parse(builtinBanksEl.textContent ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (b) =>
        b &&
        typeof b === "object" &&
        typeof b.id === "string" &&
        typeof b.label === "string" &&
        typeof b.url === "string",
    );
  } catch {
    return [];
  }
}
const BUILTIN_BANKS = IS_CUSTOM_MODE ? readBuiltinBanksManifest() : [];
const builtinBankCache = new Map();
let activeFetchToken = 0;

const DISPLAY_PREFS_KEY = "qbank-display-prefs";
const DISPLAY_PANEL_META = [
  { key: "hint", label: t("display.hint") },
  { key: "answer", label: t("display.answer") },
  { key: "solution", label: t("display.solution") },
  { key: "review", label: t("display.review") },
];

function loadDisplayPrefs() {
  const defaults = { hint: false, answer: false, solution: false, review: false };
  try {
    const raw = globalThis.localStorage?.getItem(DISPLAY_PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return defaults;
    return {
      hint: Boolean(parsed.hint),
      answer: Boolean(parsed.answer),
      solution: Boolean(parsed.solution),
      review: Boolean(parsed.review),
    };
  } catch {
    return defaults;
  }
}

function saveDisplayPrefs(prefs) {
  try {
    globalThis.localStorage?.setItem(DISPLAY_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

const state = {
  bankName: DEFAULT_BANK_NAME,
  bankNote: DEFAULT_BANK_NOTE,
  isBuiltin: true,
  activeBuiltinId: "",
  activeRawText: "",
  activeDownloadName: "",
  isCatalog: false,
  items: BUILTIN_ITEMS,
  activeType: "ALL",
  mode: "all",
  query: "",
  shownLimit: PAGE_SIZE,
  currentMatches: [],
  answerSheetOpen: false,
  answerSheetScope: "visible",
  display: loadDisplayPrefs(),
};

function requireEl(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing DOM element: #${id}`);
  return el;
}

const els = {
  title: requireEl("bank-title"),
  subtitle: requireEl("bank-subtitle"),
  form: requireEl("search-form"),
  query: requireEl("query"),
  clearBtn: requireEl("clear-btn"),
  mode: requireEl("mode"),
  typeChips: requireEl("type-chips"),
  displayChips: document.getElementById("display-chips"),
  resultsHeading: requireEl("results-heading"),
  statusBar: requireEl("status-bar"),
  liveRegion: requireEl("live-region"),
  results: requireEl("results"),
  loadMoreBtn: requireEl("load-more-btn"),
  answerSheet: document.getElementById("answer-sheet"),
  importBtn: document.getElementById("import-btn"),
  builtinBankSelect: document.getElementById("builtin-bank-select"),
  downloadBankBtn: document.getElementById("download-bank-btn"),
  exportAnkiBtn: document.getElementById("export-anki-btn"),
  resetBtn: document.getElementById("reset-btn"),
  fileInput: document.getElementById("file-input"),
  dropOverlay: document.getElementById("drop-overlay"),
  specDetails: document.getElementById("jsonl-spec"),
  exampleCode: document.getElementById("jsonl-example"),
  copyExampleBtn: document.getElementById("copy-example-btn"),
  downloadExampleBtn: document.getElementById("download-example-btn"),
  lightbox: document.getElementById("fig-lightbox"),
  lightboxImg: document.getElementById("fig-lightbox-img"),
  lightboxCaption: document.getElementById("fig-lightbox-caption"),
  toast: requireEl("toast"),
};

let toastTimer = 0;
let liveTimer = 0;
let jumpHighlightTimer = 0;
let jumpedCardEl = null;
let chipSignature = "";
const chipButtons = new Map();
let dragDepth = 0;

function showToast(msg, isError = false) {
  els.toast.classList.toggle("error", isError);
  if (els.toast.textContent === msg) {
    els.toast.textContent = "";
    window.setTimeout(() => {
      els.toast.textContent = msg;
    }, 10);
  } else {
    els.toast.textContent = msg;
  }
  els.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => els.toast.classList.remove("show"), isError ? 2600 : 1600);
}

function announceStatus(msg) {
  clearTimeout(liveTimer);
  liveTimer = window.setTimeout(() => {
    els.liveRegion.textContent = msg;
  }, LIVE_DEBOUNCE_MS);
}

function copyFallback(text) {
  const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.setAttribute("aria-hidden", "true");
  ta.className = "qsearch-copy-buffer";
  document.body.appendChild(ta);
  try {
    ta.select();
    return document.execCommand("copy");
  } finally {
    document.body.removeChild(ta);
    if (prevFocus && prevFocus.isConnected) prevFocus.focus({ preventScroll: true });
  }
}

async function copyText(text, label) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      showToast(t("toast.copied", { label }));
      return;
    }
    if (copyFallback(text)) {
      showToast(t("toast.copied", { label }));
      return;
    }
    showToast(t("toast.copyFailed"), true);
  } catch {
    showToast(t("toast.copyFailed"), true);
  }
}

function collectMatchRanges(
  normStr,
  charMap,
  parsedQuery,
) {
  const needles = normStr.includes(parsedQuery.norm)
    ? [parsedQuery.norm]
    : [...parsedQuery.segments].sort((a, b) => b.length - a.length);

  const ranges = [];
  for (const needle of needles) {
    if (!needle) continue;
    let pos = 0;
    while (pos < normStr.length) {
      const idx = normStr.indexOf(needle, pos);
      if (idx === -1) break;
      const endIdx = idx + needle.length - 1;
      if (charMap[idx] && charMap[endIdx]) {
        ranges.push([charMap[idx][0], charMap[endIdx][1]]);
      }
      pos = idx + needle.length;
    }
  }
  return ranges;
}

function mergeRanges(ranges) {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged = [[sorted[0][0], sorted[0][1]]];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr[0] <= prev[1]) prev[1] = Math.max(prev[1], curr[1]);
    else merged.push([curr[0], curr[1]]);
  }
  return merged;
}

function appendHighlighted(
  parent,
  text,
  parsedQuery,
) {
  const raw = String(text ?? "");
  if (!raw || !parsedQuery || !parsedQuery.norm) {
    parent.appendChild(document.createTextNode(raw));
    return;
  }

  const { norm, charMap } = normalizeWithMap(raw);
  const ranges = collectMatchRanges(norm, charMap, parsedQuery);
  if (ranges.length === 0) {
    parent.appendChild(document.createTextNode(raw));
    return;
  }

  let cursor = 0;
  for (const [start, end] of mergeRanges(ranges)) {
    if (start > cursor) parent.appendChild(document.createTextNode(raw.slice(cursor, start)));
    const mark = document.createElement("mark");
    mark.textContent = raw.slice(start, end);
    parent.appendChild(mark);
    cursor = end;
  }
  if (cursor < raw.length) parent.appendChild(document.createTextNode(raw.slice(cursor)));
}

/* --- Rich content renderer adapter (implementation lives in web/rich.js) --- */

function queryHitsRaw(raw, parsedQuery) {
  if (!parsedQuery || !parsedQuery.norm) return false;
  const hay = normalizeText(raw);
  if (!hay) return false;
  if (hay.includes(parsedQuery.norm)) return true;
  return parsedQuery.segments.some((s) => s && hay.includes(s));
}

function openLightbox(src, caption) {
  if (!els.lightbox || !els.lightboxImg) return;
  els.lightboxImg.src = src;
  els.lightboxImg.alt = caption || "";
  if (els.lightboxCaption) els.lightboxCaption.textContent = caption || t("card.lightboxFallback");
  if (typeof els.lightbox.showModal === "function") {
    els.lightbox.showModal();
  } else {
    els.lightbox.setAttribute("open", "");
  }
}

function richOpts(parsedQuery) {
  return {
    highlight: parsedQuery ? (parent, text) => appendHighlighted(parent, text, parsedQuery) : null,
    isHit: parsedQuery ? (tex) => queryHitsRaw(tex, parsedQuery) : null,
    onImageClick: (src, caption) => openLightbox(src, caption),
    t,
  };
}

function countTypes(items) {
  const map = new Map();
  for (const it of items) {
    map.set(it.type, (map.get(it.type) || 0) + 1);
  }
  return map;
}

const CUSTOM_OPTION_VALUE = "__custom__";

function syncBuiltinSelectDisplay() {
  const sel = els.builtinBankSelect;
  if (!sel) return;
  let customOpt = null;
  for (const child of sel.children || []) {
    if (child.value === CUSTOM_OPTION_VALUE) {
      customOpt = child;
      break;
    }
  }
  const showCustom = IS_CUSTOM_MODE && !state.isBuiltin && state.items.length > 0;
  if (showCustom) {
    if (!customOpt) {
      customOpt = document.createElement("option");
      customOpt.value = CUSTOM_OPTION_VALUE;
      sel.appendChild(customOpt);
    }
    customOpt.textContent = t("bank.customOpt");
    sel.value = CUSTOM_OPTION_VALUE;
  } else {
    if (customOpt && typeof customOpt.remove === "function") customOpt.remove();
    sel.value = state.activeBuiltinId;
  }
}

function renderHeader() {
  if (IS_CUSTOM_MODE) {
    els.title.textContent = DEFAULT_BANK_NAME;
    document.title = INITIAL_TITLE;
  } else {
    els.title.textContent = state.bankName;
    document.title = state.isBuiltin ? INITIAL_TITLE : `${state.bankName} | ${DEFAULT_BANK_NAME}`;
  }
  const parts = [];
  if (IS_CUSTOM_MODE && state.items.length === 0) {
    parts.push(
      BUILTIN_BANKS.length > 0
        ? t("bank.emptyWithBuiltin")
        : t("bank.emptyCustom"),
    );
  } else {
    const counts = countTypes(state.items);
    parts.push(t("bank.count", { count: state.items.length }));
    for (const [k, v] of counts) parts.push(`${LOCAL_TYPE_LABEL(k)} ${v}`);
  }
  if (state.bankNote) parts.push(state.bankNote);
  els.subtitle.textContent = parts.join(" · ");
  if (els.resetBtn) els.resetBtn.hidden = IS_CUSTOM_MODE ? state.items.length === 0 : true;
  if (els.downloadBankBtn) els.downloadBankBtn.hidden = !state.activeRawText;
  if (els.exportAnkiBtn) els.exportAnkiBtn.hidden = state.items.length === 0;
  if (els.specDetails) els.specDetails.open = state.items.length === 0;
  syncBuiltinSelectDisplay();
}

function syncChipStates() {
  for (const [value, btn] of chipButtons) {
    btn.setAttribute("aria-pressed", String(state.activeType === value));
  }
}

function renderTypeChips() {
  const counts = countTypes(state.items);
  const entries = [["ALL", t("type.all", { count: state.items.length })]];
  for (const [t, n] of counts) entries.push([t, `${LOCAL_TYPE_LABEL(t)} (${n})`]);
  const sig = entries.map(([k, l]) => `${k}\x00${l}`).join("\x01");

  if (sig === chipSignature && chipButtons.size > 0) {
    syncChipStates();
    return;
  }

  chipSignature = sig;
  chipButtons.clear();
  const frag = document.createDocumentFragment();
  for (const [value, label] of entries) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.textContent = label;
    btn.setAttribute("aria-pressed", String(state.activeType === value));
    btn.addEventListener("click", () => {
      state.activeType = value;
      state.shownLimit = PAGE_SIZE;
      syncChipStates();
      runSearch();
    });
    chipButtons.set(value, btn);
    frag.appendChild(btn);
  }
  els.typeChips.replaceChildren(frag);
}

function makeBadge(text, extraClass = "") {
  const span = document.createElement("span");
  span.className = extraClass ? `badge ${extraClass}` : "badge";
  span.textContent = text;
  return span;
}

function buildStrengthLabel(match) {
  if (match.matchKind === "cross-field") return t("match.crossField", { strength: match.strength });
  if (match.matchKind === "field-segments") return t("match.segments", { strength: match.strength });
  return t("match.default", { strength: match.strength });
}

function isBankLinkUrl(raw) {
  const s = String(raw ?? "").trim();
  return /^https?:\/\//i.test(s) && /\.(?:jsonl|jsonl\.txt|txt)(?:[?#]|$)/i.test(s) && isSafeBankUrl(s);
}

function buildCopyActions(item) {
  const actions = document.createElement("div");
  actions.className = "card-actions";

  const bankUrl = typeof item.answer === "string" ? item.answer.trim() : "";
  if ((ALLOW_URL_FORM || ALLOW_SRC_PARAM || ALLOW_CATALOG) && isBankLinkUrl(bankUrl)) {
    const loadBtn = document.createElement("button");
    loadBtn.type = "button";
    loadBtn.className = "btn btn-sm btn-primary";
    loadBtn.textContent = t("card.openBank");
    loadBtn.setAttribute("aria-label", t("card.openBankAria", { title: item.question }));
    loadBtn.addEventListener("click", () => {
      void loadBankFromUrl(bankUrl, item.question);
    });
    actions.appendChild(loadBtn);
  }

  const copyAnsBtn = document.createElement("button");
  copyAnsBtn.type = "button";
  copyAnsBtn.className = "btn btn-sm";
  copyAnsBtn.textContent = t("card.copyAnswer");
  copyAnsBtn.setAttribute("aria-label", t("card.copyAnswerAria", { id: item.id }));
  copyAnsBtn.addEventListener("click", () => {
    void copyText(item.answerText, t("card.copyAnswerLabel"));
  });
  actions.appendChild(copyAnsBtn);

  const copyAllBtn = document.createElement("button");
  copyAllBtn.type = "button";
  copyAllBtn.className = "btn btn-sm";
  copyAllBtn.textContent = t("card.copyAll");
  copyAllBtn.setAttribute("aria-label", t("card.copyAllAria", { id: item.id }));
  copyAllBtn.addEventListener("click", () => {
    const optText =
      item.type === "boolean" || isSubjectiveType(item.type)
        ? ""
        : "\n" + item.choices.map((o, i) => `${choiceKey(i)}. ${o}`).join("\n");
  const hintsText = Array.isArray(item.hints) && item.hints.length > 0
      ? `\n${t("card.hintsPrefix")}${item.hints.join(" / ")}`
      : "";
    const expText = item.explanation ? `\n${t("card.explanationPrefix")}${item.explanation}` : "";
    const revText = item.review ? `\n${t("card.reviewPrefix")}${item.review}` : "";
    void copyText(`${item.question}${optText}${hintsText}\n${t("card.answerPrefix")}${item.answerText}${expText}${revText}`, t("card.copyAllLabel"));
  });
  actions.appendChild(copyAllBtn);

  if (!isBankLinkUrl(bankUrl)) {
    const copyJsonlBtn = document.createElement("button");
    copyJsonlBtn.type = "button";
    copyJsonlBtn.className = "btn btn-sm";
    copyJsonlBtn.textContent = t("card.copyJsonl");
    copyJsonlBtn.setAttribute("aria-label", t("card.copyJsonlAria", { id: item.id }));
    copyJsonlBtn.addEventListener("click", () => {
      void copyText(JSON.stringify(snapshotPublicItems([item])[0]), "JSONL");
    });
    actions.appendChild(copyJsonlBtn);
  }
  return actions;
}

function buildCardMeta(match, parsedQuery) {
  const { item } = match;
  const meta = document.createElement("div");
  meta.className = "card-meta";

  const qid = document.createElement("span");
  qid.className = "qid";
  appendHighlighted(qid, item.id, state.mode === "all" ? parsedQuery : null);
  meta.appendChild(qid);

  meta.appendChild(makeBadge(LOCAL_TYPE_LABEL(item.type), "badge-accent"));
  if (item.category) {
    meta.appendChild(makeBadge(item.category, match.hitFields.includes("category") ? "badge-secondary" : ""));
  }
  if (Array.isArray(item.tags)) {
    for (const tag of item.tags) meta.appendChild(makeBadge(`#${tag}`));
  }
  if (item.duplicates && item.duplicates > 1) {
    meta.appendChild(makeBadge(t("card.duplicates", { count: item.duplicates })));
  }
  if (item.examOnly) meta.appendChild(makeBadge(t("card.examOnly"), "badge-warn"));

  const onlyQuestion = match.hitFields.length === 1 && match.hitFields[0] === "question";
  if (match.hitFields.length > 0 && !onlyQuestion) {
    meta.appendChild(makeBadge(t("card.hitPrefix", { fields: match.hitFields.map(LOCAL_HIT_LABEL).join("/") })));
  }
  if (parsedQuery.norm && match.matchKind !== "exact") {
    meta.appendChild(makeBadge(buildStrengthLabel(match), "badge-warn"));
  }
  meta.appendChild(buildCopyActions(item));
  return meta;
}

function detectBankPanels(items) {
  const avail = { hint: false, answer: true, solution: false, review: false };
  for (const it of items) {
    if (Array.isArray(it.hints) && it.hints.length > 0) avail.hint = true;
    if (it.explanation) avail.solution = true;
    if (it.review) avail.review = true;
    if (avail.hint && avail.solution && avail.review) break;
  }
  return avail;
}

function applyDisplayToggleToRenderedCards(panelKey, isOpen) {
  if (!els.results || typeof els.results.querySelectorAll !== "function") return;
  const detailsList = els.results.querySelectorAll(`details[data-panel="${panelKey}"]`);
  for (const d of detailsList) {
    d.open = isOpen;
  }
  if (panelKey === "answer") {
    const cards = els.results.querySelectorAll(".card");
    for (const card of cards) {
      card.classList.toggle("answer-revealed", isOpen);
    }
  }
}

function renderDisplayChips() {
  if (!els.displayChips) return;
  if (state.items.length === 0) {
    els.displayChips.replaceChildren();
    return;
  }
  const avail = detectBankPanels(state.items);
  const frag = document.createDocumentFragment();
  for (const meta of DISPLAY_PANEL_META) {
    if (!avail[meta.key]) continue;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.textContent = meta.label;
    btn.setAttribute("data-display-key", meta.key);
    btn.setAttribute("aria-pressed", String(state.display[meta.key]));
    btn.addEventListener("click", () => {
      const next = !state.display[meta.key];
      state.display[meta.key] = next;
      saveDisplayPrefs(state.display);
      btn.setAttribute("aria-pressed", String(next));
      applyDisplayToggleToRenderedCards(meta.key, next);
    });
    frag.appendChild(btn);
    if (meta.key === "answer") {
      const sheetBtn = document.createElement("button");
      sheetBtn.type = "button";
      sheetBtn.id = "answer-sheet-btn";
      sheetBtn.className = "chip chip-action";
      sheetBtn.textContent = t("sheet.openBtn");
      sheetBtn.setAttribute("data-action", "answer-sheet");
      sheetBtn.setAttribute("aria-pressed", String(state.answerSheetOpen));
      sheetBtn.setAttribute("aria-controls", "answer-sheet");
      sheetBtn.addEventListener("click", () => {
        toggleAnswerSheet();
      });
      frag.appendChild(sheetBtn);
    }
  }
  els.displayChips.replaceChildren(frag);
}

function cardDomId(id) {
  return `qcard-${id}`;
}

function syncAnswerSheetButton() {
  const btn = document.getElementById("answer-sheet-btn");
  if (btn) btn.setAttribute("aria-pressed", String(state.answerSheetOpen));
}

let cancelActiveScroll = null;

function cancelPendingScroll() {
  if (typeof cancelActiveScroll === "function") {
    const fn = cancelActiveScroll;
    cancelActiveScroll = null;
    fn();
  }
}

function getScrollOffsetTop(el) {
  let offset = 0;
  try {
    const cs = typeof window.getComputedStyle === "function" ? window.getComputedStyle(el) : null;
    const margin = Number.parseFloat(cs?.scrollMarginTop || "0");
    if (Number.isFinite(margin) && margin > 0) offset = Math.max(offset, margin);
  } catch {
    // ignore
  }
  return offset;
}

function scrollToTarget(target, opts = {}) {
  if (!target) return;
  cancelPendingScroll();

  if (opts.focus !== false) {
    target.setAttribute?.("tabindex", "-1");
  }

  const reducedMotion = Boolean(
    typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)")?.matches,
  );
  const initialBehavior = reducedMotion ? "auto" : "smooth";

  let cancelled = false;
  let rafId = 0;
  let settleTimer = 0;
  let hardStopTimer = 0;
  let ro = null;
  let corrections = 0;
  const maxCorrections = 2;

  const userEvents = [
    ["wheel", () => cleanup()],
    ["touchstart", () => cleanup()],
    [
      "keydown",
      (e) => {
        const k = e?.key;
        if (
          k === "ArrowUp" ||
          k === "ArrowDown" ||
          k === "PageUp" ||
          k === "PageDown" ||
          k === "Home" ||
          k === "End" ||
          k === " "
        ) {
          cleanup();
        }
      },
    ],
  ];

  const onScrollEnd = () => {
    maybeCorrect("scrollend");
  };

  function cleanup() {
    if (cancelled) return;
    cancelled = true;
    if (rafId && typeof window.cancelAnimationFrame === "function") {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    clearTimeout(settleTimer);
    clearTimeout(hardStopTimer);
    if (ro) {
      ro.disconnect?.();
      ro = null;
    }
    window.removeEventListener?.("scrollend", onScrollEnd);
    for (const [evt, fn] of userEvents) {
      window.removeEventListener?.(evt, fn);
    }
    if (cancelActiveScroll === cleanup) cancelActiveScroll = null;
  }

  function needsCorrection() {
    if (typeof target.getBoundingClientRect !== "function") return false;
    const expectedTop = getScrollOffsetTop(target);
    const rect = target.getBoundingClientRect();
    return Math.abs(rect.top - expectedTop) > 6;
  }

  function maybeCorrect(reason) {
    if (cancelled || corrections >= maxCorrections) {
      cleanup();
      return;
    }
    if (reason === "scrollend" || needsCorrection()) {
      if (needsCorrection()) {
        corrections += 1;
        target.scrollIntoView?.({ behavior: "auto", block: "start" });
      }
    }
    if (reason === "scrollend" || corrections >= maxCorrections) {
      clearTimeout(settleTimer);
      settleTimer = window.setTimeout(cleanup, 120);
    }
  }

  function runInitialScroll() {
    if (cancelled) return;
    rafId = 0;
    target.scrollIntoView?.({ behavior: initialBehavior, block: "start" });
    if (opts.focus !== false) {
      target.focus?.({ preventScroll: true });
    }
    // Schedule steady-state correction window to compensate for content-visibility: auto reflow.
    if (typeof window.addEventListener === "function") {
      window.addEventListener("scrollend", onScrollEnd, { once: true });
      for (const [evt, fn] of userEvents) {
        window.addEventListener(evt, fn, { passive: true });
      }
    }
    const ResizeObs = globalThis.ResizeObserver || window.ResizeObserver;
    const observeRoot = els.results || target.parentElement;
    if (typeof ResizeObs === "function" && observeRoot) {
      try {
        ro = new ResizeObs(() => {
          clearTimeout(settleTimer);
          settleTimer = window.setTimeout(() => maybeCorrect("resize"), 80);
        });
        ro.observe(observeRoot);
      } catch {
        ro = null;
      }
    }
    settleTimer = window.setTimeout(() => maybeCorrect("idle"), 260);
    hardStopTimer = window.setTimeout(cleanup, 1200);
  }

  cancelActiveScroll = cleanup;

  if (typeof window.requestAnimationFrame === "function") {
    rafId = window.requestAnimationFrame(runInitialScroll);
  } else {
    runInitialScroll();
  }
}

function jumpToQuestionCard(itemId, matchIndex) {
  if (typeof matchIndex === "number" && matchIndex >= state.shownLimit) {
    state.shownLimit = Math.ceil((matchIndex + 1) / PAGE_SIZE) * PAGE_SIZE;
    runSearch();
  }
  const target = document.getElementById(cardDomId(itemId));
  if (!target) return;
  if (jumpedCardEl && jumpedCardEl !== target) {
    jumpedCardEl.classList.remove("card-jump-highlight");
  }
  target.classList.add("card-jump-highlight");
  jumpedCardEl = target;
  clearTimeout(jumpHighlightTimer);
  jumpHighlightTimer = window.setTimeout(() => {
    target.classList.remove("card-jump-highlight");
    if (jumpedCardEl === target) jumpedCardEl = null;
  }, 1600);
  scrollToTarget(target);
}

function formatObjectiveSheetKey(item) {
  if (item.type === "boolean") {
    return formatAnswerText(item.choices, item.answer, item.type);
  }
  return Array.isArray(item.answer) ? item.answer.map(choiceKey).join("") : "";
}

function formatAltSummary(item) {
  if (!Array.isArray(item.altAnswers) || item.altAnswers.length === 0) return "";
  if (isSubjectiveType(item.type)) return item.altAnswers.join(" | ");
  return item.altAnswers
    .map((indices) =>
      item.type === "boolean"
        ? formatAnswerText(item.choices, indices, item.type)
        : indices.map(choiceKey).join(""),
    )
    .filter(Boolean)
    .join(" / ");
}

function compareQuestionIds(a, b) {
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}

function renderAnswerSheet() {
  if (!els.answerSheet) return;
  if (!state.answerSheetOpen || state.items.length === 0) {
    els.answerSheet.hidden = true;
    els.answerSheet.replaceChildren();
    return;
  }

  const totalMatches = state.currentMatches.length;
  const visibleCount = Math.min(totalMatches, state.shownLimit);
  const isTruncated = totalMatches > visibleCount;
  const effectiveScope = isTruncated && state.answerSheetScope === "all" ? "all" : "visible";
  const sliced =
    effectiveScope === "all"
      ? state.currentMatches.map((match, matchIndex) => ({ item: match.item, matchIndex }))
      : state.currentMatches
          .slice(0, visibleCount)
          .map((match, matchIndex) => ({ item: match.item, matchIndex }));

  // Unified flat list sorted strictly by natural ID order (no objective/subjective split).
  sliced.sort((a, b) => compareQuestionIds(a.item.id, b.item.id));

  const trimmedQ = state.query.trim();
  const parsedQuery = trimmedQ ? parseQuery(trimmedQ) : null;
  const highlightQuery =
    parsedQuery && parsedQuery.norm && state.mode !== "question" ? parsedQuery : null;

  const frag = document.createDocumentFragment();
  const header = document.createElement("div");
  header.className = "answer-sheet-header";

  const headingGroup = document.createElement("div");
  const title = document.createElement("h2");
  title.id = "answer-sheet-title";
  title.className = "answer-sheet-title";
  title.setAttribute("tabindex", "-1");
  title.textContent = t("sheet.title");
  headingGroup.appendChild(title);

  const countLabel =
    effectiveScope === "visible" && isTruncated
      ? t("sheet.countVisible", { shown: sliced.length, total: totalMatches })
      : t("sheet.countAll", { count: sliced.length });
  const metaParts = [state.bankName, countLabel, t("sheet.sortedById")];
  if (state.activeType !== "ALL") metaParts.push(t("sheet.typeMeta", { label: LOCAL_TYPE_LABEL(state.activeType) }));
  if (trimmedQ) metaParts.push(t("sheet.queryMeta", { query: trimmedQ }));
  const meta = document.createElement("p");
  meta.className = "answer-sheet-meta";
  meta.textContent = metaParts.join(" · ");
  headingGroup.appendChild(meta);
  header.appendChild(headingGroup);

  const actions = document.createElement("div");
  actions.className = "answer-sheet-actions";
  if (isTruncated) {
    const scopeGroup = document.createElement("div");
    scopeGroup.className = "answer-sheet-scope";
    scopeGroup.setAttribute("role", "group");
    scopeGroup.setAttribute("aria-label", t("sheet.scopeAria"));

    const visBtn = document.createElement("button");
    visBtn.type = "button";
    visBtn.className = "chip";
    visBtn.setAttribute("data-sheet-scope", "visible");
    visBtn.setAttribute("aria-pressed", String(effectiveScope === "visible"));
    visBtn.textContent = t("sheet.scopeVisible", { count: visibleCount });
    visBtn.addEventListener("click", () => {
      state.answerSheetScope = "visible";
      renderAnswerSheet();
    });

    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "chip";
    allBtn.setAttribute("data-sheet-scope", "all");
    allBtn.setAttribute("aria-pressed", String(effectiveScope === "all"));
    allBtn.textContent = t("sheet.scopeAll", { count: totalMatches });
    allBtn.addEventListener("click", () => {
      state.answerSheetScope = "all";
      renderAnswerSheet();
    });

    scopeGroup.appendChild(visBtn);
    scopeGroup.appendChild(allBtn);
    actions.appendChild(scopeGroup);
  }
  const printBtn = document.createElement("button");
  printBtn.type = "button";
  printBtn.className = "btn btn-sm";
  printBtn.textContent = t("sheet.print");
  printBtn.addEventListener("click", () => {
    window.print?.();
  });
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "btn btn-sm";
  closeBtn.textContent = t("sheet.close");
  closeBtn.addEventListener("click", () => {
    toggleAnswerSheet(false);
  });
  actions.appendChild(printBtn);
  actions.appendChild(closeBtn);
  header.appendChild(actions);
  frag.appendChild(header);

  if (sliced.length === 0) {
    const empty = document.createElement("p");
    empty.className = "answer-sheet-empty";
    empty.textContent = t("sheet.empty");
    frag.appendChild(empty);
  } else {
    const list = document.createElement("div");
    list.className = "answer-sheet-list";
    list.setAttribute("role", "list");
    for (const { item, matchIndex } of sliced) {
      const isSubj = isSubjectiveType(item.type);
      const row = document.createElement("div");
      row.className = "answer-sheet-row";
      row.setAttribute("role", "listitem");

      const link = document.createElement("a");
      link.className = "answer-sheet-qid answer-sheet-id-link";
      link.setAttribute("href", `#${cardDomId(item.id)}`);
      link.textContent = item.id;
      link.addEventListener("click", (e) => {
        e.preventDefault();
        jumpToQuestionCard(item.id, matchIndex);
      });
      row.appendChild(link);

      const body = document.createElement("div");
      body.className = "answer-sheet-body";
      const altText = formatAltSummary(item);
      if (isSubj) {
        appendRichBlock(body, item.answerText, richOpts(highlightQuery));
        if (altText) {
          const altLine = document.createElement("div");
          altLine.className = "answer-sheet-alt";
          const altLabel = document.createElement("span");
          altLabel.className = "answer-label";
          altLabel.textContent = t("sheet.seeAlso");
          altLine.appendChild(altLabel);
          const altSpan = document.createElement("span");
          appendInline(altSpan, altText, richOpts(highlightQuery));
          altLine.appendChild(altSpan);
          body.appendChild(altLine);
        }
      } else {
        const val = document.createElement("span");
        val.className = "answer-sheet-obj-val";
        val.textContent = formatObjectiveSheetKey(item);
        if (altText) {
          const altDot = document.createElement("span");
          altDot.className = "answer-sheet-alt-dot";
          altDot.textContent = "*";
          val.setAttribute("title", t("sheet.seeAlsoTitle", { text: altText }));
          val.appendChild(altDot);
        }
        body.appendChild(val);
      }
      row.appendChild(body);
      list.appendChild(row);
    }
    frag.appendChild(list);
  }

  els.answerSheet.hidden = false;
  els.answerSheet.replaceChildren(frag);
}

function toggleAnswerSheet(forceState) {
  const next = typeof forceState === "boolean" ? forceState : !state.answerSheetOpen;
  state.answerSheetOpen = next;
  syncAnswerSheetButton();
  renderAnswerSheet();
  if (next && els.answerSheet && !els.answerSheet.hidden) {
    const titleEl = document.getElementById("answer-sheet-title") || els.answerSheet;
    scrollToTarget(titleEl);
  } else if (!next) {
    cancelPendingScroll();
  }
}

function makeDisclosurePanel(panelKey, summaryLabel, defaultOpen, isHit, buildBodyFn) {
  const det = document.createElement("details");
  det.className = `m3-disclosure qbank-panel-${panelKey}`;
  det.setAttribute("data-panel", panelKey);
  if (defaultOpen) det.open = true;
  const summary = document.createElement("summary");
  summary.className = "m3-disclosure__summary";
  const indicator = document.createElement("span");
  indicator.className = "m3-disclosure__indicator";
  indicator.setAttribute("aria-hidden", "true");
  const titleSpan = document.createElement("span");
  titleSpan.className = "m3-disclosure__title";
  titleSpan.textContent = isHit ? `${summaryLabel}${t("card.hitSuffix")}` : summaryLabel;
  summary.appendChild(indicator);
  summary.appendChild(titleSpan);
  det.appendChild(summary);
  const body = document.createElement("div");
  body.className = "m3-disclosure__content";
  buildBodyFn(body);
  det.appendChild(body);
  return det;
}

function buildChoicesList(item, parsedQuery) {
  const correctIndices = getCorrectOptionIndices(item);
  const maxLen = item.choices.reduce((m, o) => Math.max(m, o.length), 0);
  const hasRich = item.choices.some((o) => /[$\\`!|]/.test(o));
  const ul = document.createElement("ul");
  ul.className = !hasRich && maxLen <= 18 ? "options cols-2" : "options";
  ul.setAttribute("role", "list");

  item.choices.forEach((opt, idx) => {
    const hit = correctIndices.has(idx);
    const li = document.createElement("li");
    li.className = hit ? "option is-correct" : "option";

    const mark = document.createElement("span");
    mark.className = "opt-mark";
    mark.setAttribute("aria-hidden", "true");
    if (hit) {
      const circle = document.createElement("span");
      circle.className = "opt-mark-circle";
      circle.textContent = `○ ${choiceKey(idx)}.`;
      const check = document.createElement("span");
      check.className = "opt-mark-check";
      check.textContent = `✓ ${choiceKey(idx)}.`;
      mark.appendChild(circle);
      mark.appendChild(check);
    } else {
      mark.textContent = `○ ${choiceKey(idx)}.`;
    }
    li.appendChild(mark);

    if (hit) {
      const srHit = document.createElement("span");
      srHit.className = "visually-hidden sr-correct";
      srHit.textContent = t("card.correctSr");
      li.appendChild(srHit);
    }

    const textSpan = document.createElement("span");
    textSpan.className = "opt-body";
    markTextLang(textSpan, opt);
    appendInline(textSpan, opt, richOpts(state.mode === "all" ? parsedQuery : null));
    li.appendChild(textSpan);
    ul.appendChild(li);
  });
  return ul;
}

function buildAnswerDisclosure(item, parsedQuery, card) {
  const ansKeys =
    item.type === "boolean" || isSubjectiveType(item.type)
      ? ""
      : item.answer.map(choiceKey).join("");
  const isHit = Boolean(parsedQuery.norm && state.mode !== "question" && queryHitsRaw(item.answerText, parsedQuery));
  const det = makeDisclosurePanel("answer", t("display.answer"), state.display.answer, isHit, (body) => {
    const ansRow = document.createElement("div");
    ansRow.className = "qbank-answer-row";
    if (ansKeys) {
      const keyBadge = document.createElement("span");
      keyBadge.className = "badge badge-accent qbank-answer-key";
      keyBadge.textContent = ansKeys;
      ansRow.appendChild(keyBadge);
    }
    const ansBody = document.createElement("div");
    ansBody.className = "answer-body";
    appendRichBlock(ansBody, item.answerText, richOpts(state.mode === "question" ? null : parsedQuery));
    ansRow.appendChild(ansBody);
    body.appendChild(ansRow);

    if (item.altAnswers && item.altAnswers.length > 0) {
      const altLine = document.createElement("div");
      altLine.className = "alt-answer-line";
      const altLabel = document.createElement("span");
      altLabel.className = "answer-label";
      altLabel.textContent = t("card.altLabel");
      altLine.appendChild(altLabel);
      const altText = document.createElement("span");
      const altJoined = isSubjectiveType(item.type)
        ? item.altAnswers.join(" | ")
        : item.altAnswers
            .map((indices) => indices.map((i) => item.choices[i]).filter(Boolean).join(" / "))
            .join(" | ");
      appendInline(altText, altJoined, richOpts(state.mode === "question" ? null : parsedQuery));
      altLine.appendChild(altText);
      body.appendChild(altLine);
    }
  });
  det.addEventListener("toggle", () => {
    card.classList.toggle("answer-revealed", Boolean(det.open));
  });
  return det;
}

function emitHostEvent(name, detail) {
  if (!rootEl || typeof rootEl.dispatchEvent !== "function" || typeof CustomEvent !== "function") {
    return;
  }
  rootEl.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
}

function snapshotPublicItems(items) {
  return items.map((item) => {
    const rec = {
      id: item.id,
      type: item.type,
      question: item.question,
      choices: Array.isArray(item.choices) ? [...item.choices] : [],
      answer: Array.isArray(item.answer) ? [...item.answer] : item.answer,
      category: item.category,
    };
    if (item.duplicates !== undefined) rec.duplicates = item.duplicates;
    if (item.examOnly !== undefined) rec.examOnly = item.examOnly;
    if (item.altAnswers !== undefined) rec.altAnswers = item.altAnswers;
    if (item.hints !== undefined) rec.hints = item.hints;
    if (item.explanation !== undefined) rec.explanation = item.explanation;
    if (item.review !== undefined) rec.review = item.review;
    if (item.source !== undefined) rec.source = item.source;
    if (item.tags !== undefined) rec.tags = item.tags;
    return rec;
  });
}

function getCurrentBankJsonl() {
  if (state.activeRawText) return state.activeRawText;
  if (state.items.length === 0) return "";
  return `${snapshotPublicItems(state.items).map((rec) => JSON.stringify(rec)).join("\n")}\n`;
}

function emitBankChange() {
  emitHostEvent("qbank:bank-change", {
    bankName: state.bankName,
    isCatalog: state.isCatalog,
    items: snapshotPublicItems(state.items),
    getJsonl: getCurrentBankJsonl,
  });
}

function buildCard(match, parsedQuery, index) {
  const { item } = match;
  const card = document.createElement("article");
  card.id = cardDomId(item.id);
  card.setAttribute("data-qid", item.id);
  const baseClass = index >= DEFER_AFTER_INDEX ? "card card-deferred" : "card";
  card.className = state.display.answer ? `${baseClass} answer-revealed` : baseClass;
  card.appendChild(buildCardMeta(match, parsedQuery));

  const stem = document.createElement("div");
  stem.className = "stem stem-rich";
  markTextLang(stem, item.question);
  appendRichBlock(stem, item.question, richOpts(state.mode === "answer" ? null : parsedQuery));
  card.appendChild(stem);

  if (item.type !== "boolean" && !isSubjectiveType(item.type)) {
    card.appendChild(buildChoicesList(item, parsedQuery));
  }

  if (Array.isArray(item.hints) && item.hints.length > 0) {
    item.hints.forEach((hintText, idx) => {
      const label = item.hints.length === 1 ? t("card.hintSingle") : t("card.hintNth", { n: idx + 1 });
      const isHit = Boolean(parsedQuery.norm && state.mode === "all" && queryHitsRaw(hintText, parsedQuery));
      card.appendChild(
        makeDisclosurePanel("hint", label, state.display.hint, isHit, (body) => {
          markTextLang(body, hintText);
          appendRichBlock(body, hintText, richOpts(state.mode === "all" ? parsedQuery : null));
        }),
      );
    });
  }

  card.appendChild(buildAnswerDisclosure(item, parsedQuery, card));

  if (item.explanation) {
    const isHit = Boolean(parsedQuery.norm && state.mode === "all" && queryHitsRaw(item.explanation, parsedQuery));
    card.appendChild(
      makeDisclosurePanel("solution", t("card.solution"), state.display.solution, isHit, (body) => {
        markTextLang(body, item.explanation);
        appendRichBlock(body, item.explanation, richOpts(state.mode === "all" ? parsedQuery : null));
      }),
    );
  }

  if (item.review) {
    const isHit = Boolean(parsedQuery.norm && state.mode === "all" && queryHitsRaw(item.review, parsedQuery));
    card.appendChild(
      makeDisclosurePanel("review", t("card.review"), state.display.review, isHit, (body) => {
        markTextLang(body, item.review);
        appendRichBlock(body, item.review, richOpts(state.mode === "all" ? parsedQuery : null));
      }),
    );
  }

  if (item.source) {
    const src = document.createElement("div");
    src.className = "qbank-source";
    src.textContent = `${t("card.sourcePrefix")}${item.source}`;
    card.appendChild(src);
  }

  return card;
}

function computeMatches(
  rawQuery,
  parsedQuery,
) {
  if (rawQuery && !parsedQuery.norm) {
    return {
      matches: [],
      summaryText: t("search.invalidQuery"),
      emptyMessage: t("search.invalidQueryMsg", { query: rawQuery }),
    };
  }
  if (!parsedQuery.norm) {
    const filtered =
      state.activeType === "ALL"
        ? state.items
        : state.items.filter((it) => it.type === state.activeType);
    const matches = filtered.map((item) => ({
      item,
      rank: 0,
      strength: 100,
      coverRatio: 0,
      hitRatio: 0,
      hitLen: 0,
      matchKind: "exact",
      hitFields: [],
      hitSegments: [],
    }));
    const shownNote = matches.length > state.shownLimit ? t("search.shownNote", { shown: state.shownLimit }) : "";
    return { matches, summaryText: t("search.browseSummary", { count: matches.length, total: matches.length, note: shownNote }) };
  }

  const types = state.activeType === "ALL" ? null : [state.activeType];
  const rs = searchBank(state.items, rawQuery, { mode: state.mode, types, limit: 0 });
  const parts = [];
  if (rs.counts.question > 0) parts.push(t("search.bdQuestion", { count: rs.counts.question }));
  if (rs.counts.answerOrChoice > 0) parts.push(t("search.bdAnswer", { count: rs.counts.answerOrChoice }));
  if (rs.counts.category > 0) parts.push(t("search.bdCategory", { count: rs.counts.category }));
  if (rs.counts.extra > 0) parts.push(t("search.bdExtra", { count: rs.counts.extra }));
  const shownNote = rs.total > state.shownLimit ? t("search.shownNote", { shown: state.shownLimit }) : "";
  const breakdown = parts.length > 0 ? t("search.breakdown", { parts: parts.join(" · ") }) : "";
  return { matches: rs.results, summaryText: t("search.hitSummary", { count: rs.total, total: rs.total, note: shownNote, breakdown }) };
}

function runSearch() {
  const rawQuery = state.query.trim();
  const parsedQuery = parseQuery(rawQuery);
  const { matches, summaryText, emptyMessage } = computeMatches(rawQuery, parsedQuery);

  state.currentMatches = matches;
  els.statusBar.textContent = summaryText;
  announceStatus(summaryText);

  if (matches.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent =
      emptyMessage ??
      (parsedQuery.norm
        ? t("search.noMatches", { query: rawQuery })
        : t("search.emptyBank"));
    els.results.replaceChildren(empty);
    els.loadMoreBtn.hidden = true;
    renderAnswerSheet();
    emitHostEvent("qbank:results-rendered", {
      bankName: state.bankName,
      renderedCount: 0,
      totalCount: 0,
    });
    return;
  }

  const visible = matches.slice(0, state.shownLimit);
  const frag = document.createDocumentFragment();
  visible.forEach((m, idx) => frag.appendChild(buildCard(m, parsedQuery, idx)));
  els.results.replaceChildren(frag);

  const remaining = matches.length - visible.length;
  if (remaining > 0) {
    els.loadMoreBtn.textContent = t("search.loadMore", { count: remaining });
    els.loadMoreBtn.hidden = false;
  } else {
    els.loadMoreBtn.hidden = true;
  }
  renderAnswerSheet();
  emitHostEvent("qbank:results-rendered", {
    bankName: state.bankName,
    renderedCount: visible.length,
    totalCount: matches.length,
  });
}

function resetFilters() {
  state.query = "";
  els.query.value = "";
  els.clearBtn.hidden = true;
  state.mode = "all";
  els.mode.value = "all";
  state.activeType = "ALL";
  state.shownLimit = PAGE_SIZE;
}

function syncBankQueryParam(bankId) {
  try {
    if (typeof window.history?.replaceState !== "function" || !window.location?.href) return;
    const url = new URL(window.location.href);
    if (bankId) url.searchParams.set("bank", bankId);
    else url.searchParams.delete("bank");
    window.history.replaceState(window.history.state ?? null, "", `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // ignore in restricted environments
  }
}

function resetDisplayPrefs() {
  state.display = { hint: false, answer: false, solution: false, review: false };
  saveDisplayPrefs(state.display);
}

function applyLoadedBank(opts) {
  state.bankName = opts.bankName;
  state.bankNote = opts.bankNote;
  state.isBuiltin = opts.isBuiltin;
  state.activeBuiltinId = opts.activeBuiltinId ?? "";
  state.activeRawText = opts.rawText ?? "";
  state.activeDownloadName = opts.downloadName ?? "";
  state.isCatalog = Boolean(opts.isCatalog);
  state.items = opts.items;
  state.answerSheetOpen = false;
  state.answerSheetScope = "visible";
  resetFilters();
  resetDisplayPrefs();
  renderHeader();
  renderTypeChips();
  renderDisplayChips();
  emitBankChange();
  runSearch();
}

async function selectBuiltinBank(bankId) {
  const token = ++activeFetchToken;
  if (!bankId) {
    applyLoadedBank({
      bankName: DEFAULT_BANK_NAME,
      bankNote: DEFAULT_BANK_NOTE,
      isBuiltin: true,
      activeBuiltinId: "",
      rawText: "",
      downloadName: "",
      items: [],
    });
    syncBankQueryParam("");
    return;
  }
  const spec = BUILTIN_BANKS.find((b) => b.id === bankId);
  if (!spec) {
    showToast(t("bank.notFound", { id: bankId }), true);
    if (els.builtinBankSelect) els.builtinBankSelect.value = state.activeBuiltinId;
    return;
  }

  const cached = builtinBankCache.get(spec.id);
  if (cached) {
    applyLoadedBank({
      bankName: spec.label,
      bankNote: spec.note || t("bank.offlineNote"),
      isBuiltin: true,
      activeBuiltinId: spec.id,
      rawText: cached.rawText,
      downloadName: spec.downloadName || `${spec.id}.jsonl`,
      items: cached.items,
    });
    syncBankQueryParam(spec.id);
    showToast(t("bank.switched", { label: spec.label, count: cached.items.length }));
    return;
  }

  const prevId = state.activeBuiltinId;
  if (els.builtinBankSelect) els.builtinBankSelect.disabled = true;
  els.subtitle.textContent = t("bank.loading", { label: spec.label });
  try {
    if (typeof globalThis.fetch !== "function") {
      throw new Error("fetch is unavailable in this environment");
    }
    const resp = await globalThis.fetch(spec.url);
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const rawText = await resp.text();
    if (token !== activeFetchToken) return;
    const { items } = parseBankJsonl(rawText);
    if (items.length === 0) {
      throw new Error(t("bank.noItemsParsed"));
    }
    builtinBankCache.set(spec.id, { rawText, items });
    applyLoadedBank({
      bankName: spec.label,
      bankNote: spec.note || t("bank.offlineNote"),
      isBuiltin: true,
      activeBuiltinId: spec.id,
      rawText,
      downloadName: spec.downloadName || `${spec.id}.jsonl`,
      items,
    });
    syncBankQueryParam(spec.id);
    showToast(t("bank.loaded", { label: spec.label, count: items.length }));
  } catch (err) {
    if (token !== activeFetchToken) return;
    state.activeBuiltinId = prevId;
    renderHeader();
    showToast(t("bank.loadFailed", { label: spec.label, error: err instanceof Error ? err.message : String(err) }), true);
  } finally {
    if (token === activeFetchToken && els.builtinBankSelect) {
      els.builtinBankSelect.disabled = false;
    }
  }
}

function populateBuiltinBankSelect() {
  if (!IS_CUSTOM_MODE || !els.builtinBankSelect || BUILTIN_BANKS.length === 0) return;
  const wrap = els.builtinBankSelect.closest?.(".builtin-select-wrap") ?? els.builtinBankSelect.parentElement;
  if (wrap) wrap.hidden = false;
  const frag = document.createDocumentFragment();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = t("bank.selectBuiltin");
  frag.appendChild(placeholder);
  for (const b of BUILTIN_BANKS) {
    const opt = document.createElement("option");
    opt.value = b.id;
    markTextLang(opt, b.label);
    opt.textContent = typeof b.count === "number" ? t("bank.builtinCount", { label: b.label, count: b.count }) : b.label;
    frag.appendChild(opt);
  }
  els.builtinBankSelect.replaceChildren(frag);
  els.builtinBankSelect.addEventListener("change", () => {
    if (els.builtinBankSelect.value === CUSTOM_OPTION_VALUE) return;
    void selectBuiltinBank(els.builtinBankSelect.value);
  });
}

function downloadFile(content, filename, mime, toastLabel) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(toastLabel);
}

function loadBankText(rawText, meta) {
  const { items } = parseBankJsonl(rawText);
  if (items.length === 0) {
    throw new Error(t("bank.noItemsParsed"));
  }
  applyLoadedBank({
    bankName: meta.bankName,
    bankNote: meta.bankNote,
    isBuiltin: meta.isBuiltin,
    activeBuiltinId: meta.activeBuiltinId ?? "",
    rawText,
    downloadName: meta.downloadName,
    isCatalog: Boolean(meta.isCatalog),
    items,
  });
  syncBankQueryParam(meta.activeBuiltinId ?? "");
  return items;
}

function loadImportedFile(file) {
  if (!file) return;
  if (!/\.(jsonl|txt)$/i.test(file.name)) {
    showToast(t("bank.invalidFile"), true);
    return;
  }
  if (file.size > MAX_IMPORT_BYTES) {
    showToast(t("bank.fileTooLarge"), true);
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => showToast(t("bank.fileReadError"), true);
  reader.onload = () => {
    try {
      activeFetchToken += 1;
      const items = loadBankText(String(reader.result ?? ""), {
        bankName: file.name.replace(/\.jsonl\.txt$/i, "").replace(/\.(jsonl|txt)$/i, ""),
        bankNote: t("bank.localImport", { name: file.name }),
        isBuiltin: false,
        activeBuiltinId: "",
        downloadName: file.name,
      });
      showToast(t("bank.loadedSimple", { count: items.length }));
    } catch (err) {
      showToast(t("bank.importFailed", { error: err instanceof Error ? err.message : String(err) }), true);
    }
  };
  reader.readAsText(file, "utf-8");
}

function hasDraggedFiles(e) {
  const types = e.dataTransfer?.types;
  return Boolean(types && Array.from(types).includes("Files"));
}

function isEditableTarget(el) {
  if (!(el instanceof HTMLElement)) return false;
  return (
    el.isContentEditable ||
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT"
  );
}

// Search & bank events (theme & palette are owned by shirone-reader shell)
els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  runSearch();
});
els.query.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    if (e.isComposing || e.keyCode === 229) return;
    runSearch();
  }
});
els.query.addEventListener("input", () => {
  state.query = els.query.value;
  state.shownLimit = PAGE_SIZE;
  els.clearBtn.hidden = !state.query;
  runSearch();
});
els.clearBtn.addEventListener("click", () => {
  els.query.value = "";
  state.query = "";
  state.shownLimit = PAGE_SIZE;
  els.clearBtn.hidden = true;
  els.query.focus();
  runSearch();
});
els.mode.addEventListener("change", () => {
  const value = els.mode.value;
  state.mode = value === "question" || value === "answer" ? value : "all";
  state.shownLimit = PAGE_SIZE;
  runSearch();
});
els.loadMoreBtn.addEventListener("click", () => {
  const prevShown = Math.min(state.shownLimit, state.currentMatches.length);
  state.shownLimit += PAGE_SIZE;
  runSearch();
  if (els.loadMoreBtn.hidden) {
    const targetCard = els.results.children[prevShown];
    if (targetCard instanceof HTMLElement) {
      targetCard.setAttribute("tabindex", "-1");
      targetCard.focus();
    } else {
      els.resultsHeading.focus();
    }
  }
});
if (els.importBtn && els.fileInput) {
  const fileInput = els.fileInput;
  els.importBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    loadImportedFile(fileInput.files?.[0]);
    fileInput.value = "";
  });
}
if (els.downloadBankBtn) {
  els.downloadBankBtn.addEventListener("click", () => {
    if (!state.activeRawText) return;
    const filename = state.activeDownloadName || `${state.activeBuiltinId || "qbank"}.jsonl`;
    downloadFile(state.activeRawText, filename, "application/x-ndjson;charset=utf-8", t("bank.downloaded", { name: filename }));
  });
}
if (els.resetBtn) {
  els.resetBtn.addEventListener("click", () => {
    activeFetchToken += 1;
    applyLoadedBank({
      bankName: DEFAULT_BANK_NAME,
      bankNote: DEFAULT_BANK_NOTE,
      isBuiltin: true,
      activeBuiltinId: "",
      rawText: "",
      downloadName: "",
      items: BUILTIN_ITEMS,
    });
    syncBankQueryParam("");
    els.query.focus();
    showToast(IS_CUSTOM_MODE ? t("bank.cleared") : t("bank.reset"));
  });
}
if (els.copyExampleBtn && els.exampleCode) {
  const exampleCode = els.exampleCode;
  els.copyExampleBtn.addEventListener("click", () => {
    void copyText(`${(exampleCode.textContent ?? "").trim()}\n`, t("card.copyExampleLabel"));
  });
}
function escapeAnkiHtml(text) {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\t", " ")
    .replace(/\r\n|\r|\n/g, "<br>");
}

function formatAnkiTag(raw) {
  return String(raw ?? "").trim().replace(/\s+/g, "_");
}

function formatAnkiChoiceAnswer(choices, indices) {
  return indices.map((idx) => `${choiceKey(idx)}. ${choices[idx] ?? ""}`).map(escapeAnkiHtml).join("<br>");
}

function buildAnkiTsv(items, bankName) {
  const lines = [
    "#separator:tab",
    "#html:true",
    "#guid column:1",
    "#tags column:4",
  ];
  const deckTag = formatAnkiTag(bankName);
  for (const item of items) {
    const typeLabel = LOCAL_TYPE_LABEL(item.type) ?? item.type;
    const stem = `[${escapeAnkiHtml(typeLabel)}] ${escapeAnkiHtml(item.question)}`;
    let front = stem;
    let back = "";
    if (item.type === "boolean") {
      back = `<b>${escapeAnkiHtml(formatAnswerText(item.choices, item.answer, item.type))}</b>`;
    } else if (isSubjectiveType(item.type)) {
      back = escapeAnkiHtml(formatAnswerText(item.choices, item.answer, item.type));
    } else {
      const optionsHtml = item.choices
        .map((choice, idx) => `${choiceKey(idx)}. ${escapeAnkiHtml(choice)}`)
        .join("<br>");
      front = `${stem}<br>${optionsHtml}`;
      const keys = item.answer.map((idx) => choiceKey(idx)).join("、");
      back = `<b>${escapeAnkiHtml(keys)}</b><br>${formatAnkiChoiceAnswer(item.choices, item.answer)}`;
    }
    if (item.altAnswers && item.altAnswers.length > 0) {
      const altText = item.altAnswers
        .map((alt) => {
          if (isSubjectiveType(item.type)) return escapeAnkiHtml(String(alt));
          return item.type === "boolean"
            ? escapeAnkiHtml(formatAnswerText(item.choices, alt, item.type))
            : escapeAnkiHtml(alt.map((idx) => choiceKey(idx)).join("、"));
        })
        .join(" / ");
      back += `<br><small>${t("anki.alt", { text: altText })}</small>`;
    }
    if (item.explanation) {
      back += `<br><hr><small>${escapeAnkiHtml(item.explanation)}</small>`;
    }
    if (item.review) {
      back += `<br><small>${t("anki.review", { text: escapeAnkiHtml(item.review) })}</small>`;
    }
    if (item.source) {
      back += `<br><small>${t("anki.source", { text: escapeAnkiHtml(item.source) })}</small>`;
    }
    const tags = [];
    for (const rawTag of [
      deckTag,
      formatAnkiTag(item.category),
      formatAnkiTag(typeLabel),
      ...(Array.isArray(item.tags) ? item.tags.map(formatAnkiTag) : []),
    ]) {
      if (rawTag && !tags.includes(rawTag)) tags.push(rawTag);
    }
    const guid = String(item.id).replace(/[\t\r\n]+/g, "");
    lines.push([guid, front, back, tags.join(" ")].join("\t"));
  }
  return `${lines.join("\n")}\n`;
}

if (els.exportAnkiBtn) {
  els.exportAnkiBtn.addEventListener("click", () => {
    if (state.items.length === 0) return;
    const tsv = buildAnkiTsv(state.items, state.bankName);
    const safeBase = state.bankName.replace(/[\\/:*?"<>|\s]+/g, "-").replace(/^-+|-+$/g, "") || "qbank";
    const filename = `${safeBase}-anki.txt`;
    downloadFile(tsv, filename, "text/tab-separated-values;charset=utf-8", t("bank.exportedAnki", { count: state.items.length, name: filename }));
  });
}

if (els.downloadExampleBtn && els.exampleCode) {
  const exampleCode = els.exampleCode;
  els.downloadExampleBtn.addEventListener("click", () => {
    downloadFile(`${(exampleCode.textContent ?? "").trim()}\n`, "example-bank.jsonl", "application/x-ndjson;charset=utf-8", t("bank.downloadedExample"));
  });
}

function isShellOverlayOpen() {
  const searchPanel = document.getElementById("search-panel");
  if (searchPanel && !searchPanel.hidden) return true;
  const palettePopover = document.getElementById("palette-popover");
  return Boolean(palettePopover && palettePopover.classList.contains("open"));
}

function handleGlobalKeydown(e) {
  if (e.isComposing || e.keyCode === 229) return;
  const plainSlash = e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey;
  if (plainSlash && !isEditableTarget(document.activeElement) && !isShellOverlayOpen()) {
    e.preventDefault();
    els.query.focus();
    els.query.select();
    return;
  }
  if (e.key === "Escape" && !isShellOverlayOpen() && document.activeElement !== els.mode && state.query) {
    els.query.value = "";
    state.query = "";
    state.shownLimit = PAGE_SIZE;
    els.clearBtn.hidden = true;
    runSearch();
  }
}

document.addEventListener("keydown", handleGlobalKeydown);

// Drag & drop import events (custom mode only)
if (IS_CUSTOM_MODE && els.dropOverlay) {
  const dropOverlay = els.dropOverlay;
  window.addEventListener("dragenter", (e) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    dragDepth += 1;
    dropOverlay.classList.add("show");
  });
  window.addEventListener("dragover", (e) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
  });
  window.addEventListener("dragleave", (e) => {
    if (dragDepth === 0) return;
    if (e.relatedTarget === null) {
      dragDepth = 0;
    } else {
      dragDepth = Math.max(0, dragDepth - 1);
    }
    if (dragDepth === 0) dropOverlay.classList.remove("show");
  });
  window.addEventListener("blur", () => {
    dragDepth = 0;
    dropOverlay.classList.remove("show");
  });
  window.addEventListener("drop", (e) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.classList.remove("show");
    loadImportedFile(e.dataTransfer?.files?.[0]);
  });
}

// Fallback for browsers without native <dialog closedby="any"> light-dismiss (e.g. Safari).
if (els.lightbox && typeof globalThis.HTMLDialogElement === "function" && !("closedBy" in globalThis.HTMLDialogElement.prototype)) {
  const dialog = els.lightbox;
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width;
    if (!inside && typeof dialog.close === "function") dialog.close();
  });
}

populateBuiltinBankSelect();
renderHeader();
renderTypeChips();
renderDisplayChips();
emitBankChange();
runSearch();
let initialBankHandled = false;
if (IS_CUSTOM_MODE && BUILTIN_BANKS.length > 0 && window.location?.search) {
  try {
    const initialBank = new URLSearchParams(window.location.search).get("bank");
    if (initialBank && BUILTIN_BANKS.some((b) => b.id === initialBank)) {
      initialBankHandled = true;
      void selectBuiltinBank(initialBank);
    }
  } catch {
    // ignore invalid search string
  }
}

/* --- Direct URL (?src=) loader: controllable via data-src-param / data-url-form / data-catalog --- */
function isSafeBankUrl(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return false;
  if (/^(javascript|data|vbscript|file):/i.test(value)) return false;
  try {
    const resolved = new URL(value, window.location.href);
    return resolved.protocol === "http:" || resolved.protocol === "https:";
  } catch {
    return false;
  }
}

function bankNameFromUrl(rawUrl) {
  try {
    const u = new URL(rawUrl, window.location.href);
    const seg = decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() || "remote-bank");
    return seg.replace(/\.jsonl\.txt$/i, "").replace(/\.(jsonl|txt)$/i, "") || "remote-bank";
  } catch {
    return "remote-bank";
  }
}

function syncSrcQueryParam(rawUrl) {
  if (!ALLOW_SRC_PARAM) return;
  try {
    if (typeof window.history?.replaceState !== "function" || !window.location?.href) return;
    const url = new URL(window.location.href);
    if (rawUrl) url.searchParams.set("src", rawUrl);
    else url.searchParams.delete("src");
    window.history.replaceState(window.history.state ?? null, "", `${url.pathname}${url.search}${url.hash}`);
  } catch {
    // ignore in restricted environments
  }
}

async function loadBankFromUrl(rawUrl, customTitle = "") {
  const trimmed = String(rawUrl ?? "").trim();
  if (!trimmed) return;
  if (!isSafeBankUrl(trimmed)) {
    showToast(t("bank.invalidUrl"), true);
    return;
  }
  const token = ++activeFetchToken;
  const label = customTitle || bankNameFromUrl(trimmed);
  els.subtitle.textContent = t("bank.loading", { label });
  try {
    const resp = await globalThis.fetch(trimmed);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const rawText = await resp.text();
    if (token !== activeFetchToken) return;
    const isCatalog = ALLOW_CATALOG && trimmed === ACTIVE_CATALOG_URL;
    const items = loadBankText(rawText, {
      bankName: label,
      bankNote: isCatalog ? t("bank.catalogNote", { count: itemsCountNote(rawText) }) : t("bank.remoteBank", { url: trimmed }),
      isBuiltin: false,
      activeBuiltinId: "",
      downloadName: `${bankNameFromUrl(trimmed)}.jsonl`,
      isCatalog,
    });
    if (catalogBtn) catalogBtn.hidden = !ALLOW_CATALOG || isCatalog;
    syncSrcQueryParam(isCatalog ? "" : trimmed);
    if (urlInput) urlInput.value = isCatalog ? "" : trimmed;
    showToast(t("bank.loaded", { label, count: items.length }));
  } catch (err) {
    if (token !== activeFetchToken) return;
    renderHeader();
    const rawMsg = err instanceof Error ? err.message : String(err);
    const hint = /failed to fetch/i.test(rawMsg)
      ? t("bank.corsHint")
      : "";
    showToast(t("bank.urlLoadFailed", { error: rawMsg, hint }), true);
  }
}

function itemsCountNote(rawText) {
  return String(rawText ?? "").split(/\r?\n/).filter((l) => l.trim()).length;
}

const urlForm = document.getElementById("url-load-form");
const urlInput = document.getElementById("bank-url-input");
const catalogBtn = document.getElementById("catalog-btn");
const srcParamHint = document.getElementById("src-param-hint");
const siteSearchHint = document.getElementById("site-search-hint");
let ACTIVE_CATALOG_URL = rootEl?.dataset.catalogUrl || "./subscription.jsonl";

if (srcParamHint) {
  srcParamHint.hidden = !ALLOW_SRC_PARAM;
}
if (siteSearchHint) {
  const hasHostSiteSearch = Boolean(
    document.getElementById("search-panel") || document.getElementById("search-toggle"),
  );
  siteSearchHint.hidden =
    siteSearchHintAttr === "on"
      ? false
      : siteSearchHintAttr === "off"
        ? true
        : !hasHostSiteSearch;
}

if (catalogBtn) {
  if (ALLOW_CATALOG) {
    catalogBtn.addEventListener("click", () => {
      void loadBankFromUrl(ACTIVE_CATALOG_URL, t("bank.catalog"));
    });
  } else {
    catalogBtn.hidden = true;
  }
}

if (urlForm) {
  if (ALLOW_URL_FORM && urlInput) {
    urlForm.hidden = false;
    urlForm.addEventListener("submit", (e) => {
      e.preventDefault();
      void loadBankFromUrl(urlInput.value);
    });
  } else {
    urlForm.hidden = true;
  }
}

if (typeof window !== "undefined" && !initialBankHandled && (ALLOW_SRC_PARAM || ALLOW_CATALOG)) {
  try {
    const params = new URLSearchParams(window.location?.search || "");
    const initialSrc = ALLOW_SRC_PARAM ? params.get("src") : null;
    const initialSub = ALLOW_SRC_PARAM ? params.get("sub") : null;
    const initialQ = ALLOW_SRC_PARAM ? params.get("q") || "" : "";
    if (initialSub && isSafeBankUrl(initialSub)) {
      ACTIVE_CATALOG_URL = initialSub;
    }
    const targetUrl = initialSrc || (ALLOW_CATALOG ? ACTIVE_CATALOG_URL : "");
    const targetTitle = initialSrc ? "" : t("bank.catalog");
    if (initialSrc && urlInput && ALLOW_URL_FORM) urlInput.value = initialSrc;
    if (targetUrl) {
      void loadBankFromUrl(targetUrl, targetTitle).then(() => {
        if (initialQ) {
          state.query = initialQ;
          els.query.value = initialQ;
          els.clearBtn.hidden = false;
          runSearch();
        }
      });
    }
  } catch {
    // ignore invalid query string
  }
}


})();
