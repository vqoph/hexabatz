import type { WasmUtf16Range } from './wasm/core-api';
import { requireHexabatzCoreWasm } from './wasm/core-api';

export type DocumentFindMatch = {
  segments: WasmUtf16Range[];
};

/** Soft cap — must stay aligned with core `MAX_FIND_MATCHES` and iOS `maxFindMatches`. */
export const MAX_FIND_MATCHES = 10_000;

/**
 * Minimum trimmed query length before find scans.
 * Shorter queries behave like empty (no scan, clear matches). Must stay aligned with iOS.
 */
export const MIN_FIND_QUERY_LENGTH = 3;

/**
 * Parse UTF-16 segment ranges from markdown via core WASM.
 * Returns a single empty range when the payload is missing or invalid.
 */
export function parseSegmentRanges(markdown: string): WasmUtf16Range[] {
  const raw = requireHexabatzCoreWasm().segmentRangesJson(markdown);
  try {
    const parsed = JSON.parse(raw) as Array<{
      location?: number;
      length?: number;
    }>;
    if (!Array.isArray(parsed)) return [{ location: 0, length: 0 }];
    const ranges = parsed
      .map((item) => ({
        location: Number(item.location ?? 0),
        length: Number(item.length ?? 0),
      }))
      .filter((r) => Number.isFinite(r.location) && Number.isFinite(r.length));
    return ranges.length > 0 ? ranges : [{ location: 0, length: 0 }];
  } catch {
    return [{ location: 0, length: 0 }];
  }
}
