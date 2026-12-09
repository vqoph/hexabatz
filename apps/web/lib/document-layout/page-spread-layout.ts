import type { DocumentPagesLayout } from '@/lib/document-display/document-pages-layout';

export type SheetPosition = {
  left: number;
  top: number;
};

export type SpreadLayoutResult = {
  positions: SheetPosition[];
  width: number;
  height: number;
};

/**
 * Map a Y in the hidden single-column TipTap flow to a scrollTop for the
 * facing sheet stack. Facing rows pack ~2 pages per pitch, so using source Y
 * directly lands on the wrong spread.
 */
export function facingScrollTopForSourceY(options: {
  sourceContentY: number;
  pagePitchPx: number;
  pageCount: number;
  pageWidth: number;
  pageHeight: number;
  gap: number;
  offsetFromTop?: number;
}): number {
  const {
    sourceContentY,
    pagePitchPx,
    pageCount,
    pageWidth,
    pageHeight,
    gap,
    offsetFromTop = 0,
  } = options;
  if (!(pagePitchPx > 0) || pageCount <= 0) {
    return Math.max(0, sourceContentY - offsetFromTop);
  }

  const pageIndex = Math.min(pageCount - 1, Math.max(0, Math.floor(sourceContentY / pagePitchPx)));
  const offsetInPage = sourceContentY - pageIndex * pagePitchPx;
  const { positions } = computePageSpreadLayout({
    pageCount,
    pageWidth,
    pageHeight,
    gap,
    layout: 'facing',
  });
  const sheetTop = positions[pageIndex]?.top ?? 0;
  return Math.max(0, sheetTop + offsetInPage - offsetFromTop);
}

/**
 * InDesign-style facing spreads:
 * - Page 1 alone on the right (recto / lead)
 * - Then pairs verso|recto: 2|3, 4|5, …
 * - If N is even, the last page sits alone on the left
 *
 * Sheet positions for the facing spread. Content is painted separately via
 * virtualized clip mirrors of the single-column TipTap flow (not TipTap 2D spacers).
 */
export function computePageSpreadLayout(options: {
  pageCount: number;
  pageWidth: number;
  pageHeight: number;
  gap: number;
  layout: DocumentPagesLayout;
}): SpreadLayoutResult {
  const pageCount = Math.max(0, Math.floor(options.pageCount));
  const { pageWidth, pageHeight, gap, layout } = options;

  if (pageCount === 0) {
    return { positions: [], width: pageWidth, height: 0 };
  }

  if (layout === 'single') {
    const positions: SheetPosition[] = Array.from({ length: pageCount }, (_, index) => ({
      left: 0,
      top: index * (pageHeight + gap),
    }));
    return {
      positions,
      width: pageWidth,
      height: pageCount * pageHeight + (pageCount - 1) * gap,
    };
  }

  const spreadWidth = 2 * pageWidth + gap;
  const rowPitch = pageHeight + gap;
  const positions: SheetPosition[] = Array.from({ length: pageCount }, (_, index) => {
    const folio = index + 1;
    if (folio === 1) {
      return { left: pageWidth + gap, top: 0 };
    }
    const pairIndex = folio - 2;
    const row = 1 + Math.floor(pairIndex / 2);
    const left = pairIndex % 2 === 0 ? 0 : pageWidth + gap;
    return { left, top: row * rowPitch };
  });

  const last = positions[positions.length - 1]!;
  return {
    positions,
    width: spreadWidth,
    height: last.top + pageHeight,
  };
}

/**
 * Break after leaving page `fromPageIndex0Based` (0 = page 1).
 *
 * - After page 1 (lead recto): next-row → page 2 on the left
 * - After even folio in a pair (verso, e.g. page 2): same-row → page 3 on the right
 * - After odd folio in a pair (recto, e.g. page 3): next-row → page 4 on the left
 */
export type FacingBreakKind = 'same-row' | 'next-row';

/** Alias kept for call sites that still import the older name. */
export type SpreadBreakKind = FacingBreakKind;

export function facingBreakKind(fromPageIndex0Based: number): FacingBreakKind {
  const fromFolio = fromPageIndex0Based + 1;
  if (fromFolio <= 1) return 'next-row';
  return fromFolio % 2 === 0 ? 'same-row' : 'next-row';
}

/** Break after `fromFolio` (1-based page being left). */
export function spreadBreakKind(fromFolio: number): FacingBreakKind {
  return facingBreakKind(fromFolio - 1);
}

export type FacingTransition = {
  /** 0-based index of the page being left. */
  afterPageIndex: number;
  kind: FacingBreakKind;
  fromSheet: SheetPosition;
  toSheet: SheetPosition;
  /** `toSheet - fromSheet` — source of truth for decorative sheet deltas. */
  sheetDelta: SheetPosition;
};

/**
 * One transition per page break for facing layout. Sheet positions come from
 * {@link computePageSpreadLayout}; break kinds follow InDesign folio pairing.
 */
export function computeFacingTransitions(options: {
  pageCount: number;
  pageWidth: number;
  pageHeight: number;
  gap: number;
}): FacingTransition[] {
  const pageCount = Math.max(0, Math.floor(options.pageCount));
  if (pageCount < 2) return [];

  const { positions } = computePageSpreadLayout({
    ...options,
    layout: 'facing',
  });

  const transitions: FacingTransition[] = [];
  for (let afterPageIndex = 0; afterPageIndex < pageCount - 1; afterPageIndex++) {
    const fromSheet = positions[afterPageIndex]!;
    const toSheet = positions[afterPageIndex + 1]!;
    transitions.push({
      afterPageIndex,
      kind: facingBreakKind(afterPageIndex),
      fromSheet,
      toSheet,
      sheetDelta: {
        left: toSheet.left - fromSheet.left,
        top: toSheet.top - fromSheet.top,
      },
    });
  }
  return transitions;
}
