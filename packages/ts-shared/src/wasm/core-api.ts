/**
 * Typed surface of the hexabatz-core WASM module, plus the process-wide
 * registry that holds the bound instance.
 *
 * This module is platform-free on purpose: it never touches `node:*`, the DOM
 * or the network, so it can be bundled for the browser as safely as it is
 * required from Nest. **Loading** the wasm-bindgen artifact is app-specific and
 * lives with its owner:
 *
 * - browser: `apps/web/lib/core-wasm`
 * - Nest: `apps/api/src/core-wasm`
 * - Web Vitest: `apps/web/lib/__tests__/load-core-wasm-node.ts`
 *
 * Each loader imports the artifact its own way and hands the module to
 * {@link bindHexabatzCoreWasm}; every consumer then reads the same instance
 * through {@link requireHexabatzCoreWasm}. Migrated document algos have no
 * TypeScript fallback — calling them before a loader ran throws.
 */

import type { DocumentFindMatch } from '../document-find';
import type { DiffDisplayLine, DiffLine, DiffSummary } from '../document-diff';
import type {
  DocumentChapter,
  DocumentNoteRecord,
  ParsedNoteLink,
  ResolvedNotesResult,
} from '../notes';
import type { DocumentOutline, OutlineLineTarget } from '../outline';
import type {
  DocumentPageLayout,
  PaginationBox,
  PaginationInput,
  PaginationLine,
  PaginationResult,
  ResolvedPageGeometry,
  ResolvedPageTypography,
} from '../page-layout';
import type { TypographyLocale } from '../typography';

/** Injected font advances for core measure (camelCase JSON). No fonts in WASM. */
export type FontAdvanceMetrics = {
  id: string;
  unitsPerEm: number;
  /** Glyph advances in font units, keyed by single-character strings. */
  advances: Record<string, number>;
  fallbackAdvance: number;
  /** JetBrains Mono advances for inline / fenced code measure (required at WASM boundary). */
  codeMetrics?: {
    id: string;
    unitsPerEm: number;
    advances: Record<string, number>;
    fallbackAdvance: number;
  };
};

/** Core measure result (boxes + lines for `paginateDocument`). */
export type MeasureMarkdownPageBoxesWasmResult = {
  boxes: PaginationBox[];
  /** Parallel to `boxes`; empty when the block is not line-split. */
  lines: PaginationLine[][];
  linesFor: (index: number) => readonly PaginationLine[];
  contentWidthPx: number;
  contentHeightPx: number;
  bodySizePx: number;
  typographyId: string;
};

export type WasmUtf16Range = { location: number; length: number };
export type WasmSegmentRange = { lower: number; upper: number };

/** wasm-bindgen class shape for `DocumentEditWindow`. */
export type WasmDocumentEditWindowHandle = {
  readonly fullContent: string;
  readonly mountedMarkdown: string;
  readonly centerIndex: number;
  readonly segmentCount: number;
  readonly mountedAbsoluteRange: WasmUtf16Range;
  readonly mountedSegmentRange: WasmSegmentRange;
  readonly canShiftBackward: boolean;
  readonly canShiftForward: boolean;
  absoluteOffset(fromLocal: number): number;
  localOffset(fromAbsolute: number): number | undefined;
  localLine(globalLine: number): number | undefined;
  splice(localMarkdown: string): void;
  replaceFullContent(nextFull: string, preferredAbsoluteOffset: number): void;
  shift(delta: number): boolean;
  focusAbsoluteOffset(absoluteOffset: number): void;
  focusGlobalLine(globalLine: number): void;
  free?: () => void;
};

export type WasmDocumentEditWindowCtor = {
  make: (
    fullContent: string,
    preferredAbsoluteOffset?: number | null,
  ) => WasmDocumentEditWindowHandle | undefined;
};

type WasmCoreRawApi = {
  shouldUseEditWindow: (contentUtf16Count: number) => boolean;
  canShiftEditWindow: (
    isFocused: boolean,
    millisecondsSinceLastEdit: number | null | undefined,
  ) => boolean;
  utf16Len: (text: string) => number;
  segmentCount: (markdown: string) => number;
  segmentRangesJson: (markdown: string) => string;
  parseDocumentOutlineJson: (markdown: string) => string;
  resolveOutlineLineTargetJson: (markdown: string, line: number) => string;
  resolveDocumentTypographyId: (raw?: string | null) => string;
  resolveTypographyLocale: (language?: string | null) => string;
  applyDocumentTypography: (text: string, locale?: string | null) => string;
  stripTypographyToWire: (text: string) => string;
  /** Plain preview; `keepNewlines` defaults to false (collapse whitespace). */
  toPlainPreview: (markdown: string, keepNewlines?: boolean | null) => string;
  normalizeCanonicalMarkdown: (markdown: string) => string;
  escapeChapterMarkerTitle: (title: string) => string;
  chapterMarker: (title: string) => string;
  insertNoteLink: (id: string, displayNumber: number) => string;
  linkMarkdown: (label: string, url: string) => string;
  /** Pandoc pack emitters (canonical wire). */
  emitStrikethrough: (text: string) => string;
  emitSubscript: (text: string) => string;
  emitSuperscript: (text: string) => string;
  emitSmallcaps: (text: string) => string;
  emitUnderlineSpan: (text: string) => string;
  emitMathInline: (latex: string) => string;
  emitMathBlock: (latex: string) => string;
  emitCitation: (key: string, locator?: string | null) => string;
  /** Prefix matchers — empty string when no match; else JSON. */
  matchStrikethroughPrefixJson: (src: string) => string;
  matchSubscriptPrefixJson: (src: string) => string;
  matchSuperscriptPrefixJson: (src: string) => string;
  matchSmallcapsPrefixJson: (src: string) => string;
  matchUnderlineSpanPrefixJson: (src: string) => string;
  matchMathInlinePrefixJson: (src: string) => string;
  matchMathBlockPrefixJson: (src: string) => string;
  matchCitationPrefixJson: (src: string) => string;
  /** UTF-16 code-unit index of next opener for `kind`, or -1. */
  pandocInlineStart: (src: string, kind: string) => number;
  /** True when the line starts with `—` or `---` (not `----`). */
  isDialogueLine: (line: string) => boolean;
  /** Rewrite leading `---` at column 0 to `—`. */
  canonicalizeDialoguePrefix: (text: string) => string;
  /** Drop leading `—` / `---` after trim for plain-text extraction. */
  stripDialoguePrefix: (text: string) => string;
  /** Split mid-line dialogue turns (`End. — Dial1 — Dial2`). */
  splitDialogueTurns: (line: string) => string[];
  /** Same as `splitDialogueTurns` as a JSON string array. */
  splitDialogueTurnsJson: (line: string) => string;
  /** Inline spans JSON (`TextSpan[]`: text, bold?, italic?, code?, noteId?). */
  parseInlineSpansJson: (markdown: string) => string;
  /** Classify a markdown line (heading/list/quote/dialogue/…) as JSON. */
  classifyMarkdownLineJson: (line: string) => string;
  stripHeadingPrefix: (line: string) => string;
  stripListBulletPrefix: (line: string) => string;
  stripListOrderedPrefix: (line: string) => string;
  stripBlockquotePrefix: (line: string) => string;
  isChapterMarkerLine: (line: string) => boolean;
  chapterTitleFromLine: (line: string) => string | undefined;
  rewriteChapterMarkerTitle: (line: string, title: string) => string;
  rewriteChapterMarkerTitleAtLine: (
    markdown: string,
    lineIndex1Based: number,
    title: string,
  ) => string;
  canMoveChapterMarker: (markdown: string, line: number, direction: string) => boolean;
  moveChapterMarkerLine: (markdown: string, line: number, direction: string) => string;
  moveChapterMarkerLineBySteps: (markdown: string, line: number, steps: number) => string;
  parseNoteLinksJson: (markdown: string) => string;
  parseDocumentChaptersJson: (markdown: string) => string;
  findVisibleTextJson: (markdown: string, query: string, caseSensitive: boolean) => string;
  findVisibleTextInRangeJson: (
    markdown: string,
    query: string,
    caseSensitive: boolean,
    rangeLocation: number,
    rangeLength: number,
  ) => string;
  replaceVisibleMatch: (
    markdown: string,
    matchIndex: number,
    query: string,
    replacement: string,
    caseSensitive: boolean,
  ) => string;
  replaceAllVisibleMatches: (
    markdown: string,
    query: string,
    replacement: string,
    caseSensitive: boolean,
  ) => string;
  resolveDocumentNotesJson: (markdown: string, recordsJson: string) => string;
  renumberNoteLinksJson: (markdown: string, recordsJson: string) => string;
  normalizeNoteLinkLabels: (markdown: string) => string;
  resolveDocumentPageLayoutJson: (rawJson: string) => string;
  resolvePageGeometryJson: (layoutJson: string) => string;
  resolvePageTypographyJson: (layoutJson: string) => string;
  resolvePagePreviewScale: (layoutJson: string, availableWidthPx?: number | null) => number;
  parseDocumentType: (wire: string) => string | undefined;
  canDocumentHaveChapters: (documentType: string) => boolean;
  canDocumentHaveNotes: (documentType: string) => boolean;
  canDocumentHaveCodex: (documentType: string) => boolean;
  canDocumentHaveHeadings: (documentType: string) => boolean;
  canDocumentHaveLinks: (documentType: string) => boolean;
  canDocumentHaveBlockquotes: (documentType: string) => boolean;
  canDocumentHavePagesView: (documentType: string) => boolean;
  editWindowMountedMarkdown: (
    fullContent: string,
    preferredAbsoluteOffset: number,
  ) => string | undefined;
  paginateDocumentJson: (inputJson: string) => string;
  measureMarkdownPageBoxesJson: (
    markdown: string,
    layoutJson: string,
    metricsJson: string,
  ) => string;
  /** Default context lines around change hunks (`DEFAULT_DIFF_CONTEXT`). */
  defaultDiffContext: () => number;
  /** Line diff (LCS) as JSON `DiffLine[]`. */
  diffLinesJson: (before: string, after: string) => string;
  /** Summarize a `DiffLine[]` JSON payload → `{ additions, deletions }`. */
  summarizeDiffJson: (linesJson: string) => string;
  /**
   * Collapse long equal runs in a `DiffLine[]` JSON payload.
   * `context` defaults to `defaultDiffContext()` when omitted/`undefined`.
   */
  collapseUnchangedLinesJson: (linesJson: string, context?: number | null) => string;
  DocumentEditWindow: WasmDocumentEditWindowCtor;
  // Codex: document order, unified views, search ids, diff text
  documentOrderIdsJson: (keysJson: string) => string;
  codexViewsJson: (keysJson: string) => string;
  filterCardsJson: (cardsJson: string, query: string) => string;
  codexFileToDiffTextJson: (codexJson: string) => string;
};

/** Bound hexabatz-core surface (raw exports + typed JSON helpers). */
export type WasmCoreApi = WasmCoreRawApi & {
  parseDocumentOutline: (markdown: string) => DocumentOutline;
  resolveOutlineLineTarget: (markdown: string, line: number) => OutlineLineTarget | null;
  resolveDocumentNotes: (markdown: string, records: DocumentNoteRecord[]) => ResolvedNotesResult;
  renumberNoteLinks: (markdown: string, records: DocumentNoteRecord[]) => string;
  paginateDocument: (input: PaginationInput) => PaginationResult;
  /**
   * Measure markdown → boxes/lines with injected font metrics.
   * No TypeScript fallback — requires a loaded WASM module.
   */
  measureMarkdownPageBoxes: (
    markdown: string,
    layout: DocumentPageLayout | object,
    metrics: FontAdvanceMetrics | object,
  ) => MeasureMarkdownPageBoxesWasmResult;
  /** Core wire sanitize / clamp for a page-layout payload. */
  resolveDocumentPageLayout: (raw: unknown) => DocumentPageLayout;
  /** Core page-layout geometry (replaces former TS duplicate). */
  resolvePageGeometry: (layout: DocumentPageLayout) => ResolvedPageGeometry;
  /** Core page typography (body pt + heading scales). */
  resolvePageTypography: (layout: DocumentPageLayout) => ResolvedPageTypography;
  /** Core preview scale for reader canvas. */
  resolvePagePreviewScaleForLayout: (
    layout: DocumentPageLayout,
    availableWidthPx?: number,
  ) => number;
  /** Core language → typography locale. */
  resolveTypographyLocaleId: (language?: string | null) => TypographyLocale;
  /** Parse `[N](note:id)` links (core SoT). */
  parseNoteLinks: (markdown: string) => ParsedNoteLink[];
  /** Parse chapter section markers (core SoT). */
  parseDocumentChapters: (markdown: string) => DocumentChapter[];
  /** Find visible-text matches in markdown (core SoT). */
  findVisibleText: (
    markdown: string,
    query: string,
    caseSensitive?: boolean,
  ) => DocumentFindMatch[];
  /** Find in a UTF-16 subrange; match locations are absolute in `markdown`. */
  findVisibleTextInRange: (
    markdown: string,
    query: string,
    caseSensitive: boolean | undefined,
    rangeLocation: number,
    rangeLength: number,
  ) => DocumentFindMatch[];
  replaceVisibleMatchAt: (
    markdown: string,
    matchIndex: number,
    query: string,
    replacement: string,
    caseSensitive?: boolean,
  ) => string;
  replaceAllVisibleMatches: (
    markdown: string,
    query: string,
    replacement: string,
    caseSensitive?: boolean,
  ) => string;
  /** Line diff (LCS) for history preview (core SoT). */
  diffLines: (before: string, after: string) => DiffLine[];
  summarizeDiff: (lines: DiffLine[]) => DiffSummary;
  collapseUnchangedLines: (lines: DiffLine[], context?: number) => DiffDisplayLine[];
};

type WasmModule = WasmCoreRawApi & {
  default?: (input?: unknown) => Promise<unknown>;
};

let loadedApi: WasmCoreApi | null = null;

function paginateDocumentBound(mod: WasmCoreRawApi, input: PaginationInput): PaginationResult {
  const lines = input.linesFor
    ? input.boxes.map((_, index) => [...(input.linesFor!(index) ?? [])])
    : undefined;

  const payload = {
    boxes: input.boxes.map((b) => ({
      pos: b.pos,
      heightPx: b.heightPx,
      spacingBeforePx: b.spacingBeforePx,
      splittable: b.splittable,
      keepWithNext: b.keepWithNext,
      occupyFullPage: b.occupyFullPage ?? false,
      kind: b.kind,
    })),
    contentHeightPx: input.contentHeightPx,
    lines,
    minLinesBefore: input.minLinesBefore,
    minLinesAfter: input.minLinesAfter,
  };

  return JSON.parse(mod.paginateDocumentJson(JSON.stringify(payload))) as PaginationResult;
}

type MeasureJsonPayload = {
  boxes: PaginationBox[];
  lines: PaginationLine[][];
  contentWidthPx: number;
  contentHeightPx: number;
  bodySizePx: number;
  typographyId: string;
};

function measureMarkdownPageBoxesBound(
  mod: WasmCoreRawApi,
  markdown: string,
  layout: DocumentPageLayout | object,
  metrics: FontAdvanceMetrics | object,
): MeasureMarkdownPageBoxesWasmResult {
  const raw = JSON.parse(
    mod.measureMarkdownPageBoxesJson(markdown, JSON.stringify(layout), JSON.stringify(metrics)),
  ) as MeasureJsonPayload;
  const lines = Array.isArray(raw.lines) ? raw.lines : [];
  return {
    boxes: raw.boxes ?? [],
    lines,
    linesFor: (index: number) => lines[index] ?? [],
    contentWidthPx: raw.contentWidthPx,
    contentHeightPx: raw.contentHeightPx,
    bodySizePx: raw.bodySizePx,
    typographyId: raw.typographyId,
  };
}

function asTypographyLocale(value: string): TypographyLocale {
  return value === 'fr' ? 'fr' : 'en';
}

function asCoreApi(mod: WasmModule): WasmCoreApi | null {
  if (
    typeof mod.shouldUseEditWindow !== 'function' ||
    typeof mod.DocumentEditWindow?.make !== 'function' ||
    typeof mod.paginateDocumentJson !== 'function' ||
    typeof mod.measureMarkdownPageBoxesJson !== 'function' ||
    typeof mod.parseDocumentOutlineJson !== 'function' ||
    typeof mod.resolveOutlineLineTargetJson !== 'function' ||
    typeof mod.resolveDocumentPageLayoutJson !== 'function' ||
    typeof mod.resolvePageGeometryJson !== 'function' ||
    typeof mod.resolvePageTypographyJson !== 'function' ||
    typeof mod.canDocumentHaveChapters !== 'function' ||
    typeof mod.canDocumentHavePagesView !== 'function' ||
    typeof mod.diffLinesJson !== 'function' ||
    typeof mod.summarizeDiffJson !== 'function' ||
    typeof mod.collapseUnchangedLinesJson !== 'function' ||
    typeof mod.defaultDiffContext !== 'function' ||
    typeof mod.isDialogueLine !== 'function' ||
    typeof mod.canonicalizeDialoguePrefix !== 'function' ||
    typeof mod.stripDialoguePrefix !== 'function' ||
    typeof mod.splitDialogueTurns !== 'function' ||
    typeof mod.splitDialogueTurnsJson !== 'function' ||
    typeof mod.parseInlineSpansJson !== 'function' ||
    typeof mod.classifyMarkdownLineJson !== 'function' ||
    typeof mod.stripHeadingPrefix !== 'function' ||
    typeof mod.stripListBulletPrefix !== 'function' ||
    typeof mod.stripListOrderedPrefix !== 'function' ||
    typeof mod.stripBlockquotePrefix !== 'function' ||
    typeof mod.toPlainPreview !== 'function' ||
    typeof mod.emitStrikethrough !== 'function' ||
    typeof mod.emitSubscript !== 'function' ||
    typeof mod.emitSuperscript !== 'function' ||
    typeof mod.emitSmallcaps !== 'function' ||
    typeof mod.emitUnderlineSpan !== 'function' ||
    typeof mod.emitMathInline !== 'function' ||
    typeof mod.emitMathBlock !== 'function' ||
    typeof mod.emitCitation !== 'function' ||
    typeof mod.matchStrikethroughPrefixJson !== 'function' ||
    typeof mod.matchSubscriptPrefixJson !== 'function' ||
    typeof mod.matchSuperscriptPrefixJson !== 'function' ||
    typeof mod.matchSmallcapsPrefixJson !== 'function' ||
    typeof mod.matchUnderlineSpanPrefixJson !== 'function' ||
    typeof mod.matchMathInlinePrefixJson !== 'function' ||
    typeof mod.matchMathBlockPrefixJson !== 'function' ||
    typeof mod.matchCitationPrefixJson !== 'function' ||
    typeof mod.pandocInlineStart !== 'function' ||
    typeof mod.documentOrderIdsJson !== 'function' ||
    typeof mod.codexViewsJson !== 'function' ||
    typeof mod.filterCardsJson !== 'function' ||
    typeof mod.codexFileToDiffTextJson !== 'function'
  ) {
    return null;
  }
  return {
    shouldUseEditWindow: mod.shouldUseEditWindow,
    canShiftEditWindow: (isFocused, millisecondsSinceLastEdit) =>
      mod.canShiftEditWindow(
        isFocused,
        millisecondsSinceLastEdit === null || millisecondsSinceLastEdit === undefined
          ? undefined
          : millisecondsSinceLastEdit,
      ),
    utf16Len: mod.utf16Len,
    segmentCount: mod.segmentCount,
    segmentRangesJson: mod.segmentRangesJson,
    parseDocumentOutlineJson: mod.parseDocumentOutlineJson,
    resolveOutlineLineTargetJson: mod.resolveOutlineLineTargetJson,
    resolveDocumentTypographyId: mod.resolveDocumentTypographyId,
    resolveTypographyLocale: mod.resolveTypographyLocale,
    applyDocumentTypography: mod.applyDocumentTypography,
    stripTypographyToWire: mod.stripTypographyToWire,
    toPlainPreview: (markdown, keepNewlines) =>
      mod.toPlainPreview(
        markdown,
        keepNewlines === null || keepNewlines === undefined ? undefined : keepNewlines,
      ),
    normalizeCanonicalMarkdown: mod.normalizeCanonicalMarkdown,
    escapeChapterMarkerTitle: mod.escapeChapterMarkerTitle,
    chapterMarker: mod.chapterMarker,
    insertNoteLink: mod.insertNoteLink,
    linkMarkdown: mod.linkMarkdown,
    emitStrikethrough: mod.emitStrikethrough,
    emitSubscript: mod.emitSubscript,
    emitSuperscript: mod.emitSuperscript,
    emitSmallcaps: mod.emitSmallcaps,
    emitUnderlineSpan: mod.emitUnderlineSpan,
    emitMathInline: mod.emitMathInline,
    emitMathBlock: mod.emitMathBlock,
    emitCitation: mod.emitCitation,
    matchStrikethroughPrefixJson: mod.matchStrikethroughPrefixJson,
    matchSubscriptPrefixJson: mod.matchSubscriptPrefixJson,
    matchSuperscriptPrefixJson: mod.matchSuperscriptPrefixJson,
    matchSmallcapsPrefixJson: mod.matchSmallcapsPrefixJson,
    matchUnderlineSpanPrefixJson: mod.matchUnderlineSpanPrefixJson,
    matchMathInlinePrefixJson: mod.matchMathInlinePrefixJson,
    matchMathBlockPrefixJson: mod.matchMathBlockPrefixJson,
    matchCitationPrefixJson: mod.matchCitationPrefixJson,
    pandocInlineStart: mod.pandocInlineStart,
    isDialogueLine: mod.isDialogueLine,
    canonicalizeDialoguePrefix: mod.canonicalizeDialoguePrefix,
    stripDialoguePrefix: mod.stripDialoguePrefix,
    splitDialogueTurns: (line) => {
      const raw = mod.splitDialogueTurns(line);
      if (Array.isArray(raw)) {
        return raw.map(String);
      }
      return JSON.parse(mod.splitDialogueTurnsJson(line)) as string[];
    },
    splitDialogueTurnsJson: mod.splitDialogueTurnsJson,
    parseInlineSpansJson: mod.parseInlineSpansJson,
    classifyMarkdownLineJson: mod.classifyMarkdownLineJson,
    stripHeadingPrefix: mod.stripHeadingPrefix,
    stripListBulletPrefix: mod.stripListBulletPrefix,
    stripListOrderedPrefix: mod.stripListOrderedPrefix,
    stripBlockquotePrefix: mod.stripBlockquotePrefix,
    isChapterMarkerLine: mod.isChapterMarkerLine,
    chapterTitleFromLine: mod.chapterTitleFromLine,
    rewriteChapterMarkerTitle: mod.rewriteChapterMarkerTitle,
    rewriteChapterMarkerTitleAtLine: mod.rewriteChapterMarkerTitleAtLine,
    canMoveChapterMarker: mod.canMoveChapterMarker,
    moveChapterMarkerLine: mod.moveChapterMarkerLine,
    moveChapterMarkerLineBySteps: mod.moveChapterMarkerLineBySteps,
    parseNoteLinksJson: mod.parseNoteLinksJson,
    parseDocumentChaptersJson: mod.parseDocumentChaptersJson,
    findVisibleTextJson: mod.findVisibleTextJson,
    findVisibleTextInRangeJson: mod.findVisibleTextInRangeJson,
    replaceVisibleMatch: mod.replaceVisibleMatch,
    resolveDocumentNotesJson: mod.resolveDocumentNotesJson,
    renumberNoteLinksJson: mod.renumberNoteLinksJson,
    normalizeNoteLinkLabels: mod.normalizeNoteLinkLabels,
    resolveDocumentPageLayoutJson: mod.resolveDocumentPageLayoutJson,
    resolvePageGeometryJson: mod.resolvePageGeometryJson,
    resolvePageTypographyJson: mod.resolvePageTypographyJson,
    resolvePagePreviewScale: mod.resolvePagePreviewScale,
    parseDocumentType: mod.parseDocumentType,
    canDocumentHaveChapters: mod.canDocumentHaveChapters,
    canDocumentHaveNotes: mod.canDocumentHaveNotes,
    canDocumentHaveCodex: mod.canDocumentHaveCodex,
    canDocumentHaveHeadings: mod.canDocumentHaveHeadings,
    canDocumentHaveLinks: mod.canDocumentHaveLinks,
    canDocumentHaveBlockquotes: mod.canDocumentHaveBlockquotes,
    canDocumentHavePagesView: mod.canDocumentHavePagesView,
    editWindowMountedMarkdown: mod.editWindowMountedMarkdown,
    paginateDocumentJson: mod.paginateDocumentJson,
    measureMarkdownPageBoxesJson: mod.measureMarkdownPageBoxesJson,
    defaultDiffContext: mod.defaultDiffContext,
    diffLinesJson: mod.diffLinesJson,
    summarizeDiffJson: mod.summarizeDiffJson,
    collapseUnchangedLinesJson: mod.collapseUnchangedLinesJson,
    DocumentEditWindow: mod.DocumentEditWindow,
    documentOrderIdsJson: mod.documentOrderIdsJson,
    codexViewsJson: mod.codexViewsJson,
    filterCardsJson: mod.filterCardsJson,
    codexFileToDiffTextJson: mod.codexFileToDiffTextJson,
    parseDocumentOutline: (markdown) =>
      JSON.parse(mod.parseDocumentOutlineJson(markdown)) as DocumentOutline,
    resolveOutlineLineTarget: (markdown, line) =>
      JSON.parse(mod.resolveOutlineLineTargetJson(markdown, line)) as OutlineLineTarget | null,
    resolveDocumentNotes: (markdown, records) =>
      JSON.parse(
        mod.resolveDocumentNotesJson(markdown, JSON.stringify(records)),
      ) as ResolvedNotesResult,
    renumberNoteLinks: (markdown, records) =>
      mod.renumberNoteLinksJson(markdown, JSON.stringify(records)),
    paginateDocument: (input) => paginateDocumentBound(mod, input),
    measureMarkdownPageBoxes: (markdown, layout, metrics) =>
      measureMarkdownPageBoxesBound(mod, markdown, layout, metrics),
    resolveDocumentPageLayout: (raw) =>
      JSON.parse(
        mod.resolveDocumentPageLayoutJson(JSON.stringify(raw ?? null)),
      ) as DocumentPageLayout,
    resolvePageGeometry: (layout) =>
      JSON.parse(mod.resolvePageGeometryJson(JSON.stringify(layout))) as ResolvedPageGeometry,
    resolvePageTypography: (layout) =>
      JSON.parse(mod.resolvePageTypographyJson(JSON.stringify(layout))) as ResolvedPageTypography,
    resolvePagePreviewScaleForLayout: (layout, availableWidthPx) =>
      mod.resolvePagePreviewScale(
        JSON.stringify(layout),
        availableWidthPx === undefined ? undefined : availableWidthPx,
      ),
    resolveTypographyLocaleId: (language) =>
      asTypographyLocale(mod.resolveTypographyLocale(language)),
    parseNoteLinks: (markdown) => {
      if (typeof mod.parseNoteLinksJson !== 'function') {
        throw new Error(
          'parseNoteLinksJson missing from hexabatz-core WASM — run bash scripts/build-wasm.sh',
        );
      }
      return JSON.parse(mod.parseNoteLinksJson(markdown)) as ParsedNoteLink[];
    },
    parseDocumentChapters: (markdown) => {
      if (typeof mod.parseDocumentChaptersJson !== 'function') {
        throw new Error(
          'parseDocumentChaptersJson missing from hexabatz-core WASM — run bash scripts/build-wasm.sh',
        );
      }
      return JSON.parse(mod.parseDocumentChaptersJson(markdown)) as DocumentChapter[];
    },
    findVisibleText: (markdown, query, caseSensitive = false) => {
      if (typeof mod.findVisibleTextJson !== 'function') {
        throw new Error(
          'findVisibleTextJson missing from hexabatz-core WASM — run bash scripts/build-wasm.sh',
        );
      }
      return JSON.parse(
        mod.findVisibleTextJson(markdown, query, caseSensitive),
      ) as DocumentFindMatch[];
    },
    findVisibleTextInRange: (
      markdown,
      query,
      caseSensitive = false,
      rangeLocation,
      rangeLength,
    ) => {
      if (typeof mod.findVisibleTextInRangeJson !== 'function') {
        throw new Error(
          'findVisibleTextInRangeJson missing from hexabatz-core WASM — run bash scripts/build-wasm.sh',
        );
      }
      return JSON.parse(
        mod.findVisibleTextInRangeJson(markdown, query, caseSensitive, rangeLocation, rangeLength),
      ) as DocumentFindMatch[];
    },
    replaceVisibleMatchAt: (markdown, matchIndex, query, replacement, caseSensitive = false) => {
      if (typeof mod.replaceVisibleMatch !== 'function') {
        throw new Error(
          'replaceVisibleMatch missing from hexabatz-core WASM — run bash scripts/build-wasm.sh',
        );
      }
      return mod.replaceVisibleMatch(markdown, matchIndex, query, replacement, caseSensitive);
    },
    replaceAllVisibleMatches: (markdown, query, replacement, caseSensitive = false) => {
      if (typeof mod.replaceAllVisibleMatches !== 'function') {
        throw new Error(
          'replaceAllVisibleMatches missing from hexabatz-core WASM — run bash scripts/build-wasm.sh',
        );
      }
      return mod.replaceAllVisibleMatches(markdown, query, replacement, caseSensitive);
    },
    diffLines: (before, after) => {
      if (typeof mod.diffLinesJson !== 'function') {
        throw new Error(
          'diffLinesJson missing from hexabatz-core WASM — run bash scripts/build-wasm.sh',
        );
      }
      return JSON.parse(mod.diffLinesJson(before, after)) as DiffLine[];
    },
    summarizeDiff: (lines) => {
      if (typeof mod.summarizeDiffJson !== 'function') {
        throw new Error(
          'summarizeDiffJson missing from hexabatz-core WASM — run bash scripts/build-wasm.sh',
        );
      }
      return JSON.parse(mod.summarizeDiffJson(JSON.stringify(lines))) as DiffSummary;
    },
    collapseUnchangedLines: (lines, context) => {
      if (typeof mod.collapseUnchangedLinesJson !== 'function') {
        throw new Error(
          'collapseUnchangedLinesJson missing from hexabatz-core WASM — run bash scripts/build-wasm.sh',
        );
      }
      return JSON.parse(
        mod.collapseUnchangedLinesJson(
          JSON.stringify(lines),
          context === undefined ? undefined : context,
        ),
      ) as DiffDisplayLine[];
    },
  };
}

/** Currently bound Rust API, or `null` when no loader ran yet. */
export function getHexabatzCoreWasm(): WasmCoreApi | null {
  return loadedApi;
}

export function isHexabatzCoreWasmReady(): boolean {
  return loadedApi !== null;
}

/**
 * Require the core WASM API. Throws if not loaded — no TS fallback.
 */
export function requireHexabatzCoreWasm(): WasmCoreApi {
  if (!loadedApi) {
    throw new Error(
      'hexabatz-core WASM is not loaded. Run the platform loader first (apps/web/lib/core-wasm on the client, apps/api/src/core-wasm in Nest, apps/web/lib/__tests__/load-core-wasm-node in Vitest).',
    );
  }
  return loadedApi;
}

/**
 * Bind an already-imported wasm-bindgen module and publish it to every
 * `requireHexabatzCoreWasm()` caller in the process.
 *
 * `initInput` is forwarded to the wasm-bindgen init function: Node loaders pass
 * the `.wasm` bytes they read from disk, the browser loader omits it so the glue
 * fetches the binary next to its own URL.
 */
export async function bindHexabatzCoreWasm(
  mod: object,
  initInput?: unknown,
): Promise<WasmCoreApi | null> {
  // Node native ESM may nest wasm-bindgen exports under `.default`.
  const root = mod as Record<string, unknown>;
  const nested = root.default;
  const wasmMod = (
    nested &&
    typeof nested === 'object' &&
    typeof (nested as WasmModule).shouldUseEditWindow === 'function'
      ? nested
      : mod
  ) as WasmModule;

  if (typeof wasmMod.default === 'function') {
    await wasmMod.default(initInput === undefined ? undefined : { module_or_path: initInput });
  }
  const api = asCoreApi(wasmMod);
  if (!api) return null;
  loadedApi = api;
  return api;
}

/** Test helper — clear the bound instance. */
export function resetHexabatzCoreWasmForTests(): void {
  loadedApi = null;
}
