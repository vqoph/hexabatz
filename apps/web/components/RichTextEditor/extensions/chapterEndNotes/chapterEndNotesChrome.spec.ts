import type { PaginationBreak } from 'ts-shared';
import { describe, expect, it } from 'vitest';
import { endnotesPageRange } from './chapterEndNotesChrome';

function endnotesBreak(pos: number): PaginationBreak {
  return { pos, trailingSpacePx: 0, kind: 'endnotes', offsetInBoxPx: 0 };
}

describe('endnotesPageRange', () => {
  it('returns null when no break targets the widget', () => {
    expect(endnotesPageRange([], 42)).toBeNull();
    expect(endnotesPageRange([endnotesBreak(7)], 42)).toBeNull();
  });

  it('returns a single page for one break (page after the break index)', () => {
    expect(endnotesPageRange([endnotesBreak(42)], 42)).toEqual({ from: 2, to: 2 });
  });

  it('spans from the first to the last matching break', () => {
    const breaks = [endnotesBreak(7), endnotesBreak(42), endnotesBreak(7), endnotesBreak(42)];
    expect(endnotesPageRange(breaks, 42)).toEqual({ from: 3, to: 5 });
  });
});
