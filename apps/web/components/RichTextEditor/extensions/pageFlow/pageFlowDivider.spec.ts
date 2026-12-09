import { describe, expect, it } from 'vitest';
import { remainingLineWidthPx } from './pageFlowDivider';

const COLUMN = { left: 0, right: 400 };

describe('remainingLineWidthPx', () => {
  it('keeps an elbow when the leftover is wide enough', () => {
    const layout = remainingLineWidthPx(COLUMN.left, COLUMN.right, 200);
    expect(layout.elbow).toBe(true);
    expect(layout.widthPx).toBe(200);
  });

  it('draws an elbow at the right edge for a line-start break', () => {
    const layout = remainingLineWidthPx(COLUMN.left, COLUMN.right, 0);
    expect(layout.elbow).toBe(true);
    expect(layout.widthPx).toBe(400);
  });

  it('wraps a tight leftover instead of overlapping text', () => {
    const layout = remainingLineWidthPx(COLUMN.left, COLUMN.right, 360);
    expect(layout.elbow).toBe(false);
    expect(layout.widthPx).toBe(400);
  });

  it('wraps onto the next line when leftover is zero', () => {
    const layout = remainingLineWidthPx(COLUMN.left, COLUMN.right, 400);
    expect(layout.elbow).toBe(false);
    expect(layout.widthPx).toBe(400);
  });

  it('clamps remainder past the left edge to the column', () => {
    const layout = remainingLineWidthPx(COLUMN.left, COLUMN.right, -20);
    expect(layout.widthPx).toBe(400);
    expect(layout.elbow).toBe(true);
  });

  it('keeps the elbow on a padded mid-line leftover', () => {
    const layout = remainingLineWidthPx(40, 360, 200, 64);
    expect(layout.widthPx).toBe(160);
    expect(layout.elbow).toBe(true);
  });
});
