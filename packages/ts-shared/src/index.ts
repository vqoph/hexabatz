/**
 * TypeScript contract + WASM binding surface for Hexabatz (web + Nest).
 * Document algorithms live in `packages/core` (Rust) — call
 * `requireHexabatzCoreWasm()`, not TS duplicates.
 * Codex WASM covers document order, unified views, card search, and diff text;
 * tags, colors, Fabula rules, and combobox helpers are local TypeScript.
 */

export { PRODUCT_NAME, PRODUCT_SLUG } from './brand';

export type {
  OutlineNodeType,
  OutlineHeading,
  DocumentOutline,
  OutlineLineTarget,
} from './outline';

export {
  bindHexabatzCoreWasm,
  isHexabatzCoreWasmReady,
  getHexabatzCoreWasm,
  requireHexabatzCoreWasm,
  resetHexabatzCoreWasmForTests,
} from './wasm/core-api';

export type {
  WasmCoreApi,
  WasmDocumentEditWindowHandle,
  WasmDocumentEditWindowCtor,
  WasmUtf16Range,
  FontAdvanceMetrics,
  MeasureMarkdownPageBoxesWasmResult,
} from './wasm/core-api';

export type {
  DocumentNoteRecord,
  DocumentNotesFile,
  NoteScope,
  ResolvedDocumentNote,
  ResolvedNotesGroup,
  ResolvedNotesResult,
  DocumentChapter,
  ParsedNoteLink,
  NoteLinkMatch,
} from './notes';

export { scopeKey, findResolvedNote, findNoteLinks } from './notes';

export { DIALOGUE_MARK, DIALOGUE_MARKDOWN_PREFIX } from './dialogue';

export type { CslName, CslDate, CslItem, DocumentBibliography } from './bibliography';
export { EMPTY_BIBLIOGRAPHY, isCslItem, normalizeBibliography } from './bibliography';

export type { DocumentTypographyId, TypographyLocale } from './typography';

export { attachCodeFontMetrics } from './document-font-metrics';
export type { CodeFontAdvanceMetrics, FontAdvanceMetricsPayload } from './document-font-metrics';
export {
  DOCUMENT_TYPOGRAPHY_IDS,
  DEFAULT_DOCUMENT_TYPOGRAPHY,
  isDocumentTypographyId,
  resolveDocumentTypographyId,
} from './typography';

export type {
  DocumentPageFormatPreset,
  DocumentPageLayout,
  ResolvedPageGeometry,
  ResolvedPageTypography,
  PaginationBox,
  PaginationLine,
  PaginationBreak,
  PaginationResult,
  PaginationInput,
} from './page-layout';

export type { DocumentEditorAddons } from './editor-addons';
export { DEFAULT_DOCUMENT_EDITOR_ADDONS, normalizeDocumentEditorAddons } from './editor-addons';

export {
  DOCUMENT_PAGE_FORMAT_PRESETS,
  DEFAULT_DOCUMENT_PAGE_LAYOUT,
  PAGE_LAYOUT_MIN_MM,
  PAGE_LAYOUT_MAX_MM,
  PAGE_MARGIN_MIN_MM,
  PAGE_MARGIN_MAX_MM,
  PAGE_BODY_SIZE_PT_MIN,
  PAGE_BODY_SIZE_PT_MAX,
  CSS_PX_PER_MM,
  CSS_PX_PER_PT,
  PAGE_PREVIEW_TARGET_BODY_PX,
  PAGE_PREVIEW_MAX_BODY_PX,
  PAGE_PREVIEW_FIT_RATIO,
} from './page-layout';

export type {
  UserRole,
  FixtureUser,
  FixtureDocument,
  FixtureMember,
  LoadFixturesPayload,
  LoadFixturesResult,
} from './fixtures';

export type { DocumentFindMatch } from './document-find';
export { MAX_FIND_MATCHES, MIN_FIND_QUERY_LENGTH, parseSegmentRanges } from './document-find';

export type { PandocCitationMatch, PandocDelimitedMatch } from './pandoc-api';
export {
  emitCitation,
  emitMathBlock,
  emitMathInline,
  emitSmallcaps,
  emitStrikethrough,
  emitSubscript,
  emitSuperscript,
  emitUnderlineSpan,
  matchCitationPrefix,
  matchMathBlockPrefix,
  matchMathInlinePrefix,
  matchSmallcapsPrefix,
  matchStrikethroughPrefix,
  matchSubscriptPrefix,
  matchSuperscriptPrefix,
  matchUnderlineSpanPrefix,
  pandocInlineStart,
} from './pandoc-api';

export type {
  DiffLineKind,
  DiffLine,
  DiffCollapseLine,
  DiffDisplayLine,
  DiffSummary,
} from './document-diff';
export {
  DEFAULT_DIFF_CONTEXT,
  diffLines,
  summarizeDiff,
  collapseUnchangedLines,
} from './document-diff';

export type { DocumentType, DocumentMeta } from './document-type';
export {
  canDocumentHaveChapters,
  canDocumentHaveNotes,
  canDocumentHaveCodex,
  canDocumentHaveHeadings,
  canDocumentHaveLinks,
  canDocumentHaveBlockquotes,
  canDocumentHavePagesView,
} from './document-type';

export type {
  CodexLayer,
  CodexCard,
  CodexCardColor,
  CodexCardColorScheme,
  CodexCardColorStyle,
  CodexCardPosition,
  CodexRelation,
  CodexFile,
  CodexViews,
} from './codex';
export {
  CODEX_CARD_COLOR_YELLOW,
  CODEX_CARD_COLOR_TOKENS,
  EMPTY_CODEX_FILE,
  cardMatchesQuery,
  codexCardColorAfterLayerChange,
  codexCardColorPalette,
  codexFileToDiffText,
  codexIdRankTable,
  codexViews,
  dedupeCodexTags,
  documentOrderIds,
  fabulaNarrationViewCards,
  fabulaViewIds,
  filterCodexCardIds,
  hydrateCodexByIds,
  isCodexCardColor,
  isCodexCardColorForLayer,
  isCodexCardEmpty,
  mergeFabulaOrderIntoCardPatch,
  nextFabulaOrder,
  normalizeCodexCard,
  normalizeCodexFileTags,
  normalizeTagLabel,
  partitionFabulaNarrationMembers,
  partitionSjuzhetMembers,
  reorderFabulaNarrationSequence,
  resolveCodexCardColor,
  sjuzhetViewCards,
  sjuzhetViewIds,
  tagKey,
  toCodexOrderKey,
  toCodexSearchDoc,
  collectDocumentTags,
} from './codex';
export type {
  CodexOrderKey,
  CodexSearchDoc,
  FabulaNarrationPartition,
  FabulaNarrationSortable,
  SjuzhetPartition,
  SjuzhetSortable,
} from './codex';

export type {
  CodexKeyword,
  CodexKeywordExtractor,
  SuggestCodexTagsInput,
  SuggestedCodexTag,
} from './suggest-codex-tags';
export {
  suggestCodexTags,
  filterSuggestedTags,
  orderSuggestedCodexTags,
  canCreateCodexTagLabel,
  isContentToken,
  isValidKeywordTerm,
} from './suggest-codex-tags';

export type { DocumentPackageDocumentV1, DocumentPackageV1 } from './document-package';
export {
  DOCUMENT_PACKAGE_FORMAT,
  LEGACY_DOCUMENT_PACKAGE_FORMAT,
  DOCUMENT_PACKAGE_VERSION,
  DOCUMENT_PACKAGE_EXTENSION,
  LEGACY_DOCUMENT_PACKAGE_EXTENSION,
  DocumentPackageError,
  buildDocumentPackage,
  serializeDocumentPackage,
  parseDocumentPackage,
  documentPackageFileStem,
} from './document-package';
