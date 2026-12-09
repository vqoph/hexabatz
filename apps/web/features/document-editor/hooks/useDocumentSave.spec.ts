/**
 * @vitest-environment happy-dom
 *
 * A queued manual save must not be replaced by a later auto save (checkpointMode).
 */
import { act, createElement, useEffect, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_DOCUMENT_EDITOR_ADDONS,
  EMPTY_CODEX_FILE,
  type CodexFile,
  type DocumentNoteRecord,
} from 'ts-shared';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import type { DocumentMetadata } from '@/lib/document-editor/public-types';
import type { DocumentSessionRefs, DocumentSessionSetters } from '../types/session';
import { useDocumentSave } from './useDocumentSave';

const putDocument = vi.fn();

vi.mock('@/store/store', () => ({
  usePutDocumentMutation: () => [putDocument],
}));

vi.mock('@/providers/ToastProvider', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('@/i18n/hooks', () => ({
  useTranslations: () => (key: string) => key,
}));

const meta: DocumentMetadata = {
  title: 'Doc',
  author: '',
  language: 'en',
  typography: 'literata',
  pageLayout: { preset: 'a4' },
  documentType: 'publication',
  editorAddons: DEFAULT_DOCUMENT_EDITOR_ADDONS,
};

function ref<T>(value: T): { current: T } {
  return { current: value };
}

type HookApi = ReturnType<typeof useDocumentSave>;

function SaveHarness({
  content,
  notes,
  codex,
  refs,
  setters,
  onReady,
}: {
  content: string;
  notes: DocumentNoteRecord[];
  codex: CodexFile;
  refs: DocumentSessionRefs;
  setters: DocumentSessionSetters;
  onReady: (api: HookApi) => void;
}): ReactElement | null {
  const api = useDocumentSave({
    documentId: 'doc-1',
    isReadOnly: false,
    content,
    notes,
    codex,
    refs,
    setters,
    stopRenewLoop: () => undefined,
    startRenewLoop: () => undefined,
  });
  useEffect(() => {
    onReady(api);
  });
  return null;
}

describe('useDocumentSave', () => {
  let root: Root | undefined;
  let host: HTMLDivElement | undefined;

  beforeAll(async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    await ensureHexabatzCoreWasmNode();
  });

  beforeEach(() => {
    putDocument.mockReset();
    putDocument.mockImplementation(() => ({
      unwrap: () =>
        Promise.resolve({
          id: 'doc-1',
          revision: 2,
          body: 'manual-body',
          notes: [],
          documentType: 'publication',
        }),
    }));
  });

  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
    root = undefined;
    host = undefined;
  });

  it('keeps a queued manual save when a later auto save is scheduled before drain', async () => {
    const notes: DocumentNoteRecord[] = [];
    const codex: CodexFile = { ...EMPTY_CODEX_FILE };
    const refs: DocumentSessionRefs = {
      notesRef: ref(notes),
      revisionRef: ref(1),
      metaRef: ref(meta),
      editorApiRef: ref(null),
      lastSavedContentRef: ref('baseline'),
      lastSavedNotesRef: ref(notes),
      codexRef: ref(codex),
      lastSavedCodexRef: ref(codex),
      holdsLockRef: ref(true),
      renewTimerRef: ref(null),
    };
    const setters: DocumentSessionSetters = {
      setContent: vi.fn(),
      setNotes: vi.fn(),
      setCodex: vi.fn(),
      setActiveNoteId: vi.fn(),
      setMetadata: vi.fn(),
      setApiPageCount: vi.fn(),
      setHoldsLock: vi.fn(),
      setLockedByOther: vi.fn(),
    };

    const apiBox: { current: HookApi | null } = { current: null };
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    act(() => {
      root?.render(
        createElement(SaveHarness, {
          content: 'baseline',
          notes,
          codex,
          refs,
          setters,
          onReady: (next) => {
            apiBox.current = next;
          },
        }),
      );
    });
    const api = apiBox.current;
    if (api === null) throw new Error('useDocumentSave did not mount');

    // Queue manual, then auto, before the first drain runs — auto must not clobber manual.
    const manualPromise = api.saveDocument('manual-body', notes, codex, 'manual');
    const autoPromise = api.saveDocument('auto-body', notes, codex, 'auto');
    await act(async () => {
      await Promise.all([manualPromise, autoPromise]);
    });

    expect(putDocument).toHaveBeenCalled();
    const modes = putDocument.mock.calls.map(
      (call) => call[0]?.putDocumentDto?.checkpointMode as string | undefined,
    );
    expect(modes).toContain('manual');
    expect(modes[0]).toBe('manual');
    // Body of the queued manual checkpoint (not the later auto overwrite).
    expect(putDocument.mock.calls[0]?.[0]?.putDocumentDto?.body).toContain('manual');
  });
});
