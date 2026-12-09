/** Source-mode (CM6) find decorations and offset mapping. */
import { describe, expect, it } from 'vitest';
import { EditorState } from '@codemirror/state';
import type { DocumentFindMatch } from 'ts-shared';
import {
  FIND_MATCH_ACTIVE_CLASS,
  FIND_MATCH_CLASS,
  buildFindDecorationSet,
  findDecorationsExtension,
  findDecorationsField,
  localFindRangesFromAbsoluteMatches,
  setFindMatchesEffect,
} from './documentFindDecorations';

describe('localFindRangesFromAbsoluteMatches', () => {
  const matches: DocumentFindMatch[] = [
    { segments: [{ location: 0, length: 3 }] }, // aaa
    { segments: [{ location: 8, length: 3 }] }, // ccc
    { segments: [{ location: 16, length: 3 }] }, // eee
  ];
  const markdown = 'aaa\nbbb\nccc\nddd\neee';

  it('maps absolute matches onto the full local document', () => {
    const payload = localFindRangesFromAbsoluteMatches(markdown.length, matches, 1);
    expect(payload.matches).toEqual([
      { from: 0, to: 3 },
      { from: 8, to: 11 },
      { from: 16, to: 19 },
    ]);
    expect(payload.activeIndices).toEqual([1]);
  });

  it('remaps absolute match offsets onto a mounted slice', () => {
    const slice = 'ccc\nddd\neee';
    const payload = localFindRangesFromAbsoluteMatches(slice.length, matches, 1, 8);
    expect(payload.matches).toEqual([
      { from: 0, to: 3 },
      { from: 8, to: 11 },
    ]);
    expect(payload.activeIndices).toEqual([0]);
  });

  it('drops matches that fall entirely before the mounted slice', () => {
    const slice = 'ccc\nddd\neee';
    const payload = localFindRangesFromAbsoluteMatches(slice.length, matches, 0, 8);
    // active "aaa" at absolute 0 is outside the slice — no activeIndices
    expect(payload.matches).toEqual([
      { from: 0, to: 3 },
      { from: 8, to: 11 },
    ]);
    expect(payload.activeIndices).toEqual([]);
  });

  it('marks every segment of a multi-segment active match', () => {
    const softWrapped: DocumentFindMatch[] = [
      {
        segments: [
          { location: 0, length: 9 },
          { location: 10, length: 6 },
        ],
      },
    ];
    const payload = localFindRangesFromAbsoluteMatches(22, softWrapped, 0);
    expect(payload.matches).toEqual([
      { from: 0, to: 9 },
      { from: 10, to: 16 },
    ]);
    expect(payload.activeIndices).toEqual([0, 1]);
  });
});

describe('buildFindDecorationSet', () => {
  it('marks the active range with document-find-match--active', () => {
    const set = buildFindDecorationSet({
      matches: [
        { from: 0, to: 3 },
        { from: 8, to: 11 },
      ],
      activeIndices: [1],
    });
    expect(set.size).toBe(2);

    const classes: string[] = [];
    set.between(0, 20, (_from, _to, value) => {
      const cls = (value.spec as { class?: string }).class;
      if (cls !== undefined) classes.push(cls);
    });
    expect(classes).toContain(FIND_MATCH_CLASS);
    expect(classes).toContain(FIND_MATCH_ACTIVE_CLASS);
  });

  it('returns an empty set when there are no matches', () => {
    const set = buildFindDecorationSet({ matches: [], activeIndices: [] });
    expect(set.size).toBe(0);
  });
});

describe('findDecorationsExtension', () => {
  it('applies setFindMatchesEffect into the decoration field', () => {
    let state = EditorState.create({
      doc: 'aaa\nbbb\nccc',
      extensions: [findDecorationsExtension],
    });
    expect(state.field(findDecorationsField).size).toBe(0);

    state = state.update({
      effects: setFindMatchesEffect.of({
        matches: [
          { from: 0, to: 3 },
          { from: 8, to: 11 },
        ],
        activeIndices: [0],
      }),
    }).state;

    const set = state.field(findDecorationsField);
    expect(set.size).toBe(2);

    const classes: string[] = [];
    set.between(0, 20, (_from, _to, value) => {
      const cls = (value.spec as { class?: string }).class;
      if (cls !== undefined) classes.push(cls);
    });
    expect(classes).toContain(FIND_MATCH_ACTIVE_CLASS);
    expect(classes).toContain(FIND_MATCH_CLASS);

    state = state.update({
      effects: setFindMatchesEffect.of({ matches: [], activeIndices: [] }),
    }).state;
    expect(state.field(findDecorationsField).size).toBe(0);
  });
});

describe('findDecorationsField document changes', () => {
  function ranges(state: EditorState): Array<{ from: number; to: number }> {
    const out: Array<{ from: number; to: number }> = [];
    state.field(findDecorationsField).between(0, state.doc.length, (from, to) => {
      out.push({ from, to });
    });
    return out;
  }

  function withMatches(doc: string, matches: Array<{ from: number; to: number }>): EditorState {
    return EditorState.create({ doc, extensions: [findDecorationsExtension] }).update({
      effects: setFindMatchesEffect.of({ matches, activeIndices: [0] }),
    }).state;
  }

  it('maps existing marks through an edit before them', () => {
    const state = withMatches('aaa bbb ccc', [{ from: 4, to: 7 }]);

    const next = state.update({ changes: { from: 0, insert: 'XX' } }).state;
    expect(ranges(next)).toEqual([{ from: 6, to: 9 }]);
  });

  it('keeps marks that an edit after them does not touch', () => {
    const state = withMatches('aaa bbb ccc', [{ from: 0, to: 3 }]);

    const next = state.update({ changes: { from: 11, insert: '!' } }).state;
    expect(ranges(next)).toEqual([{ from: 0, to: 3 }]);
  });

  it('drops a mark whose text was deleted', () => {
    const state = withMatches('aaa bbb ccc', [{ from: 4, to: 7 }]);

    const next = state.update({ changes: { from: 3, to: 8 } }).state;
    expect(ranges(next)).toEqual([]);
  });

  it('lets an effect in the same transaction replace the mapped marks', () => {
    // Characterization: the effect payload is built against the post-change document
    // and wins over the mapped set. Both app dispatch sites send effect-only transactions.
    const state = withMatches('aaa bbb ccc', [{ from: 4, to: 7 }]);

    const next = state.update({
      changes: { from: 0, insert: 'XX' },
      effects: setFindMatchesEffect.of({ matches: [{ from: 0, to: 2 }], activeIndices: [] }),
    }).state;
    expect(ranges(next)).toEqual([{ from: 0, to: 2 }]);
  });
});
