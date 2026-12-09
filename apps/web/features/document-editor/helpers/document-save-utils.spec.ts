import { describe, expect, it } from 'vitest';
import {
  conflictPayloadFromError,
  decideConflictCodexSaveRetry,
  decideConflictRetry,
  decideConflictSaveRetry,
  isBodyUnchangedSinceLastSave,
  isConflictError,
  notesCompatibleWithCapabilities,
  notesEqual,
  prepareBodyForSave,
  shouldSkipFocusedContentRebind,
} from './document-save-utils';
import { DocumentNoteRecord, type CodexFile } from 'ts-shared';

describe('document-save-utils', () => {
  it('prunes notes for plain / cited-only capabilities', () => {
    const notes = [
      { id: 'cited', body: 'a' },
      { id: 'free', body: 'b' },
    ] as DocumentNoteRecord[];
    const body = 'See [1](note:cited).';

    expect(notesCompatibleWithCapabilities(notes, body, { canHaveNotes: false })).toEqual([]);

    expect(notesCompatibleWithCapabilities(notes, body, { canHaveNotes: true })).toEqual([
      { id: 'cited', body: 'a' },
    ]);
  });

  it('detects RTK 409 conflict errors', () => {
    expect(isConflictError({ status: 409, data: { serverRevision: 3 } })).toBe(true);
    expect(isConflictError({ status: 423, data: {} })).toBe(false);
  });

  it('extracts serverRevision from conflict payload', () => {
    expect(
      conflictPayloadFromError({
        status: 409,
        data: {
          message: 'Document revision conflict',
          serverRevision: 12,
          serverUpdatedAt: '2026-07-31T12:00:00.000Z',
        },
      }),
    ).toEqual({
      message: 'Document revision conflict',
      serverRevision: 12,
      serverUpdatedAt: '2026-07-31T12:00:00.000Z',
    });
    expect(conflictPayloadFromError({ status: 409, data: {} })).toBeNull();
  });

  it('compares notes and unchanged body', () => {
    const notes = [{ id: 'a', body: '' }] as DocumentNoteRecord[];
    expect(notesEqual(notes, [{ id: 'a', body: '' }] as DocumentNoteRecord[])).toBe(true);
    expect(isBodyUnchangedSinceLastSave('hello', notes, 'hello', notes)).toBe(true);
    expect(isBodyUnchangedSinceLastSave('hello world', notes, 'hello', notes)).toBe(false);
  });

  it('skips focused content rebind in visual or source mode', () => {
    expect(
      shouldSkipFocusedContentRebind({
        mode: 'visual',
        isVisualFocused: true,
        isSourceFocused: false,
      }),
    ).toBe(true);
    expect(
      shouldSkipFocusedContentRebind({
        mode: 'source',
        isVisualFocused: false,
        isSourceFocused: true,
      }),
    ).toBe(true);
    expect(
      shouldSkipFocusedContentRebind({
        mode: 'visual',
        isVisualFocused: false,
        isSourceFocused: false,
      }),
    ).toBe(false);
  });

  it('prepareBodyForSave normalizes then renumbers note links', () => {
    const notes = [{ id: 'n1', body: 'x' }] as DocumentNoteRecord[];
    const calls: string[] = [];
    const result = prepareBodyForSave('raw body', notes, {
      normalizeCanonicalMarkdown: (md) => {
        calls.push(`canon:${md}`);
        return `canon(${md})`;
      },
      normalizeNoteLinkLabels: (md) => {
        calls.push(`labels:${md}`);
        return `labels(${md})`;
      },
      renumberNoteLinks: (md, n) => {
        calls.push(`renumber:${md}:${n.length}`);
        return `renumbered(${md})`;
      },
    });
    expect(result).toBe('renumbered(labels(canon(raw body)))');
    expect(calls).toEqual([
      'canon:raw body',
      'labels:canon(raw body)',
      'renumber:labels(canon(raw body)):1',
    ]);
  });

  it('decideConflictRetry / decideConflictSaveRetry choose retry / noop / stale', () => {
    const notes = [{ id: 'a', body: '' }] as DocumentNoteRecord[];
    expect(
      decideConflictRetry({
        serverRevision: null,
        localUnchangedSinceLastSave: false,
      }),
    ).toBe('stale');
    expect(
      decideConflictSaveRetry({
        serverRevision: null,
        renumberedBody: 'x',
        notes,
        lastSavedBody: 'x',
        lastSavedNotes: notes,
      }),
    ).toBe('stale');
    expect(
      decideConflictSaveRetry({
        serverRevision: 5,
        renumberedBody: 'same',
        notes,
        lastSavedBody: 'same',
        lastSavedNotes: notes,
      }),
    ).toBe('noop');
    expect(
      decideConflictSaveRetry({
        serverRevision: 5,
        renumberedBody: 'new',
        notes,
        lastSavedBody: 'old',
        lastSavedNotes: notes,
      }),
    ).toBe('retry');
  });

  it('decideConflictCodexSaveRetry mirrors body conflict decisions', () => {
    const empty: CodexFile = { cards: [], relations: [] };
    const withCard: CodexFile = {
      cards: [
        {
          id: 'c1',
          title: 'A',
          body: '',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
          order: 0,
        },
      ],
      relations: [],
    };
    expect(
      decideConflictCodexSaveRetry({
        serverRevision: null,
        codex: withCard,
        lastSavedCodex: empty,
      }),
    ).toBe('stale');
    expect(
      decideConflictCodexSaveRetry({
        serverRevision: 4,
        codex: empty,
        lastSavedCodex: empty,
      }),
    ).toBe('noop');
    expect(
      decideConflictCodexSaveRetry({
        serverRevision: 4,
        codex: withCard,
        lastSavedCodex: empty,
      }),
    ).toBe('retry');
  });
});
