import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import { usePutDocumentCodexMutation } from '@/store/api/generated';
import type { DocumentCodexPutResult } from '@/store/api/enhancements';
import type { SaveStatus } from '@/lib/document-editor/save-status';
import { useToast } from '@/providers/ToastProvider';
import { useTranslations } from '@/i18n/hooks';
import {
  codexEqual,
  conflictPayloadFromError,
  decideConflictCodexSaveRetry,
  isConflictError,
} from '@/features/document-editor/helpers/document-save-utils';
import { lockHeldFromError } from '@/features/document-editor/helpers/document-editor-helpers';
import { codexFromDto, codexToDto } from '@/lib/codex/codex-mappers';
import type { CodexFile } from 'ts-shared';

type UseCodexPersistenceParams = {
  documentId: string;
  isReadOnly: boolean;
  canHaveCodex: boolean;
  revisionRef: RefObject<number>;
  live: { codex: CodexFile; codexRef: RefObject<CodexFile> };
  persisted: {
    persistedCodex: CodexFile;
    persistedCodexRef: RefObject<CodexFile>;
    setPersistedCodex: Dispatch<SetStateAction<CodexFile>>;
  };
  onCodexPersisted?: (codex: CodexFile) => void;
};

export function useCodexPersistence({
  documentId,
  isReadOnly,
  canHaveCodex,
  revisionRef,
  live,
  persisted,
  onCodexPersisted,
}: UseCodexPersistenceParams) {
  const { codex, codexRef } = live;
  const { persistedCodex, persistedCodexRef, setPersistedCodex } = persisted;

  const t = useTranslations();
  const { showToast } = useToast();
  const [codexSaveStatus, setCodexSaveStatus] = useState<SaveStatus>({ type: 'idle' });
  const [putCodex] = usePutDocumentCodexMutation();
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());

  const hasUnsavedCodexChanges = useMemo(
    () => !codexEqual(codex, persistedCodex),
    [codex, persistedCodex],
  );

  const putCodexBody = useCallback(
    async (
      payload: CodexFile,
      checkpointMode: 'auto' | 'manual',
    ): Promise<DocumentCodexPutResult> => {
      // transformResponse folds X-Document-Revision into the payload (RTK mutation
      // triggers do not expose baseQuery meta).
      return putCodex({
        id: documentId,
        'If-Match': String(revisionRef.current),
        putDocumentCodexDto: {
          ...codexToDto(payload),
          checkpointMode,
        },
      }).unwrap() as Promise<DocumentCodexPutResult>;
    },
    [documentId, putCodex, revisionRef],
  );

  const applySuccessfulCodexSave = useCallback(
    (saved: DocumentCodexPutResult) => {
      const normalized = codexFromDto(saved);
      if (saved.revision !== undefined) {
        revisionRef.current = saved.revision;
      }
      setPersistedCodex(normalized);
      persistedCodexRef.current = normalized;
      onCodexPersisted?.(normalized);
      setCodexSaveStatus({ type: 'saved' });
    },
    [onCodexPersisted, persistedCodexRef, revisionRef, setPersistedCodex],
  );

  const flushCodexSave = useCallback(
    async (payload: CodexFile, checkpointMode: 'auto' | 'manual') => {
      if (isReadOnly || !canHaveCodex) return;
      setCodexSaveStatus({ type: 'saving' });

      const handleSaveError = (err: unknown) => {
        console.error('Failed to save codex:', err);
        const held = lockHeldFromError(err);
        const message =
          held !== null
            ? t('documents.documentLocked') || 'Document is locked by another user'
            : t('errors.savingFailed') || 'Error saving';
        setCodexSaveStatus({ type: 'error', message });
        showToast('error', message);
      };

      try {
        const saved = await putCodexBody(payload, checkpointMode);
        applySuccessfulCodexSave(saved);
      } catch (err: unknown) {
        if (isConflictError(err)) {
          const conflict = conflictPayloadFromError(err);
          const decision = decideConflictCodexSaveRetry({
            serverRevision: conflict?.serverRevision,
            codex: payload,
            lastSavedCodex: persistedCodexRef.current,
          });
          if (decision === 'stale') {
            const staleMsg = t('documents.staleRevision') || 'Could not save — revision conflict';
            setCodexSaveStatus({ type: 'error', message: staleMsg });
            showToast('error', staleMsg);
            return;
          }
          if (conflict?.serverRevision !== undefined) {
            revisionRef.current = conflict.serverRevision;
          }
          if (decision === 'noop') {
            setCodexSaveStatus({ type: 'idle' });
            return;
          }
          try {
            const retry = await putCodexBody(payload, checkpointMode);
            applySuccessfulCodexSave(retry);
            return;
          } catch (retryErr: unknown) {
            console.error('Failed to retry codex save after revision conflict:', retryErr);
            if (isConflictError(retryErr)) {
              const staleMsg = t('documents.staleRevision') || 'Could not save — revision conflict';
              setCodexSaveStatus({ type: 'error', message: staleMsg });
              showToast('error', staleMsg);
              return;
            }
            handleSaveError(retryErr);
            return;
          }
        }
        handleSaveError(err);
      }
    },
    [
      applySuccessfulCodexSave,
      canHaveCodex,
      isReadOnly,
      persistedCodexRef,
      putCodexBody,
      revisionRef,
      showToast,
      t,
    ],
  );

  const saveCodexNow = useCallback(async () => {
    if (isReadOnly || !canHaveCodex) return;
    if (saveTimerRef.current !== null) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (!hasUnsavedCodexChanges && codexSaveStatus.type !== 'error') {
      return;
    }
    const drain = async () => {
      await flushCodexSave(codexRef.current, 'manual');
    };
    saveChainRef.current = saveChainRef.current.then(drain, drain);
    return saveChainRef.current;
  }, [
    canHaveCodex,
    codexRef,
    codexSaveStatus.type,
    flushCodexSave,
    hasUnsavedCodexChanges,
    isReadOnly,
  ]);

  const persistCodex = useCallback(
    (next: CodexFile) => {
      if (isReadOnly || !canHaveCodex) return;
      if (saveTimerRef.current !== null) clearTimeout(saveTimerRef.current);
      setCodexSaveStatus((prev) => (prev.type === 'saving' ? prev : { type: 'idle' }));
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        const drain = async () => {
          await flushCodexSave(next, 'auto');
        };
        saveChainRef.current = saveChainRef.current.then(drain, drain);
      }, 500);
    },
    [canHaveCodex, flushCodexSave, isReadOnly],
  );

  const isSavingCodex = codexSaveStatus.type === 'saving';

  return {
    persistCodex,
    saveCodexNow,
    codexSaveStatus,
    hasUnsavedCodexChanges,
    isSavingCodex,
  };
}
