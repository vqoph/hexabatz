import { useMemo, useState, type ReactNode } from 'react';
import { fn } from 'storybook/test';
import type { CodexFile, DocumentNoteRecord } from 'ts-shared';
import { DocumentCodexProvider, type DocumentCodexValue } from '@/features/codex/context/codex';
import {
  EditorBridgeProvider,
  EditorBridgeShellScrollBinder,
  type EditorBridgeValue,
} from '@/features/document-editor/context/editor-bridge';
import {
  DocumentNotesProvider,
  type DocumentNotesValue,
} from '@/features/document-editor/context/notes';
import {
  DocumentShellProvider,
  type DocumentShellValue,
} from '@/features/document-editor/context/shell';
import { DocumentSessionProvider } from '@/features/document-editor/context/session';
import type {
  DocumentIdentityValue,
  DocumentManuscriptMetaValue,
  DocumentManuscriptValue,
  DocumentMetadata,
  DocumentPersistenceValue,
  DocumentSessionInjectValue,
} from '@/lib/document-editor/public-types';

const defaultMetadata: DocumentMetadata = {
  title: 'The Silent Harbor',
  author: 'Ada Writer',
  language: 'en',
  typography: 'literata',
  pageLayout: { preset: 'pocket' },
  documentType: 'publication',
  editorAddons: { math: false },
};

function createDefaultSessionInject(): DocumentSessionInjectValue {
  return {
    manuscript: {
      content: '',
      setContent: fn(),
    },
    manuscriptMeta: {
      debouncedContent: '',
      notes: [],
      setNotes: fn(),
      metadata: defaultMetadata,
      setMetadata: fn(),
      apiPageCount: null,
      setApiPageCount: fn(),
      activeNoteId: null,
      setActiveNoteId: fn(),
      notesRef: { current: [] as DocumentNoteRecord[] },
      revisionRef: { current: 0 },
      metaRef: { current: defaultMetadata },
      bindApplyDeps: fn(),
      applyRemoteDocument: fn(),
      applyRestoredRevision: fn(() => ({ cards: [], relations: [] }) satisfies CodexFile),
      syncCodexRef: fn(),
    },
    persistence: {
      saveStatus: { type: 'idle' },
      hasUnsavedChanges: false,
      onAutoSave: fn(),
      onSave: fn(),
      markDirty: fn(),
      saveDocument: fn(async () => undefined),
      rememberPersisted: fn(),
    },
    identity: {
      documentId: 'story-doc-1',
      canManagePublicShare: false,
      updateMetadata: async () => undefined,
      isUpdatingMetadata: false,
      isReadOnly: false,
      lockedByOther: null,
      retryAcquireLock: async () => undefined,
      takeControl: async () => undefined,
      isTakingControl: false,
    },
  };
}

function createDefaults() {
  const session = createDefaultSessionInject();
  const bridge: EditorBridgeValue = {
    registerEditorApi: fn(),
    scrollToLine: fn(),
  };
  const notes: DocumentNotesValue = {
    resolvedNotes: { groups: [], notes: [] },
    openNotePanel: fn(),
    createNote: fn(),
    activeNote: null,
    closeNotePanel: fn(),
    updateNoteBody: fn(),
    deleteNote: fn(),
  };
  const shell: DocumentShellValue = {
    isMobileNavOpen: false,
    closeMobileNav: fn(),
    toggleMobileNav: fn(),
    isDesktopSidebarCollapsed: false,
    collapseDesktopSidebar: fn(),
    expandDesktopSidebar: fn(),
    isHistoryPanelOpen: false,
    openHistoryPanel: fn(),
    closeHistoryPanel: fn(),
  };
  const codex: DocumentCodexValue = {
    canHaveCodex: false,
    codex: { cards: [], relations: [] },
    codexOpen: false,
    setCodexOpen: fn(),
    toggleCodex: fn(),
    fullspace: false,
    openFullspace: fn(),
    closeFullspace: fn(),
    expandedCardId: null,
    setExpandedCardId: fn(),
    createCard: fn(),
    createCards: fn(),
    updateCard: fn(),
    deleteCard: fn(),
    reorderCards: fn(),
    reorderFabulaNarration: fn(),
    createFabulaNarrationCard: fn(),
    createSjuzhetCard: fn(),
    upsertRelation: fn(),
    deleteRelation: fn(),
    applyCardPositions: fn(),
    codexSaveStatus: { type: 'idle' },
    hasUnsavedCodexChanges: false,
    saveCodexNow: async () => undefined,
    isSavingCodex: false,
  };
  return { session, bridge, notes, shell, codex };
}

export type MockDocumentSessionOverrides = {
  manuscript?: Partial<DocumentManuscriptValue>;
  manuscriptMeta?: Partial<DocumentManuscriptMetaValue>;
  persistence?: Partial<DocumentPersistenceValue>;
  identity?: Partial<DocumentIdentityValue>;
};

function mergeSessionInject(
  base: DocumentSessionInjectValue,
  overrides: MockDocumentSessionOverrides | undefined,
): DocumentSessionInjectValue {
  if (overrides === undefined) {
    return base;
  }
  return {
    manuscript: { ...base.manuscript, ...overrides.manuscript },
    manuscriptMeta: { ...base.manuscriptMeta, ...overrides.manuscriptMeta },
    persistence: { ...base.persistence, ...overrides.persistence },
    identity: { ...base.identity, ...overrides.identity },
  };
}

type MockDocumentEditorContextsProps = {
  session?: MockDocumentSessionOverrides;
  bridge?: Partial<EditorBridgeValue>;
  notes?: Partial<DocumentNotesValue>;
  shell?: Partial<DocumentShellValue>;
  codex?: Partial<DocumentCodexValue>;
  children: ReactNode;
};

/**
 * Story-only stand-in for `DocumentProvider`: controlled domain values with inert defaults
 * (no route params / RTK fetch / owned session state).
 */
export function MockDocumentEditorContexts({
  session,
  bridge,
  notes,
  shell,
  codex,
  children,
}: MockDocumentEditorContextsProps) {
  const [defaults] = useState(createDefaults);
  const sessionValue = useMemo(
    () => mergeSessionInject(defaults.session, session),
    [defaults.session, session],
  );
  return (
    <EditorBridgeProvider value={{ ...defaults.bridge, ...bridge }}>
      <DocumentCodexProvider value={{ ...defaults.codex, ...codex }}>
        <DocumentSessionProvider value={sessionValue}>
          <DocumentShellProvider value={{ ...defaults.shell, ...shell }}>
            <EditorBridgeShellScrollBinder />
            <DocumentNotesProvider value={{ ...defaults.notes, ...notes }}>
              {children}
            </DocumentNotesProvider>
          </DocumentShellProvider>
        </DocumentSessionProvider>
      </DocumentCodexProvider>
    </EditorBridgeProvider>
  );
}
