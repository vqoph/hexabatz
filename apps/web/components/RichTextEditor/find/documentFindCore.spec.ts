import { describe, expect, it } from 'vitest';
import type { DocumentFindMatch } from 'ts-shared';
import {
  FULL_DEBOUNCE_MS,
  MAX_FIND_MATCHES,
  MIN_FIND_QUERY_LENGTH,
  MOUNTED_DEBOUNCE_MS,
  canApplyDocumentFindReplace,
  computeFindMatches,
  fullDocumentScanSource,
  isFindMatchCapReached,
  isFindQueryActionable,
  mergeFindMatches,
  mountedScanSource,
  rangeWithOverlap,
  remapFindMatchesToAbsolute,
  resolveActiveIndexAfterMerge,
  resolveDocumentFindScanSource,
  shouldContinueToFullProgressiveAfterMounted,
  shouldRunFullProgressiveScan,
  sortFindMatches,
} from './documentFindCore';

describe('documentFindCore', () => {
  describe('computeFindMatches min-length gate', () => {
    it('skips WASM for queries shorter than MIN_FIND_QUERY_LENGTH', () => {
      const md = 'ab ab ab';
      expect(computeFindMatches(md, '', false)).toEqual([]);
      expect(computeFindMatches(md, '  ', false)).toEqual([]);
      expect(computeFindMatches(md, 'a', false)).toEqual([]);
      expect(computeFindMatches(md, 'ab', false)).toEqual([]);
      expect(computeFindMatches(md, ' ab ', false)).toEqual([]);
    });
  });

  describe('scan source and remap', () => {
    it('uses full document when no edit window', () => {
      const source = resolveDocumentFindScanSource('hello world', null);
      expect(source.scope).toBe('full');
      expect(source.markdown).toBe('hello world');
      expect(source.absoluteOffsetFromLocal(7)).toBe(7);
    });

    it('prefers mounted markdown and remaps local offsets', () => {
      const editWindow = {
        mountedMarkdown: 'find me',
        absoluteOffset: (local: number) => local + 1000,
      };
      const source = resolveDocumentFindScanSource('ignored full', editWindow as never);
      expect(source.scope).toBe('mounted');
      expect(source.markdown).toBe('find me');
      expect(source.absoluteOffsetFromLocal(0)).toBe(1000);
    });

    it('remapFindMatchesToAbsolute is identity for full scope', () => {
      const matches: DocumentFindMatch[] = [{ segments: [{ location: 5, length: 3 }] }];
      const source = fullDocumentScanSource('abc');
      expect(remapFindMatchesToAbsolute(source, matches)).toEqual(matches);
    });

    it('remapFindMatchesToAbsolute shifts mounted matches to absolute UTF-16', () => {
      const matches: DocumentFindMatch[] = [
        { segments: [{ location: 0, length: 4 }] },
        { segments: [{ location: 10, length: 4 }] },
      ];
      const source = mountedScanSource('find me here and find', (local) => local + 500);
      const remapped = remapFindMatchesToAbsolute(source, matches);
      expect(remapped[0].segments[0].location).toBe(500);
      expect(remapped[1].segments[0].location).toBe(510);
      expect(remapped[0].segments[0].length).toBe(4);
    });
  });

  describe('constants and scan policy helpers', () => {
    it('exports dual debounce constants (250ms mounted / 700ms full)', () => {
      expect(MOUNTED_DEBOUNCE_MS).toBe(250);
      expect(FULL_DEBOUNCE_MS).toBe(700);
    });

    it('shouldRunFullProgressiveScan only when edit window is multi-slice', () => {
      expect(shouldRunFullProgressiveScan(null)).toBe(false);
      expect(
        shouldRunFullProgressiveScan({
          segmentCount: 3,
          mountedSegmentRange: { lower: 0, upper: 2 },
        } as never),
      ).toBe(false);
      expect(
        shouldRunFullProgressiveScan({
          segmentCount: 10,
          mountedSegmentRange: { lower: 2, upper: 4 },
        } as never),
      ).toBe(true);
    });

    it('exports min query length and match cap aligned with core', () => {
      expect(MIN_FIND_QUERY_LENGTH).toBe(3);
      expect(MAX_FIND_MATCHES).toBe(10_000);
      expect(isFindMatchCapReached(MAX_FIND_MATCHES - 1)).toBe(false);
      expect(isFindMatchCapReached(MAX_FIND_MATCHES)).toBe(true);
      expect(isFindQueryActionable('')).toBe(false);
      expect(isFindQueryActionable('  ')).toBe(false);
      expect(isFindQueryActionable('ab')).toBe(false);
      expect(isFindQueryActionable(' ab ')).toBe(false);
      expect(isFindQueryActionable('abc')).toBe(true);
      expect(isFindQueryActionable(' abcd ')).toBe(true);
    });

    it('shouldContinueToFullProgressiveAfterMounted skips when cap saturated', () => {
      expect(shouldContinueToFullProgressiveAfterMounted(true, 0)).toBe(true);
      expect(shouldContinueToFullProgressiveAfterMounted(true, MAX_FIND_MATCHES - 1)).toBe(true);
      expect(shouldContinueToFullProgressiveAfterMounted(true, MAX_FIND_MATCHES)).toBe(false);
      expect(shouldContinueToFullProgressiveAfterMounted(false, 0)).toBe(false);
    });

    it('canApplyDocumentFindReplace requires complete search with matches', () => {
      expect(
        canApplyDocumentFindReplace({
          isSearchComplete: false,
          query: 'abc',
          matches: [{ segments: [{ location: 0, length: 1 }] }],
        }),
      ).toBe(false);
      expect(
        canApplyDocumentFindReplace({
          isSearchComplete: true,
          query: 'abc',
          matches: [],
        }),
      ).toBe(false);
      expect(
        canApplyDocumentFindReplace({
          isSearchComplete: true,
          query: '   ',
          matches: [{ segments: [{ location: 0, length: 1 }] }],
        }),
      ).toBe(false);
      expect(
        canApplyDocumentFindReplace({
          isSearchComplete: true,
          query: 'ab',
          matches: [{ segments: [{ location: 0, length: 1 }] }],
        }),
      ).toBe(false);
      expect(
        canApplyDocumentFindReplace(
          {
            isSearchComplete: true,
            query: 'abc',
            matches: [{ segments: [{ location: 0, length: 1 }] }],
          },
          { isReadOnly: true },
        ),
      ).toBe(false);
      expect(
        canApplyDocumentFindReplace({
          isSearchComplete: true,
          query: 'abc',
          matches: [{ segments: [{ location: 0, length: 1 }] }],
        }),
      ).toBe(true);
    });

    it('mergeFindMatches dedups, sorts by absolute offset, and respects cap', () => {
      const a: DocumentFindMatch = {
        segments: [{ location: 20, length: 3 }],
      };
      const b: DocumentFindMatch = {
        segments: [{ location: 20, length: 3 }],
      };
      const c: DocumentFindMatch = {
        segments: [{ location: 10, length: 3 }],
      };
      const merged = mergeFindMatches([a], [b, c], 2);
      expect(merged).toHaveLength(2);
      expect(merged[0].segments[0].location).toBe(10);
      expect(merged[1].segments[0].location).toBe(20);

      const capped = mergeFindMatches([a], [c], 1);
      expect(capped).toHaveLength(1);
    });

    it('sortFindMatches orders by first-segment location', () => {
      const matches: DocumentFindMatch[] = [
        { segments: [{ location: 50, length: 2 }] },
        { segments: [{ location: 10, length: 2 }] },
        { segments: [{ location: 30, length: 2 }] },
      ];
      expect(sortFindMatches(matches).map((m) => m.segments[0].location)).toEqual([10, 30, 50]);
    });

    it('resolveActiveIndexAfterMerge keeps surviving active match', () => {
      const prev: DocumentFindMatch[] = [
        { segments: [{ location: 10, length: 2 }] },
        { segments: [{ location: 40, length: 2 }] },
      ];
      const next: DocumentFindMatch[] = [
        { segments: [{ location: 5, length: 2 }] },
        { segments: [{ location: 40, length: 2 }] },
        { segments: [{ location: 90, length: 2 }] },
      ];
      expect(resolveActiveIndexAfterMerge(prev, 1, next)).toBe(1);
      expect(resolveActiveIndexAfterMerge(prev, 0, next)).toBe(0);
      expect(resolveActiveIndexAfterMerge(prev, 0, [])).toBe(0);
    });

    it('rangeWithOverlap extends segment without exceeding document length', () => {
      const range = rangeWithOverlap({ location: 0, length: 10 }, 12, 5);
      expect(range).toEqual({ location: 0, length: 12 });
    });
  });
});
