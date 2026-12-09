import type { DocumentFindMatch, WasmDocumentEditWindowHandle, WasmUtf16Range } from 'ts-shared';
import { MAX_FIND_MATCHES, MIN_FIND_QUERY_LENGTH, requireHexabatzCoreWasm } from 'ts-shared';

export { MAX_FIND_MATCHES, MIN_FIND_QUERY_LENGTH, parseSegmentRanges } from 'ts-shared';

/** Which markdown slice UniFFI/WASM find scanned (mirrors iOS). */
export type DocumentFindScanScope = 'mounted' | 'full' | 'fullProgressive';

/** UI loading phase for dual-phase find (drives spinner label). */
export type DocumentFindSearchPhase = 'visible' | 'full';

export type DocumentFindState = {
  isOpen: boolean;
  showReplace: boolean;
  query: string;
  replacement: string;
  caseSensitive: boolean;
  matches: DocumentFindMatch[];
  activeIndex: number;
  /** True while a debounce or scan (mounted or full) is pending / running. */
  isSearching: boolean;
  /** True only when every planned phase for the current generation finished. */
  isSearchComplete: boolean;
  /** Drives the short phase loading label next to the spinner. */
  searchPhase: DocumentFindSearchPhase;
  /**
   * Bumped when find opens with a seeded query (selection). The find bar syncs
   * its draft from `query` only when this revision changes — not when React
   * state catches up to keystrokes (avoids clobbering ahead-of-parent typing).
   */
  querySeedRevision: number;
};

export const initialDocumentFindState: DocumentFindState = {
  isOpen: false,
  showReplace: false,
  query: '',
  replacement: '',
  caseSensitive: false,
  matches: [],
  activeIndex: 0,
  isSearching: false,
  isSearchComplete: true,
  searchPhase: 'visible',
  querySeedRevision: 0,
};

/** UTF-16 overlap between adjacent progressive chunks. */
export const PROGRESSIVE_OVERLAP_UTF16 = 1024;

/** True when trimmed query is long enough to run find (length ≥ {@link MIN_FIND_QUERY_LENGTH}). */
export function isFindQueryActionable(query: string): boolean {
  return query.trim().length >= MIN_FIND_QUERY_LENGTH;
}

/** True when the soft match cap is saturated — UI should show “more than N”, not N. */
export function isFindMatchCapReached(matchCount: number): boolean {
  return matchCount >= MAX_FIND_MATCHES;
}

/** Snapshot of markdown + coordinate mapping for one find/replace scan. */
export type DocumentFindScanSource = {
  markdown: string;
  scope: DocumentFindScanScope;
  /** Maps a UTF-16 offset in `markdown` to absolute document UTF-16. */
  absoluteOffsetFromLocal: (local: number) => number;
};

export function fullDocumentScanSource(markdown: string): DocumentFindScanSource {
  return {
    markdown,
    scope: 'full',
    absoluteOffsetFromLocal: (offset) => offset,
  };
}

export function mountedScanSource(
  markdown: string,
  absoluteOffsetFromLocal: (local: number) => number,
): DocumentFindScanSource {
  return {
    markdown,
    scope: 'mounted',
    absoluteOffsetFromLocal,
  };
}

/**
 * Prefer the mounted edit-window slice for long docs (same as iOS).
 * Short docs / no window → full document.
 */
export function resolveDocumentFindScanSource(
  fullMarkdown: string,
  editWindow: WasmDocumentEditWindowHandle | null | undefined,
): DocumentFindScanSource {
  if (!editWindow) {
    return fullDocumentScanSource(fullMarkdown);
  }
  return mountedScanSource(editWindow.mountedMarkdown, (local) => editWindow.absoluteOffset(local));
}

/**
 * True when the edit window is active and does not already cover every segment
 * — only then is a deferred full progressive scan useful.
 */
export function shouldRunFullProgressiveScan(
  editWindow: WasmDocumentEditWindowHandle | null | undefined,
): boolean {
  if (!editWindow) return false;
  const { lower, upper } = editWindow.mountedSegmentRange;
  const mountedSlots = Math.max(0, upper - lower + 1);
  return editWindow.segmentCount > mountedSlots;
}

/**
 * After the mounted phase, continue to full progressive only when planned and
 * the soft match cap is not already saturated.
 */
export function shouldContinueToFullProgressiveAfterMounted(
  planFull: boolean,
  mountedMatchCount: number,
): boolean {
  return planFull && mountedMatchCount < MAX_FIND_MATCHES;
}

/**
 * Replace is allowed only once dual-phase search finished for the current
 * generation (never during mounted-only wait or progressive full).
 */
export function canApplyDocumentFindReplace(
  state: Pick<DocumentFindState, 'isSearchComplete' | 'query' | 'matches'>,
  options?: { isReadOnly?: boolean },
): boolean {
  if (options?.isReadOnly) return false;
  if (!state.isSearchComplete) return false;
  if (!isFindQueryActionable(state.query)) return false;
  return state.matches.length > 0;
}

export function remapFindMatchesToAbsolute(
  source: DocumentFindScanSource,
  matches: DocumentFindMatch[],
): DocumentFindMatch[] {
  if (source.scope !== 'mounted') return matches;
  return matches.map((match) => ({
    segments: match.segments.map((segment) => ({
      location: source.absoluteOffsetFromLocal(segment.location),
      length: segment.length,
    })),
  }));
}

export function computeFindMatches(
  markdown: string,
  query: string,
  caseSensitive: boolean,
): DocumentFindMatch[] {
  if (!isFindQueryActionable(query)) return [];
  return requireHexabatzCoreWasm().findVisibleText(markdown, query, caseSensitive);
}

export function computeFindMatchesInRange(
  markdown: string,
  query: string,
  caseSensitive: boolean,
  range: WasmUtf16Range,
): DocumentFindMatch[] {
  if (!isFindQueryActionable(query) || range.length <= 0) return [];
  return requireHexabatzCoreWasm().findVisibleTextInRange(
    markdown,
    query,
    caseSensitive,
    range.location,
    range.length,
  );
}

export function matchIdentity(match: DocumentFindMatch): string | null {
  const first = match.segments[0];
  if (!first) return null;
  return `${first.location}:${first.length}`;
}

export function sortFindMatches(matches: DocumentFindMatch[]): DocumentFindMatch[] {
  return [...matches].sort((a, b) => {
    const aLoc = a.segments[0]?.location ?? 0;
    const bLoc = b.segments[0]?.location ?? 0;
    if (aLoc !== bLoc) return aLoc - bLoc;
    return (a.segments[0]?.length ?? 0) - (b.segments[0]?.length ?? 0);
  });
}

export function mergeFindMatches(
  existing: DocumentFindMatch[],
  incoming: DocumentFindMatch[],
  cap = MAX_FIND_MATCHES,
): DocumentFindMatch[] {
  const seen = new Set(existing.map(matchIdentity).filter((id): id is string => id !== null));
  const result = [...existing];
  for (const match of incoming) {
    if (result.length >= cap) break;
    const id = matchIdentity(match);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push(match);
  }
  return sortFindMatches(result);
}

/**
 * Prefer the previous active match if it survives a merge; otherwise clamp.
 */
export function resolveActiveIndexAfterMerge(
  previousMatches: DocumentFindMatch[],
  previousActiveIndex: number,
  nextMatches: DocumentFindMatch[],
): number {
  if (nextMatches.length === 0) return 0;
  const prev = previousMatches[previousActiveIndex];
  const prevId = prev ? matchIdentity(prev) : null;
  if (prevId) {
    const kept = nextMatches.findIndex((m) => matchIdentity(m) === prevId);
    if (kept >= 0) return kept;
  }
  return Math.min(previousActiveIndex, nextMatches.length - 1);
}

export function rangeWithOverlap(
  segment: WasmUtf16Range,
  documentUtf16Length: number,
  overlap = PROGRESSIVE_OVERLAP_UTF16,
): WasmUtf16Range {
  const location = Math.max(0, segment.location);
  const end = Math.min(
    documentUtf16Length,
    segment.location + segment.length + Math.max(0, overlap),
  );
  return { location, length: Math.max(0, end - location) };
}

/** Debounce for mounted / visible scan from keystroke. */
export const MOUNTED_DEBOUNCE_MS = 250;
/** Debounce for full progressive scan from the same keystroke. */
export const FULL_DEBOUNCE_MS = 700;

export function replaceFindMatchAt(
  markdown: string,
  matchIndex: number,
  query: string,
  replacement: string,
  caseSensitive: boolean,
): string {
  return requireHexabatzCoreWasm().replaceVisibleMatchAt(
    markdown,
    matchIndex,
    query,
    replacement,
    caseSensitive,
  );
}

export function replaceAllFindMatches(
  markdown: string,
  query: string,
  replacement: string,
  caseSensitive: boolean,
): string {
  return requireHexabatzCoreWasm().replaceAllVisibleMatches(
    markdown,
    query,
    replacement,
    caseSensitive,
  );
}

export function firstSegment(match: DocumentFindMatch): WasmUtf16Range | null {
  return match.segments[0] ?? null;
}
