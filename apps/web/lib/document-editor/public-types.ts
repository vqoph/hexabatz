import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { DocumentLockedResponseDto, DocumentResponseDto } from '@/store/api/generated';
import type { DocumentTypographyId } from '@/lib/document-metadata/document-typography';
import type {
  CodexFile,
  DocumentEditorAddons,
  DocumentNoteRecord,
  DocumentPageLayout,
  DocumentType,
  ResolvedNotesResult,
} from 'ts-shared';
import type { DocumentEditorApi } from './document-editor-api';
import type { SaveStatus } from './save-status';
import type { WorkingCopyApplyDeps, WorkingCopyRestoreInput } from './working-copy-types';

export type { WorkingCopyApplyDeps, WorkingCopyRestoreInput } from './working-copy-types';
export type { DocumentEditorApi, EditorMode } from './document-editor-api';
export type { SaveStatus } from './save-status';

export interface DocumentMetadata {
  title: string;
  author: string;
  language: string;
  typography: DocumentTypographyId;
  pageLayout: DocumentPageLayout;
  documentType: DocumentType;
  editorAddons: DocumentEditorAddons;
}

/** Live manuscript body — subscribe only from RichTextEditor. */
export interface DocumentManuscriptValue {
  content: string;
  setContent: (content: string) => void;
}

/** Debounced body, notes, metadata, and remote-sync helpers — not live keystrokes. */
export interface DocumentManuscriptMetaValue {
  debouncedContent: string;
  notes: DocumentNoteRecord[];
  setNotes: Dispatch<SetStateAction<DocumentNoteRecord[]>>;
  metadata: DocumentMetadata;
  setMetadata: Dispatch<SetStateAction<DocumentMetadata>>;
  apiPageCount: number | null;
  setApiPageCount: Dispatch<SetStateAction<number | null>>;
  activeNoteId: string | null;
  setActiveNoteId: Dispatch<SetStateAction<string | null>>;
  notesRef: RefObject<DocumentNoteRecord[]>;
  revisionRef: RefObject<number>;
  metaRef: RefObject<DocumentMetadata>;
  bindApplyDeps: (deps: WorkingCopyApplyDeps) => void;
  applyRemoteDocument: (doc: DocumentResponseDto) => void;
  applyRestoredRevision: (
    result: WorkingCopyRestoreInput,
    rememberPersisted: WorkingCopyApplyDeps['rememberPersisted'],
  ) => CodexFile;
  syncCodexRef: (codex: CodexFile) => void;
}

/** Save status and actions for chrome, shortcuts, and notes dirty paths. */
export interface DocumentPersistenceValue {
  saveStatus: SaveStatus;
  hasUnsavedChanges: boolean;
  onAutoSave: (content: string) => void;
  onSave?: () => void;
  markDirty: () => void;
  saveDocument: (contentToSave: string, notesToSave: DocumentNoteRecord[]) => Promise<void>;
  rememberPersisted: (body: string, notes: DocumentNoteRecord[], codex: CodexFile) => void;
}

/** Document id, share policy, lock surface, and metadata PATCH entry point. */
export interface DocumentIdentityValue {
  documentId: string;
  canManagePublicShare: boolean;
  updateMetadata: (next: DocumentMetadata) => Promise<void>;
  isUpdatingMetadata: boolean;
  isReadOnly: boolean;
  lockedByOther: DocumentLockedResponseDto | null;
  retryAcquireLock: () => Promise<void>;
  takeControl: () => Promise<void>;
  isTakingControl: boolean;
}

/** Storybook / tests: inject all four seams from one provider. */
export interface DocumentSessionInjectValue {
  manuscript: DocumentManuscriptValue;
  manuscriptMeta: DocumentManuscriptMetaValue;
  persistence: DocumentPersistenceValue;
  identity: DocumentIdentityValue;
}

export interface DocumentNotesPublicValue {
  resolvedNotes: ResolvedNotesResult;
  openNotePanel: (noteId: string) => void;
  createNote: () => void;
}

/** Page chrome state: navigation drawer, desktop sidebar and history panel. */
export interface DocumentShellValue {
  isMobileNavOpen: boolean;
  closeMobileNav: () => void;
  toggleMobileNav: () => void;
  isDesktopSidebarCollapsed: boolean;
  collapseDesktopSidebar: () => void;
  expandDesktopSidebar: () => void;
  isHistoryPanelOpen: boolean;
  openHistoryPanel: () => void;
  closeHistoryPanel: () => void;
}

/** Stable callbacks wiring the mounted editor to the rest of the page. */
export interface EditorBridgeValue {
  registerEditorApi: (api: DocumentEditorApi | null) => void;
  scrollToLine: (line: number) => void;
}
