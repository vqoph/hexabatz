/**
 * Destination page layout wire types + Nest DTO clamp constants.
 * Sanitize / geometry / body-size / preview-scale live in hexabatz-core —
 * call `requireHexabatzCoreWasm().resolveDocumentPageLayout` (etc.).
 * iOS keeps the same wire shape and calls the matching UniFFI entry points.
 */

export const DOCUMENT_PAGE_FORMAT_PRESETS = ['pocket', 'a4', 'custom'] as const;

export type DocumentPageFormatPreset = (typeof DOCUMENT_PAGE_FORMAT_PRESETS)[number];

export type DocumentPageLayout = {
  preset: DocumentPageFormatPreset;
  widthMm?: number;
  heightMm?: number;
  marginTopMm?: number;
  marginBottomMm?: number;
  marginLeftMm?: number;
  marginRightMm?: number;
  /**
   * Body text size in points for destination layout / pagination.
   * Independent of page trim size; when omitted, preset defaults apply
   * (pocket 9pt, A4 11pt, custom interpolated).
   */
  bodySizePt?: number;
};

export type ResolvedPageGeometry = {
  widthMm: number;
  heightMm: number;
  marginTopMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  marginRightMm: number;
  contentWidthMm: number;
  contentHeightMm: number;
};

export type ResolvedPageTypography = {
  bodySizePt: number;
  lineHeight: number;
  h1Scale: number;
  h2Scale: number;
  h3Scale: number;
};

export const PAGE_LAYOUT_MIN_MM = 80;
export const PAGE_LAYOUT_MAX_MM = 400;
export const PAGE_MARGIN_MIN_MM = 0;
export const PAGE_MARGIN_MAX_MM = 200;
export const PAGE_BODY_SIZE_PT_MIN = 6;
export const PAGE_BODY_SIZE_PT_MAX = 24;

export const DEFAULT_DOCUMENT_PAGE_LAYOUT: DocumentPageLayout = {
  preset: 'pocket',
};

/** CSS reference: 1mm at 96dpi (web preview chrome). */
export const CSS_PX_PER_MM = 96 / 25.4;

/** CSS reference: 1pt at 96dpi (web preview chrome). */
export const CSS_PX_PER_PT = 96 / 72;

export const PAGE_PREVIEW_TARGET_BODY_PX = 18;
export const PAGE_PREVIEW_MAX_BODY_PX = 22;
export const PAGE_PREVIEW_FIT_RATIO = 0.92;

export type PaginationBox = {
  pos: number;
  heightPx: number;
  spacingBeforePx: number;
  splittable: boolean;
  keepWithNext: boolean;
  occupyFullPage?: boolean;
  kind?: 'endnotes';
};

export type PaginationLine = {
  pos: number;
  topPx: number;
  bottomPx: number;
};

export type PaginationBreak = {
  pos: number;
  trailingSpacePx: number;
  kind?: 'endnotes';
  offsetInBoxPx?: number;
};

export type PaginationResult = {
  breaks: PaginationBreak[];
  pageCount: number;
};

export type PaginationInput = {
  boxes: readonly PaginationBox[];
  contentHeightPx: number;
  linesFor?: (index: number) => readonly PaginationLine[];
  minLinesBefore?: number;
  minLinesAfter?: number;
};
