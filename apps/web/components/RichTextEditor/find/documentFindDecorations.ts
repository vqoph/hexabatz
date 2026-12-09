import { StateEffect, StateField, type Extension } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';
import type { DocumentFindMatch } from 'ts-shared';

/** CSS class for inactive find match marks (source + visual). */
export const FIND_MATCH_CLASS = 'document-find-match';
/** CSS class for the active find match (includes {@link FIND_MATCH_CLASS}). */
export const FIND_MATCH_ACTIVE_CLASS = 'document-find-match document-find-match--active';

/**
 * Payload for updating source-mode find match decorations.
 */
export type SetFindMatchesEffectValue = {
  /** Local document offsets (CM6 positions) for each match range. */
  matches: ReadonlyArray<{ from: number; to: number }>;
  /**
   * Indices into `matches` belonging to the active match (every segment).
   * Empty when there is no active match in the mounted slice.
   */
  activeIndices: ReadonlyArray<number>;
};

/** Dispatch to refresh find match marks in the source editor. */
export const setFindMatchesEffect = StateEffect.define<SetFindMatchesEffectValue>();

const matchMark = Decoration.mark({ class: FIND_MATCH_CLASS });
const activeMark = Decoration.mark({ class: FIND_MATCH_ACTIVE_CLASS });

/**
 * Build a {@link DecorationSet} from local find ranges.
 * Ranges must be sorted by `from` (unsorted input is sorted here).
 */
export function buildFindDecorationSet(value: SetFindMatchesEffectValue): DecorationSet {
  const { matches, activeIndices } = value;
  if (matches.length === 0) {
    return Decoration.none;
  }

  const active = new Set(activeIndices);
  const ranges = [];
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i]!;
    if (match.to <= match.from) continue;
    const mark = active.has(i) ? activeMark : matchMark;
    ranges.push(mark.range(match.from, match.to));
  }

  if (ranges.length === 0) {
    return Decoration.none;
  }
  return Decoration.set(ranges, true);
}

function clampLocalIndex(localLength: number, index: number): number {
  if (index <= 0) return 0;
  if (index >= localLength) return localLength;
  return index;
}

/**
 * Map absolute UTF-16 find matches onto the mounted source slice (CM6 local offsets).
 *
 * Segments entirely outside `[absoluteOffsetBase, absoluteOffsetBase + localLength)`
 * are dropped. `activeIndices` lists every kept range of the active match.
 */
export function localFindRangesFromAbsoluteMatches(
  localLength: number,
  matches: ReadonlyArray<DocumentFindMatch>,
  activeMatchIndex: number,
  absoluteOffsetBase = 0,
): SetFindMatchesEffectValue {
  const localMatches: { from: number; to: number }[] = [];
  const activeIndices: number[] = [];

  matches.forEach((match, matchIndex) => {
    for (const segment of match.segments) {
      const localLoc = segment.location - absoluteOffsetBase;
      if (localLoc + segment.length <= 0 || localLoc >= localLength) {
        continue;
      }
      const from = clampLocalIndex(localLength, Math.max(0, localLoc));
      const to = clampLocalIndex(localLength, Math.min(localLength, localLoc + segment.length));
      if (to <= from) continue;
      if (matchIndex === activeMatchIndex) {
        activeIndices.push(localMatches.length);
      }
      localMatches.push({ from, to });
    }
  });

  return { matches: localMatches, activeIndices };
}

/** Clear all source-mode find decorations on a CodeMirror view. */
export function clearFindDecorations(view: EditorView): void {
  view.dispatch({
    effects: setFindMatchesEffect.of({ matches: [], activeIndices: [] }),
  });
}

/** State field holding the current find {@link DecorationSet} (exported for tests). */
export const findDecorationsField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setFindMatchesEffect)) {
        return buildFindDecorationSet(effect.value);
      }
    }
    if (tr.docChanged) {
      return decorations.map(tr.changes);
    }
    return decorations;
  },
  provide: (field) => EditorView.decorations.from(field),
});

/**
 * Source-mode find decorations: marks with {@link FIND_MATCH_CLASS} /
 * {@link FIND_MATCH_ACTIVE_CLASS}, driven by {@link setFindMatchesEffect}.
 *
 * Kept as a named export for SourceEditor (same value as the state field).
 */
export const findDecorationsExtension: Extension = findDecorationsField;
