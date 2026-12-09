import { useCallback, useMemo, useRef, useState } from 'react';
import { usePutDocumentMutation } from '@/store/store';
import type { DocumentResponseDto } from '@/store/api/generated';
import { useToast } from '@/providers/ToastProvider';
import { useTranslations } from '@/i18n/hooks';
import { resolveDocumentTypography } from '@/lib/document-metadata/document-typography';
import type { SaveStatus } from '@/lib/document-editor/save-status';
import { requireHexabatzCoreWasm, type CodexFile, type DocumentNoteRecord } from 'ts-shared';
import { codexToDto } from '@/lib/codex/codex-mappers';
import {
  codexEqual,
  conflictPayloadFromError,
  decideConflictSaveRetry,
  isConflictError,
  isBodyUnchangedSinceLastSave,
  notesEqual,
  prepareBodyForSave,
  shouldSkipFocusedContentRebind,
} from '../helpers/document-save-utils';
import type { DocumentMetadata } from '@/lib/document-editor/public-types';
import {
  codexForDocumentType,
  notesForDocumentType,
  pageCountFromResponse,
  lockHeldFromError,
} from '../helpers/document-editor-helpers';
import type { DocumentSessionRefs, DocumentSessionSetters } from '../types/session';

export interface UseDocumentSaveParams {
  documentId: string;
  isReadOnly: boolean;
  content: string;
  notes: DocumentNoteRecord[];
  codex: CodexFile;
  refs: DocumentSessionRefs;
  setters: DocumentSessionSetters;
  stopRenewLoop: () => void;
  startRenewLoop: () => void;
}

export function useDocumentSave({
  documentId,
  isReadOnly,
  content,
  notes,
  codex,
  refs,
  setters,
  stopRenewLoop,
  startRenewLoop,
}: UseDocumentSaveParams) {
  const t = useTranslations();
  const { showToast } = useToast();
  const [putDocument] = usePutDocumentMutation();
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ type: 'idle' });
  /** True after local edits until a successful persist (covers TipTap→store debounce lag). */
  const [isDirty, setIsDirty] = useState(false);

  // Destructure once so callbacks mutate `.current`, not the refs prop.
  const {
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
  } = refs;
  const {
    setContent,
    setNotes,
    setCodex,
    setMetadata,
    setApiPageCount,
    setHoldsLock,
    setLockedByOther,
  } = setters;

  /**
   * Render-safe mirror of lastSaved* refs. Refs stay for async save paths;
   * this state is what render/memo may read (React forbids ref.current in render).
   * Initialized from the same content/notes the lifecycle refs start with.
   */
  const [persisted, setPersisted] = useState(() => ({ content, notes, codex }));

  const rememberPersisted = useCallback(
    (body: string, savedNotes: DocumentNoteRecord[], savedCodex: CodexFile) => {
      lastSavedContentRef.current = body;
      lastSavedNotesRef.current = savedNotes;
      lastSavedCodexRef.current = savedCodex;
      setPersisted({ content: body, notes: savedNotes, codex: savedCodex });
    },
    [lastSavedCodexRef, lastSavedContentRef, lastSavedNotesRef],
  );

  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const pendingSaveRef = useRef<{
    content: string;
    notes: DocumentNoteRecord[];
    codex: CodexFile;
    checkpointMode: 'auto' | 'manual';
  } | null>(null);

  const applySuccessfulSave = useCallback(
    (
      renumberedBody: string,
      notesToSave: DocumentNoteRecord[],
      codexToSave: CodexFile,
      result: DocumentResponseDto,
    ) => {
      const persistedNotes = result.notes ?? notesToSave;
      const persistedCodex = codexForDocumentType(
        result.documentType ?? metaRef.current.documentType,
        result.codex ?? codexToSave,
      );
      rememberPersisted(renumberedBody, persistedNotes, persistedCodex);
      revisionRef.current = result.revision;
      const nextMeta: DocumentMetadata = {
        title: result.title ?? metaRef.current.title,
        author: result.author ?? metaRef.current.author,
        language: result.language ?? metaRef.current.language,
        typography: resolveDocumentTypography(result.typography ?? metaRef.current.typography).id,
        // Keep local format; do not adopt PUT pageLayout (may be omitted/`{}`).
        pageLayout: metaRef.current.pageLayout,
        documentType: result.documentType ?? metaRef.current.documentType,
        editorAddons: result.editorAddons ?? metaRef.current.editorAddons,
      };
      metaRef.current = nextMeta;
      setMetadata(nextMeta);
      const nextPageCount = pageCountFromResponse(result);
      if (nextPageCount !== null) setApiPageCount(nextPageCount);
      if (result.notes) {
        setNotes(result.notes);
        notesRef.current = result.notes;
      }
      setCodex(persistedCodex);
      codexRef.current = persistedCodex;
      holdsLockRef.current = true;
      setHoldsLock(true);
      setLockedByOther(null);
      setIsDirty(false);
      setSaveStatus({ type: 'saved' });
      if (!renewTimerRef.current) startRenewLoop();
    },
    [
      holdsLockRef,
      metaRef,
      notesRef,
      rememberPersisted,
      renewTimerRef,
      revisionRef,
      setApiPageCount,
      setHoldsLock,
      setLockedByOther,
      setMetadata,
      setNotes,
      setCodex,
      codexRef,
      startRenewLoop,
    ],
  );

  const markDirty = useCallback(() => {
    setIsDirty(true);
    setSaveStatus((prev) => (prev.type === 'saved' ? { type: 'idle' } : prev));
  }, []);

  /** After applying a remote snapshot — clear dirty and flash synced. */
  const acknowledgeRemoteSync = useCallback(() => {
    setIsDirty(false);
    setSaveStatus({ type: 'saved' });
  }, []);

  const hasUnsavedChanges = useMemo(() => {
    if (isDirty) return true;
    if (!codexEqual(codex, persisted.codex)) return true;
    return !isBodyUnchangedSinceLastSave(content, notes, persisted.content, persisted.notes);
  }, [codex, content, isDirty, notes, persisted]);
  const putDocumentBody = useCallback(
    async (
      renumberedBody: string,
      notesToSave: DocumentNoteRecord[],
      codexToSave: CodexFile,
      checkpointMode: 'auto' | 'manual' = 'auto',
    ) => {
      // Omit pageLayout from body PUT: format is owned by PATCH. Sending a
      // stale pocket layout from an in-flight autosave would overwrite A4
      // and the response would snap the canvas back.
      const compatibleNotes = notesForDocumentType(
        metaRef.current.documentType,
        notesToSave,
        renumberedBody,
      );
      const compatibleCodex = codexForDocumentType(metaRef.current.documentType, codexToSave);
      return putDocument({
        id: documentId,
        'If-Match': String(revisionRef.current),
        putDocumentDto: {
          title: metaRef.current.title,
          author: metaRef.current.author,
          language: metaRef.current.language,
          typography: metaRef.current.typography,
          body: renumberedBody,
          notes: compatibleNotes,
          codex: codexToDto(compatibleCodex),
          checkpointMode,
        },
      }).unwrap();
    },
    [documentId, metaRef, putDocument, revisionRef],
  );

  const performSave = useCallback(
    async (
      contentToSave: string,
      notesToSave: DocumentNoteRecord[],
      codexToSave: CodexFile,
      checkpointMode: 'auto' | 'manual' = 'auto',
    ) => {
      if (isReadOnly) return;

      const compatibleNotes = notesForDocumentType(
        metaRef.current.documentType,
        notesToSave,
        contentToSave,
      );
      if (!notesEqual(compatibleNotes, notesToSave)) {
        setNotes(compatibleNotes);
        notesRef.current = compatibleNotes;
      }

      const renumberedBody = prepareBodyForSave(
        contentToSave,
        compatibleNotes,
        requireHexabatzCoreWasm(),
      );
      // Persist the canonical body but do not push label normalize into a focused
      // editor — setContent would rebind TipTap and jump the caret (mobile parity).
      const api = editorApiRef.current;
      const focused = api?.isFocused() ?? false;
      const skipFocusedRebind = shouldSkipFocusedContentRebind({
        mode: api?.mode,
        isVisualFocused: api?.mode === 'visual' ? focused : false,
        isSourceFocused: api?.mode === 'source' ? focused : false,
      });
      if (renumberedBody !== contentToSave && !skipFocusedRebind) {
        setContent(renumberedBody);
      }

      const compatibleCodex = codexForDocumentType(metaRef.current.documentType, codexToSave);
      if (
        isBodyUnchangedSinceLastSave(
          renumberedBody,
          compatibleNotes,
          lastSavedContentRef.current,
          lastSavedNotesRef.current,
        )
      ) {
        if (process.env.NODE_ENV === 'development') {
          console.debug('[document-save] skipped: body unchanged since last save', {
            bodyLength: renumberedBody.length,
            lastSavedLength: lastSavedContentRef.current.length,
          });
        }
        setIsDirty(false);
        setSaveStatus({ type: 'idle' });
        return;
      }

      setSaveStatus({ type: 'saving' });

      const handleSaveError = (err: unknown, message: string) => {
        console.error('Failed to save document:', err);
        const held = lockHeldFromError(err);
        if (held) {
          holdsLockRef.current = false;
          setHoldsLock(false);
          setLockedByOther(held);
          stopRenewLoop();
          const lockedMsg = t('documents.documentLocked') || 'Document is locked by another user';
          setSaveStatus({ type: 'error', message: lockedMsg });
          showToast('error', lockedMsg);
          return;
        }
        setSaveStatus({ type: 'error', message });
        showToast('error', message);
      };

      try {
        const result = await putDocumentBody(
          renumberedBody,
          compatibleNotes,
          compatibleCodex,
          checkpointMode,
        );
        applySuccessfulSave(renumberedBody, compatibleNotes, compatibleCodex, result);
      } catch (err: unknown) {
        if (isConflictError(err)) {
          const conflict = conflictPayloadFromError(err);
          const decision = decideConflictSaveRetry({
            serverRevision: conflict?.serverRevision,
            renumberedBody,
            notes: compatibleNotes,
            lastSavedBody: lastSavedContentRef.current,
            lastSavedNotes: lastSavedNotesRef.current,
          });
          if (decision === 'stale') {
            const staleMsg = t('documents.staleRevision') || 'Could not save — revision conflict';
            setSaveStatus({ type: 'error', message: staleMsg });
            showToast('error', staleMsg);
            return;
          }
          if (conflict?.serverRevision !== undefined) {
            revisionRef.current = conflict.serverRevision;
          }
          if (decision === 'noop') {
            setIsDirty(false);
            setSaveStatus({ type: 'idle' });
            return;
          }
          try {
            const retry = await putDocumentBody(
              renumberedBody,
              compatibleNotes,
              compatibleCodex,
              checkpointMode,
            );
            applySuccessfulSave(renumberedBody, compatibleNotes, compatibleCodex, retry);
            return;
          } catch (retryErr: unknown) {
            console.error('Failed to retry save after revision conflict:', retryErr);
            if (isConflictError(retryErr)) {
              const staleMsg = t('documents.staleRevision') || 'Could not save — revision conflict';
              setSaveStatus({ type: 'error', message: staleMsg });
              showToast('error', staleMsg);
              return;
            }
            handleSaveError(retryErr, t('errors.savingFailed') || 'Error saving');
            return;
          }
        }
        handleSaveError(err, t('errors.savingFailed') || 'Error saving');
      }
    },
    // `document.activeElement` is the DOM global, not a reactive value.
    [
      applySuccessfulSave,
      editorApiRef,
      holdsLockRef,
      isReadOnly,
      lastSavedContentRef,
      lastSavedNotesRef,
      metaRef,
      notesRef,
      putDocumentBody,
      revisionRef,
      setContent,
      setHoldsLock,
      setLockedByOther,
      setNotes,
      showToast,
      stopRenewLoop,
      t,
    ],
  );

  const saveDocument = useCallback(
    (
      contentToSave: string,
      notesToSave: DocumentNoteRecord[],
      codexToSave: CodexFile = codexRef.current,
      checkpointMode: 'auto' | 'manual' = 'auto',
    ) => {
      const pending = pendingSaveRef.current;
      // A queued manual checkpoint must not be demoted by a later autosave.
      const stickyManual = pending?.checkpointMode === 'manual';
      pendingSaveRef.current = {
        content: stickyManual && checkpointMode === 'auto' ? pending.content : contentToSave,
        notes: notesToSave,
        codex: codexToSave,
        checkpointMode: stickyManual ? 'manual' : checkpointMode,
      };
      const drain = async () => {
        while (pendingSaveRef.current) {
          const next = pendingSaveRef.current;
          pendingSaveRef.current = null;
          // Queued autosaves may hold a stale snapshot; re-read the live body
          // before renumber/setContent so we do not overwrite newer edits.
          const body =
            next.checkpointMode === 'auto'
              ? (editorApiRef.current?.getMarkdown() ?? next.content)
              : next.content;
          await performSave(body, next.notes, next.codex, next.checkpointMode);
        }
      };
      saveChainRef.current = saveChainRef.current.then(drain, drain);
      return saveChainRef.current;
    },
    [codexRef, editorApiRef, performSave],
  );

  const handleAutoSave = useCallback(
    async (contentToSave: string) => {
      await saveDocument(contentToSave, notesRef.current, codexRef.current, 'auto');
    },
    [codexRef, notesRef, saveDocument],
  );

  const handleSave = useCallback(async () => {
    const live = editorApiRef.current?.getMarkdown() ?? content;
    await saveDocument(live, notesRef.current, codexRef.current, 'manual');
  }, [content, codexRef, editorApiRef, notesRef, saveDocument]);

  return {
    isUpdating: saveStatus.type === 'saving',
    saveStatus,
    hasUnsavedChanges,
    markDirty,
    acknowledgeRemoteSync,
    /** Align last-saved baseline after external persists (e.g. history restore). */
    rememberPersisted,
    saveDocument,
    handleAutoSave,
    handleSave,
  };
}
