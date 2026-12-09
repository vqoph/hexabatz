import { beforeAll, describe, expect, it } from 'vitest';
import {
  notesFromServerDocument,
  remoteEditorSnapshotFromDocument,
  shouldRehydrateEditorFromServer,
} from './document-editor-helpers';
import type { DocumentResponseDto } from '@/store/api/generated';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import type { DocumentNoteRecord } from 'ts-shared';

describe('shouldRehydrateEditorFromServer', () => {
  it('re-hydrates when the server advanced past the local revision and no unsaved edits', () => {
    // e.g. a Google Docs sync imported new layout/typography server-side.
    expect(shouldRehydrateEditorFromServer(5, 4, false)).toBe(true);
  });

  it('does not clobber unsaved local edits for the lock holder', () => {
    expect(
      shouldRehydrateEditorFromServer(5, 4, true, { isReadOnly: false, holdsLock: true }),
    ).toBe(false);
  });

  it('prefers server for dirty read-only peers', () => {
    expect(
      shouldRehydrateEditorFromServer(5, 4, true, { isReadOnly: true, holdsLock: false }),
    ).toBe(true);
  });

  it('prefers server when this client does not hold the lock', () => {
    expect(
      shouldRehydrateEditorFromServer(5, 4, true, { isReadOnly: false, holdsLock: false }),
    ).toBe(true);
  });

  it('is a no-op when revisions match (e.g. right after our own save)', () => {
    expect(shouldRehydrateEditorFromServer(4, 4, false)).toBe(false);
  });

  it('never re-hydrates from a stale/older server revision', () => {
    expect(shouldRehydrateEditorFromServer(3, 4, false)).toBe(false);
  });
});

describe('remoteEditorSnapshotFromDocument', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  const note = {
    id: 'n1',
    body: 'a note',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  } as DocumentNoteRecord;

  it('maps body/notes/revision from a GET document for remote apply', () => {
    const loaded = {
      id: 'doc-1',
      title: 'Hello',
      revision: 7,
      body: 'See [1](note:n1).',
      notes: [note],
      language: 'en',
      documentType: 'publication',
      typography: 'literata',
      pageLayout: { preset: 'a4' },
      pageCount: 3,
    } as DocumentResponseDto;

    const snap = remoteEditorSnapshotFromDocument(loaded);
    expect(snap.body).toBe('See [1](note:n1).');
    expect(snap.revision).toBe(7);
    expect(snap.metadata.title).toBe('Hello');
    expect(snap.pageCount).toBe(3);
    expect(snap.notes).toEqual([note]);
  });

  it('keeps server notes even when the body has no citation markers', () => {
    // Regression: citation pruning on rehydrate emptied the notes panel while the
    // body text still updated (own-save / iOS trust the GET notes sidecar).
    const loaded = {
      id: 'doc-1',
      title: 'Hello',
      revision: 7,
      body: '# Peer save',
      notes: [note],
      language: 'en',
      documentType: 'publication',
      typography: 'literata',
      pageLayout: { preset: 'a4' },
    } as DocumentResponseDto;

    expect(remoteEditorSnapshotFromDocument(loaded).notes).toEqual([note]);
  });

  it('keeps prior notes when GET omits the notes field', () => {
    const loaded = {
      id: 'doc-1',
      title: 'Hello',
      revision: 8,
      body: 'Updated body [1](note:n1).',
      language: 'en',
      documentType: 'publication',
      typography: 'literata',
      pageLayout: { preset: 'a4' },
    } as DocumentResponseDto;

    const snap = remoteEditorSnapshotFromDocument(loaded, { previousNotes: [note] });
    expect(snap.notes).toEqual([note]);
    expect(snap.body).toBe('Updated body [1](note:n1).');
  });

  it('clears notes for plain documents', () => {
    const loaded = {
      id: 'doc-1',
      title: 'Hello',
      revision: 2,
      body: 'plain',
      notes: [note],
      language: 'en',
      documentType: 'plain',
      typography: 'literata',
      pageLayout: { preset: 'a4' },
    } as DocumentResponseDto;

    expect(remoteEditorSnapshotFromDocument(loaded).notes).toEqual([]);
  });

  it('defaults missing body to empty string', () => {
    const loaded = {
      id: 'doc-1',
      title: 'T',
      revision: 1,
      language: 'en',
      documentType: 'publication',
      typography: 'literata',
      pageLayout: { preset: 'a4' },
    } as DocumentResponseDto;
    expect(remoteEditorSnapshotFromDocument(loaded).body).toBe('');
  });
});

describe('notesFromServerDocument', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('returns server notes for publication and previous notes when omitted', () => {
    const notes = [{ id: 'n1', body: 'x' }] as DocumentNoteRecord[];
    expect(notesFromServerDocument('publication', notes)).toEqual(notes);
    expect(notesFromServerDocument('publication', undefined, notes)).toEqual(notes);
    expect(notesFromServerDocument('plain', notes)).toEqual([]);
  });
});
