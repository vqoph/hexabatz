import {
  CSS_PX_PER_MM,
  CSS_PX_PER_PT,
  requireHexabatzCoreWasm,
  type DocumentPageLayout,
  type ResolvedPageGeometry,
} from 'ts-shared';
import type { CSSProperties } from 'react';
import type { DocumentPagesLayout } from '@/lib/document-display/document-pages-layout';

/** Must match DOCUMENT_PAGE_GAP_PX at previewScale = 1. */
const PAGE_GAP_PX_AT_SCALE_1 = 24;

function mmToPreviewPxNumber(mm: number, scale: number): number {
  return Math.round(mm * CSS_PX_PER_MM * scale * 100) / 100;
}

function ptToPreviewPx(pt: number, scale: number): string {
  return `${Math.round(pt * CSS_PX_PER_PT * scale * 100) / 100}px`;
}

function geometryCssProperties(layout: DocumentPageLayout, previewScale?: number): CSSProperties {
  const core = requireHexabatzCoreWasm();
  const geometry = core.resolvePageGeometry(layout);
  const typography = core.resolvePageTypography(layout);
  const scale = previewScale ?? core.resolvePagePreviewScaleForLayout(layout);
  // Derive content size from the already-rounded page/margin px so
  // content + margins === page edge lengths (no independent mm rounding drift).
  const widthPx = mmToPreviewPxNumber(geometry.widthMm, scale);
  const heightPx = mmToPreviewPxNumber(geometry.heightMm, scale);
  const marginTopPx = mmToPreviewPxNumber(geometry.marginTopMm, scale);
  const marginBottomPx = mmToPreviewPxNumber(geometry.marginBottomMm, scale);
  const marginLeftPx = mmToPreviewPxNumber(geometry.marginLeftMm, scale);
  const marginRightPx = mmToPreviewPxNumber(geometry.marginRightMm, scale);
  const contentHeightPx = Math.round((heightPx - marginTopPx - marginBottomPx) * 100) / 100;
  const contentWidthPx = Math.round((widthPx - marginLeftPx - marginRightPx) * 100) / 100;
  return {
    ['--page-preview-scale' as string]: String(scale),
    ['--page-width' as string]: `${widthPx}px`,
    ['--page-height' as string]: `${heightPx}px`,
    ['--page-margin-top' as string]: `${marginTopPx}px`,
    ['--page-margin-bottom' as string]: `${marginBottomPx}px`,
    ['--page-margin-left' as string]: `${marginLeftPx}px`,
    ['--page-margin-right' as string]: `${marginRightPx}px`,
    ['--page-content-height' as string]: `${contentHeightPx}px`,
    ['--page-content-width' as string]: `${contentWidthPx}px`,
    ['--page-body-size' as string]: ptToPreviewPx(typography.bodySizePt, scale),
    ['--page-line-height' as string]: String(typography.lineHeight),
    ['--page-h1-size' as string]: `${typography.h1Scale}em`,
    ['--page-h2-size' as string]: `${typography.h2Scale}em`,
    ['--page-h3-size' as string]: `${typography.h3Scale}em`,
  };
}

/**
 * CSS custom properties for reader-preview page layout and typography.
 * Geometry stays print-proportional; values are emitted in screen px after
 * applying `previewScale` (whole page + type enlarge together).
 */
export function pageLayoutCssProperties(
  layout: DocumentPageLayout,
  previewScale?: number,
): CSSProperties {
  return geometryCssProperties(layout, previewScale);
}

export { type DocumentPageLayout, type ResolvedPageGeometry };

export function resolvePageGeometry(layout: DocumentPageLayout): ResolvedPageGeometry {
  return requireHexabatzCoreWasm().resolvePageGeometry(layout);
}

export function resolvePagePreviewScale(
  layout: DocumentPageLayout,
  availableWidthPx?: number,
): number {
  return requireHexabatzCoreWasm().resolvePagePreviewScaleForLayout(layout, availableWidthPx);
}

/**
 * Facing spreads need ~2× page width + gap. Shrink the fit budget so the spread
 * stays within the width a single page would occupy at the default readable scale.
 */
export function resolvePagePreviewScaleForPagesLayout(
  layout: DocumentPageLayout,
  pagesLayout: DocumentPagesLayout = 'single',
  availableWidthPx?: number,
): number {
  if (pagesLayout !== 'facing') {
    return resolvePagePreviewScale(layout, availableWidthPx);
  }

  const singleScale = resolvePagePreviewScale(layout, availableWidthPx);
  const geometry = resolvePageGeometry(layout);
  const naturalWidthPx = geometry.widthMm * CSS_PX_PER_MM;
  if (!(naturalWidthPx > 0)) return singleScale;

  const singleDisplayWidth =
    availableWidthPx !== undefined && availableWidthPx > 0
      ? availableWidthPx
      : naturalWidthPx * singleScale;
  const gapAtSingleScale = PAGE_GAP_PX_AT_SCALE_1 * singleScale;
  const widthBudgetForOnePage = Math.max(1, (singleDisplayWidth - gapAtSingleScale) / 2);
  return resolvePagePreviewScale(layout, widthBudgetForOnePage);
}
