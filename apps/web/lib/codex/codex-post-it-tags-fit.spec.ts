import { describe, expect, it } from 'vitest';
import {
  fitCodexPostItTagVisibleCount,
  maxCodexTagsOnFirstLines,
} from '@/lib/codex/codex-post-it-tags-fit';

describe('maxCodexTagsOnFirstLines', () => {
  function chip(offsetTop: number): HTMLElement {
    return { offsetTop } as HTMLElement;
  }

  it('returns all chips when they fit in maxLines', () => {
    expect(maxCodexTagsOnFirstLines([chip(0), chip(0), chip(10)], 2)).toBe(3);
  });

  it('returns only chips on the first maxLines rows', () => {
    expect(maxCodexTagsOnFirstLines([chip(0), chip(0), chip(10), chip(10), chip(20)], 2)).toBe(4);
  });

  it('returns 0 for empty input', () => {
    expect(maxCodexTagsOnFirstLines([], 2)).toBe(0);
  });
});

describe('fitCodexPostItTagVisibleCount', () => {
  function chip(offsetTop: number): HTMLElement {
    return { offsetTop } as HTMLElement;
  }

  it('returns full count when everything fits in two lines', () => {
    const tags = [chip(0), chip(0), chip(10)];
    expect(fitCodexPostItTagVisibleCount(tags, null, 2)).toBe(3);
  });

  it('keeps a +N badge on the second line when possible', () => {
    const tags = [chip(0), chip(0), chip(10), chip(10), chip(20)];
    const overflow = chip(10);
    expect(fitCodexPostItTagVisibleCount(tags, overflow, 2)).toBe(4);
  });

  it('counts leading chip lines toward maxLines', () => {
    expect(fitCodexPostItTagVisibleCount([chip(10)], null, 1, [chip(0)])).toBe(0);
    expect(fitCodexPostItTagVisibleCount([chip(10)], null, 1)).toBe(1);
  });
});
