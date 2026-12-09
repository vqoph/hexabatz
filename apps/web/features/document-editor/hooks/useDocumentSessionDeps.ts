import { useMemo } from 'react';
import type { DocumentLockValue } from '../context/lock';
import type { DocumentSessionRefs, DocumentSessionSetters } from '../types/session';
import type { DocumentWorkingCopyState } from './useDocumentWorkingCopy';
import type { DocumentSyncCodexHandle, DocumentSyncEditorHandle } from './useDocumentSync';

type UseDocumentSessionDepsParams = {
  workingCopy: DocumentWorkingCopyState;
  lock: DocumentLockValue;
  editor: DocumentSyncEditorHandle;
  codex: DocumentSyncCodexHandle;
};

/** Stable ref/setter bags passed into save + metadata lifecycle hooks. */
export function useDocumentSessionDeps(params: UseDocumentSessionDepsParams): {
  refs: DocumentSessionRefs;
  setters: DocumentSessionSetters;
} {
  const { workingCopy, lock, editor, codex } = params;

  const {
    notesRef,
    revisionRef,
    metaRef,
    lastSavedContentRef,
    lastSavedNotesRef,
    codexRef,
    lastSavedCodexRef,
    setContent,
    setNotes,
    setActiveNoteId,
    setMetadata,
    setApiPageCount,
  } = workingCopy;

  const { holdsLockRef, renewTimerRef, setHoldsLock, setLockedByOther } = lock;
  const { editorApiRef } = editor;
  const { setCodex } = codex;

  const refs = useMemo(
    (): DocumentSessionRefs => ({
      notesRef,
      revisionRef,
      metaRef,
      editorApiRef,
      lastSavedContentRef,
      lastSavedNotesRef,
      codexRef,
      lastSavedCodexRef,
      holdsLockRef,
      renewTimerRef,
    }),
    [
      notesRef,
      revisionRef,
      metaRef,
      editorApiRef,
      lastSavedContentRef,
      lastSavedNotesRef,
      codexRef,
      lastSavedCodexRef,
      holdsLockRef,
      renewTimerRef,
    ],
  );

  const setters = useMemo(
    (): DocumentSessionSetters => ({
      setContent,
      setNotes,
      setCodex,
      setActiveNoteId,
      setMetadata,
      setApiPageCount,
      setHoldsLock,
      setLockedByOther,
    }),
    [
      setContent,
      setNotes,
      setCodex,
      setActiveNoteId,
      setMetadata,
      setApiPageCount,
      setHoldsLock,
      setLockedByOther,
    ],
  );

  return { refs, setters };
}
