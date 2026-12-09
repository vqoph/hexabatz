import { useCallback } from 'react';
import type { SaveStatus } from '@/lib/document-editor/save-status';
import type { CodexFile, DocumentNoteRecord } from 'ts-shared';
import type { DocumentMetadata } from '@/lib/document-editor/public-types';
import type { useDocumentCodexInternals } from '@/features/codex/context/codex';
import type { DocumentLockValue } from '../context/lock';
import type { useEditorBridgeInternals } from '../context/editor-bridge';
import { useDocumentEvents } from './useDocumentEvents';
import { useDocumentMetadataSave } from './useDocumentMetadataSave';
import { useDocumentSave } from './useDocumentSave';
import { useDocumentSessionCrossBindings } from './useDocumentSessionCrossBindings';
import { useDocumentSessionDeps } from './useDocumentSessionDeps';
import type { DocumentWorkingCopyState } from './useDocumentWorkingCopy';

export type DocumentSyncEditorHandle = ReturnType<typeof useEditorBridgeInternals>;
export type DocumentSyncCodexHandle = ReturnType<typeof useDocumentCodexInternals>;

export type UseDocumentSyncParams = {
  documentId: string;
  currentUserId: string;
  workingCopy: DocumentWorkingCopyState;
  lock: DocumentLockValue;
  editor: DocumentSyncEditorHandle;
  codex: DocumentSyncCodexHandle;
};

export type DocumentSyncApi = {
  saveStatus: SaveStatus;
  hasUnsavedChanges: boolean;
  markDirty: () => void;
  acknowledgeRemoteSync: () => void;
  rememberPersisted: (body: string, notes: DocumentNoteRecord[], codex: CodexFile) => void;
  saveDocument: (contentToSave: string, notesToSave: DocumentNoteRecord[]) => Promise<void>;
  handleAutoSave: (content: string) => void;
  /** Composed body+codex save; undefined when read-only. */
  onSave: (() => Promise<void>) | undefined;
  updateMetadata: (next: DocumentMetadata) => Promise<void>;
  isUpdatingMetadata: boolean;
};

/**
 * Sync façade: save pipeline, events stream, working-copy/codex bindings, metadata PATCH.
 * Call from DocumentSessionProvider after working copy + lock/bridge/codex are ready.
 */
export function useDocumentSync({
  documentId,
  currentUserId,
  workingCopy,
  lock,
  editor,
  codex: codexHandle,
}: UseDocumentSyncParams): DocumentSyncApi {
  const { content, notes, activeNoteId } = workingCopy;
  const { isReadOnly, stopRenewLoop, startRenewLoop } = lock;
  const { codex, saveCodexNow } = codexHandle;

  const { refs, setters } = useDocumentSessionDeps({
    workingCopy,
    lock,
    editor,
    codex: codexHandle,
  });

  const {
    saveStatus,
    hasUnsavedChanges,
    markDirty,
    acknowledgeRemoteSync,
    rememberPersisted,
    saveDocument,
    handleAutoSave,
    handleSave,
  } = useDocumentSave({
    documentId,
    isReadOnly,
    content,
    notes,
    codex,
    refs,
    setters,
    stopRenewLoop,
    startRenewLoop,
  });

  useDocumentSessionCrossBindings({
    workingCopy,
    lock,
    editor,
    codex: codexHandle,
    save: { hasUnsavedChanges, rememberPersisted, acknowledgeRemoteSync },
  });

  useDocumentEvents({
    documentId,
    currentUserId,
    lock,
    workingCopy,
    hasUnsavedChanges,
  });

  const { isUpdatingMetadata, updateMetadata } = useDocumentMetadataSave({
    documentId,
    isReadOnly,
    activeNoteId,
    refs,
    setters,
    saveDocument,
  });

  const onSave = useCallback(async () => {
    await handleSave();
    await saveCodexNow();
  }, [handleSave, saveCodexNow]);

  return {
    saveStatus,
    hasUnsavedChanges,
    markDirty,
    acknowledgeRemoteSync,
    rememberPersisted,
    saveDocument,
    handleAutoSave,
    onSave: isReadOnly ? undefined : onSave,
    updateMetadata,
    isUpdatingMetadata,
  };
}
