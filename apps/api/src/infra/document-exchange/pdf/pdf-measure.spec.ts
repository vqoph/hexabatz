import {
  collectAbsoluteLineTopYs,
  computeDestinationClipHeights,
  computeDestinationPageStarts,
  computeSheetClipPlan,
  computeSpacedSheetStarts,
  PDF_BOX_POS_ATTR,
  PDF_PAGE_SPACER_CLASS,
  snapDestinationPageStartsToLineTops,
  type PdfDomMeasurement,
} from './pdf-measure';

describe('pdf-measure helpers', () => {
  it('exposes stable peel/spacer DOM constants', () => {
    expect(PDF_BOX_POS_ATTR).toBe('data-pdf-box-pos');
    expect(PDF_PAGE_SPACER_CLASS).toBe('pdf-page-spacer');
  });

  it('computeDestinationPageStarts recovers continuous Y from trailing space', () => {
    const contentHeightPx = 100;
    const starts = computeDestinationPageStarts(
      [
        { pos: 1, trailingSpacePx: 20 },
        { pos: 2, trailingSpacePx: 0 },
      ],
      contentHeightPx,
    );
    expect(starts).toEqual([0, 80, 180]);
  });

  it('computeSpacedSheetStarts uses fixed contentHeight stride after spacers', () => {
    const contentHeightPx = 100;
    expect(computeSpacedSheetStarts(3, contentHeightPx)).toEqual([0, 100, 200]);
    for (const start of computeSpacedSheetStarts(5, contentHeightPx)) {
      expect(start % contentHeightPx).toBe(0);
    }
  });

  it('computeSheetClipPlan shrinks clip height when a line would be bisected', () => {
    const contentHeightPx = 100;
    const lineBounds = [
      { top: 0, bottom: 18 },
      { top: 18, bottom: 36 },
      { top: 36, bottom: 54 },
      { top: 54, bottom: 72 },
      { top: 72, bottom: 90 },
      { top: 90, bottom: 108 },
    ];
    const nominalStarts = [0, 100];
    const plan = computeSheetClipPlan({
      pageCount: 2,
      contentHeightPx,
      lineBounds,
      nominalStarts,
    });
    expect(plan.starts).toEqual(nominalStarts);
    expect(plan.clipHeights[0]).toBe(90);
    expect(plan.clipHeights[1]).toBe(100);
    const page0Bottom = plan.starts[0]! + plan.clipHeights[0]!;
    for (const line of lineBounds) {
      const bisects = line.top < page0Bottom - 0.5 && line.bottom > page0Bottom + 0.5;
      expect(bisects).toBe(false);
    }
    expect(plan.starts[1]!).toBe(nominalStarts[1]);
  });

  it('computeSheetClipPlan keeps spacer nominal starts when clip height shrinks', () => {
    const contentHeightPx = 80;
    const nominalStarts = [0, 80, 160];
    const lineBounds = [
      { top: 70, bottom: 88 },
      { top: 150, bottom: 168 },
    ];
    const plan = computeSheetClipPlan({
      pageCount: 3,
      contentHeightPx,
      lineBounds,
      nominalStarts,
    });
    expect(plan.starts).toEqual(nominalStarts);
    expect(plan.clipHeights[0]).toBeLessThan(contentHeightPx);
    expect(plan.starts[1]! + plan.clipHeights[1]!).toBeLessThanOrEqual(plan.starts[2]! + 0.5);
  });

  it('computeDestinationClipHeights shrinks by trailing space (legacy clip math)', () => {
    const contentHeightPx = 100;
    const starts = [0, 80, 180];
    const heights = computeDestinationClipHeights(starts, 3, contentHeightPx);
    expect(heights).toEqual([80, 100, 100]);
    expect(starts[0]! + heights[0]!).toBeLessThanOrEqual(starts[1]! + 0.01);
    expect(starts[1]! + heights[1]!).toBeLessThanOrEqual(starts[2]! + 0.01);
  });

  it('snapDestinationPageStartsToLineTops snaps mid-glyph starts onto line tops', () => {
    const measured: PdfDomMeasurement = {
      boxes: [
        {
          pos: 0,
          heightPx: 120,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
          kind: 'endnotes',
        },
      ],
      lines: [
        [
          { pos: 0, topPx: 0, bottomPx: 18 },
          { pos: 0, topPx: 18, bottomPx: 36 },
          { pos: 0, topPx: 36, bottomPx: 54 },
          { pos: 0, topPx: 54, bottomPx: 72 },
          { pos: 0, topPx: 72, bottomPx: 90 },
          { pos: 0, topPx: 90, bottomPx: 108 },
          { pos: 0, topPx: 108, bottomPx: 120 },
        ],
      ],
    };
    const lineTops = collectAbsoluteLineTopYs(measured);
    const snapped = snapDestinationPageStartsToLineTops([0, 55, 120], lineTops);
    expect(snapped.every((y) => lineTops.some((top) => Math.abs(top - y) < 0.01))).toBe(true);
  });
});
