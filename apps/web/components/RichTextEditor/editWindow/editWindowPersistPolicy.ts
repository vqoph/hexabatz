/**
 * Guards against treating edit-window remounts / TipTap round-trips as real
 * edits that would flush a truncated slice into the full document store.
 *
 * Mirrors iOS `applyMountedBufferEdit` (skip when local === mounted) and adds
 * a hard length floor so a partial serialize cannot shrink the assembled body.
 */

export type EditWindowPersistDecision =
  { action: 'ignore' } | { action: 'splice'; localMarkdown: string };

/**
 * Decide whether an editor markdown payload should be spliced into the full
 * document. `mountedMarkdown` must be the TipTap echo baseline (serialize after
 * remount), not the raw WASM slice — those differ by round-trip noise and would
 * otherwise look like edits on every scroll remount / getMarkdown assemble.
 */
export function decideEditWindowPersist(args: {
  localMarkdown: string;
  mountedMarkdown: string;
}): EditWindowPersistDecision {
  const { localMarkdown, mountedMarkdown } = args;

  if (localMarkdown === mountedMarkdown) {
    return { action: 'ignore' };
  }

  // Trailing whitespace / blank-line only drift after remount.
  if (localMarkdown.trimEnd() === mountedMarkdown.trimEnd()) {
    return { action: 'ignore' };
  }

  // Never replace a long mounted range with a much shorter local buffer.
  // That is the scroll→truncate failure mode (slice / partial serialize).
  if (mountedMarkdown.length > 0 && localMarkdown.length < mountedMarkdown.length * 0.5) {
    return { action: 'ignore' };
  }

  return { action: 'splice', localMarkdown };
}

/**
 * Refuse to publish an assembled body that shrank sharply without an explicit
 * user delete of that magnitude. Prevents autosave from locking in truncation.
 */
export function shouldRejectAssembledBodyShrink(args: {
  previousFull: string;
  nextFull: string;
}): boolean {
  const { previousFull, nextFull } = args;
  if (previousFull.length === 0) return false;
  if (nextFull.length >= previousFull.length) return false;
  // >25% sudden loss is not a normal keystroke; scroll remount bugs land here.
  return nextFull.length < previousFull.length * 0.75;
}
