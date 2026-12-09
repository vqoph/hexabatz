/** Pure policy for PageFlow debounced doc-change path (unit-testable). */

export type PageFlowDebouncedAction = 'remapOnly' | 'paginate';

/**
 * Focused typing → remap only; unfocused → paginate after debounce.
 * Structural remounts (edit-window shift / outline jump) always paginate —
 * mapping old breaks onto a replaced doc leaves window-local / stale counts.
 */
export function pageFlowDebouncedAction(
  isFocused: boolean,
  kind: 'typing' | 'remount' = 'typing',
): PageFlowDebouncedAction {
  if (kind === 'remount') return 'paginate';
  return isFocused ? 'remapOnly' : 'paginate';
}

/** Mid-focus idle full paginate is disabled on long documents. */
export const allowsIdleFullPaginateWhileFocused = false;

/** Resize / style churn while typing must not schedule a full PageFlow recompute. */
export function shouldSkipIdlePaginateWhileFocused(isFocused: boolean): boolean {
  return isFocused && !allowsIdleFullPaginateWhileFocused;
}

/**
 * Why a canvas/document asked PageFlow to run.
 * `idle` is typing/endnotes debounce and must not paginate while focused.
 * `geometry` is view-mode / format; `remount` is an edit-window slice replace.
 */
export type PageFlowRequestKind = 'idle' | 'geometry' | 'remount';

export function pageFlowRequestKindFromEvent(event: Event): PageFlowRequestKind {
  const detail = (event as CustomEvent<{ kind?: PageFlowRequestKind }>).detail;
  if (detail?.kind === 'geometry' || detail?.kind === 'remount') {
    return detail.kind;
  }
  return 'idle';
}

export function shouldHonorPageFlowRequest(
  isFocused: boolean,
  kind: PageFlowRequestKind = 'idle',
): boolean {
  if (kind === 'geometry' || kind === 'remount') return true;
  return !shouldSkipIdlePaginateWhileFocused(isFocused);
}

/** Measure inputs only — provider / apiPageCount must not retrigger layout. */
export function pageFlowDestinationGeometryKey(dest: {
  pageLayout: unknown;
  typographyId: unknown;
  locale: unknown;
}): string {
  return JSON.stringify({
    pageLayout: dest.pageLayout,
    typographyId: dest.typographyId,
    locale: dest.locale,
  });
}

/**
 * Heuristic: edit-window remounts replace a large slice; keystrokes change little.
 * Used so focused outline jumps still trigger a full PageFlow remeasure.
 */
export function isStructuralDocRemount(
  prevContentSize: number,
  nextContentSize: number,
  minDelta = 500,
): boolean {
  return Math.abs(nextContentSize - prevContentSize) >= minDelta;
}
