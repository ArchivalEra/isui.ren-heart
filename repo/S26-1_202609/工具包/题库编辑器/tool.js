(() => {
"use strict";
globalThis.__QBANK_EDITOR_BASE_EN_US__ = {"type.single":"Single","type.multi":"Multi","type.boolean":"True/False","type.fill":"Fill","type.short":"Short","type.calc":"Calc","card.blockedImage":"[Blocked unsafe image]","card.blockedImageAlt":"[Blocked unsafe image: {alt}]","card.tableAria":"Question table","editor.statusInit":"0 items · Local-only editing · Paste images with Ctrl+V to convert to WebP","editor.statusCount.one":"{count} item","editor.statusCount.other":"{count} items","editor.statusErrors.one":"⚠ {count} needs fix","editor.statusErrors.other":"⚠ {count} need fixes","editor.statusValid":"All valid","editor.statusImages":"Images {size}","editor.autosaveNever":"Not saved yet","editor.autosaveAt":"Autosaved {time}","editor.autosaveFull":"⚠ Draft exceeds localStorage quota; download .jsonl soon","editor.autosaveRestored":"Restored local draft","editor.autosaveDemo":"Demo bank (autosaves on edit)","editor.autosaveCleared":"Draft cleared","editor.copied":"Copied {label}","editor.copyFailed":"Copy failed; copy manually","editor.downloaded":"Downloaded {name}","editor.jsonParseFailed":"JSON parse failed","editor.jsonSyntaxLine":"Line {line} JSON syntax error: {error}","editor.duplicateId":"Duplicate id: \"{id}\" ({count} items share this id)","editor.noJsonlFound":"No JSONL lines recognized","editor.importedWithBroken":"Imported {total} lines ({broken} need raw-line fixes)","editor.importedCount.one":"Imported {count} item","editor.importedCount.other":"Imported {count} items","editor.choiceDefault":"Option {label}","editor.choicePlaceholder":"Option {key} (supports $...$ math)","editor.choiceImageBtn":"Img","editor.choiceImageTitle":"Insert image into option","editor.hintPlaceholder":"Hint {n} (supports $...$ math)","editor.toolbarImage":"🖼 Image","editor.toolbarTable":"⊞ Table","editor.toolbarEditTable":"✎ Edit table","editor.toolbarInlineMath":"$ Math","editor.toolbarBlockMath":"$$ Block math","editor.toolbarMatrix":"[ ] Matrix","editor.toolbarBold":"Bold","editor.toolbarCode":"Code","editor.boldDefault":"emphasis","editor.figNoAlt":"(no caption)","editor.figBlock":"Block","editor.figInline":"Inline","editor.figExternal":"URL","editor.edit":"Edit","editor.imgMetaUrl":"URL / relative path: {url}","editor.imgMetaUnsafe":"⚠ Unsafe image URL (use relative path, http(s), or data:image)","editor.imgMetaConverted":"Original {orig} → {next} ({delta})","editor.imgMetaSaved":"saved {pct}%","editor.imgMetaNotSmaller":"not smaller","editor.imgMetaCurrent":"Current image: {mime} · {size}","editor.imgMetaCurrentFallback":"Current image","editor.imgEncodeFailed":"Image encoding failed: {error}","editor.imgTitleEdit":"Edit image","editor.imgTitleAdd":"Add image","editor.imgApplyEdit":"Save changes","editor.imgApplyAdd":"Insert image","editor.imgBadUrl":"Enter a safe image URL","editor.imgUpdated":"Updated image","editor.imgInserted":"Inserted image","editor.imgRemoved":"Removed image reference","editor.tblOps":"Actions","editor.tblAlignCenter":"C","editor.tblAlignRight":"R","editor.tblAlignLeft":"L","editor.tblAlignTitle":"Cycle column alignment","editor.tblHeaderPlaceholder":"Header {n}","editor.tblColLabel":"Col {n}","editor.tblTitleEdit":"Edit existing table","editor.tblApplyEdit":"Update table","editor.tblTitleNew":"Visual table editor","editor.tblApplyNew":"Insert table","editor.tblParsedRich":"Parsed rich-text table","editor.tblNotDetected":"No table data detected","editor.tblTplHeader1":"Parameter","editor.tblTplHeader2":"Symbol","editor.tblTplHeader3":"Value","editor.tblTplRow1":"Voltage source","editor.tblTplRow2":"Resistor","editor.tblCopyMdLabel":"Markdown table","editor.tblUpdated":"Updated table","editor.tblInserted":"Inserted table","editor.matInserted":"Inserted matrix","editor.brokenChip":"Broken #{n}","editor.noItems":"No items","editor.emptyBadge":"Empty","editor.brokenTitle":"Broken line #{n}","editor.brokenBadge":"Needs fix","editor.editingTitle":"Editing {idx} / {total}","editor.altSubjHint":"One equivalent answer per line","editor.altObjHint":"One option set per line (e.g. A or A,C)","editor.jumpEditTitle":"Click to edit \"{field}\" (tables and images open their editors)","editor.emptyPreview":"Click \"New item\" or import a .jsonl file to begin.","editor.validBadge":"✓ Valid","editor.invalidBadge":"× Invalid","editor.brokenPreview":"Fix the raw JSONL line on the left and click \"Re-parse\".","editor.missingId":"(no id)","editor.examOnly":"Exam-only · verify","editor.stemPreview":"(question preview)","editor.fieldStem":"Question","editor.fieldAnswer":"Reference answer","editor.fieldSolution":"Solution","editor.fieldReview":"Review","editor.choiceClickEdit":"Click to edit option {key}","editor.emptyChoice":"(empty option)","editor.hintSingle":"Hint","editor.hintNth":"Hint {n}","editor.answerLabel":"Answer","editor.emptyAnswer":"(no answer)","editor.sourcePrefix":"Source: ","editor.jsonlLineError":"Line {line}: {errors}","editor.jsonlModeBadge.one":"{count} line","editor.jsonlModeBadge.other":"{count} lines","editor.jsonlModeErrors":"{count} items · {errors} errors","editor.itemError":"Item {idx}: {errors}","editor.duplicated":"Duplicated item","editor.deleted":"Deleted item","editor.reparsePrompt":"Enter exactly one valid JSON object line","editor.reparseFail":"Syntax error remains; keep editing","editor.reparseOk":"Restored visual form","editor.fileTooLarge":"File exceeds 25 MB limit","editor.fileReadError":"Failed to read file","editor.nothingToCopy":"No items to copy","editor.nothingToDownload":"No items to download","editor.currentItemWarn":"Note: current item still has validation errors","editor.copyLineLabel":"line JSONL","editor.someInvalidWarn.one":"Note: {count} item failed validation","editor.someInvalidWarn.other":"Note: {count} items failed validation","editor.copyAllLabel.one":"all JSONL ({count} item)","editor.copyAllLabel.other":"all JSONL ({count} items)","editor.downloadErrorsWarn.one":"Downloaded with {count} validation error for fixing","editor.downloadErrorsWarn.other":"Downloaded with {count} validation errors for fixing","editor.copyMdLabel.one":"Markdown code block ({count} item)","editor.copyMdLabel.other":"Markdown code block ({count} items)","editor.confirmClear":"Clear the current draft and all images?","editor.draftCleared":"Draft cleared","editor.dropUnsupported":"Drop a .jsonl / .jsonl.txt or image file","editor.demoStem":"In the series DC circuit shown, $U_S = 12\\,\\text{V}$, $R_1 = 2\\,\\Omega$, $R_2 = 4\\,\\Omega$. Find the loop current $I$.\n![Series circuit: US=12V with R1=2Ω and R2=4Ω](data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20320%20120%22%20width%3D%22320%22%20height%3D%22120%22%3E%3Crect%20x%3D%220%22%20y%3D%220%22%20width%3D%22320%22%20height%3D%22120%22%20fill%3D%22%23ffffff%22%2F%3E%3Cg%20fill%3D%22none%22%20stroke%3D%22%23111827%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22M50%2040%20V25%20H120%20M180%2025%20H270%20V40%20M270%2080%20V95%20H50%20V80%22%2F%3E%3Ccircle%20cx%3D%2250%22%20cy%3D%2260%22%20r%3D%2220%22%2F%3E%3Crect%20x%3D%22120%22%20y%3D%2215%22%20width%3D%2260%22%20height%3D%2220%22%2F%3E%3Crect%20x%3D%22260%22%20y%3D%2240%22%20width%3D%2220%22%20height%3D%2240%22%2F%3E%3C%2Fg%3E%3Cg%20font-family%3D%22sans-serif%22%20font-size%3D%2213%22%20fill%3D%22%23111827%22%3E%3Ctext%20x%3D%2246%22%20y%3D%2256%22%3E%2B%3C%2Ftext%3E%3Ctext%20x%3D%2247%22%20y%3D%2274%22%3E%E2%88%92%3C%2Ftext%3E%3Ctext%20x%3D%228%22%20y%3D%2264%22%3E12V%3C%2Ftext%3E%3Ctext%20x%3D%22133%22%20y%3D%2252%22%3ER1=2%CE%A9%3C%2Ftext%3E%3Ctext%20x%3D%22208%22%20y%3D%2264%22%3ER2=4%CE%A9%3C%2Ftext%3E%3C%2Fg%3E%3C%2Fsvg%3E)","editor.demoCategory":"Circuits","editor.demoTag1":"Ohm's law","editor.demoTag2":"series","editor.demoHint":"Sum the series resistances first: $R = R_1 + R_2$.","editor.demoExplanation":"| Component | Value |\n| --- | :---: |\n| $U_S$ | $12\\,\\text{V}$ |\n| $R_1 + R_2$ | $6\\,\\Omega$ |\n\nBy Ohm's law, $$I = \\frac{12}{6} = 2\\,\\text{A}.$$","ui.draftActionsAria":"Draft actions","ui.newItem":"New item","ui.clearDraft":"Clear draft","ui.import":"Import","ui.importMenuAria":"Import JSONL","ui.openJsonlFile":"Open .jsonl file","ui.pasteText":"Paste text","ui.importMenuNoteHtml":"Supports .jsonl / .jsonl.txt and \u003ccode>```qbank\u003c/code> fences","ui.export":"Export","ui.exportMenuAria":"Export JSONL","ui.copyGroup":"Copy","ui.copyLineJsonl":"Copy line JSONL","ui.copyAllJsonl":"Copy all JSONL","ui.downloadGroup":"Download","ui.downloadJsonl":"Download .jsonl","ui.copyMdBlock":"Copy as Markdown block","ui.itemListAria":"Item list","ui.editorModeAria":"Editor mode","ui.tabVisual":"Visual form","ui.tabJsonl":"JSONL source","ui.modeSwitchHint":"Switch anytime · Preserves image slots, broken lines, and active item","ui.editorPaneAria":"Question editor","ui.navigateItemsAria":"Navigate items","ui.prevItem":"‹ Prev","ui.prevItemTitle":"Previous item","ui.nextItem":"Next ›","ui.nextItemTitle":"Next item","ui.editItem":"Edit item","ui.noneBadge":"None","ui.moveUp":"Up","ui.moveUpTitle":"Move item up","ui.moveDown":"Down","ui.moveDownTitle":"Move item down","ui.duplicate":"Duplicate","ui.duplicateTitle":"Duplicate current item with a new id","ui.delete":"Delete","ui.brokenRawLabel":"Raw JSONL line (fix and click \"Re-parse\")","ui.reparseBroken":"Re-parse and restore form","ui.labelId":"id *","ui.autoIncrement":"Auto-increment","ui.idPlaceholder":"q-0001","ui.labelType":"type *","ui.typeOptSingle":"Single (single)","ui.typeOptMulti":"Multi (multi)","ui.typeOptBoolean":"True/False (boolean)","ui.typeOptFill":"Fill (fill)","ui.typeOptShort":"Short (short)","ui.typeOptCalc":"Calc (calc)","ui.labelCategory":"category","ui.categoryPlaceholder":"e.g. Circuits (optional)","ui.labelQuestion":"question *","ui.questionHint":"Plain multi-line text · Ctrl+V paste or drop images","ui.questionPlaceholder":"Write $...$ / $$...$$ math, line breaks, and quotes directly…","ui.labelChoices":"choices * (check correct answer)","ui.addChoice":"+ Add option","ui.booleanLockHint":"Boolean items keep canonical [\"正确\", \"错误\"] choices; pick the correct option below.","ui.labelAnswer":"answer *","ui.answerHint":"Supports math, images, and tables","ui.answerPlaceholder":"Enter reference answer (supports LaTeX / tables / images)","ui.extraSummary":"Optional fields (hints / explanation / review / tags / source / altAnswers / examOnly)","ui.labelHints":"hints","ui.addHint":"+ Add hint","ui.labelExplanation":"explanation","ui.explanationPlaceholder":"Enter worked solution (supports $$...$$, tables, diagrams)","ui.labelReview":"review","ui.reviewPlaceholder":"Pitfalls / summary note","ui.labelAltAnswers":"altAnswers","ui.altAnswersHint":"One alternate answer per line","ui.altAnswersPlaceholder":"One per line (objective: A or A,C; subjective: equivalent text)","ui.labelTags":"tags (comma-separated)","ui.tagsPlaceholder":"matrix, KVL, series","ui.labelSource":"source","ui.sourcePlaceholder":"ch02/example-1","ui.labelDuplicates":"duplicates","ui.duplicatesPlaceholder":"optional","ui.labelExamOnly":"Exam-only · verify (examOnly: true)","ui.jsonlPaneTitle":"JSONL source (one item per line)","ui.jsonlInitialBadge":"0 lines","ui.jsonlFoldFigs":"Fold images (fig:N)","ui.jsonlLocate":"Jump to active item","ui.jsonlTextareaLabel":"JSONL source editor","ui.jsonlTextareaPlaceholder":"One JSON object per line: {\"id\":\"q-0001\",\"type\":\"single\",\"question\":\"...\",\"choices\":[\"A\",\"B\"],\"answer\":[0],\"category\":\"\"}","ui.jsonlEditorHint":"Move the cursor to any line to preview and validate it live; switching back to Visual form selects that item. Broken lines are preserved.","ui.previewPaneAria":"Live preview and validation","ui.previewPaneTitle":"Live preview (1:1 with qbank-search)","ui.validationPending":"Pending","ui.pvHints":"Hints","ui.pvAnswers":"Answers","ui.pvSolutions":"Solutions","ui.pvReview":"Review","ui.katexMissingHtml":"⚠ KaTeX script not loaded (\u003ccode>./assets/katex/katex.min.js\u003c/code>); math is shown as raw TeX. Refresh or serve \u003ccode>dist/qbank-editor/\u003c/code> over HTTP.","ui.previewClickHint":"Click any stem, option, table, image, or solution in the preview to edit it","ui.rawJsonlSummary":"Single-line JSONL output (escaped with images expanded)","ui.imgDialogTitle":"Add / edit image","ui.close":"Close","ui.imgTabLocal":"Local image / paste","ui.imgTabUrl":"URL / relative path","ui.imgDropTitle":"Drop an image, click to choose, or press Ctrl+V to paste","ui.imgDropSub":"Supports PNG / JPG / WebP / GIF / SVG (SVGs stay vector with escaped parens)","ui.imgWebpToggle":"Convert raster to WebP","ui.imgMaxWidth":"Max width","ui.imgNoResize":"No resize","ui.imgWebpQuality":"WebP quality","ui.imgUrlLabel":"Image URL (relative path or https://)","ui.imgUrlPlaceholder":"./assets/circuit-01.webp or https://...","ui.imgAltLabel":"Caption / Alt text (recommended)","ui.imgAltPlaceholder":"e.g. Series circuit US=12V, R1=2Ω, R2=4Ω","ui.imgAltHint":"Shown as caption and indexed as the image keyword in qbank-search.","ui.imgLayoutLabel":"Layout","ui.imgLayoutBlock":"Centered block (with caption)","ui.imgLayoutInline":"Inline","ui.imgDelete":"Remove from text","ui.imgApply":"Insert image","ui.tblDialogTitle":"Visual table editor","ui.tblAddRow":"+ Row","ui.tblAddCol":"+ Col","ui.tblTranspose":"Transpose","ui.tblPasteToggle":"Paste Excel / TSV","ui.tblTplParams":"Parameters","ui.tblTplTruth":"Truth table","ui.tblTplBlank":"2×2 blank","ui.tblPasteLabel":"Paste an Excel / Feishu / Word / Markdown table with Ctrl+V:","ui.tblPastePlaceholder":"Col 1\tCol 2\tCol 3\nVal 1\t$x^2$\tVal 3","ui.tblPasteApply":"Parse into grid","ui.tblPasteCancel":"Collapse","ui.tblPreviewLabel":"Live table preview (supports $...$, **bold**, inline code, \\|)","ui.tblCopyMd":"Copy Markdown only","ui.tblApply":"Insert table","ui.matDialogTitle":"Insert LaTeX matrix","ui.matRows":"Rows","ui.matCols":"Cols","ui.matDelimiters":"Delimiters","ui.matEnvNone":"none (matrix)","ui.matPreviewLabel":"Preview","ui.matApply":"Insert matrix","ui.pasteDialogTitle":"Paste JSONL import","ui.pasteHintHtml":"Paste standard UTF-8 JSONL lines or exported wrong-answer .jsonl; \u003ccode>```qbank\u003c/code> fenced blocks are supported. Broken lines stay preserved for inline repair.","ui.pastePlaceholder":"{\"id\":\"demo-1\",\"type\":\"single\",\"question\":\"...\",\"choices\":[\"A\",\"B\"],\"answer\":[0],\"category\":\"\"}","ui.pasteAppend":"Append to current bank","ui.pasteReplace":"Replace current bank","ui.dropOverlay":"Drop to import UTF-8 JSONL (.jsonl / .jsonl.txt)"};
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

/* --- qbank-search/web/rich.js --- */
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

function makeImageEl(src, alt, isInline, opts) {
  const safe = resolveImageUrl(src, opts);
  if (!safe) {
    const blocked = document.createElement("span");
    blocked.className = "qbank-img-blocked";
    blocked.textContent = alt ? `[已拦截不安全图片: ${alt}]` : "[已拦截不安全图片]";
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
  wrap.setAttribute("aria-label", "题目表格");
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

/* --- web/i18n.js --- */
/**
 * Zero-dependency BCP 47 / POSIX + strict flat JSON locale runtime for qbank-editor.
 * Single source of truth: base en-US messages come from locales/en-US.json (injected at build time
 * as globalThis.__QBANK_EDITOR_BASE_EN_US__, or passed via options.baseMessages).
 */

const QEDITOR_DEFAULT_LOCALE = "en-US";
const QEDITOR_PRIMARY_DEFAULTS = { en: "en-US", zh: "zh-CN" };
const QEDITOR_BCP47_RE = /^([a-z]{2,3})(?:-([a-z]{4}))?(?:-([a-z]{2}|\d{3}))?(?:-[a-z0-9]{2,8})*$/i;
const QEDITOR_PLURAL_SUFFIX_RE = /^(.+)\.(zero|one|two|few|many|other)$/;

function normalizeEditorLocale(lang, fallback = QEDITOR_DEFAULT_LOCALE) {
  const cleaned = String(lang || "")
    .trim()
    .replace(/[.@].*$/, "")
    .replace(/_/g, "-");
  if (!cleaned) return fallback;
  const lower = cleaned.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(QEDITOR_PRIMARY_DEFAULTS, lower)) {
    return QEDITOR_PRIMARY_DEFAULTS[lower];
  }
  const m = QEDITOR_BCP47_RE.exec(cleaned);
  if (m) {
    const base = m[1].toLowerCase();
    const script = m[2] ? `${m[2][0].toUpperCase()}${m[2].slice(1).toLowerCase()}` : "";
    const region = m[3] ? m[3].toUpperCase() : "";
    if (!script && !region && Object.prototype.hasOwnProperty.call(QEDITOR_PRIMARY_DEFAULTS, base)) {
      return QEDITOR_PRIMARY_DEFAULTS[base];
    }
    return [base, script, region].filter(Boolean).join("-");
  }
  const primary = lower.split("-", 1)[0];
  if (Object.prototype.hasOwnProperty.call(QEDITOR_PRIMARY_DEFAULTS, primary)) {
    return QEDITOR_PRIMARY_DEFAULTS[primary];
  }
  return fallback;
}

function getEditorFallbackChain(lang) {
  const normalized = normalizeEditorLocale(lang);
  if (normalized === QEDITOR_DEFAULT_LOCALE) return [QEDITOR_DEFAULT_LOCALE];
  const parts = normalized.split("-");
  const chain = [];
  for (let i = parts.length; i >= 1; i -= 1) {
    const tag = parts.slice(0, i).join("-");
    if (!chain.includes(tag)) chain.push(tag);
  }
  const primary = parts[0];
  if (Object.prototype.hasOwnProperty.call(QEDITOR_PRIMARY_DEFAULTS, primary)) {
    const primaryDefault = QEDITOR_PRIMARY_DEFAULTS[primary];
    if (!chain.includes(primaryDefault)) chain.push(primaryDefault);
  }
  if (!chain.includes(QEDITOR_DEFAULT_LOCALE)) {
    chain.push(QEDITOR_DEFAULT_LOCALE);
  }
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

function parseEditorLocaleJson(text, label = "locale.json", warn = (msg) => console.warn(msg)) {
  const raw = String(text ?? "").replace(/^\uFEFF/, "");
  let obj;
  try {
    obj = JSON.parse(raw);
  } catch (err) {
    throw new SyntaxError(
      `[i18n:qbank-editor:${label}] invalid JSON (${err instanceof Error ? err.message : String(err)})`,
    );
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new TypeError(`[i18n:qbank-editor:${label}] expected a flat JSON object mapping keys to strings`);
  }
  const warnings = [];
  const entries = scanTopLevelJsonEntries(raw) ?? Object.entries(obj);
  const messages = Object.create(null);
  for (const [rawKey, value] of entries) {
    const key = rawKey.trim();
    if (!key) {
      throw new TypeError(`[i18n:qbank-editor:${label}] empty key is not allowed`);
    }
    if (typeof value !== "string") {
      throw new TypeError(`[i18n:qbank-editor:${label}] expected string value for key "${key}"`);
    }
    if (Object.prototype.hasOwnProperty.call(messages, key)) {
      const msg = `[i18n:qbank-editor:${label}] duplicate key "${key}" (last value wins)`;
      warnings.push(msg);
      if (typeof warn === "function") warn(msg);
    }
    messages[key] = value;
  }
  return { messages, warnings };
}

function getPluralCategoriesForLocale(label) {
  try {
    const norm = normalizeEditorLocale(label);
    return new Intl.PluralRules(norm).resolvedOptions().pluralCategories;
  } catch {
    return ["one", "other"];
  }
}

function checkEditorLocaleCoverage(baseMessages, targetMessages, label = "locale") {
  const base = baseMessages || {};
  const target = targetMessages || {};
  const baseKeys = Object.keys(base);
  const baseSet = new Set(baseKeys);
  const basePluralStems = new Set();
  const basePlainKeys = [];

  for (const key of baseKeys) {
    const pm = QEDITOR_PLURAL_SUFFIX_RE.exec(key);
    if (pm) {
      basePluralStems.add(pm[1]);
    } else {
      basePlainKeys.push(key);
    }
  }

  const requiredCats = getPluralCategoriesForLocale(label);
  const targetCats = new Set(requiredCats);
  const missing = [];
  const extra = [];
  const warnings = [];

  for (const key of basePlainKeys) {
    if (!Object.prototype.hasOwnProperty.call(target, key) || typeof target[key] !== "string") {
      missing.push(key);
      warnings.push(`[i18n:qbank-editor:${label}] missing key "${key}" (falling back to ${QEDITOR_DEFAULT_LOCALE})`);
    }
  }

  for (const stem of basePluralStems) {
    for (const cat of requiredCats) {
      const fullKey = `${stem}.${cat}`;
      if (!Object.prototype.hasOwnProperty.call(target, fullKey) || typeof target[fullKey] !== "string") {
        missing.push(fullKey);
        warnings.push(`[i18n:qbank-editor:${label}] missing plural key "${fullKey}" (falling back to ${QEDITOR_DEFAULT_LOCALE})`);
      }
    }
  }

  for (const key of Object.keys(target)) {
    if (baseSet.has(key)) continue;
    const pm = QEDITOR_PLURAL_SUFFIX_RE.exec(key);
    if (pm && targetCats.has(pm[2]) && basePluralStems.has(pm[1])) continue;
    extra.push(key);
    warnings.push(`[i18n:qbank-editor:${label}] unknown key "${key}"`);
  }

  return { missing, extra, warnings };
}

function applyEditorI18n(root, t) {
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

function createEditorI18n(options = {}) {
  const rootEl = typeof document !== "undefined" ? document.querySelector?.(".shirone-tool-qeditor") : null;
  const docLang = typeof document !== "undefined" ? document.documentElement?.lang : "";
  const cfg = globalThis.QBANK_EDITOR_LOCALE && typeof globalThis.QBANK_EDITOR_LOCALE === "object"
    ? globalThis.QBANK_EDITOR_LOCALE
    : {};
  const warn = typeof options.warn === "function" ? options.warn : (msg) => console.warn(msg);
  const lang = normalizeEditorLocale(options.lang || rootEl?.dataset?.lang || cfg.lang || docLang || QEDITOR_DEFAULT_LOCALE);
  const fallbackChain = getEditorFallbackChain(lang);
  const base = options.baseMessages || globalThis.__QBANK_EDITOR_BASE_EN_US__ || {};
  const warnings = [];
  const collectWarn = (msg) => {
    warnings.push(msg);
    warn(msg);
  };
  const pack = Object.create(null);
  let check = false;
  if (typeof cfg.localeJson === "string" && cfg.localeJson.trim()) {
    const parsed = parseEditorLocaleJson(cfg.localeJson, lang, collectWarn);
    Object.assign(pack, parsed.messages);
    check = true;
  }
  if (cfg.messages && typeof cfg.messages === "object") {
    for (const [k, v] of Object.entries(cfg.messages)) {
      if (typeof v === "string") pack[k] = v;
    }
    if (Object.keys(cfg.messages).length > 0 && lang !== QEDITOR_DEFAULT_LOCALE) check = true;
  }
  if (typeof options.localeJson === "string" && options.localeJson.trim()) {
    const parsed = parseEditorLocaleJson(options.localeJson, lang, collectWarn);
    Object.assign(pack, parsed.messages);
    check = true;
  }
  if (options.messages && typeof options.messages === "object") {
    for (const [k, v] of Object.entries(options.messages)) {
      if (typeof v === "string") pack[k] = v;
    }
    if (Object.keys(options.messages).length > 0 && lang !== QEDITOR_DEFAULT_LOCALE) check = true;
  }
  if (check && Object.keys(base).length > 0) {
    const cov = checkEditorLocaleCoverage(base, pack, lang);
    for (const msg of cov.warnings) collectWarn(msg);
  }
  const messages = Object.assign({}, base, pack);
  let pluralRules;
  try {
    pluralRules = new Intl.PluralRules(lang);
  } catch {
    pluralRules = new Intl.PluralRules(QEDITOR_DEFAULT_LOCALE);
  }
  const basePluralRules = new Intl.PluralRules(QEDITOR_DEFAULT_LOCALE);

  const resolveTemplate = (key, vars) => {
    if (vars && typeof vars === "object") {
      const countVal =
        typeof vars.count === "number" && Number.isFinite(vars.count)
          ? vars.count
          : typeof vars.n === "number" && Number.isFinite(vars.n)
            ? vars.n
            : undefined;
      if (countVal !== undefined) {
        const cat = pluralRules.select(countVal);
        const catKey = `${key}.${cat}`;
        const otherKey = `${key}.other`;
        if (Object.prototype.hasOwnProperty.call(pack, catKey)) return pack[catKey];
        if (Object.prototype.hasOwnProperty.call(pack, otherKey)) return pack[otherKey];
        const baseCat = basePluralRules.select(countVal);
        const baseCatKey = `${key}.${baseCat}`;
        if (Object.prototype.hasOwnProperty.call(base, baseCatKey)) return base[baseCatKey];
        if (Object.prototype.hasOwnProperty.call(base, otherKey)) return base[otherKey];
      }
    }
    if (Object.prototype.hasOwnProperty.call(messages, key)) return messages[key];
    return key;
  };

  const t = (key, vars) => {
    const template = resolveTemplate(key, vars);
    if (!vars || typeof vars !== "object") return template;
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) =>
      Object.prototype.hasOwnProperty.call(vars, name) && vars[name] !== undefined && vars[name] !== null
        ? String(vars[name])
        : match,
    );
  };
  return { lang, fallbackChain, messages, warnings, t };
}

/* --- web/image-utils.js --- */
/**
 * Pure image slot & offline WebP/SVG encoding helpers for qbank-editor.
 * `fig:N` placeholders exist ONLY in editor memory so base64 payloads never freeze `<textarea>`.
 * Exported JSONL always expands `fig:N` back to canonical `data:image/...` or URL strings.
 */


const FIG_TOKEN_RE = /!\[([^\]]*)\]\(([^)\s]+)\)/g;
const FIG_REF_RE = /^fig:(\d+)$/;

function sanitizeAltText(raw) {
  return String(raw ?? "")
    .replace(/[\r\n]+/g, " ")
    .replace(/\]/g, "）")
    .trim();
}

function formatBytes(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function estimateDataUrlBytes(dataUrl) {
  const s = String(dataUrl ?? "");
  const comma = s.indexOf(",");
  if (comma === -1) return s.length;
  const meta = s.slice(0, comma);
  const body = s.slice(comma + 1);
  if (/;base64/i.test(meta)) {
    const clean = body.replace(/\s+/g, "");
    const pad = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
    return Math.max(0, Math.floor((clean.length * 3) / 4) - pad);
  }
  try {
    return decodeURIComponent(body).length;
  } catch {
    return body.length;
  }
}

function inferDataUrlMime(dataUrl) {
  const m = /^data:([^;,]+)/i.exec(String(dataUrl ?? ""));
  return m ? m[1].toLowerCase() : "application/octet-stream";
}

function isFigToken(rawSrc) {
  return FIG_REF_RE.test(String(rawSrc ?? "").trim());
}

function registerImageSlot(slotMap, nextIdRef, entry) {
  const src = String(entry.src ?? "").trim();
  for (const [id, existing] of slotMap) {
    if (existing.src === src) return id;
  }
  const num = nextIdRef.value;
  nextIdRef.value += 1;
  const id = `fig:${num}`;
  slotMap.set(id, {
    id,
    src,
    alt: sanitizeAltText(entry.alt),
    mime: entry.mime || inferDataUrlMime(src),
    bytes: typeof entry.bytes === "number" ? entry.bytes : estimateDataUrlBytes(src),
    width: entry.width ?? null,
    height: entry.height ?? null,
    name: entry.name || "",
  });
  return id;
}

function collapseDataImages(text, slotMap, nextIdRef) {
  const raw = String(text ?? "");
  if (!raw || !raw.includes("data:image/")) return raw;
  return raw.replace(FIG_TOKEN_RE, (full, alt, src) => {
    if (!String(src).startsWith("data:image/")) return full;
    const figId = registerImageSlot(slotMap, nextIdRef, { src, alt });
    return `![${alt}](${figId})`;
  });
}

function expandFigureTokens(text, slotMap) {
  const raw = String(text ?? "");
  if (!raw || !raw.includes("fig:")) return raw;
  return raw.replace(FIG_TOKEN_RE, (full, alt, src) => {
    if (!isFigToken(src)) return full;
    const slot = slotMap.get(String(src).trim());
    if (!slot) return full;
    return `![${alt}](${slot.src})`;
  });
}

function extractFigureRefs(text) {
  const refs = [];
  const raw = String(text ?? "");
  if (!raw) return refs;
  const re = new RegExp(FIG_TOKEN_RE.source, "g");
  let m;
  while ((m = re.exec(raw)) !== null) {
    const start = m.index;
    const end = m.index + m[0].length;
    const lineStart = raw.lastIndexOf("\n", start - 1) + 1;
    const nextNl = raw.indexOf("\n", end);
    const lineEnd = nextNl === -1 ? raw.length : nextNl;
    const fullLine = raw.slice(lineStart, lineEnd).trim();
    const standalone = fullLine === m[0].trim();
    refs.push({
      alt: m[1],
      src: m[2],
      start,
      end,
      standalone,
      isSlot: isFigToken(m[2]),
    });
  }
  return refs;
}

function replaceFigureRef(text, ref, nextAlt, nextSrc, standalone) {
  const raw = String(text ?? "");
  const cleanAlt = sanitizeAltText(nextAlt);
  const cleanSrc = String(nextSrc ?? "").trim();
  const token = `![${cleanAlt}](${cleanSrc})`;
  const before = raw.slice(0, ref.start);
  const after = raw.slice(ref.end);
  if (standalone) {
    const pre = before && !before.endsWith("\n") ? "\n" : "";
    const post = after && !after.startsWith("\n") ? "\n" : "";
    return `${before}${pre}${token}${post}${after}`;
  }
  return `${before}${token}${after}`;
}

function buildImageSnippet(alt, src, standalone, beforeText = "", afterText = "") {
  const cleanAlt = sanitizeAltText(alt);
  const cleanSrc = String(src ?? "").trim();
  const token = `![${cleanAlt}](${cleanSrc})`;
  if (!standalone) return token;
  const pre = beforeText && !beforeText.endsWith("\n") ? "\n" : "";
  const post = afterText && !afterText.startsWith("\n") ? "\n" : "";
  return `${pre}${token}${post}`;
}

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.readAsText(file, "utf-8");
  });
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image"));
    img.src = src;
  });
}

/**
 * Convert an image `File` to an offline data URL.
 * - SVGs stay vector (`data:image/svg+xml;charset=utf-8,...` with `(` and `)` percent-encoded).
 * - Raster images default to WebP compression via `<canvas>` with configurable quality & max width.
 */
async function encodeImageFile(file, opts = {}) {
  const { convertWebp = true, quality = 0.82, maxWidth = 960 } = opts;
  const originalBytes = file.size || 0;
  const name = file.name || "image";
  const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(name);

  if (isSvg) {
    const svgText = await readFileAsText(file);
    const dataUrl = encodeSvgDataUrl(svgText);
    return {
      dataUrl,
      mime: "image/svg+xml",
      originalBytes,
      bytes: estimateDataUrlBytes(dataUrl),
      width: null,
      height: null,
      name,
    };
  }

  const origDataUrl = await readFileAsDataUrl(file);
  if (!convertWebp || typeof document === "undefined") {
    return {
      dataUrl: origDataUrl,
      mime: inferDataUrlMime(origDataUrl),
      originalBytes,
      bytes: estimateDataUrlBytes(origDataUrl),
      width: null,
      height: null,
      name,
    };
  }

  const img = await loadHtmlImage(origDataUrl);
  const srcW = img.naturalWidth || img.width || 1;
  const srcH = img.naturalHeight || img.height || 1;
  const scale = maxWidth > 0 && srcW > maxWidth ? maxWidth / srcW : 1;
  const outW = Math.max(1, Math.round(srcW * scale));
  const outH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return {
      dataUrl: origDataUrl,
      mime: inferDataUrlMime(origDataUrl),
      originalBytes,
      bytes: estimateDataUrlBytes(origDataUrl),
      width: srcW,
      height: srcH,
      name,
    };
  }
  ctx.drawImage(img, 0, 0, outW, outH);
  const q = Math.min(0.98, Math.max(0.3, Number(quality) || 0.82));
  let webpUrl = "";
  try {
    webpUrl = canvas.toDataURL("image/webp", q);
  } catch {
    webpUrl = "";
  }
  const useWebp = webpUrl.startsWith("data:image/webp;");
  const finalUrl = useWebp ? webpUrl : origDataUrl;
  return {
    dataUrl: finalUrl,
    mime: inferDataUrlMime(finalUrl),
    originalBytes,
    bytes: estimateDataUrlBytes(finalUrl),
    width: useWebp ? outW : srcW,
    height: useWebp ? outH : srcH,
    name,
  };
}

/* --- web/table-utils.js --- */
/**
 * Pure bidirectional GFM pipe-table & LaTeX matrix helpers for qbank-editor.
 * Reuses `splitTableCells`, `isTableSeparatorRow`, `parseTableAlignments` from
 * `qbank-search/web/rich.js` so edited tables match preview & search parsing 1:1.
 */


function createEmptyTable(rows = 2, cols = 3) {
  const safeCols = Math.max(1, Math.min(12, Math.floor(cols) || 3));
  const safeRows = Math.max(1, Math.min(40, Math.floor(rows) || 2));
  return {
    headers: Array.from({ length: safeCols }, (_, i) => `Col ${i + 1}`),
    aligns: Array.from({ length: safeCols }, () => "left"),
    rows: Array.from({ length: safeRows }, () => Array.from({ length: safeCols }, () => "")),
  };
}

function escapeTableCell(raw) {
  const s = String(raw ?? "").replace(/\r\n?/g, "\n").replace(/\n+/g, " ").trim();
  let out = "";
  let inCode = false;
  let inDollar = false;
  let inParenMath = false;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === "\\" && i + 1 < s.length) {
      if (s[i + 1] === "(" && !inCode && !inDollar) inParenMath = true;
      else if (s[i + 1] === ")" && inParenMath) inParenMath = false;
      out += ch + s[i + 1];
      i += 1;
      continue;
    }
    if (ch === "`" && !inDollar && !inParenMath) {
      inCode = !inCode;
      out += ch;
      continue;
    }
    if (ch === "$" && !inCode && !inParenMath) {
      inDollar = !inDollar;
      out += ch;
      continue;
    }
    if (ch === "|" && !inCode && !inDollar && !inParenMath) {
      out += "\\|";
      continue;
    }
    out += ch;
  }
  return out;
}

function alignToSep(align) {
  if (align === "center") return ":---:";
  if (align === "right") return "---:";
  return "---";
}

function alignFromClass(cls) {
  if (cls === "align-center") return "center";
  if (cls === "align-right") return "right";
  return "left";
}

function serializeMarkdownTable(model) {
  const colCount = Math.max(1, model.headers.length);
  const padRow = (cells) =>
    Array.from({ length: colCount }, (_, i) => escapeTableCell(cells[i] ?? ""));
  const headerLine = `| ${padRow(model.headers).join(" | ")} |`;
  const sepLine = `| ${Array.from({ length: colCount }, (_, i) => alignToSep(model.aligns[i])).join(" | ")} |`;
  const bodyLines = (model.rows || []).map((row) => `| ${padRow(row).join(" | ")} |`);
  return [headerLine, sepLine, ...bodyLines].join("\n");
}

function parseMarkdownTableLines(lines) {
  if (!Array.isArray(lines) || lines.length < 2) return null;
  if (!lines[0].includes("|") || !lines[1].includes("|") || !isTableSeparatorRow(lines[1])) {
    return null;
  }
  const headers = splitTableCells(lines[0]);
  const aligns = parseTableAlignments(lines[1]).map(alignFromClass);
  const colCount = Math.max(1, headers.length, aligns.length);
  while (headers.length < colCount) headers.push(`Col ${headers.length + 1}`);
  while (aligns.length < colCount) aligns.push("left");
  const rows = lines.slice(2).map((line) => {
    const cells = splitTableCells(line);
    return Array.from({ length: colCount }, (_, i) => cells[i] ?? "");
  });
  return {
    headers: headers.slice(0, colCount),
    aligns: aligns.slice(0, colCount),
    rows: rows.length > 0 ? rows : [Array.from({ length: colCount }, () => "")],
  };
}

/**
 * Find the GFM pipe table covering `cursorPos` inside `text`, if any.
 * Returns `{ start, end, lines, model }` using character offsets suitable for direct replacement.
 */
function findTableAtCursor(text, cursorPos) {
  const raw = String(text ?? "").replace(/\r\n?/g, "\n");
  if (!raw) return null;
  const lines = raw.split("\n");
  const offsets = [];
  let pos = 0;
  for (const ln of lines) {
    offsets.push([pos, pos + ln.length]);
    pos += ln.length + 1;
  }

  let i = 0;
  while (i < lines.length) {
    if (
      lines[i].includes("|") &&
      i + 1 < lines.length &&
      lines[i + 1].includes("|") &&
      isTableSeparatorRow(lines[i + 1])
    ) {
      const firstLine = i;
      let lastLine = i + 1;
      while (lastLine + 1 < lines.length && lines[lastLine + 1].trim() && lines[lastLine + 1].includes("|")) {
        lastLine += 1;
      }
      const start = offsets[firstLine][0];
      const end = offsets[lastLine][1];
      if (cursorPos >= start && cursorPos <= end) {
        const blockLines = lines.slice(firstLine, lastLine + 1);
        const model = parseMarkdownTableLines(blockLines);
        if (model) return { start, end, lines: blockLines, model };
      }
      i = lastLine + 1;
      continue;
    }
    i += 1;
  }
  return null;
}

/**
 * Parse clipboard content from Excel / Feishu / Google Sheets / Word (`text/html` table or TSV).
 */
function parseClipboardTable(plainText, htmlText = "") {
  if (htmlText && typeof DOMParser === "function" && /<table[\s>]/i.test(htmlText)) {
    try {
      const doc = new DOMParser().parseFromString(htmlText, "text/html");
      const table = doc.querySelector("table");
      if (table) {
        const matrix = [];
        for (const tr of table.querySelectorAll("tr")) {
          const cells = [];
          for (const cell of tr.querySelectorAll("th, td")) {
            cells.push((cell.textContent ?? "").replace(/\s+/g, " ").trim());
          }
          if (cells.length > 0) matrix.push(cells);
        }
        if (matrix.length > 0) return matrixToTableModel(matrix);
      }
    } catch {
      // fall through to plain text parser
    }
  }

  const raw = String(plainText ?? "").replace(/\r\n?/g, "\n").trim();
  if (!raw) return null;
  const lines = raw.split("\n").filter((l) => l.length > 0);
  if (lines.length === 0) return null;

  // Already a markdown pipe table
  if (lines.length >= 2 && isTableSeparatorRow(lines[1])) {
    const parsed = parseMarkdownTableLines(lines);
    if (parsed) return parsed;
  }

  const delimiter = lines.some((l) => l.includes("\t")) ? "\t" : ",";
  const matrix = lines.map((ln) => ln.split(delimiter).map((c) => c.trim()));
  return matrixToTableModel(matrix);
}

function matrixToTableModel(matrix) {
  const colCount = matrix.reduce((m, row) => Math.max(m, row.length), 1);
  const pad = (row) => Array.from({ length: colCount }, (_, i) => row[i] ?? "");
  const headers = pad(matrix[0]).map((c, i) => c || `Col ${i + 1}`);
  const aligns = Array.from({ length: colCount }, () => "left");
  const rows = matrix.length > 1 ? matrix.slice(1).map(pad) : [Array.from({ length: colCount }, () => "")];
  return { headers, aligns, rows };
}

function transposeTable(model) {
  const matrix = [model.headers, ...model.rows];
  const rowCount = matrix.length;
  const colCount = model.headers.length;
  const transposed = Array.from({ length: colCount }, (_, c) =>
    Array.from({ length: rowCount }, (_, r) => matrix[r]?.[c] ?? ""),
  );
  return {
    headers: transposed[0] ?? ["Col 1"],
    aligns: Array.from({ length: rowCount }, () => "left"),
    rows: transposed.length > 1 ? transposed.slice(1) : [Array.from({ length: rowCount }, () => "")],
  };
}

function buildMatrixLatex(rows, cols, env = "pmatrix", cells = null) {
  const rCount = Math.max(1, Math.min(10, Math.floor(rows) || 2));
  const cCount = Math.max(1, Math.min(10, Math.floor(cols) || 2));
  const safeEnv = ["pmatrix", "bmatrix", "vmatrix", "Bmatrix", "Vmatrix", "matrix"].includes(env)
    ? env
    : "pmatrix";
  const body = Array.from({ length: rCount }, (_, r) =>
    Array.from({ length: cCount }, (_, c) => {
      const val = cells?.[r]?.[c];
      return typeof val === "string" && val.trim() ? val.trim() : `${r + 1}${c + 1}`;
    }).join(" & "),
  ).join(" \\\\ ");
  return `$$\\begin{${safeEnv}} ${body} \\end{${safeEnv}}$$`;
}

/* --- web/app.js --- */
const { t: edT } = createEditorI18n();
/**
 * Zero-backend browser controller for qbank-editor.
 * Reuses qbank-search's validateJsonlRecord, parseBankJsonl, choiceKey, TYPE_LABELS,
 * isSubjectiveType, formatAnswerText, and web/rich.js (appendRichBlock / appendInline /
 * splitTableCells / isTableSeparatorRow / parseTableAlignments).
 * Pure DOM APIs only — zero innerHTML, zero external requests, zero IndexedDB.
 */

const DRAFT_KEY = "qbank-editor-draft-v1";
const MAX_IMPORT_BYTES = 25 * 1024 * 1024;
const AUTOSAVE_DEBOUNCE_MS = 350;

const DEFAULT_SAMPLE_JSONL = [
  JSON.stringify({
    id: "demo-0001",
    type: "calc",
    question: edT("editor.demoStem"),
    choices: [],
    answer: "$2\\,\\text{A}$",
    category: edT("editor.demoCategory"),
    tags: [edT("editor.demoTag1"), edT("editor.demoTag2")],
    hints: [edT("editor.demoHint")],
    explanation: edT("editor.demoExplanation"),
  }),
];

function req(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing DOM element: #${id}`);
  return el;
}

const els = {
  status: req("editor-status"),
  tabVisual: req("tab-visual"),
  tabJsonl: req("tab-jsonl"),
  panelVisual: req("panel-visual"),
  panelJsonl: req("panel-jsonl"),
  jsonlModeBadge: req("jsonl-mode-badge"),
  jsonlFoldFigs: req("jsonl-fold-figs"),
  jsonlLocateBtn: req("jsonl-locate-btn"),
  jsonlGutter: req("jsonl-gutter"),
  jsonlTextarea: req("jsonl-editor-textarea"),
  jsonlErrorList: req("jsonl-error-list"),
  fileInput: req("jsonl-file-input"),
  importMenu: req("import-menu"),
  outputMenu: req("output-menu"),
  importBtn: req("import-jsonl-btn"),
  pasteBtn: req("paste-jsonl-btn"),
  newItemBtn: req("new-item-btn"),
  copyLineJsonlBtn: req("copy-line-jsonl-btn"),
  copyAllJsonlBtn: req("copy-all-jsonl-btn"),
  copyMdBlockBtn: req("copy-md-block-btn"),
  exportBtn: req("export-jsonl-btn"),
  clearDraftBtn: req("clear-draft-btn"),
  itemStrip: req("item-strip"),
  prevItemBtn: req("prev-item-btn"),
  nextItemBtn: req("next-item-btn"),
  activeLabel: req("active-item-label"),
  activeBadge: req("active-item-badge"),
  moveUpBtn: req("move-up-btn"),
  moveDownBtn: req("move-down-btn"),
  dupBtn: req("dup-item-btn"),
  delBtn: req("del-item-btn"),
  brokenPanel: req("broken-panel"),
  brokenMsg: req("broken-msg"),
  brokenRawInput: req("broken-raw-input"),
  reparseBtn: req("reparse-broken-btn"),
  form: req("editor-form"),
  fId: req("f-id"),
  genIdBtn: req("gen-id-btn"),
  fType: req("f-type"),
  fCategory: req("f-category"),
  fQuestion: req("f-question"),
  choicesSection: req("choices-section"),
  booleanLockHint: req("boolean-lock-hint"),
  addChoiceBtn: req("add-choice-btn"),
  choicesEditor: req("choices-editor"),
  subjAnswerSection: req("subj-answer-section"),
  fAnswer: req("f-answer"),
  extraFields: req("extra-fields"),
  addHintBtn: req("add-hint-btn"),
  hintsEditor: req("hints-editor"),
  fExplanation: req("f-explanation"),
  fReview: req("f-review"),
  fAltAnswers: req("f-alt-answers"),
  altAnswersHint: req("alt-answers-hint"),
  fTags: req("f-tags"),
  fSource: req("f-source"),
  fDuplicates: req("f-duplicates"),
  fExamOnly: req("f-exam-only"),
  pvHint: req("pv-hint"),
  pvAnswer: req("pv-answer"),
  pvSolution: req("pv-solution"),
  pvReview: req("pv-review"),
  validationBadge: req("validation-badge"),
  validationBox: req("validation-box"),
  katexMissingBanner: req("katex-missing-banner"),
  previewHost: req("preview-host"),
  rawBytesBadge: req("raw-bytes-badge"),
  rawJsonlCode: req("raw-jsonl-code"),
  // Image dialog
  imgDialog: req("image-dialog"),
  imgDialogTitle: req("image-dialog-title"),
  imgDialogCancel: req("image-dialog-cancel"),
  imgTabLocal: req("img-tab-local"),
  imgTabUrl: req("img-tab-url"),
  imgPanelLocal: req("img-panel-local"),
  imgPanelUrl: req("img-panel-url"),
  imgDropzone: req("img-dropzone"),
  imgFileInput: req("img-file-input"),
  imgCompressBar: req("img-compress-bar"),
  imgWebpToggle: req("img-webp-toggle"),
  imgMaxWidth: req("img-max-width"),
  imgQuality: req("img-quality"),
  imgQualityVal: req("img-quality-val"),
  imgUrlInput: req("img-url-input"),
  imgPreviewBox: req("img-preview-box"),
  imgPreviewEl: req("img-preview-el"),
  imgSizeMeta: req("img-size-meta"),
  imgAltInput: req("img-alt-input"),
  imgDeleteBtn: req("img-delete-btn"),
  imgApplyBtn: req("img-apply-btn"),
  // Table dialog
  tblDialog: req("table-dialog"),
  tblDialogTitle: req("table-dialog-title"),
  tblDialogCancel: req("table-dialog-cancel"),
  tblAddRowBtn: req("tbl-add-row-btn"),
  tblAddColBtn: req("tbl-add-col-btn"),
  tblTransposeBtn: req("tbl-transpose-btn"),
  tblPasteToggleBtn: req("tbl-paste-toggle-btn"),
  tblTplParamsBtn: req("tbl-tpl-params-btn"),
  tblTplTruthBtn: req("tbl-tpl-truth-btn"),
  tblTplBlankBtn: req("tbl-tpl-blank-btn"),
  tblPasteBox: req("tbl-paste-box"),
  tblPasteInput: req("tbl-paste-input"),
  tblPasteApplyBtn: req("tbl-paste-apply-btn"),
  tblPasteCancelBtn: req("tbl-paste-cancel-btn"),
  tblGridHost: req("tbl-grid-host"),
  tblPreviewHost: req("tbl-preview-host"),
  tblCopyMdBtn: req("tbl-copy-md-btn"),
  tblApplyBtn: req("tbl-apply-btn"),
  // Matrix dialog
  matDialog: req("matrix-dialog"),
  matDialogCancel: req("matrix-dialog-cancel"),
  matRows: req("mat-rows"),
  matCols: req("mat-cols"),
  matEnv: req("mat-env"),
  matGridHost: req("mat-grid-host"),
  matPreviewHost: req("mat-preview-host"),
  matApplyBtn: req("mat-apply-btn"),
  // Paste JSONL dialog
  pasteDialog: req("paste-dialog"),
  pasteDialogCancel: req("paste-dialog-cancel"),
  pasteInput: req("paste-jsonl-input"),
  pasteAppendBtn: req("paste-append-btn"),
  pasteReplaceBtn: req("paste-replace-btn"),
  globalDropOverlay: req("global-drop-overlay"),
  toast: req("toast"),
};

const state = {
  /** @type {Array<{ uid: number, ok: boolean, raw: string, error?: string, draft?: object }>} */
  entries: [],
  selectedUid: 0,
  nextUid: 1,
  slots: new Map(),
  nextFigId: { value: 1 },
  /** @type {"visual" | "jsonl"} */
  editorMode: "visual",
  jsonlLineUids: [],
  jsonlSyncTimer: 0,
  autosaveStatus: edT("editor.autosaveNever"),
  toastTimer: 0,
  autosaveTimer: 0,
  globalDragDepth: 0,
};

const imgDialogCtx = {
  targetTextarea: null,
  editRef: null,
  mode: "local",
  file: null,
  encoded: null,
  existingSrc: "",
  existingSlotId: "",
};

const tblDialogCtx = {
  targetTextarea: null,
  replaceRange: null,
  model: createEmptyTable(2, 3),
};

const matDialogCtx = {
  targetTextarea: null,
  rows: 2,
  cols: 2,
  env: "pmatrix",
  cells: [
    ["1", "0"],
    ["0", "1"],
  ],
};

function showToast(msg, isError = false) {
  els.toast.classList.toggle("error", isError);
  els.toast.textContent = msg;
  els.toast.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = window.setTimeout(() => els.toast.classList.remove("show"), isError ? 2800 : 1700);
}

async function copyText(text, label) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      showToast(edT("editor.copied", { label }));
      return;
    }
  } catch {
    // fallback below
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  document.body.appendChild(ta);
  ta.select();
  try {
    const ok = document.execCommand("copy");
    showToast(ok ? edT("editor.copied", { label }) : edT("editor.copyFailed"), !ok);
  } finally {
    ta.remove();
  }
}

function downloadTextFile(content, filename) {
  const blob = new Blob([content], { type: "application/x-ndjson;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(edT("editor.downloaded", { name: filename }));
}

function openDialog(dialog) {
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
}

function closeDialog(dialog) {
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
}

function richOptsForEditor() {
  return {
    t: edT,
    resolveImageSrc: (rawSrc) => {
      const key = String(rawSrc ?? "").trim();
      const slot = state.slots.get(key);
      return slot ? slot.src : rawSrc;
    },
    onImageClick: (_safeSrc, alt, rawSrc) => {
      const active = getSelectedEntry();
      if (!active || !active.ok) return;
      const hit = findImageRefAcrossActiveFields(rawSrc, alt);
      if (hit) {
        openImageDialog({ targetTextarea: hit.textarea, editRef: hit.ref });
      }
    },
  };
}

function findImageRefAcrossActiveFields(rawSrc, alt) {
  const fields = [els.fQuestion, els.fAnswer, els.fExplanation, els.fReview];
  for (const ta of fields) {
    const refs = extractFigureRefs(ta.value);
    const match = refs.find((r) => r.src === rawSrc && r.alt === alt) || refs.find((r) => r.src === rawSrc);
    if (match) return { textarea: ta, ref: match };
  }
  return null;
}

/* --- Draft creation, collapse/expand, serialization, and validation --- */

function collapseDraftFields(record) {
  const collapse = (v) => collapseDataImages(v, state.slots, state.nextFigId);
  return {
    id: record.id ?? "",
    type: record.type ?? "single",
    question: collapse(record.question ?? ""),
    choices: Array.isArray(record.choices) ? record.choices.map(collapse) : [],
    answerObj: Array.isArray(record.answer) ? [...record.answer].sort((a, b) => a - b) : [0],
    answerSubj: typeof record.answer === "string" ? collapse(record.answer) : "",
    category: record.category ?? "",
    hints: Array.isArray(record.hints) ? record.hints.map(collapse) : [],
    explanation: collapse(record.explanation ?? ""),
    review: collapse(record.review ?? ""),
    source: record.source ?? "",
    tagsText: Array.isArray(record.tags) ? record.tags.join(", ") : "",
    duplicates: record.duplicates !== undefined ? String(record.duplicates) : "",
    examOnly: Boolean(record.examOnly),
    altAnswersText: formatAltAnswersForEdit(record),
  };
}

function formatAltAnswersForEdit(record) {
  if (!Array.isArray(record.altAnswers) || record.altAnswers.length === 0) return "";
  if (isSubjectiveType(record.type)) {
    return record.altAnswers.map((a) => collapseDataImages(String(a), state.slots, state.nextFigId)).join("\n");
  }
  return record.altAnswers
    .map((indices) => indices.map((i) => choiceKey(i)).join(","))
    .join("\n");
}

function parseAltAnswersText(text, type) {
  const lines = String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return undefined;
  if (isSubjectiveType(type)) {
    return lines.map((l) => expandFigureTokens(l, state.slots));
  }
  return lines.map((line) => {
    const parts = line
      .split(/[\s,、/]+/)
      .map((p) => p.trim().toUpperCase())
      .filter(Boolean);
    return parts.map((token) => {
      if (/^\d+$/.test(token)) return Number.parseInt(token, 10);
      let idx = 0;
      for (let i = 0; i < token.length; i += 1) {
        const code = token.charCodeAt(i);
        if (code < 65 || code > 90) return Number.NaN;
        idx = idx * 26 + (code - 64);
      }
      return idx - 1;
    });
  });
}

function draftToCandidateObject(draft, opts = {}) {
  const keepSlots = Boolean(opts.keepSlots);
  const expand = keepSlots ? (v) => String(v ?? "") : (v) => expandFigureTokens(v, state.slots);
  const type = draft.type;
  const obj = {
    id: String(draft.id ?? "").trim(),
    type,
    question: expand(draft.question),
    category: String(draft.category ?? ""),
  };
  if (isSubjectiveType(type)) {
    obj.choices = [];
    obj.answer = expand(draft.answerSubj);
  } else if (type === "boolean") {
    obj.choices = ["正确", "错误"];
    obj.answer = Array.isArray(draft.answerObj) && draft.answerObj.length > 0 ? [draft.answerObj[0]] : [0];
  } else {
    obj.choices = (draft.choices || []).map(expand);
    obj.answer = Array.isArray(draft.answerObj) ? [...draft.answerObj].sort((a, b) => a - b) : [];
  }

  const hints = (draft.hints || []).map((h) => expand(h).trim()).filter(Boolean);
  if (hints.length > 0) obj.hints = hints;
  const exp = expand(draft.explanation).trim();
  if (exp) obj.explanation = exp;
  const rev = expand(draft.review).trim();
  if (rev) obj.review = rev;
  const src = String(draft.source ?? "").trim();
  if (src) obj.source = src;
  const tags = String(draft.tagsText ?? "")
    .split(/[,，]/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tags.length > 0) obj.tags = tags;
  if (String(draft.duplicates ?? "").trim() !== "") {
    obj.duplicates = Number(draft.duplicates);
  }
  if (draft.examOnly) obj.examOnly = true;
  const alt = parseAltAnswersText(draft.altAnswersText, type);
  if (alt !== undefined) obj.altAnswers = alt;
  return obj;
}

function validateEntry(entry, index, idCounts) {
  if (!entry.ok) {
    return { valid: false, errors: [entry.error || edT("editor.jsonParseFailed")], record: null, jsonLine: entry.raw };
  }
  const candidate = draftToCandidateObject(entry.draft);
  const errors = [];
  let record = null;
  try {
    record = validateJsonlRecord(candidate, index + 1);
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }
  const id = candidate.id;
  if (id && (idCounts.get(id) || 0) > 1) {
    errors.push(edT("editor.duplicateId", { id, count: idCounts.get(id) }));
  }
  const jsonLine = JSON.stringify(record || candidate);
  return { valid: errors.length === 0, errors, record, jsonLine };
}

function computeIdCounts() {
  const counts = new Map();
  for (const e of state.entries) {
    if (!e.ok) continue;
    const id = String(e.draft.id ?? "").trim();
    if (id) counts.set(id, (counts.get(id) || 0) + 1);
  }
  return counts;
}

function nextAutoId() {
  let maxNum = 0;
  let prefix = "q-";
  for (const e of state.entries) {
    if (!e.ok) continue;
    const m = /^([A-Za-z0-9._-]*?)(\d+)$/.exec(String(e.draft.id ?? "").trim());
    if (m) {
      const n = Number.parseInt(m[2], 10);
      if (n >= maxNum) {
        maxNum = n;
        prefix = m[1];
      }
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, "0")}`;
}

function createEmptyDraft() {
  return {
    id: nextAutoId(),
    type: "single",
    question: "",
    choices: ["A", "B", "C", "D"].map((label) => edT("editor.choiceDefault", { label })),
    answerObj: [0],
    answerSubj: "",
    category: "",
    hints: [],
    explanation: "",
    review: "",
    source: "",
    tagsText: "",
    duplicates: "",
    examOnly: false,
    altAnswersText: "",
  };
}

function getSelectedEntry() {
  return state.entries.find((e) => e.uid === state.selectedUid) || null;
}

function totalSlotBytes() {
  let sum = 0;
  const used = new Set();
  const scan = (s) => {
    for (const ref of extractFigureRefs(s)) {
      if (ref.isSlot) used.add(ref.src);
    }
  };
  for (const e of state.entries) {
    if (!e.ok) continue;
    const d = e.draft;
    scan(d.question);
    scan(d.answerSubj);
    scan(d.explanation);
    scan(d.review);
    for (const c of d.choices || []) scan(c);
    for (const h of d.hints || []) scan(h);
  }
  for (const id of used) {
    sum += state.slots.get(id)?.bytes || 0;
  }
  return sum;
}

/* --- Tolerant JSONL & ```qbank fence importer --- */

function stripQbankFence(rawText) {
  const s = String(rawText ?? "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const fenceMatches = [];
  const re = /```qbank[^\n]*\n([\s\S]*?)```/gi;
  let m;
  while ((m = re.exec(s)) !== null) {
    fenceMatches.push(m[1]);
  }
  return fenceMatches.length > 0 ? fenceMatches.join("\n") : s;
}

function parseTolerantJsonl(rawText) {
  const unwrapped = stripQbankFence(rawText);
  const lines = unwrapped.split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      out.push({
        uid: state.nextUid++,
        ok: false,
        raw: trimmed,
        error: edT("editor.jsonSyntaxLine", { line: i + 1, error: err instanceof Error ? err.message : String(err) }),
      });
      continue;
    }
    try {
      const record = validateJsonlRecord(parsed, i + 1);
      out.push({
        uid: state.nextUid++,
        ok: true,
        raw: trimmed,
        draft: collapseDraftFields(record),
      });
    } catch (err) {
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        out.push({
          uid: state.nextUid++,
          ok: true,
          raw: trimmed,
          draft: collapseDraftFields({
            id: typeof parsed.id === "string" ? parsed.id : nextAutoId(),
            type: VALID_TYPES.has(parsed.type) ? parsed.type : "single",
            question: typeof parsed.question === "string" ? parsed.question : "",
            choices: Array.isArray(parsed.choices) ? parsed.choices.map(String) : ["", ""],
            answer: parsed.answer,
            category: typeof parsed.category === "string" ? parsed.category : "",
            hints: Array.isArray(parsed.hints) ? parsed.hints.map(String) : undefined,
            explanation: typeof parsed.explanation === "string" ? parsed.explanation : undefined,
            review: typeof parsed.review === "string" ? parsed.review : undefined,
            source: typeof parsed.source === "string" ? parsed.source : undefined,
            tags: Array.isArray(parsed.tags) ? parsed.tags.map(String) : undefined,
            duplicates: parsed.duplicates,
            examOnly: parsed.examOnly,
            altAnswers: parsed.altAnswers,
          }),
        });
      } else {
        out.push({
          uid: state.nextUid++,
          ok: false,
          raw: trimmed,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }
  return out;
}

function importJsonlText(rawText, mode = "replace") {
  const incoming = parseTolerantJsonl(rawText);
  if (incoming.length === 0) {
    showToast(edT("editor.noJsonlFound"), true);
    return;
  }
  if (mode === "replace") {
    state.entries = incoming;
    state.selectedUid = incoming[0].uid;
  } else {
    state.entries.push(...incoming);
    state.selectedUid = incoming[0].uid;
  }
  const brokenCount = incoming.filter((e) => !e.ok).length;
  renderAll();
  scheduleAutosave();
  showToast(
    brokenCount > 0
      ? edT("editor.importedWithBroken", { total: incoming.length, broken: brokenCount })
      : edT("editor.importedCount", { count: incoming.length }),
    brokenCount > 0,
  );
}

/* --- Autosave (localStorage only, zero IndexedDB) --- */

function saveDraftNow() {
  const payload = {
    version: 1,
    savedAt: Date.now(),
    selectedIndex: Math.max(0, state.entries.findIndex((e) => e.uid === state.selectedUid)),
    items: state.entries.map((entry) => {
      if (!entry.ok) return { ok: false, raw: entry.raw, error: entry.error || "" };
      return { ok: true, obj: draftToCandidateObject(entry.draft) };
    }),
  };
  try {
    globalThis.localStorage?.setItem(DRAFT_KEY, JSON.stringify(payload));
    const timeStr = new Date(payload.savedAt).toTimeString().slice(0, 8);
    state.autosaveStatus = edT("editor.autosaveAt", { time: timeStr });
  } catch {
    state.autosaveStatus = edT("editor.autosaveFull");
  }
  updateStatusLine();
}

function scheduleAutosave() {
  clearTimeout(state.autosaveTimer);
  state.autosaveTimer = window.setTimeout(saveDraftNow, AUTOSAVE_DEBOUNCE_MS);
}

function loadInitialDraft() {
  try {
    const raw = globalThis.localStorage?.getItem(DRAFT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
        state.entries = parsed.items.map((it) => {
          if (!it.ok) {
            return {
              uid: state.nextUid++,
              ok: false,
              raw: String(it.raw ?? ""),
              error: String(it.error ?? edT("editor.jsonParseFailed")),
            };
          }
          return {
            uid: state.nextUid++,
            ok: true,
            raw: "",
            draft: collapseDraftFields(it.obj || {}),
          };
        });
        const idx = Math.min(state.entries.length - 1, Math.max(0, Number(parsed.selectedIndex) || 0));
        state.selectedUid = state.entries[idx].uid;
        state.autosaveStatus = edT("editor.autosaveRestored");
        return;
      }
    }
  } catch {
    // ignore corrupt draft
  }
  state.entries = parseTolerantJsonl(DEFAULT_SAMPLE_JSONL.join("\n"));
  state.selectedUid = state.entries[0]?.uid || 0;
  state.autosaveStatus = edT("editor.autosaveDemo");
}

/* --- Rich toolbars & figure slot strips --- */

function insertAtCursor(ta, snippet, selectOffset = null) {
  const start = ta.selectionStart ?? ta.value.length;
  const end = ta.selectionEnd ?? start;
  ta.value = `${ta.value.slice(0, start)}${snippet}${ta.value.slice(end)}`;
  if (Array.isArray(selectOffset)) {
    ta.setSelectionRange?.(start + selectOffset[0], start + selectOffset[1]);
  } else {
    const nextPos = start + snippet.length;
    ta.setSelectionRange?.(nextPos, nextPos);
  }
  ta.dispatchEvent(new Event("input", { bubbles: true }));
  ta.focus?.();
}

function wrapSelection(ta, prefix, suffix, placeholder) {
  const start = ta.selectionStart ?? ta.value.length;
  const end = ta.selectionEnd ?? start;
  const selected = ta.value.slice(start, end) || placeholder;
  const snippet = `${prefix}${selected}${suffix}`;
  insertAtCursor(ta, snippet, [prefix.length, prefix.length + selected.length]);
}

function buildRichToolbars() {
  const toolbars = document.querySelectorAll(".rich-toolbar[data-for]");
  for (const bar of toolbars) {
    const targetId = bar.getAttribute("data-for");
    const ta = document.getElementById(targetId);
    if (!ta) continue;
    const buttons = [
      { label: edT("editor.toolbarImage"), action: () => openImageDialog({ targetTextarea: ta }) },
      { label: edT("editor.toolbarTable"), action: () => openTableDialog(ta, false) },
      {
        label: edT("editor.toolbarEditTable"),
        cls: "tb-btn tb-btn-edit-tbl",
        hidden: true,
        action: () => openTableDialog(ta, true),
      },
      { label: edT("editor.toolbarInlineMath"), action: () => wrapSelection(ta, "$", "$", "x^2") },
      { label: edT("editor.toolbarBlockMath"), action: () => wrapSelection(ta, "\n$\n", "\n$\n", "a^2 + b^2 = c^2") },
      { label: edT("editor.toolbarMatrix"), action: () => openMatrixDialog(ta) },
      { label: edT("editor.toolbarBold"), action: () => wrapSelection(ta, "**", "**", edT("editor.boldDefault")) },
      { label: edT("editor.toolbarCode"), action: () => wrapSelection(ta, "`", "`", "code") },
    ];
    const frag = document.createDocumentFragment();
    for (const def of buttons) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = def.cls || "tb-btn";
      btn.textContent = def.label;
      if (def.hidden) btn.hidden = true;
      btn.addEventListener("click", def.action);
      frag.appendChild(btn);
    }
    bar.replaceChildren(frag);

    const syncTableBtn = () => {
      const editBtn = bar.querySelector(".tb-btn-edit-tbl");
      if (!editBtn) return;
      const hit = findTableAtCursor(ta.value, ta.selectionStart ?? 0);
      editBtn.hidden = !hit;
      editBtn.classList.toggle("tb-btn-highlight", Boolean(hit));
    };
    ta.addEventListener("click", syncTableBtn);
    ta.addEventListener("keyup", syncTableBtn);
    ta.addEventListener("focus", syncTableBtn);
    ta.addEventListener("input", syncTableBtn);

    // Direct Ctrl+V image paste inside any rich textarea
    ta.addEventListener("paste", (e) => {
      const file = extractPastedImageFile(e);
      if (!file) return;
      e.preventDefault();
      openImageDialog({ targetTextarea: ta, initialFile: file });
    });

    // Direct image drop onto textarea
    ta.addEventListener("dragover", (e) => {
      if (hasDraggedFiles(e)) {
        e.preventDefault();
        ta.classList.add("drop-active");
      }
    });
    ta.addEventListener("dragleave", () => ta.classList.remove("drop-active"));
    ta.addEventListener("drop", (e) => {
      ta.classList.remove("drop-active");
      const file = e.dataTransfer?.files?.[0];
      if (!file) return;
      if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|svg)$/i.test(file.name)) {
        e.preventDefault();
        e.stopPropagation();
        openImageDialog({ targetTextarea: ta, initialFile: file });
      }
    });
  }
}

function renderSlotStripForTextarea(ta) {
  const strip = document.querySelector(`.fig-slot-strip[data-slots-for="${ta.id}"]`);
  if (!strip) return;
  const refs = extractFigureRefs(ta.value);
  if (refs.length === 0) {
    strip.replaceChildren();
    return;
  }
  const frag = document.createDocumentFragment();
  for (const ref of refs) {
    const slot = ref.isSlot ? state.slots.get(ref.src) : null;
    const chip = document.createElement("div");
    chip.className = "fig-slot-chip";
    const thumb = document.createElement("img");
    thumb.className = "fig-slot-thumb";
    thumb.src = safeImageUrl(slot ? slot.src : ref.src) || "";
    thumb.alt = ref.alt || "";
    chip.appendChild(thumb);

    const info = document.createElement("div");
    info.className = "fig-slot-info";
    const altEl = document.createElement("span");
    altEl.className = "fig-slot-alt";
    altEl.textContent = ref.alt || edT("editor.figNoAlt");
    const metaEl = document.createElement("span");
    metaEl.className = "fig-slot-meta";
    const parts = [ref.standalone ? edT("editor.figBlock") : edT("editor.figInline")];
    if (slot) {
      parts.push(slot.mime.replace("image/", ""), formatBytes(slot.bytes));
    } else {
      parts.push(edT("editor.figExternal"));
    }
    metaEl.textContent = parts.join(" · ");
    info.appendChild(altEl);
    info.appendChild(metaEl);
    chip.appendChild(info);

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn btn-sm";
    editBtn.textContent = edT("editor.edit");
    editBtn.addEventListener("click", () => {
      openImageDialog({ targetTextarea: ta, editRef: ref });
    });
    chip.appendChild(editBtn);
    frag.appendChild(chip);
  }
  strip.replaceChildren(frag);
}

function renderAllSlotStrips() {
  for (const ta of [els.fQuestion, els.fAnswer, els.fExplanation, els.fReview]) {
    renderSlotStripForTextarea(ta);
  }
}

/* --- Image dialog --- */

function extractPastedImageFile(e) {
  const items = e.clipboardData?.items;
  if (!items) return null;
  for (const item of items) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      return item.getAsFile();
    }
  }
  return null;
}

function hasDraggedFiles(e) {
  const types = e.dataTransfer?.types;
  return Boolean(types && Array.from(types).includes("Files"));
}

function setImageDialogMode(mode) {
  imgDialogCtx.mode = mode;
  els.imgTabLocal.setAttribute("aria-pressed", String(mode === "local"));
  els.imgTabUrl.setAttribute("aria-pressed", String(mode === "url"));
  els.imgPanelLocal.hidden = mode !== "local";
  els.imgPanelUrl.hidden = mode !== "url";
  syncImageDialogPreview();
}

function setImageLayoutRadio(isBlock) {
  const radios = document.querySelectorAll('input[name="img-layout"]');
  for (const r of radios) {
    r.checked = r.value === (isBlock ? "block" : "inline");
  }
}

function getImageLayoutIsBlock() {
  const checked = document.querySelector('input[name="img-layout"]:checked');
  return !checked || checked.value === "block";
}

function syncImageDialogPreview() {
  let previewSrc = "";
  let metaText = "";
  let canApply = false;
  if (imgDialogCtx.mode === "url") {
    const raw = els.imgUrlInput.value.trim();
    const safe = safeImageUrl(raw);
    if (safe) {
      previewSrc = safe;
      metaText = edT("editor.imgMetaUrl", { url: raw });
      canApply = true;
    } else if (raw) {
      metaText = edT("editor.imgMetaUnsafe");
    }
  } else if (imgDialogCtx.encoded) {
    const enc = imgDialogCtx.encoded;
    previewSrc = enc.dataUrl;
    const saved =
      enc.originalBytes > 0
        ? edT("editor.imgMetaConverted", {
            orig: formatBytes(enc.originalBytes),
            next: formatBytes(enc.bytes),
            delta:
              enc.bytes < enc.originalBytes
                ? edT("editor.imgMetaSaved", { pct: Math.round((1 - enc.bytes / enc.originalBytes) * 100) })
                : edT("editor.imgMetaNotSmaller"),
          })
        : formatBytes(enc.bytes);
    const dim = enc.width && enc.height ? ` · ${enc.width}×${enc.height}` : "";
    metaText = `${saved}${dim} · ${enc.mime.replace("image/", "")}`;
    canApply = true;
  } else if (imgDialogCtx.existingSrc) {
    previewSrc = imgDialogCtx.existingSrc;
    const slot = imgDialogCtx.existingSlotId ? state.slots.get(imgDialogCtx.existingSlotId) : null;
    metaText = slot ? edT("editor.imgMetaCurrent", { mime: slot.mime.replace("image/", ""), size: formatBytes(slot.bytes) }) : edT("editor.imgMetaCurrentFallback");
    canApply = true;
  }

  if (previewSrc) {
    els.imgPreviewEl.src = previewSrc;
    els.imgPreviewBox.hidden = false;
  } else {
    els.imgPreviewBox.hidden = true;
  }
  els.imgSizeMeta.textContent = metaText;
  els.imgApplyBtn.disabled = !canApply;
}

async function reencodeImageDialogFile() {
  if (!imgDialogCtx.file) return;
  try {
    const enc = await encodeImageFile(imgDialogCtx.file, {
      convertWebp: els.imgWebpToggle.checked,
      quality: Number(els.imgQuality.value) / 100,
      maxWidth: Number(els.imgMaxWidth.value),
    });
    imgDialogCtx.encoded = enc;
    syncImageDialogPreview();
  } catch (err) {
    showToast(edT("editor.imgEncodeFailed", { error: err instanceof Error ? err.message : String(err) }), true);
  }
}

function openImageDialog({ targetTextarea, editRef = null, initialFile = null }) {
  imgDialogCtx.targetTextarea = targetTextarea;
  imgDialogCtx.editRef = editRef;
  imgDialogCtx.file = null;
  imgDialogCtx.encoded = null;
  imgDialogCtx.existingSrc = "";
  imgDialogCtx.existingSlotId = "";

  els.imgDialogTitle.textContent = editRef ? edT("editor.imgTitleEdit") : edT("editor.imgTitleAdd");
  els.imgApplyBtn.textContent = editRef ? edT("editor.imgApplyEdit") : edT("editor.imgApplyAdd");
  els.imgDeleteBtn.hidden = !editRef;
  els.imgUrlInput.value = "";
  els.imgAltInput.value = editRef ? editRef.alt : "";
  setImageLayoutRadio(editRef ? editRef.standalone : true);

  if (editRef) {
    if (editRef.isSlot) {
      const slot = state.slots.get(editRef.src);
      imgDialogCtx.existingSrc = slot ? slot.src : "";
      imgDialogCtx.existingSlotId = editRef.src;
      setImageDialogMode("local");
    } else {
      els.imgUrlInput.value = editRef.src;
      setImageDialogMode("url");
    }
  } else {
    setImageDialogMode("local");
  }

  openDialog(els.imgDialog);
  if (initialFile) {
    imgDialogCtx.file = initialFile;
    if (!els.imgAltInput.value && initialFile.name) {
      els.imgAltInput.value = sanitizeAltText(initialFile.name.replace(/\.[^.]+$/, ""));
    }
    void reencodeImageDialogFile();
  } else {
    syncImageDialogPreview();
  }
}

/* --- Visual Table Editor dialog --- */

function syncTableDialogPreview() {
  const md = serializeMarkdownTable(tblDialogCtx.model);
  els.tblPreviewHost.replaceChildren();
  appendRichBlock(els.tblPreviewHost, md, richOptsForEditor());
}

function renderTableGrid() {
  const model = tblDialogCtx.model;
  const table = document.createElement("table");
  table.className = "tbl-grid";

  const thead = document.createElement("thead");
  const hr = document.createElement("tr");
  const corner = document.createElement("th");
  corner.textContent = edT("editor.tblOps");
  hr.appendChild(corner);

  model.headers.forEach((h, ci) => {
    const th = document.createElement("th");
    const ctrl = document.createElement("div");
    ctrl.className = "tbl-col-ctrl";

    const alignBtn = document.createElement("button");
    alignBtn.type = "button";
    alignBtn.className = "btn btn-sm";
    const alignLabel = model.aligns[ci] === "center" ? edT("editor.tblAlignCenter") : model.aligns[ci] === "right" ? edT("editor.tblAlignRight") : edT("editor.tblAlignLeft");
    alignBtn.textContent = alignLabel;
    alignBtn.title = edT("editor.tblAlignTitle");
    alignBtn.addEventListener("click", () => {
      const order = ["left", "center", "right"];
      model.aligns[ci] = order[(order.indexOf(model.aligns[ci]) + 1) % order.length];
      renderTableGrid();
      syncTableDialogPreview();
    });

    const leftBtn = document.createElement("button");
    leftBtn.type = "button";
    leftBtn.className = "btn btn-sm";
    leftBtn.textContent = "←";
    leftBtn.disabled = ci === 0;
    leftBtn.addEventListener("click", () => swapTableCols(ci, ci - 1));

    const rightBtn = document.createElement("button");
    rightBtn.type = "button";
    rightBtn.className = "btn btn-sm";
    rightBtn.textContent = "→";
    rightBtn.disabled = ci === model.headers.length - 1;
    rightBtn.addEventListener("click", () => swapTableCols(ci, ci + 1));

    const delColBtn = document.createElement("button");
    delColBtn.type = "button";
    delColBtn.className = "btn btn-sm btn-danger";
    delColBtn.textContent = "×";
    delColBtn.disabled = model.headers.length <= 1;
    delColBtn.addEventListener("click", () => {
      if (model.headers.length <= 1) return;
      model.headers.splice(ci, 1);
      model.aligns.splice(ci, 1);
      for (const row of model.rows) row.splice(ci, 1);
      renderTableGrid();
      syncTableDialogPreview();
    });

    ctrl.append(alignBtn, leftBtn, rightBtn, delColBtn);
    th.appendChild(ctrl);

    const inp = document.createElement("input");
    inp.type = "text";
    inp.className = "tbl-cell-input";
    inp.value = h;
    inp.placeholder = edT("editor.tblHeaderPlaceholder", { n: ci + 1 });
    inp.addEventListener("input", () => {
      model.headers[ci] = inp.value;
      syncTableDialogPreview();
    });
    th.appendChild(inp);
    hr.appendChild(th);
  });
  thead.appendChild(hr);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  model.rows.forEach((row, ri) => {
    const tr = document.createElement("tr");
    const ctrlTd = document.createElement("td");
    const rowCtrl = document.createElement("div");
    rowCtrl.className = "tbl-row-ctrl";

    const up = document.createElement("button");
    up.type = "button";
    up.className = "btn btn-sm";
    up.textContent = "↑";
    up.disabled = ri === 0;
    up.addEventListener("click", () => swapTableRows(ri, ri - 1));

    const down = document.createElement("button");
    down.type = "button";
    down.className = "btn btn-sm";
    down.textContent = "↓";
    down.disabled = ri === model.rows.length - 1;
    down.addEventListener("click", () => swapTableRows(ri, ri + 1));

    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn btn-sm btn-danger";
    del.textContent = "×";
    del.disabled = model.rows.length <= 1;
    del.addEventListener("click", () => {
      if (model.rows.length <= 1) return;
      model.rows.splice(ri, 1);
      renderTableGrid();
      syncTableDialogPreview();
    });
    rowCtrl.append(up, down, del);
    ctrlTd.appendChild(rowCtrl);
    tr.appendChild(ctrlTd);

    row.forEach((cell, ci) => {
      const td = document.createElement("td");
      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "tbl-cell-input";
      inp.value = cell;
      inp.addEventListener("input", () => {
        model.rows[ri][ci] = inp.value;
        syncTableDialogPreview();
      });
      td.appendChild(inp);
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  els.tblGridHost.replaceChildren(table);
}

function swapTableCols(a, b) {
  const m = tblDialogCtx.model;
  [m.headers[a], m.headers[b]] = [m.headers[b], m.headers[a]];
  [m.aligns[a], m.aligns[b]] = [m.aligns[b], m.aligns[a]];
  for (const row of m.rows) [row[a], row[b]] = [row[b], row[a]];
  renderTableGrid();
  syncTableDialogPreview();
}

function swapTableRows(a, b) {
  const rows = tblDialogCtx.model.rows;
  [rows[a], rows[b]] = [rows[b], rows[a]];
  renderTableGrid();
  syncTableDialogPreview();
}

function openTableDialog(targetTextarea, editExisting) {
  tblDialogCtx.targetTextarea = targetTextarea;
  tblDialogCtx.replaceRange = null;
  els.tblPasteBox.hidden = true;
  els.tblPasteInput.value = "";

  if (editExisting) {
    const found = findTableAtCursor(targetTextarea.value, targetTextarea.selectionStart ?? 0);
    if (found) {
      tblDialogCtx.replaceRange = { start: found.start, end: found.end };
      tblDialogCtx.model = found.model;
      els.tblDialogTitle.textContent = edT("editor.tblTitleEdit");
      els.tblApplyBtn.textContent = edT("editor.tblApplyEdit");
    } else {
      tblDialogCtx.model = createEmptyTable(2, 3);
      els.tblDialogTitle.textContent = edT("editor.tblTitleNew");
      els.tblApplyBtn.textContent = edT("editor.tblApplyNew");
    }
  } else {
    tblDialogCtx.model = createEmptyTable(2, 3);
    els.tblDialogTitle.textContent = edT("editor.tblTitleNew");
    els.tblApplyBtn.textContent = edT("editor.tblApplyNew");
  }
  renderTableGrid();
  syncTableDialogPreview();
  openDialog(els.tblDialog);
}

/* --- Matrix generator dialog --- */

function syncMatrixCellsSize() {
  const r = Math.max(1, Math.min(8, Number.parseInt(els.matRows.value, 10) || 2));
  const c = Math.max(1, Math.min(8, Number.parseInt(els.matCols.value, 10) || 2));
  els.matRows.value = String(r);
  els.matCols.value = String(c);
  matDialogCtx.rows = r;
  matDialogCtx.cols = c;
  matDialogCtx.env = els.matEnv.value;
  matDialogCtx.cells = Array.from({ length: r }, (_, ri) =>
    Array.from({ length: c }, (_, ci) => matDialogCtx.cells[ri]?.[ci] ?? (ri === ci ? "1" : "0")),
  );
}

function renderMatrixGrid() {
  const table = document.createElement("table");
  table.className = "tbl-grid";
  const tbody = document.createElement("tbody");
  for (let r = 0; r < matDialogCtx.rows; r += 1) {
    const tr = document.createElement("tr");
    for (let c = 0; c < matDialogCtx.cols; c += 1) {
      const td = document.createElement("td");
      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "tbl-cell-input mono";
      inp.value = matDialogCtx.cells[r][c];
      inp.addEventListener("input", () => {
        matDialogCtx.cells[r][c] = inp.value;
        syncMatrixPreview();
      });
      td.appendChild(inp);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  els.matGridHost.replaceChildren(table);
}

function syncMatrixPreview() {
  const latex = buildMatrixLatex(matDialogCtx.rows, matDialogCtx.cols, matDialogCtx.env, matDialogCtx.cells);
  els.matPreviewHost.replaceChildren();
  appendRichBlock(els.matPreviewHost, latex, richOptsForEditor());
}

function openMatrixDialog(targetTextarea) {
  matDialogCtx.targetTextarea = targetTextarea;
  syncMatrixCellsSize();
  renderMatrixGrid();
  syncMatrixPreview();
  openDialog(els.matDialog);
}

/* --- Main rendering --- */

function updateStatusLine() {
  const idCounts = computeIdCounts();
  let okCount = 0;
  for (const e of state.entries) {
    if (validateEntry(e, 0, idCounts).valid) okCount += 1;
  }
  const errCount = state.entries.length - okCount;
  const imgBytes = totalSlotBytes();
  const parts = [edT("editor.statusCount", { count: state.entries.length })];
  if (errCount > 0) parts.push(edT("editor.statusErrors", { count: errCount }));
  else if (state.entries.length > 0) parts.push(edT("editor.statusValid"));
  if (imgBytes > 0) parts.push(edT("editor.statusImages", { size: formatBytes(imgBytes) }));
  parts.push(state.autosaveStatus);
  els.status.textContent = parts.join(" · ");
}

function renderItemStrip() {
  const idCounts = computeIdCounts();
  const frag = document.createDocumentFragment();
  state.entries.forEach((entry, idx) => {
    const check = validateEntry(entry, idx, idCounts);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = entry.uid === state.selectedUid ? "strip-item active" : "strip-item";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(entry.uid === state.selectedUid));
    const dot = document.createElement("span");
    dot.className = !entry.ok ? "strip-dot err" : !check.valid ? "strip-dot warn" : "strip-dot";
    btn.appendChild(dot);
    const label = document.createElement("span");
    label.textContent = entry.ok ? entry.draft.id || `#${idx + 1}` : edT("editor.brokenChip", { n: idx + 1 });
    btn.appendChild(label);
    btn.addEventListener("click", () => {
      selectEntryByUid(entry.uid);
    });
    frag.appendChild(btn);
  });
  els.itemStrip.replaceChildren(frag);
}

function renderChoicesEditor(draft) {
  const isBool = draft.type === "boolean";
  const isMulti = draft.type === "multi";
  els.booleanLockHint.hidden = !isBool;
  els.addChoiceBtn.hidden = isBool;
  if (isBool) draft.choices = ["正确", "错误"];

  const correctSet = new Set(draft.answerObj || []);
  const frag = document.createDocumentFragment();
  draft.choices.forEach((opt, idx) => {
    const row = document.createElement("div");
    row.className = correctSet.has(idx) ? "choice-row is-correct" : "choice-row";

    const pickLabel = document.createElement("label");
    pickLabel.className = "choice-pick";
    const picker = document.createElement("input");
    picker.type = isMulti ? "checkbox" : "radio";
    picker.name = "obj-correct-pick";
    picker.checked = correctSet.has(idx);
    picker.addEventListener("change", () => {
      if (isMulti) {
        if (picker.checked) correctSet.add(idx);
        else correctSet.delete(idx);
        draft.answerObj = [...correctSet].sort((a, b) => a - b);
      } else {
        draft.answerObj = [idx];
      }
      renderChoicesEditor(draft);
      renderPreviewAndValidation();
      renderItemStrip();
      scheduleAutosave();
    });
    pickLabel.appendChild(picker);
    const keySpan = document.createElement("span");
    keySpan.textContent = choiceKey(idx);
    pickLabel.appendChild(keySpan);
    row.appendChild(pickLabel);

    const inp = document.createElement("input");
    inp.type = "text";
    inp.className = "field-input";
    inp.value = opt;
    inp.disabled = isBool;
    inp.placeholder = edT("editor.choicePlaceholder", { key: choiceKey(idx) });
    inp.addEventListener("input", () => {
      draft.choices[idx] = inp.value;
      renderPreviewAndValidation();
      renderItemStrip();
      scheduleAutosave();
    });
    row.appendChild(inp);

    const actions = document.createElement("div");
    actions.className = "choice-row-actions";
    if (!isBool) {
      const imgBtn = document.createElement("button");
      imgBtn.type = "button";
      imgBtn.className = "btn btn-sm";
      imgBtn.textContent = edT("editor.choiceImageBtn");
      imgBtn.title = edT("editor.choiceImageTitle");
      imgBtn.addEventListener("click", () => openImageDialog({ targetTextarea: inp }));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-sm btn-danger";
      delBtn.textContent = "×";
      delBtn.disabled = draft.choices.length <= 2;
      delBtn.addEventListener("click", () => {
        if (draft.choices.length <= 2) return;
        draft.choices.splice(idx, 1);
        draft.answerObj = (draft.answerObj || [])
          .filter((a) => a !== idx)
          .map((a) => (a > idx ? a - 1 : a));
        renderChoicesEditor(draft);
        renderPreviewAndValidation();
        scheduleAutosave();
      });
      actions.append(imgBtn, delBtn);
    }
    row.appendChild(actions);
    frag.appendChild(row);
  });
  els.choicesEditor.replaceChildren(frag);
}

function renderHintsEditor(draft) {
  const frag = document.createDocumentFragment();
  (draft.hints || []).forEach((h, idx) => {
    const row = document.createElement("div");
    row.className = "hint-row";
    const ta = document.createElement("textarea");
    ta.className = "field-textarea";
    ta.rows = 2;
    ta.value = h;
    ta.placeholder = edT("editor.hintPlaceholder", { n: idx + 1 });
    ta.addEventListener("input", () => {
      draft.hints[idx] = ta.value;
      renderPreviewAndValidation();
      scheduleAutosave();
    });
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-sm btn-danger";
    delBtn.textContent = "×";
    delBtn.addEventListener("click", () => {
      draft.hints.splice(idx, 1);
      renderHintsEditor(draft);
      renderPreviewAndValidation();
      scheduleAutosave();
    });
    row.append(ta, delBtn);
    frag.appendChild(row);
  });
  els.hintsEditor.replaceChildren(frag);
}

function renderFormFromSelected() {
  const entry = getSelectedEntry();
  const idx = state.entries.findIndex((e) => e.uid === state.selectedUid);
  els.prevItemBtn.disabled = idx <= 0;
  els.nextItemBtn.disabled = idx === -1 || idx >= state.entries.length - 1;
  els.moveUpBtn.disabled = idx <= 0;
  els.moveDownBtn.disabled = idx === -1 || idx >= state.entries.length - 1;
  els.dupBtn.disabled = !entry || !entry.ok;
  els.delBtn.disabled = !entry;

  if (!entry) {
    els.activeLabel.textContent = edT("editor.noItems");
    els.activeBadge.textContent = edT("editor.emptyBadge");
    els.brokenPanel.hidden = true;
    els.form.hidden = true;
    return;
  }

  if (!entry.ok) {
    els.activeLabel.textContent = edT("editor.brokenTitle", { n: idx + 1 });
    els.activeBadge.textContent = edT("editor.brokenBadge");
    els.activeBadge.className = "badge badge-err";
    els.brokenPanel.hidden = false;
    els.form.hidden = true;
    els.brokenMsg.textContent = entry.error || edT("editor.jsonParseFailed");
    els.brokenRawInput.value = entry.raw;
    return;
  }

  const d = entry.draft;
  els.brokenPanel.hidden = true;
  els.form.hidden = false;
  els.activeLabel.textContent = edT("editor.editingTitle", { idx: idx + 1, total: state.entries.length });
  els.activeBadge.textContent = edT(`type.${d.type}`);
  els.activeBadge.className = "badge";

  els.fId.value = d.id;
  els.fType.value = d.type;
  els.fCategory.value = d.category;
  els.fQuestion.value = d.question;
  els.fAnswer.value = d.answerSubj;
  els.fExplanation.value = d.explanation;
  els.fReview.value = d.review;
  els.fAltAnswers.value = d.altAnswersText;
  els.fTags.value = d.tagsText;
  els.fSource.value = d.source;
  els.fDuplicates.value = d.duplicates;
  els.fExamOnly.checked = Boolean(d.examOnly);

  const subj = isSubjectiveType(d.type);
  els.choicesSection.hidden = subj;
  els.subjAnswerSection.hidden = !subj;
  els.altAnswersHint.textContent = subj
    ? edT("editor.altSubjHint")
    : edT("editor.altObjHint");

  renderChoicesEditor(d);
  renderHintsEditor(d);
  renderAllSlotStrips();
}

function makePreviewDisclosure(label, open, buildBody) {
  const det = document.createElement("details");
  det.className = "m3-disclosure";
  det.open = open;
  const sum = document.createElement("summary");
  sum.className = "m3-disclosure__summary";
  const ind = document.createElement("span");
  ind.className = "m3-disclosure__indicator";
  ind.setAttribute("aria-hidden", "true");
  const title = document.createElement("span");
  title.className = "m3-disclosure__title";
  title.textContent = label;
  sum.append(ind, title);
  const body = document.createElement("div");
  body.className = "m3-disclosure__content";
  buildBody(body);
  det.append(sum, body);
  return det;
}

function selectEntryByUid(uid) {
  state.selectedUid = uid;
  const idx = state.entries.findIndex((e) => e.uid === uid);
  els.prevItemBtn.disabled = idx <= 0;
  els.nextItemBtn.disabled = idx === -1 || idx >= state.entries.length - 1;
  if (state.editorMode === "jsonl") {
    const lineIdx = state.jsonlLineUids.indexOf(uid);
    if (lineIdx >= 0) jumpToJsonlLine(lineIdx);
    renderItemStrip();
    renderPreviewAndValidation();
  } else {
    renderAll();
  }
  scheduleAutosave();
}

function isKatexAvailable() {
  const api = globalThis.katex || (typeof window !== "undefined" ? window.katex : undefined);
  return Boolean(api && typeof api.render === "function");
}

function syncKatexBanner() {
  els.katexMissingBanner.hidden = isKatexAvailable();
}

function wirePreviewJumpEdit(node, targetTextarea, fieldLabel, openExtra = false) {
  if (!node || !targetTextarea) return;
  node.setAttribute("data-edit-target", targetTextarea.id || fieldLabel);
  node.setAttribute("title", edT("editor.jumpEditTitle", { field: fieldLabel }));
  node.addEventListener("click", (e) => {
    // Let image clicks open the image editor instead of stealing focus.
    if (e.target && typeof e.target.closest === "function") {
      if (e.target.closest("img")) return;
      if (e.target.closest(".qbank-table-wrap")) {
        const found = findTableAtCursor(targetTextarea.value, targetTextarea.selectionStart ?? 0) ||
          findFirstTableInText(targetTextarea.value);
        if (found) {
          e.stopPropagation();
          if (state.editorMode === "jsonl") switchEditorMode("visual", false);
          if (openExtra) els.extraFields.open = true;
          targetTextarea.setSelectionRange?.(found.start, found.start);
          openTableDialog(targetTextarea, true);
          return;
        }
      }
    }
    if (state.editorMode === "jsonl") switchEditorMode("visual", false);
    if (openExtra) els.extraFields.open = true;
    targetTextarea.scrollIntoView?.({ behavior: "smooth", block: "center" });
    targetTextarea.focus?.();
  });
}

function findFirstTableInText(text) {
  const raw = String(text ?? "").replace(/\r\n?/g, "\n");
  const lines = raw.split("\n");
  let offset = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const hit = findTableAtCursor(raw, offset);
    if (hit) return hit;
    offset += lines[i].length + 1;
  }
  return null;
}

function renderPreviewAndValidation() {
  syncKatexBanner();
  const entry = getSelectedEntry();
  const idx = state.entries.findIndex((e) => e.uid === state.selectedUid);
  if (!entry) {
    els.validationBadge.textContent = edT("editor.emptyBadge");
    els.validationBadge.className = "badge";
    els.validationBox.hidden = true;
    const empty = document.createElement("div");
    empty.className = "preview-empty";
    empty.textContent = edT("editor.emptyPreview");
    els.previewHost.replaceChildren(empty);
    els.rawJsonlCode.textContent = "";
    els.rawBytesBadge.textContent = "0 B";
    updateStatusLine();
    return;
  }

  const idCounts = computeIdCounts();
  const result = validateEntry(entry, idx, idCounts);
  if (result.valid) {
    els.validationBadge.textContent = edT("editor.validBadge");
    els.validationBadge.className = "badge badge-ok";
    els.validationBox.hidden = true;
  } else {
    els.validationBadge.textContent = edT("editor.invalidBadge");
    els.validationBadge.className = "badge badge-err";
    els.validationBox.hidden = false;
    els.validationBox.textContent = result.errors.join("；");
  }

  els.rawJsonlCode.textContent = result.jsonLine;
  els.rawBytesBadge.textContent = formatBytes(new Blob([result.jsonLine]).size);

  if (!entry.ok) {
    const broken = document.createElement("div");
    broken.className = "preview-empty";
    broken.textContent = edT("editor.brokenPreview");
    els.previewHost.replaceChildren(broken);
    updateStatusLine();
    return;
  }

  const d = entry.draft;
  const rOpts = richOptsForEditor();
  const card = document.createElement("article");
  card.className = els.pvAnswer.checked ? "card answer-revealed" : "card";

  const meta = document.createElement("div");
  meta.className = "card-meta";
  const qid = document.createElement("span");
  qid.className = "qid";
  qid.textContent = d.id || edT("editor.missingId");
  meta.appendChild(qid);
  const typeBadge = document.createElement("span");
  typeBadge.className = "badge badge-accent";
  typeBadge.textContent = edT(`type.${d.type}`);
  meta.appendChild(typeBadge);
  if (d.category) {
    const cb = document.createElement("span");
    cb.className = "badge";
    cb.textContent = d.category;
    meta.appendChild(cb);
  }
  const tags = String(d.tagsText ?? "")
    .split(/[,，]/)
    .map((t) => t.trim())
    .filter(Boolean);
  for (const tag of tags) {
    const tb = document.createElement("span");
    tb.className = "badge";
    tb.textContent = `#${tag}`;
    meta.appendChild(tb);
  }
  if (d.examOnly) {
    const eb = document.createElement("span");
    eb.className = "badge badge-warn";
    eb.textContent = edT("editor.examOnly");
    meta.appendChild(eb);
  }
  card.appendChild(meta);

  const stem = document.createElement("div");
  stem.className = "stem stem-rich";
  appendRichBlock(stem, d.question || edT("editor.stemPreview"), rOpts);
  wirePreviewJumpEdit(stem, els.fQuestion, edT("editor.fieldStem"));
  card.appendChild(stem);

  const subj = isSubjectiveType(d.type);
  if (!subj && d.type !== "boolean") {
    const correctSet = new Set(d.answerObj || []);
    const ul = document.createElement("ul");
    ul.className = "options";
    d.choices.forEach((opt, i) => {
      const hit = correctSet.has(i);
      const li = document.createElement("li");
      li.className = hit ? "option is-correct" : "option";
      li.setAttribute("data-edit-target", `choice-${i}`);
      li.setAttribute("title", edT("editor.choiceClickEdit", { key: choiceKey(i) }));
      li.addEventListener("click", (e) => {
        if (e.target && typeof e.target.closest === "function" && e.target.closest("img")) return;
        if (state.editorMode === "jsonl") switchEditorMode("visual", false);
        const inputs = els.choicesEditor.querySelectorAll?.('input[type="text"]');
        inputs?.[i]?.focus?.();
      });
      const mark = document.createElement("span");
      mark.className = "opt-mark";
      mark.textContent = hit && els.pvAnswer.checked ? `✓ ${choiceKey(i)}.` : `○ ${choiceKey(i)}.`;
      const body = document.createElement("span");
      body.className = "opt-body";
      appendInline(body, opt || edT("editor.emptyChoice"), rOpts);
      li.append(mark, body);
      ul.appendChild(li);
    });
    card.appendChild(ul);
  }

  (d.hints || []).forEach((h, i) => {
    if (!h.trim()) return;
    card.appendChild(
      makePreviewDisclosure(d.hints.length === 1 ? edT("editor.hintSingle") : edT("editor.hintNth", { n: i + 1 }), els.pvHint.checked, (body) => {
        appendRichBlock(body, h, rOpts);
      }),
    );
  });

  card.appendChild(
    makePreviewDisclosure(edT("editor.answerLabel"), els.pvAnswer.checked, (body) => {
      const ansRow = document.createElement("div");
      ansRow.className = "qbank-answer-row";
      const rawAns = subj ? d.answerSubj : formatAnswerText(d.choices, d.answerObj, d.type);
      if (!subj && d.type !== "boolean" && (d.answerObj || []).length > 0) {
        const kb = document.createElement("span");
        kb.className = "badge badge-accent qbank-answer-key";
        kb.textContent = d.answerObj.map(choiceKey).join("");
        ansRow.appendChild(kb);
      }
      const ab = document.createElement("div");
      ab.className = "answer-body";
      appendRichBlock(ab, rawAns || edT("editor.emptyAnswer"), rOpts);
      ansRow.appendChild(ab);
      if (subj) wirePreviewJumpEdit(ansRow, els.fAnswer, edT("editor.fieldAnswer"));
      body.appendChild(ansRow);
    }),
  );

  if (d.explanation.trim()) {
    card.appendChild(
      makePreviewDisclosure(edT("editor.fieldSolution"), els.pvSolution.checked, (body) => {
        appendRichBlock(body, d.explanation, rOpts);
        wirePreviewJumpEdit(body, els.fExplanation, edT("editor.fieldSolution"), true);
      }),
    );
  }

  if (d.review.trim()) {
    card.appendChild(
      makePreviewDisclosure(edT("editor.fieldReview"), els.pvReview.checked, (body) => {
        appendRichBlock(body, d.review, rOpts);
        wirePreviewJumpEdit(body, els.fReview, edT("editor.fieldReview"), true);
      }),
    );
  }

  if (d.source.trim()) {
    const src = document.createElement("div");
    src.className = "qbank-source";
    src.textContent = `${edT("editor.sourcePrefix")}${d.source.trim()}`;
    card.appendChild(src);
  }

  els.previewHost.replaceChildren(card);
  updateStatusLine();
}

function getCursorLineIndex(ta) {
  const pos = ta.selectionStart ?? 0;
  let line = 0;
  const val = ta.value;
  for (let i = 0; i < pos && i < val.length; i += 1) {
    if (val[i] === "\n") line += 1;
  }
  return line;
}

function jumpToJsonlLine(lineIndex) {
  const lines = els.jsonlTextarea.value.split("\n");
  const clamped = Math.max(0, Math.min(lines.length - 1, lineIndex));
  let offset = 0;
  for (let i = 0; i < clamped; i += 1) offset += lines[i].length + 1;
  els.jsonlTextarea.focus?.();
  els.jsonlTextarea.setSelectionRange?.(offset, offset + lines[clamped].length);
  const approxLineHeight = 20.6;
  els.jsonlTextarea.scrollTop = Math.max(0, clamped * approxLineHeight - 80);
  els.jsonlGutter.scrollTop = els.jsonlTextarea.scrollTop;
  renderJsonlGutterAndErrors();
}

function serializeEntriesToJsonl(foldFigs) {
  const lines = [];
  const lineUids = [];
  for (const entry of state.entries) {
    const line = entry.ok
      ? JSON.stringify(draftToCandidateObject(entry.draft, { keepSlots: foldFigs }))
      : entry.raw;
    lines.push(line);
    lineUids.push(entry.uid);
  }
  return { text: lines.join("\n"), lineUids };
}

function syncTextareaFromEntries(jumpToSelected = false) {
  const { text, lineUids } = serializeEntriesToJsonl(els.jsonlFoldFigs.checked);
  els.jsonlTextarea.value = text;
  state.jsonlLineUids = lineUids;
  renderJsonlGutterAndErrors();
  if (jumpToSelected) {
    const lineIdx = state.jsonlLineUids.indexOf(state.selectedUid);
    if (lineIdx >= 0) jumpToJsonlLine(lineIdx);
  }
}

function syncEntriesFromTextarea(foldDataUrls = false) {
  const raw = els.jsonlTextarea.value.replace(/\r\n?/g, "\n");
  const lines = raw.split("\n");
  const nextEntries = [];
  const lineUids = [];
  const cursorLine = getCursorLineIndex(els.jsonlTextarea);
  let cursorUid = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      lineUids.push(null);
      continue;
    }
    const uid = state.nextUid++;
    lineUids.push(uid);
    if (i === cursorLine) cursorUid = uid;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      nextEntries.push({
        uid,
        ok: false,
        raw: trimmed,
        error: edT("editor.jsonSyntaxLine", { line: i + 1, error: err instanceof Error ? err.message : String(err) }),
      });
      continue;
    }
    try {
      const record = validateJsonlRecord(parsed, i + 1);
      const draft = foldDataUrls
        ? collapseDraftFields(record)
        : collapseDraftFieldsKeepingRaw(record);
      nextEntries.push({ uid, ok: true, raw: trimmed, draft });
    } catch (err) {
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const draftSource = {
          id: typeof parsed.id === "string" ? parsed.id : "",
          type: VALID_TYPES.has(parsed.type) ? parsed.type : "single",
          question: typeof parsed.question === "string" ? parsed.question : "",
          choices: Array.isArray(parsed.choices) ? parsed.choices.map(String) : ["", ""],
          answer: parsed.answer,
          category: typeof parsed.category === "string" ? parsed.category : "",
          hints: Array.isArray(parsed.hints) ? parsed.hints.map(String) : undefined,
          explanation: typeof parsed.explanation === "string" ? parsed.explanation : undefined,
          review: typeof parsed.review === "string" ? parsed.review : undefined,
          source: typeof parsed.source === "string" ? parsed.source : undefined,
          tags: Array.isArray(parsed.tags) ? parsed.tags.map(String) : undefined,
          duplicates: parsed.duplicates,
          examOnly: parsed.examOnly,
          altAnswers: parsed.altAnswers,
        };
        nextEntries.push({
          uid,
          ok: true,
          raw: trimmed,
          draft: foldDataUrls ? collapseDraftFields(draftSource) : collapseDraftFieldsKeepingRaw(draftSource),
        });
      } else {
        nextEntries.push({
          uid,
          ok: false,
          raw: trimmed,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
  }

  state.entries = nextEntries;
  state.jsonlLineUids = lineUids;
  if (cursorUid) {
    state.selectedUid = cursorUid;
  } else if (nextEntries.length > 0) {
    const nearest = lineUids.find((u) => u !== null);
    state.selectedUid = nearest ?? nextEntries[0].uid;
  } else {
    state.selectedUid = 0;
  }
}

function collapseDraftFieldsKeepingRaw(record) {
  return {
    id: record.id ?? "",
    type: record.type ?? "single",
    question: record.question ?? "",
    choices: Array.isArray(record.choices) ? [...record.choices] : [],
    answerObj: Array.isArray(record.answer) ? [...record.answer].sort((a, b) => a - b) : [0],
    answerSubj: typeof record.answer === "string" ? record.answer : "",
    category: record.category ?? "",
    hints: Array.isArray(record.hints) ? [...record.hints] : [],
    explanation: record.explanation ?? "",
    review: record.review ?? "",
    source: record.source ?? "",
    tagsText: Array.isArray(record.tags) ? record.tags.join(", ") : "",
    duplicates: record.duplicates !== undefined ? String(record.duplicates) : "",
    examOnly: Boolean(record.examOnly),
    altAnswersText: formatAltAnswersForEditRaw(record),
  };
}

function formatAltAnswersForEditRaw(record) {
  if (!Array.isArray(record.altAnswers) || record.altAnswers.length === 0) return "";
  if (isSubjectiveType(record.type)) return record.altAnswers.map(String).join("\n");
  return record.altAnswers.map((indices) => indices.map((i) => choiceKey(i)).join(",")).join("\n");
}

function renderJsonlGutterAndErrors() {
  const lines = els.jsonlTextarea.value.split("\n");
  const cursorLine = getCursorLineIndex(els.jsonlTextarea);
  const idCounts = computeIdCounts();
  const entryByUid = new Map(state.entries.map((e) => [e.uid, e]));
  const errItems = [];

  const gutterFrag = document.createDocumentFragment();
  let nonEmptyCount = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const uid = state.jsonlLineUids[i] ?? null;
    const entry = uid !== null ? entryByUid.get(uid) : null;
    let hasErr = false;
    if (entry) {
      nonEmptyCount += 1;
      const check = validateEntry(entry, nonEmptyCount - 1, idCounts);
      if (!check.valid) {
        hasErr = true;
        errItems.push({ lineIdx: i, msg: edT("editor.jsonlLineError", { line: i + 1, errors: check.errors.join("; ") }) });
      }
    }
    const ln = document.createElement("div");
    ln.className = "jsonl-gutter-line";
    if (i === cursorLine) ln.classList.add("is-active");
    if (hasErr) ln.classList.add("is-error");
    ln.textContent = hasErr ? `•${i + 1}` : String(i + 1);
    gutterFrag.appendChild(ln);
  }
  els.jsonlGutter.replaceChildren(gutterFrag);
  els.jsonlModeBadge.textContent =
    errItems.length > 0 ? edT("editor.jsonlModeErrors", { count: nonEmptyCount, errors: errItems.length }) : edT("editor.jsonlModeBadge", { count: nonEmptyCount });
  els.jsonlModeBadge.className = errItems.length > 0 ? "badge badge-err" : "badge badge-ok";

  if (errItems.length === 0) {
    els.jsonlErrorList.hidden = true;
    els.jsonlErrorList.replaceChildren();
    return;
  }
  els.jsonlErrorList.hidden = false;
  const errFrag = document.createDocumentFragment();
  for (const item of errItems) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "jsonl-error-item";
    btn.textContent = item.msg;
    btn.addEventListener("click", () => jumpToJsonlLine(item.lineIdx));
    li.appendChild(btn);
    errFrag.appendChild(li);
  }
  els.jsonlErrorList.replaceChildren(errFrag);
}

function applyEditorModeDom(nextMode) {
  if (nextMode === "jsonl") {
    state.editorMode = "jsonl";
    els.tabVisual.setAttribute("aria-selected", "false");
    els.tabVisual.tabIndex = -1;
    els.tabJsonl.setAttribute("aria-selected", "true");
    els.tabJsonl.tabIndex = 0;
    els.panelVisual.hidden = true;
    els.panelJsonl.hidden = false;
    syncTextareaFromEntries(true);
    renderItemStrip();
    renderPreviewAndValidation();
  } else {
    clearTimeout(state.jsonlSyncTimer);
    if (state.editorMode === "jsonl") {
      syncEntriesFromTextarea(true);
    }
    state.editorMode = "visual";
    els.tabJsonl.setAttribute("aria-selected", "false");
    els.tabJsonl.tabIndex = -1;
    els.tabVisual.setAttribute("aria-selected", "true");
    els.tabVisual.tabIndex = 0;
    els.panelJsonl.hidden = true;
    els.panelVisual.hidden = false;
    renderAll();
  }
}

function switchEditorMode(nextMode, routeFocus = true) {
  if (nextMode === state.editorMode) return;
  const focusTarget = () => {
    if (!routeFocus) return;
    if (nextMode === "jsonl") {
      els.jsonlTextarea.focus?.();
    } else {
      const entry = getSelectedEntry();
      if (entry && !entry.ok) els.brokenRawInput.focus?.();
      else els.fQuestion.focus?.();
    }
  };
  if (typeof document.startViewTransition === "function") {
    const t = document.startViewTransition(() => applyEditorModeDom(nextMode));
    t.finished.finally(focusTarget);
  } else {
    applyEditorModeDom(nextMode);
    focusTarget();
  }
}

function renderAll() {
  renderItemStrip();
  if (state.editorMode === "jsonl") {
    syncTextareaFromEntries(false);
  } else {
    renderFormFromSelected();
  }
  renderPreviewAndValidation();
}

/* --- Export helpers --- */

function buildExportJsonl(entries) {
  const idCounts = computeIdCounts();
  const lines = [];
  const errors = [];
  entries.forEach((entry, idx) => {
    const res = validateEntry(entry, idx, idCounts);
    if (!res.valid) {
      errors.push(edT("editor.itemError", { idx: idx + 1, errors: res.errors.join("; ") }));
    }
    lines.push(res.jsonLine);
  });
  return { content: `${lines.join("\n")}\n`, errors };
}

/* --- Event bindings --- */

function bindSimpleField(el, setter, eventName = "input") {
  el.addEventListener(eventName, () => {
    const entry = getSelectedEntry();
    if (!entry || !entry.ok) return;
    setter(entry.draft);
    if (el.tagName === "TEXTAREA") renderSlotStripForTextarea(el);
    renderPreviewAndValidation();
    renderItemStrip();
    scheduleAutosave();
  });
}

bindSimpleField(els.fId, (d) => { d.id = els.fId.value; });
bindSimpleField(els.fCategory, (d) => { d.category = els.fCategory.value; });
bindSimpleField(els.fQuestion, (d) => { d.question = els.fQuestion.value; });
bindSimpleField(els.fAnswer, (d) => { d.answerSubj = els.fAnswer.value; });
bindSimpleField(els.fExplanation, (d) => { d.explanation = els.fExplanation.value; });
bindSimpleField(els.fReview, (d) => { d.review = els.fReview.value; });
bindSimpleField(els.fAltAnswers, (d) => { d.altAnswersText = els.fAltAnswers.value; });
bindSimpleField(els.fTags, (d) => { d.tagsText = els.fTags.value; });
bindSimpleField(els.fSource, (d) => { d.source = els.fSource.value; });
bindSimpleField(els.fDuplicates, (d) => { d.duplicates = els.fDuplicates.value; });
bindSimpleField(els.fExamOnly, (d) => { d.examOnly = els.fExamOnly.checked; }, "change");

els.fType.addEventListener("change", () => {
  const entry = getSelectedEntry();
  if (!entry || !entry.ok) return;
  const d = entry.draft;
  const prevType = d.type;
  const nextType = els.fType.value;
  if (prevType === nextType) return;
  d.type = nextType;
  if (nextType === "boolean") {
    d.choices = ["正确", "错误"];
    d.answerObj = [d.answerObj?.[0] === 1 ? 1 : 0];
  } else if (!isSubjectiveType(nextType)) {
    if (!Array.isArray(d.choices) || d.choices.length < 2) {
      d.choices = ["A", "B", "C", "D"].map((label) => edT("editor.choiceDefault", { label }));
    }
    if (nextType === "single" && (d.answerObj || []).length > 1) {
      d.answerObj = [d.answerObj[0]];
    }
    if ((d.answerObj || []).length === 0) d.answerObj = [0];
  }
  renderFormFromSelected();
  renderPreviewAndValidation();
  renderItemStrip();
  scheduleAutosave();
});

els.genIdBtn.addEventListener("click", () => {
  const entry = getSelectedEntry();
  if (!entry || !entry.ok) return;
  entry.draft.id = nextAutoId();
  els.fId.value = entry.draft.id;
  renderPreviewAndValidation();
  renderItemStrip();
  scheduleAutosave();
});

els.addChoiceBtn.addEventListener("click", () => {
  const entry = getSelectedEntry();
  if (!entry || !entry.ok || isSubjectiveType(entry.draft.type) || entry.draft.type === "boolean") return;
  entry.draft.choices.push("");
  renderChoicesEditor(entry.draft);
  renderPreviewAndValidation();
  scheduleAutosave();
});

els.addHintBtn.addEventListener("click", () => {
  const entry = getSelectedEntry();
  if (!entry || !entry.ok) return;
  entry.draft.hints.push("");
  renderHintsEditor(entry.draft);
  scheduleAutosave();
});

for (const cb of [els.pvHint, els.pvAnswer, els.pvSolution, els.pvReview]) {
  cb.addEventListener("change", () => renderPreviewAndValidation());
}

els.newItemBtn.addEventListener("click", () => {
  const created = { uid: state.nextUid++, ok: true, raw: "", draft: createEmptyDraft() };
  state.entries.push(created);
  state.selectedUid = created.uid;
  renderAll();
  scheduleAutosave();
  els.fQuestion.focus();
});

els.dupBtn.addEventListener("click", () => {
  const entry = getSelectedEntry();
  if (!entry || !entry.ok) return;
  const copy = JSON.parse(JSON.stringify(entry.draft));
  copy.id = nextAutoId();
  const idx = state.entries.findIndex((e) => e.uid === entry.uid);
  const created = { uid: state.nextUid++, ok: true, raw: "", draft: copy };
  state.entries.splice(idx + 1, 0, created);
  state.selectedUid = created.uid;
  renderAll();
  scheduleAutosave();
  showToast(edT("editor.duplicated"));
});

els.delBtn.addEventListener("click", () => {
  const idx = state.entries.findIndex((e) => e.uid === state.selectedUid);
  if (idx === -1) return;
  state.entries.splice(idx, 1);
  if (state.entries.length > 0) {
    state.selectedUid = state.entries[Math.min(idx, state.entries.length - 1)].uid;
  } else {
    state.selectedUid = 0;
  }
  renderAll();
  scheduleAutosave();
  showToast(edT("editor.deleted"));
});

els.prevItemBtn.addEventListener("click", () => {
  const idx = state.entries.findIndex((e) => e.uid === state.selectedUid);
  if (idx > 0) selectEntryByUid(state.entries[idx - 1].uid);
});

els.nextItemBtn.addEventListener("click", () => {
  const idx = state.entries.findIndex((e) => e.uid === state.selectedUid);
  if (idx !== -1 && idx < state.entries.length - 1) selectEntryByUid(state.entries[idx + 1].uid);
});

els.moveUpBtn.addEventListener("click", () => {
  const idx = state.entries.findIndex((e) => e.uid === state.selectedUid);
  if (idx <= 0) return;
  [state.entries[idx - 1], state.entries[idx]] = [state.entries[idx], state.entries[idx - 1]];
  renderAll();
  scheduleAutosave();
});

els.moveDownBtn.addEventListener("click", () => {
  const idx = state.entries.findIndex((e) => e.uid === state.selectedUid);
  if (idx === -1 || idx >= state.entries.length - 1) return;
  [state.entries[idx], state.entries[idx + 1]] = [state.entries[idx + 1], state.entries[idx]];
  renderAll();
  scheduleAutosave();
});

els.reparseBtn.addEventListener("click", () => {
  const entry = getSelectedEntry();
  if (!entry || entry.ok) return;
  const parsed = parseTolerantJsonl(els.brokenRawInput.value);
  if (parsed.length !== 1 || !parsed[0].ok) {
    els.brokenMsg.textContent = parsed[0]?.error || edT("editor.reparsePrompt");
    showToast(edT("editor.reparseFail"), true);
    return;
  }
  entry.ok = true;
  entry.raw = "";
  entry.error = undefined;
  entry.draft = parsed[0].draft;
  renderAll();
  scheduleAutosave();
  showToast(edT("editor.reparseOk"));
});

// Action menus (导入 ▾ / 输出 ▾): native <details> with click-outside, Escape, and arrow-key support
const actionMenus = [els.importMenu, els.outputMenu];

function closeActionMenus(except = null) {
  for (const menu of actionMenus) {
    if (menu !== except && menu.open) menu.open = false;
  }
}

function getMenuItems(menu) {
  return Array.from(menu.querySelectorAll?.('[role="menuitem"]') || []).filter((el) => !el.disabled);
}

for (const menu of actionMenus) {
  const trigger = menu.querySelector?.("summary");
  menu.addEventListener("toggle", () => {
    if (menu.open) closeActionMenus(menu);
  });
  trigger?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!menu.open) {
        closeActionMenus(menu);
        menu.open = true;
      }
      getMenuItems(menu)[0]?.focus?.();
    } else if (e.key === "Escape" && menu.open) {
      e.preventDefault();
      menu.open = false;
    }
  });
  menu.addEventListener("keydown", (e) => {
    if (!menu.open) return;
    if (e.key === "Escape") {
      e.preventDefault();
      menu.open = false;
      trigger?.focus?.();
      return;
    }
    const items = getMenuItems(menu);
    if (items.length === 0) return;
    const idx = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(idx + 1) % items.length]?.focus?.();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus?.();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus?.();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus?.();
    }
  });
}

if (typeof document.addEventListener === "function") {
  document.addEventListener("click", (e) => {
    for (const menu of actionMenus) {
      if (menu.open && !menu.contains?.(e.target)) {
        menu.open = false;
      }
    }
  });
}

// Import / Output menu buttons
els.importBtn.addEventListener("click", () => {
  closeActionMenus();
  els.fileInput.click();
});
els.fileInput.addEventListener("change", () => {
  const file = els.fileInput.files?.[0];
  els.fileInput.value = "";
  if (!file) return;
  if (file.size > MAX_IMPORT_BYTES) {
    showToast(edT("editor.fileTooLarge"), true);
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => showToast(edT("editor.fileReadError"), true);
  reader.onload = () => importJsonlText(String(reader.result ?? ""), "replace");
  reader.readAsText(file, "utf-8");
});

els.pasteBtn.addEventListener("click", () => {
  closeActionMenus();
  els.pasteInput.value = "";
  openDialog(els.pasteDialog);
  els.pasteInput.focus();
});
els.pasteDialogCancel.addEventListener("click", () => closeDialog(els.pasteDialog));
els.pasteAppendBtn.addEventListener("click", () => {
  importJsonlText(els.pasteInput.value, "append");
  closeDialog(els.pasteDialog);
});
els.pasteReplaceBtn.addEventListener("click", () => {
  importJsonlText(els.pasteInput.value, "replace");
  closeDialog(els.pasteDialog);
});

els.copyLineJsonlBtn.addEventListener("click", () => {
  closeActionMenus();
  const entry = getSelectedEntry();
  if (!entry) {
    showToast(edT("editor.nothingToCopy"), true);
    return;
  }
  const { jsonLine, valid } = validateEntry(entry, 0, computeIdCounts());
  if (!valid) showToast(edT("editor.currentItemWarn"), true);
  void copyText(`${jsonLine}\n`, edT("editor.copyLineLabel"));
});

els.copyAllJsonlBtn.addEventListener("click", () => {
  closeActionMenus();
  if (state.entries.length === 0) {
    showToast(edT("editor.nothingToCopy"), true);
    return;
  }
  const { content, errors } = buildExportJsonl(state.entries);
  if (errors.length > 0) showToast(edT("editor.someInvalidWarn", { count: errors.length }), true);
  void copyText(content, edT("editor.copyAllLabel", { count: state.entries.length }));
});

els.exportBtn.addEventListener("click", () => {
  closeActionMenus();
  if (state.entries.length === 0) {
    showToast(edT("editor.nothingToDownload"), true);
    return;
  }
  const { content, errors } = buildExportJsonl(state.entries);
  if (errors.length > 0) {
    showToast(edT("editor.downloadErrorsWarn", { count: errors.length }), true);
  }
  downloadTextFile(content, "qbank-edited.jsonl");
});

els.copyMdBlockBtn.addEventListener("click", () => {
  closeActionMenus();
  if (state.entries.length === 0) {
    showToast(edT("editor.nothingToCopy"), true);
    return;
  }
  const { content, errors } = buildExportJsonl(state.entries);
  if (errors.length > 0) showToast(edT("editor.someInvalidWarn", { count: errors.length }), true);
  void copyText(`\`\`\`qbank\n${content}\`\`\`\n`, edT("editor.copyMdLabel", { count: state.entries.length }));
});

els.clearDraftBtn.addEventListener("click", () => {
  if (typeof globalThis.confirm === "function" && !globalThis.confirm(edT("editor.confirmClear"))) return;
  try {
    globalThis.localStorage?.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
  state.slots.clear();
  state.nextFigId.value = 1;
  state.entries = [{ uid: state.nextUid++, ok: true, raw: "", draft: createEmptyDraft() }];
  state.selectedUid = state.entries[0].uid;
  state.autosaveStatus = edT("editor.autosaveCleared");
  renderAll();
  showToast(edT("editor.draftCleared"));
});

// Image dialog bindings
els.imgDialogCancel.addEventListener("click", () => closeDialog(els.imgDialog));
els.imgTabLocal.addEventListener("click", () => setImageDialogMode("local"));
els.imgTabUrl.addEventListener("click", () => setImageDialogMode("url"));
els.imgDropzone.addEventListener("click", () => els.imgFileInput.click());
els.imgFileInput.addEventListener("change", () => {
  const f = els.imgFileInput.files?.[0];
  els.imgFileInput.value = "";
  if (!f) return;
  imgDialogCtx.file = f;
  if (!els.imgAltInput.value && f.name) {
    els.imgAltInput.value = sanitizeAltText(f.name.replace(/\.[^.]+$/, ""));
  }
  void reencodeImageDialogFile();
});
els.imgDropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  els.imgDropzone.classList.add("drag-over");
});
els.imgDropzone.addEventListener("dragleave", () => els.imgDropzone.classList.remove("drag-over"));
els.imgDropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  els.imgDropzone.classList.remove("drag-over");
  const f = e.dataTransfer?.files?.[0];
  if (!f) return;
  imgDialogCtx.file = f;
  if (!els.imgAltInput.value && f.name) {
    els.imgAltInput.value = sanitizeAltText(f.name.replace(/\.[^.]+$/, ""));
  }
  void reencodeImageDialogFile();
});
els.imgDialog.addEventListener("paste", (e) => {
  const f = extractPastedImageFile(e);
  if (!f) return;
  e.preventDefault();
  setImageDialogMode("local");
  imgDialogCtx.file = f;
  void reencodeImageDialogFile();
});
els.imgWebpToggle.addEventListener("change", () => void reencodeImageDialogFile());
els.imgMaxWidth.addEventListener("change", () => void reencodeImageDialogFile());
els.imgQuality.addEventListener("input", () => {
  els.imgQualityVal.textContent = `${els.imgQuality.value}%`;
  void reencodeImageDialogFile();
});
els.imgUrlInput.addEventListener("input", () => syncImageDialogPreview());

els.imgApplyBtn.addEventListener("click", () => {
  const ta = imgDialogCtx.targetTextarea;
  if (!ta) return;
  let finalSrc = "";
  if (imgDialogCtx.mode === "url") {
    const safe = safeImageUrl(els.imgUrlInput.value);
    if (!safe) {
      showToast(edT("editor.imgBadUrl"), true);
      return;
    }
    finalSrc = safe;
  } else if (imgDialogCtx.encoded) {
    const enc = imgDialogCtx.encoded;
    finalSrc = registerImageSlot(state.slots, state.nextFigId, {
      src: enc.dataUrl,
      alt: els.imgAltInput.value,
      mime: enc.mime,
      bytes: enc.bytes,
      width: enc.width,
      height: enc.height,
      name: enc.name,
    });
  } else if (imgDialogCtx.existingSlotId) {
    finalSrc = imgDialogCtx.existingSlotId;
  } else {
    return;
  }

  const alt = sanitizeAltText(els.imgAltInput.value);
  const standalone = getImageLayoutIsBlock();
  if (imgDialogCtx.editRef) {
    ta.value = replaceFigureRef(ta.value, imgDialogCtx.editRef, alt, finalSrc, standalone);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  } else {
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? start;
    const snippet = buildImageSnippet(alt, finalSrc, standalone, ta.value.slice(0, start), ta.value.slice(end));
    insertAtCursor(ta, snippet);
  }
  if (imgDialogCtx.existingSlotId && state.slots.has(imgDialogCtx.existingSlotId)) {
    state.slots.get(imgDialogCtx.existingSlotId).alt = alt;
  }
  closeDialog(els.imgDialog);
  showToast(imgDialogCtx.editRef ? edT("editor.imgUpdated") : edT("editor.imgInserted"));
});

els.imgDeleteBtn.addEventListener("click", () => {
  const ta = imgDialogCtx.targetTextarea;
  const ref = imgDialogCtx.editRef;
  if (!ta || !ref) return;
  ta.value = `${ta.value.slice(0, ref.start)}${ta.value.slice(ref.end)}`.replace(/\n{3,}/g, "\n\n");
  ta.dispatchEvent(new Event("input", { bubbles: true }));
  closeDialog(els.imgDialog);
  showToast(edT("editor.imgRemoved"));
});

// Visual table dialog bindings
els.tblDialogCancel.addEventListener("click", () => closeDialog(els.tblDialog));
els.tblAddRowBtn.addEventListener("click", () => {
  const cols = tblDialogCtx.model.headers.length;
  tblDialogCtx.model.rows.push(Array.from({ length: cols }, () => ""));
  renderTableGrid();
  syncTableDialogPreview();
});
els.tblAddColBtn.addEventListener("click", () => {
  tblDialogCtx.model.headers.push(edT("editor.tblColLabel", { n: tblDialogCtx.model.headers.length + 1 }));
  tblDialogCtx.model.aligns.push("left");
  for (const row of tblDialogCtx.model.rows) row.push("");
  renderTableGrid();
  syncTableDialogPreview();
});
els.tblTransposeBtn.addEventListener("click", () => {
  tblDialogCtx.model = transposeTable(tblDialogCtx.model);
  renderTableGrid();
  syncTableDialogPreview();
});
els.tblPasteToggleBtn.addEventListener("click", () => {
  els.tblPasteBox.hidden = !els.tblPasteBox.hidden;
  if (!els.tblPasteBox.hidden) els.tblPasteInput.focus();
});
els.tblPasteCancelBtn.addEventListener("click", () => {
  els.tblPasteBox.hidden = true;
});
els.tblPasteInput.addEventListener("paste", (e) => {
  const html = e.clipboardData?.getData("text/html") || "";
  const plain = e.clipboardData?.getData("text/plain") || "";
  if (html && /<table[\s>]/i.test(html)) {
    const parsed = parseClipboardTable(plain, html);
    if (parsed) {
      e.preventDefault();
      tblDialogCtx.model = parsed;
      els.tblPasteBox.hidden = true;
      renderTableGrid();
      syncTableDialogPreview();
      showToast(edT("editor.tblParsedRich"));
    }
  }
});
els.tblPasteApplyBtn.addEventListener("click", () => {
  const parsed = parseClipboardTable(els.tblPasteInput.value);
  if (!parsed) {
    showToast(edT("editor.tblNotDetected"), true);
    return;
  }
  tblDialogCtx.model = parsed;
  els.tblPasteBox.hidden = true;
  renderTableGrid();
  syncTableDialogPreview();
});
els.tblTplParamsBtn.addEventListener("click", () => {
  tblDialogCtx.model = {
    headers: [edT("editor.tblTplHeader1"), edT("editor.tblTplHeader2"), edT("editor.tblTplHeader3")],
    aligns: ["left", "center", "right"],
    rows: [
      [edT("editor.tblTplRow1"), "$U_S$", "$12\\,\\text{V}$"],
      [edT("editor.tblTplRow2"), "$R_1$", "$2\\,\\Omega$"],
    ],
  };
  renderTableGrid();
  syncTableDialogPreview();
});
els.tblTplTruthBtn.addEventListener("click", () => {
  tblDialogCtx.model = {
    headers: ["$A$", "$B$", "$A \\land B$"],
    aligns: ["center", "center", "center"],
    rows: [
      ["0", "0", "0"],
      ["0", "1", "0"],
      ["1", "0", "0"],
      ["1", "1", "1"],
    ],
  };
  renderTableGrid();
  syncTableDialogPreview();
});
els.tblTplBlankBtn.addEventListener("click", () => {
  tblDialogCtx.model = createEmptyTable(2, 2);
  renderTableGrid();
  syncTableDialogPreview();
});
els.tblCopyMdBtn.addEventListener("click", () => {
  void copyText(`${serializeMarkdownTable(tblDialogCtx.model)}\n`, edT("editor.tblCopyMdLabel"));
});
els.tblApplyBtn.addEventListener("click", () => {
  const ta = tblDialogCtx.targetTextarea;
  if (!ta) return;
  const md = serializeMarkdownTable(tblDialogCtx.model);
  if (tblDialogCtx.replaceRange) {
    const { start, end } = tblDialogCtx.replaceRange;
    ta.value = `${ta.value.slice(0, start)}${md}${ta.value.slice(end)}`;
    ta.setSelectionRange?.(start, start + md.length);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    showToast(edT("editor.tblUpdated"));
  } else {
    const start = ta.selectionStart ?? ta.value.length;
    const before = ta.value.slice(0, start);
    const after = ta.value.slice(ta.selectionEnd ?? start);
    const pre = before && !before.endsWith("\n") ? "\n\n" : "";
    const post = after && !after.startsWith("\n") ? "\n\n" : "";
    insertAtCursor(ta, `${pre}${md}${post}`);
    showToast(edT("editor.tblInserted"));
  }
  closeDialog(els.tblDialog);
});

// Matrix dialog bindings
els.matDialogCancel.addEventListener("click", () => closeDialog(els.matDialog));
for (const ctrl of [els.matRows, els.matCols, els.matEnv]) {
  ctrl.addEventListener("change", () => {
    syncMatrixCellsSize();
    renderMatrixGrid();
    syncMatrixPreview();
  });
}
els.matApplyBtn.addEventListener("click", () => {
  if (!matDialogCtx.targetTextarea) return;
  const latex = buildMatrixLatex(matDialogCtx.rows, matDialogCtx.cols, matDialogCtx.env, matDialogCtx.cells);
  insertAtCursor(matDialogCtx.targetTextarea, latex);
  closeDialog(els.matDialog);
  showToast(edT("editor.matInserted"));
});

// Global drag-and-drop JSONL import
window.addEventListener("dragenter", (e) => {
  if (!hasDraggedFiles(e)) return;
  e.preventDefault();
  state.globalDragDepth += 1;
  els.globalDropOverlay.classList.add("show");
});
window.addEventListener("dragover", (e) => {
  if (!hasDraggedFiles(e)) return;
  e.preventDefault();
});
window.addEventListener("dragleave", (e) => {
  if (state.globalDragDepth === 0) return;
  state.globalDragDepth = e.relatedTarget === null ? 0 : Math.max(0, state.globalDragDepth - 1);
  if (state.globalDragDepth === 0) els.globalDropOverlay.classList.remove("show");
});
window.addEventListener("blur", () => {
  state.globalDragDepth = 0;
  els.globalDropOverlay.classList.remove("show");
});
window.addEventListener("drop", (e) => {
  if (!hasDraggedFiles(e)) return;
  e.preventDefault();
  state.globalDragDepth = 0;
  els.globalDropOverlay.classList.remove("show");
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  if (!/\.(jsonl|txt)$/i.test(file.name)) {
    if (file.type.startsWith("image/")) {
      openImageDialog({ targetTextarea: els.fQuestion, initialFile: file });
      return;
    }
    showToast(edT("editor.dropUnsupported"), true);
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => showToast(edT("editor.fileReadError"), true);
  reader.onload = () => importJsonlText(String(reader.result ?? ""), "replace");
  reader.readAsText(file, "utf-8");
});

// Mode tabs (Visual ⇄ JSONL source) + accessible arrow-key tab navigation
els.tabVisual.addEventListener("click", () => switchEditorMode("visual", true));
els.tabJsonl.addEventListener("click", () => switchEditorMode("jsonl", true));
for (const tab of [els.tabVisual, els.tabJsonl]) {
  tab.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const target =
        e.key === "Home"
          ? "visual"
          : e.key === "End"
            ? "jsonl"
            : state.editorMode === "visual"
              ? "jsonl"
              : "visual";
      switchEditorMode(target, false);
      (target === "visual" ? els.tabVisual : els.tabJsonl).focus?.();
    }
  });
}

els.jsonlFoldFigs.addEventListener("change", () => {
  if (state.editorMode !== "jsonl") return;
  syncEntriesFromTextarea(els.jsonlFoldFigs.checked);
  syncTextareaFromEntries(true);
  renderItemStrip();
  renderPreviewAndValidation();
});

els.jsonlLocateBtn.addEventListener("click", () => {
  const lineIdx = state.jsonlLineUids.indexOf(state.selectedUid);
  if (lineIdx >= 0) jumpToJsonlLine(lineIdx);
});

els.jsonlTextarea.addEventListener("scroll", () => {
  els.jsonlGutter.scrollTop = els.jsonlTextarea.scrollTop;
});

function syncCursorPreviewFromJsonl() {
  const lineIdx = getCursorLineIndex(els.jsonlTextarea);
  const uid = state.jsonlLineUids[lineIdx] ?? null;
  if (uid !== null && uid !== state.selectedUid) {
    state.selectedUid = uid;
    renderItemStrip();
    renderPreviewAndValidation();
  }
  renderJsonlGutterAndErrors();
}

els.jsonlTextarea.addEventListener("click", syncCursorPreviewFromJsonl);
els.jsonlTextarea.addEventListener("keyup", syncCursorPreviewFromJsonl);
els.jsonlTextarea.addEventListener("input", () => {
  clearTimeout(state.jsonlSyncTimer);
  state.jsonlSyncTimer = window.setTimeout(() => {
    syncEntriesFromTextarea(false);
    renderItemStrip();
    renderJsonlGutterAndErrors();
    renderPreviewAndValidation();
    scheduleAutosave();
  }, 120);
});

// Boot
if (globalThis.QBANK_EDITOR_LOCALE && typeof document !== "undefined") {
  const editorRoot = document.querySelector?.(".shirone-tool-qeditor");
  if (editorRoot) applyEditorI18n(editorRoot, edT);
}
buildRichToolbars();
loadInitialDraft();
renderAll();
// Re-render preview once page finishes loading if KaTeX arrived late (e.g. deferred/cached).
if (!isKatexAvailable() && typeof window !== "undefined") {
  window.addEventListener("load", () => {
    renderPreviewAndValidation();
  });
}

})();
