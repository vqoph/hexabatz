import { describe, expect, it } from 'vitest';
import {
  computeFacingTransitions,
  computePageSpreadLayout,
  facingBreakKind,
  facingScrollTopForSourceY,
  spreadBreakKind,
} from '@/lib/document-layout/page-spread-layout';

const PAGE_W = 200;
const PAGE_H = 300;
const GAP = 24;

describe('computePageSpreadLayout', () => {
  it('stacks pages vertically in single layout', () => {
    const result = computePageSpreadLayout({
      pageCount: 3,
      pageWidth: PAGE_W,
      pageHeight: PAGE_H,
      gap: GAP,
      layout: 'single',
    });
    expect(result.positions).toEqual([
      { left: 0, top: 0 },
      { left: 0, top: PAGE_H + GAP },
      { left: 0, top: 2 * (PAGE_H + GAP) },
    ]);
    expect(result.width).toBe(PAGE_W);
    expect(result.height).toBe(3 * PAGE_H + 2 * GAP);
  });

  it('places page 1 alone on the right when N=1', () => {
    const result = computePageSpreadLayout({
      pageCount: 1,
      pageWidth: PAGE_W,
      pageHeight: PAGE_H,
      gap: GAP,
      layout: 'facing',
    });
    expect(result.positions).toEqual([{ left: PAGE_W + GAP, top: 0 }]);
    expect(result.width).toBe(2 * PAGE_W + GAP);
    expect(result.height).toBe(PAGE_H);
  });

  it('places page 2 alone on the left when N=2', () => {
    const result = computePageSpreadLayout({
      pageCount: 2,
      pageWidth: PAGE_W,
      pageHeight: PAGE_H,
      gap: GAP,
      layout: 'facing',
    });
    expect(result.positions).toEqual([
      { left: PAGE_W + GAP, top: 0 },
      { left: 0, top: PAGE_H + GAP },
    ]);
    expect(result.height).toBe(2 * PAGE_H + GAP);
  });

  it('pairs 2|3 and 4|5 for N=5', () => {
    const result = computePageSpreadLayout({
      pageCount: 5,
      pageWidth: PAGE_W,
      pageHeight: PAGE_H,
      gap: GAP,
      layout: 'facing',
    });
    expect(result.positions).toEqual([
      { left: PAGE_W + GAP, top: 0 },
      { left: 0, top: PAGE_H + GAP },
      { left: PAGE_W + GAP, top: PAGE_H + GAP },
      { left: 0, top: 2 * (PAGE_H + GAP) },
      { left: PAGE_W + GAP, top: 2 * (PAGE_H + GAP) },
    ]);
    expect(result.width).toBe(2 * PAGE_W + GAP);
    expect(result.height).toBe(3 * PAGE_H + 2 * GAP);
  });

  it('leaves the last page alone on the left when N=4', () => {
    const result = computePageSpreadLayout({
      pageCount: 4,
      pageWidth: PAGE_W,
      pageHeight: PAGE_H,
      gap: GAP,
      layout: 'facing',
    });
    expect(result.positions[3]).toEqual({ left: 0, top: 2 * (PAGE_H + GAP) });
  });
});

describe('facingScrollTopForSourceY', () => {
  const pitch = PAGE_H + GAP;

  it('does not use single-column Y as facing scrollTop for later pages', () => {
    const sourceY = 4 * pitch; // start of folio 5
    const facingTop = facingScrollTopForSourceY({
      sourceContentY: sourceY,
      pagePitchPx: pitch,
      pageCount: 5,
      pageWidth: PAGE_W,
      pageHeight: PAGE_H,
      gap: GAP,
      offsetFromTop: 0,
    });
    // Folio 5 sits on row 2 in the spread — not at source Y (4 * pitch).
    expect(facingTop).toBe(2 * pitch);
    expect(facingTop).not.toBe(sourceY);
  });

  it('keeps in-page offset when mapping into the facing sheet', () => {
    const sourceY = 4 * pitch + 40;
    expect(
      facingScrollTopForSourceY({
        sourceContentY: sourceY,
        pagePitchPx: pitch,
        pageCount: 5,
        pageWidth: PAGE_W,
        pageHeight: PAGE_H,
        gap: GAP,
        offsetFromTop: 8,
      }),
    ).toBe(2 * pitch + 40 - 8);
  });
});

describe('facingBreakKind / computeFacingTransitions', () => {
  it('maps 0-based page index to next-row / same-row', () => {
    expect(facingBreakKind(0)).toBe('next-row'); // after page 1
    expect(facingBreakKind(1)).toBe('same-row'); // after page 2 (verso)
    expect(facingBreakKind(2)).toBe('next-row'); // after page 3 (recto)
    expect(facingBreakKind(3)).toBe('same-row'); // after page 4 (verso)
  });

  it('keeps folio-based spreadBreakKind aligned', () => {
    expect(spreadBreakKind(1)).toBe('next-row');
    expect(spreadBreakKind(2)).toBe('same-row');
    expect(spreadBreakKind(3)).toBe('next-row');
    expect(spreadBreakKind(4)).toBe('same-row');
  });

  it('returns no transitions for N=1', () => {
    expect(
      computeFacingTransitions({
        pageCount: 1,
        pageWidth: PAGE_W,
        pageHeight: PAGE_H,
        gap: GAP,
      }),
    ).toEqual([]);
  });

  it('sequences next-row for N=2 (page 1 → left alone)', () => {
    const transitions = computeFacingTransitions({
      pageCount: 2,
      pageWidth: PAGE_W,
      pageHeight: PAGE_H,
      gap: GAP,
    });
    expect(transitions.map((t) => t.kind)).toEqual(['next-row']);
    expect(transitions[0]).toMatchObject({
      afterPageIndex: 0,
      sheetDelta: { left: -(PAGE_W + GAP), top: PAGE_H + GAP },
    });
  });

  it('sequences next-row, same-row, next-row for N=4 (last left alone)', () => {
    const transitions = computeFacingTransitions({
      pageCount: 4,
      pageWidth: PAGE_W,
      pageHeight: PAGE_H,
      gap: GAP,
    });
    expect(transitions.map((t) => t.kind)).toEqual(['next-row', 'same-row', 'next-row']);
    expect(transitions.map((t) => t.sheetDelta)).toEqual([
      { left: -(PAGE_W + GAP), top: PAGE_H + GAP },
      { left: PAGE_W + GAP, top: 0 },
      { left: -(PAGE_W + GAP), top: PAGE_H + GAP },
    ]);
  });

  it('sequences next-row, same-row, next-row, same-row for N=5', () => {
    const transitions = computeFacingTransitions({
      pageCount: 5,
      pageWidth: PAGE_W,
      pageHeight: PAGE_H,
      gap: GAP,
    });
    expect(transitions.map((t) => t.kind)).toEqual([
      'next-row',
      'same-row',
      'next-row',
      'same-row',
    ]);
    expect(transitions[1]!.sheetDelta).toEqual({ left: PAGE_W + GAP, top: 0 });
    expect(transitions[2]!.sheetDelta).toEqual({
      left: -(PAGE_W + GAP),
      top: PAGE_H + GAP,
    });
  });
});
