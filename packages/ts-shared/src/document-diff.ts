/**
 * Line-diff types + thin wrappers over hexabatz-core WASM.
 *
 * SoT: `packages/core/src/document_diff/`. Call sites keep importing these
 * helpers; they require a loaded WASM module (`requireHexabatzCoreWasm`) —
 * no TypeScript algorithm fallback.
 */

import { requireHexabatzCoreWasm } from './wasm/core-api';

/** Line-diff types mirrored from `packages/core` document_diff (web history viewer). */

export type DiffLineKind = 'equal' | 'add' | 'remove';

export type DiffLine = {
  kind: DiffLineKind;
  text: string;
  leftLine?: number;
  rightLine?: number;
};

/** Marker for a collapsed run of unchanged lines in the diff viewer. */
export type DiffCollapseLine = {
  kind: 'collapse';
  omittedCount: number;
};

export type DiffDisplayLine = DiffLine | DiffCollapseLine;

export type DiffSummary = {
  additions: number;
  deletions: number;
};

/** Unchanged lines kept before/after each change hunk (`DEFAULT_DIFF_CONTEXT`). */
export const DEFAULT_DIFF_CONTEXT = 3;

/** Line diff (LCS) for history preview (core SoT). */
export function diffLines(before: string, after: string): DiffLine[] {
  return requireHexabatzCoreWasm().diffLines(before, after);
}

export function summarizeDiff(lines: DiffLine[]): DiffSummary {
  return requireHexabatzCoreWasm().summarizeDiff(lines);
}

/**
 * Truncate long unchanged runs for display: keep `context` equal lines around
 * changes and replace the middle with a collapse marker.
 */
export function collapseUnchangedLines(
  lines: DiffLine[],
  context: number = DEFAULT_DIFF_CONTEXT,
): DiffDisplayLine[] {
  return requireHexabatzCoreWasm().collapseUnchangedLines(lines, context);
}
