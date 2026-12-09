import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { requireHexabatzCoreWasm, type WasmDocumentEditWindowHandle } from 'ts-shared';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { parseSegmentRanges } from '../find/documentFindCore';
import {
  centerSegmentOffset,
  centerSegmentOffsetFromContent,
  syncWindowFromFull,
} from './editWindowWasmSync';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function chapter(n: number, extra = ''): string {
  return `<!-- section: chapter title="Chapter ${n}" -->\n\nBody ${n}.${extra}\n\n`;
}

function multiChapterDoc(count: number, extraAt = -1, extra = ''): string {
  return Array.from({ length: count }, (_, i) => chapter(i + 1, i === extraAt ? extra : '')).join(
    '',
  );
}

function mockHandle(
  args: Pick<
    WasmDocumentEditWindowHandle,
    'fullContent' | 'centerIndex' | 'segmentCount' | 'mountedMarkdown' | 'mountedAbsoluteRange'
  >,
): WasmDocumentEditWindowHandle {
  return {
    ...args,
    mountedSegmentRange: { lower: Math.max(0, args.centerIndex - 1), upper: args.centerIndex + 1 },
    canShiftBackward: true,
    canShiftForward: true,
    absoluteOffset: (local) => args.mountedAbsoluteRange.location + local,
    localOffset: () => undefined,
    localLine: () => undefined,
    splice: () => undefined,
    replaceFullContent: () => undefined,
    shift: () => false,
    focusAbsoluteOffset: () => undefined,
    focusGlobalLine: () => undefined,
  };
}

describe('centerSegmentOffset', () => {
  it('uses the center segment start, not the mounted range start', () => {
    const full = multiChapterDoc(6);
    const ranges = parseSegmentRanges(full);
    expect(ranges.length).toBeGreaterThan(3);

    const centerIndex = 3;
    const handle = mockHandle({
      fullContent: full,
      centerIndex,
      segmentCount: ranges.length,
      mountedMarkdown: full.slice(ranges[2]!.location, ranges[4]!.location + ranges[4]!.length),
      mountedAbsoluteRange: {
        location: ranges[2]!.location,
        length: ranges[4]!.location + ranges[4]!.length - ranges[2]!.location,
      },
    });

    expect(centerSegmentOffset(handle)).toBe(ranges[centerIndex]!.location);
    expect(centerSegmentOffset(handle)).not.toBe(handle.mountedAbsoluteRange.location);
    expect(centerSegmentOffsetFromContent(full, centerIndex)).toBe(ranges[centerIndex]!.location);
  });
});

describe('syncWindowFromFull remount / preferred-center policy', () => {
  it('returns the same handle without remounting when content is unchanged', () => {
    const core = requireHexabatzCoreWasm();
    vi.spyOn(core, 'shouldUseEditWindow').mockReturnValue(true);

    const full = multiChapterDoc(4);
    const handle = mockHandle({
      fullContent: full,
      centerIndex: 1,
      segmentCount: parseSegmentRanges(full).length,
      mountedMarkdown: 'mounted',
      mountedAbsoluteRange: { location: 0, length: 7 },
    });

    const result = syncWindowFromFull({ nextMarkdown: full, currentHandle: handle });
    expect(result).toEqual({
      handle,
      mountedMarkdown: 'mounted',
      remounted: false,
    });
  });

  it('passes the next-body center segment location when segment count is unchanged', () => {
    const core = requireHexabatzCoreWasm();
    vi.spyOn(core, 'shouldUseEditWindow').mockReturnValue(true);

    const before = multiChapterDoc(6, 1, '[9](note:a)');
    const after = multiChapterDoc(6, 1, '[10](note:a)');
    const beforeRanges = parseSegmentRanges(before);
    const afterRanges = parseSegmentRanges(after);
    expect(beforeRanges.length).toBe(afterRanges.length);

    const centerIndex = 4;
    const current = mockHandle({
      fullContent: before,
      centerIndex,
      segmentCount: beforeRanges.length,
      mountedMarkdown: 'old',
      mountedAbsoluteRange: {
        location: beforeRanges[centerIndex - 1]!.location,
        length: 10,
      },
    });

    const nextHandle = mockHandle({
      fullContent: after,
      centerIndex,
      segmentCount: afterRanges.length,
      mountedMarkdown: 'new-mounted',
      mountedAbsoluteRange: { location: afterRanges[centerIndex]!.location, length: 10 },
    });
    const makeSpy = vi.spyOn(core.DocumentEditWindow, 'make').mockReturnValue(nextHandle);

    const staleOffset = centerSegmentOffset(current);
    const preferred = afterRanges[centerIndex]!.location;
    expect(preferred).not.toBe(staleOffset);

    const result = syncWindowFromFull({ nextMarkdown: after, currentHandle: current });

    expect(makeSpy).toHaveBeenCalledWith(after, preferred);
    expect(result.remounted).toBe(true);
    expect(result.handle).toBe(nextHandle);
    expect(result.mountedMarkdown).toBe('new-mounted');
  });

  it('falls back to the current center offset when segment count changes', () => {
    const core = requireHexabatzCoreWasm();
    vi.spyOn(core, 'shouldUseEditWindow').mockReturnValue(true);

    const before = multiChapterDoc(4);
    const after = multiChapterDoc(6);
    const beforeRanges = parseSegmentRanges(before);
    const afterRanges = parseSegmentRanges(after);
    expect(afterRanges.length).not.toBe(beforeRanges.length);

    const centerIndex = 2;
    const current = mockHandle({
      fullContent: before,
      centerIndex,
      segmentCount: beforeRanges.length,
      mountedMarkdown: 'old',
      mountedAbsoluteRange: { location: beforeRanges[1]!.location, length: 10 },
    });

    const nextHandle = mockHandle({
      fullContent: after,
      centerIndex: 0,
      segmentCount: afterRanges.length,
      mountedMarkdown: 'remounted',
      mountedAbsoluteRange: { location: 0, length: 5 },
    });
    const makeSpy = vi.spyOn(core.DocumentEditWindow, 'make').mockReturnValue(nextHandle);

    const result = syncWindowFromFull({ nextMarkdown: after, currentHandle: current });

    expect(makeSpy).toHaveBeenCalledWith(after, beforeRanges[centerIndex]!.location);
    expect(result.remounted).toBe(true);
    expect(result.handle).toBe(nextHandle);
  });

  it('keeps the current handle when DocumentEditWindow.make fails', () => {
    const core = requireHexabatzCoreWasm();
    vi.spyOn(core, 'shouldUseEditWindow').mockReturnValue(true);
    vi.spyOn(core.DocumentEditWindow, 'make').mockReturnValue(undefined);

    const before = multiChapterDoc(4);
    const after = `${before}\n\nextra`;
    const current = mockHandle({
      fullContent: before,
      centerIndex: 1,
      segmentCount: parseSegmentRanges(before).length,
      mountedMarkdown: 'keep-me',
      mountedAbsoluteRange: { location: 0, length: 7 },
    });

    const result = syncWindowFromFull({ nextMarkdown: after, currentHandle: current });
    expect(result).toEqual({
      handle: current,
      mountedMarkdown: 'keep-me',
      remounted: false,
    });
  });
});
