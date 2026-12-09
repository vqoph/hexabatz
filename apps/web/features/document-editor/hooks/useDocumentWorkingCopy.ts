import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { DocumentResponseDto } from '@/store/api/generated';
import type { CodexFile, DocumentNoteRecord, DocumentType } from 'ts-shared';
import { useBrowserDocumentTitle } from '@/hooks/useBrowserDocumentTitle';
import {
  codexForDocumentType,
  metadataFromLoadedDocument,
  notesForDocumentType,
  remoteEditorSnapshotFromDocument,
  shouldRehydrateEditorFromServer,
  type DocumentPaginationFields,
} from '../helpers/document-editor-helpers';

import type {
  DocumentMetadata,
  WorkingCopyApplyDeps,
  WorkingCopyRestoreInput,
} from '@/lib/document-editor/public-types';

export type { WorkingCopyApplyDeps, WorkingCopyRestoreInput };

/**
 * Manuscript working copy: content, notes, metadata, revision/codex refs, and apply helpers.
 * Does not own shell chrome, editor bridge registration, the events stream, or save status.
 */
export function useDocumentWorkingCopy(
  loadedDocument: DocumentResponseDto,
  sharedRevisionRef?: RefObject<number>,
) {
  /* eslint-disable react-hooks/immutability -- revisionRef is a shared RefObject (codex + manuscript saves) */
  const initialContent = loadedDocument.body ?? '';
  const initialDocumentType: DocumentType = loadedDocument.documentType ?? 'publication';
  const serverNotes: DocumentNoteRecord[] = loadedDocument.notes ?? [];
  const initialNotes: DocumentNoteRecord[] = notesForDocumentType(
    initialDocumentType,
    serverNotes,
    initialContent,
  );
  const serverCodex = codexForDocumentType(initialDocumentType, loadedDocument.codex);
  const initialMeta = metadataFromLoadedDocument(loadedDocument);

  const [content, setContent] = useState(initialContent);
  const [notes, setNotes] = useState<DocumentNoteRecord[]>(initialNotes);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<DocumentMetadata>(initialMeta);
  useBrowserDocumentTitle(metadata.title);

  const initialApiPageCount = (loadedDocument as DocumentPaginationFields).pageCount;
  const [apiPageCount, setApiPageCount] = useState<number | null>(
    typeof initialApiPageCount === 'number' && initialApiPageCount > 0 ? initialApiPageCount : null,
  );

  const lastSavedContentRef = useRef<string>(initialContent);
  const lastSavedNotesRef = useRef<DocumentNoteRecord[]>(serverNotes);
  const lastSavedCodexRef = useRef<CodexFile>(serverCodex);
  const notesRef = useRef<DocumentNoteRecord[]>(initialNotes);
  const codexRef = useRef<CodexFile>(serverCodex);
  const ownedRevisionRef = useRef<number>(loadedDocument.revision);
  const revisionRef = sharedRevisionRef ?? ownedRevisionRef;
  const metaRef = useRef(initialMeta);

  const [debouncedContent, setDebouncedContent] = useState(initialContent);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedContent(content), 400);
    return () => clearTimeout(timer);
  }, [content]);

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  useEffect(() => {
    metaRef.current = metadata;
  }, [metadata]);

  const applyDepsRef = useRef<WorkingCopyApplyDeps | null>(null);

  const bindApplyDeps = useCallback((deps: WorkingCopyApplyDeps) => {
    applyDepsRef.current = deps;
  }, []);

  const applyRemoteDocument = useCallback(
    (doc: DocumentResponseDto) => {
      const deps = applyDepsRef.current;
      if (deps === null) return;
      if (
        !shouldRehydrateEditorFromServer(
          doc.revision,
          revisionRef.current,
          deps.hasUnsavedChangesRef.current,
          {
            isReadOnly: deps.isReadOnlyRef.current,
            holdsLock: deps.holdsLockRef.current,
          },
        )
      ) {
        return;
      }
      const snap = remoteEditorSnapshotFromDocument(doc, {
        previousNotes: notesRef.current,
      });
      setContent(snap.body);
      setNotes(snap.notes);
      notesRef.current = snap.notes;
      deps.setCodex(snap.codex);
      codexRef.current = snap.codex;
      setMetadata(snap.metadata);
      metaRef.current = snap.metadata;
      revisionRef.current = snap.revision;
      deps.rememberPersisted(snap.body, snap.notes, snap.codex);
      deps.acknowledgeRemoteSync();
      setApiPageCount(snap.pageCount);
      deps.editorApiRef.current?.setMarkdown(snap.body);
    },
    [revisionRef],
  );

  const applyRestoredRevision = useCallback(
    (
      result: WorkingCopyRestoreInput,
      rememberPersisted: WorkingCopyApplyDeps['rememberPersisted'],
    ) => {
      const body = result.body;
      const nextNotes = result.notes;
      const documentType = result.documentType;
      const nextCodex =
        result.codex !== null && result.codex !== undefined
          ? codexForDocumentType(documentType, result.codex)
          : codexForDocumentType(documentType, codexRef.current);
      setContent(body);
      setNotes(nextNotes);
      notesRef.current = nextNotes;
      applyDepsRef.current?.setCodex(nextCodex);
      codexRef.current = nextCodex;
      rememberPersisted(body, nextNotes, nextCodex);
      revisionRef.current = result.revision;
      return nextCodex;
    },
    [revisionRef],
  );
  /* eslint-enable react-hooks/immutability */

  const syncCodexRef = useCallback((codex: CodexFile) => {
    codexRef.current = codex;
  }, []);

  return {
    content,
    setContent,
    notes,
    setNotes,
    activeNoteId,
    setActiveNoteId,
    metadata,
    setMetadata,
    apiPageCount,
    setApiPageCount,
    debouncedContent,
    serverCodex,
    notesRef,
    revisionRef,
    metaRef,
    lastSavedContentRef,
    lastSavedNotesRef,
    codexRef,
    lastSavedCodexRef,
    bindApplyDeps,
    applyRemoteDocument,
    applyRestoredRevision,
    syncCodexRef,
  };
}

export type DocumentWorkingCopyState = ReturnType<typeof useDocumentWorkingCopy>;
