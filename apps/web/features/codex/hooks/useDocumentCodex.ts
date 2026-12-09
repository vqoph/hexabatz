import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { DocumentCodexDto } from '@/store/api/generated';
import { codexFromDto } from '@/lib/codex/codex-mappers';
import { canDocumentHaveCodex, type CodexFile, type DocumentType } from 'ts-shared';
import { useCodexMutations } from './useCodexMutations';
import { useCodexNavigation } from './useCodexNavigation';
import { useCodexPersistence } from './useCodexPersistence';

export function useDocumentCodex(
  documentId: string,
  documentType: DocumentType,
  serverCodex: DocumentCodexDto | undefined,
  isReadOnly: boolean,
  revisionRef: RefObject<number>,
  onCodexPersisted?: (codex: CodexFile) => void,
) {
  const canHaveCodex = canDocumentHaveCodex(documentType);
  const [codex, setCodex] = useState<CodexFile>(() => codexFromDto(serverCodex));
  const [persistedCodex, setPersistedCodex] = useState<CodexFile>(() => codexFromDto(serverCodex));
  const codexRef = useRef(codex);
  const persistedCodexRef = useRef(persistedCodex);
  const lastServerCodexRef = useRef(JSON.stringify(codexFromDto(serverCodex)));

  useEffect(() => {
    codexRef.current = codex;
  }, [codex]);

  useEffect(() => {
    persistedCodexRef.current = persistedCodex;
  }, [persistedCodex]);

  useEffect(() => {
    const next = codexFromDto(serverCodex);
    const nextKey = JSON.stringify(next);
    if (nextKey !== lastServerCodexRef.current) {
      lastServerCodexRef.current = nextKey;
      setCodex(next);
      setPersistedCodex(next);
    }
  }, [serverCodex]);

  const { persistCodex, saveCodexNow, codexSaveStatus, hasUnsavedCodexChanges, isSavingCodex } =
    useCodexPersistence({
      documentId,
      isReadOnly,
      canHaveCodex,
      revisionRef,
      live: { codex, codexRef },
      persisted: { persistedCodex, persistedCodexRef, setPersistedCodex },
      onCodexPersisted,
    });

  const updateCodex = useCallback(
    (updater: (prev: CodexFile) => CodexFile) => {
      setCodex((prev) => {
        const next = updater(prev);
        persistCodex(next);
        return next;
      });
    },
    [persistCodex],
  );

  const {
    expandedCardId,
    setExpandedCardId,
    createCard,
    createCards,
    updateCard,
    deleteCard,
    reorderCards,
    reorderFabulaNarration,
    createFabulaNarrationCard,
    createSjuzhetCard,
    upsertRelation,
    deleteRelation,
    applyCardPositions,
  } = useCodexMutations({ isReadOnly, updateCodex, codexRef });

  const { codexOpen, fullspace, setCodexOpen, toggleCodex, openFullspace, closeFullspace } =
    useCodexNavigation({ documentId, canHaveCodex, setExpandedCardId });

  // Memoized so context consumers only re-render when a member actually changes.
  return useMemo(
    () => ({
      canHaveCodex,
      codex,
      setCodex,
      codexOpen,
      setCodexOpen,
      toggleCodex,
      fullspace,
      openFullspace,
      closeFullspace,
      expandedCardId,
      setExpandedCardId,
      createCard,
      createCards,
      updateCard,
      deleteCard,
      reorderCards,
      reorderFabulaNarration,
      createFabulaNarrationCard,
      createSjuzhetCard,
      upsertRelation,
      deleteRelation,
      applyCardPositions,
      codexSaveStatus,
      hasUnsavedCodexChanges,
      saveCodexNow,
      isSavingCodex,
    }),
    [
      canHaveCodex,
      codex,
      codexOpen,
      setCodexOpen,
      toggleCodex,
      fullspace,
      openFullspace,
      closeFullspace,
      expandedCardId,
      setExpandedCardId,
      createCard,
      createCards,
      updateCard,
      deleteCard,
      reorderCards,
      reorderFabulaNarration,
      createFabulaNarrationCard,
      createSjuzhetCard,
      upsertRelation,
      deleteRelation,
      applyCardPositions,
      codexSaveStatus,
      hasUnsavedCodexChanges,
      saveCodexNow,
      isSavingCodex,
    ],
  );
}
