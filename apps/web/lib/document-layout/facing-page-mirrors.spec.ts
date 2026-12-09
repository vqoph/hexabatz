import { describe, expect, it } from 'vitest';
import {
  FACING_MIRROR_MAX,
  initialFacingVisibleIndices,
  pickVisibleFacingPages,
} from '@/lib/document-layout/facing-page-mirrors';

describe('facing-page-mirrors', () => {
  it('caps visible pages to FACING_MIRROR_MAX nearest the scrollport', () => {
    const tops = new Map(Array.from({ length: 10 }, (_, i) => [i, i * 200] as const));
    const picked = pickVisibleFacingPages(
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
      /* scrollTop */ 1000,
      tops,
      FACING_MIRROR_MAX,
    );
    expect(picked.size).toBe(FACING_MIRROR_MAX);
    expect([...picked]).toContain(5);
    expect(picked.has(0)).toBe(false);
  });

  it('seeds only the first few pages before IntersectionObserver', () => {
    expect(initialFacingVisibleIndices(40).size).toBe(FACING_MIRROR_MAX);
    expect(initialFacingVisibleIndices(3)).toEqual(new Set([0, 1, 2]));
  });

  it('keeps the hard cap small enough to avoid N full-document clones', () => {
    expect(FACING_MIRROR_MAX).toBeLessThanOrEqual(6);
  });
});
