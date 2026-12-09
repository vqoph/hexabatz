import { useEffect, useRef } from 'react';
import type { CodexFile, DocumentNoteRecord } from 'ts-shared';
import type { DocumentLockValue } from '../context/lock';
import type { DocumentWorkingCopyState } from './useDocumentWorkingCopy';
import type { DocumentSyncCodexHandle, DocumentSyncEditorHandle } from './useDocumentSync';

type UseDocumentSessionCrossBindingsParams = {
  workingCopy: DocumentWorkingCopyState;
  lock: DocumentLockValue;
  editor: DocumentSyncEditorHandle;
  codex: DocumentSyncCodexHandle;
  save: {
    hasUnsavedChanges: boolean;
    rememberPersisted: (body: string, notes: DocumentNoteRecord[], codex: CodexFile) => void;
    acknowledgeRemoteSync: () => void;
  };
};

/**
 * Wires working-copy apply deps, codex persist callback, and codex→ref sync.
 * Call from the session provider after save + working copy are ready.
 */
export function useDocumentSessionCrossBindings(
  params: UseDocumentSessionCrossBindingsParams,
): void {
  const { workingCopy, lock, editor, codex: codexHandle, save } = params;

  const { lastSavedContentRef, lastSavedNotesRef, bindApplyDeps, syncCodexRef } = workingCopy;
  const { isReadOnly, holdsLockRef } = lock;
  const { editorApiRef } = editor;
  const { codex, setCodex, bindOnCodexPersisted } = codexHandle;
  const { hasUnsavedChanges, rememberPersisted, acknowledgeRemoteSync } = save;

  const isReadOnlyRef = useRef(isReadOnly);
  const hasUnsavedChangesRef = useRef(hasUnsavedChanges);
  useEffect(() => {
    isReadOnlyRef.current = isReadOnly;
  }, [isReadOnly]);
  useEffect(() => {
    hasUnsavedChangesRef.current = hasUnsavedChanges;
  }, [hasUnsavedChanges]);

  useEffect(() => {
    bindApplyDeps({
      setCodex,
      rememberPersisted,
      acknowledgeRemoteSync,
      isReadOnlyRef,
      hasUnsavedChangesRef,
      holdsLockRef,
      editorApiRef,
    });
  }, [
    bindApplyDeps,
    setCodex,
    rememberPersisted,
    acknowledgeRemoteSync,
    holdsLockRef,
    editorApiRef,
  ]);

  useEffect(() => {
    bindOnCodexPersisted((savedCodex) => {
      rememberPersisted(lastSavedContentRef.current, lastSavedNotesRef.current, savedCodex);
    });
  }, [bindOnCodexPersisted, rememberPersisted, lastSavedContentRef, lastSavedNotesRef]);

  useEffect(() => {
    syncCodexRef(codex);
  }, [codex, syncCodexRef]);
}
