import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { CodexFile, DocumentNoteRecord, DocumentType } from 'ts-shared';
import type { DocumentEditorApi } from './document-editor-api';

/** Internal wiring for applying remote / restored working copies into React state. */
export type WorkingCopyApplyDeps = {
  setCodex: Dispatch<SetStateAction<CodexFile>>;
  rememberPersisted: (body: string, notes: DocumentNoteRecord[], codex: CodexFile) => void;
  acknowledgeRemoteSync: () => void;
  isReadOnlyRef: RefObject<boolean>;
  hasUnsavedChangesRef: RefObject<boolean>;
  holdsLockRef: RefObject<boolean>;
  editorApiRef: RefObject<DocumentEditorApi | null>;
};

export type WorkingCopyRestoreInput = {
  body: string;
  notes: DocumentNoteRecord[];
  documentType: DocumentType;
  codex: CodexFile | null | undefined;
  revision: number;
};
