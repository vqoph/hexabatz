import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { DocumentLockedResponseDto } from '@/store/api/generated';
import type { DocumentEditorApi } from '@/lib/document-editor/document-editor-api';
import type { CodexFile, DocumentNoteRecord } from 'ts-shared';
import type { DocumentMetadata } from '@/lib/document-editor/public-types';

/**
 * Stable bag of imperative refs shared across document lifecycle hooks.
 * Created once in DocumentSessionProvider; identity stays stable across renders.
 */
export interface DocumentSessionRefs {
  notesRef: RefObject<DocumentNoteRecord[]>;
  revisionRef: RefObject<number>;
  metaRef: RefObject<DocumentMetadata>;
  editorApiRef: RefObject<DocumentEditorApi | null>;
  lastSavedContentRef: RefObject<string>;
  lastSavedNotesRef: RefObject<DocumentNoteRecord[]>;
  codexRef: RefObject<CodexFile>;
  lastSavedCodexRef: RefObject<CodexFile>;
  holdsLockRef: RefObject<boolean>;
  renewTimerRef: RefObject<ReturnType<typeof setInterval> | null>;
}

/** React state setters save / metadata hooks use to publish results. */
export interface DocumentSessionSetters {
  setContent: Dispatch<SetStateAction<string>>;
  setNotes: Dispatch<SetStateAction<DocumentNoteRecord[]>>;
  setCodex: Dispatch<SetStateAction<CodexFile>>;
  setActiveNoteId: Dispatch<SetStateAction<string | null>>;
  setMetadata: Dispatch<SetStateAction<DocumentMetadata>>;
  setApiPageCount: Dispatch<SetStateAction<number | null>>;
  setHoldsLock: Dispatch<SetStateAction<boolean>>;
  setLockedByOther: Dispatch<SetStateAction<DocumentLockedResponseDto | null>>;
}
