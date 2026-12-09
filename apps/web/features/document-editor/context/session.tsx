import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type Context,
  type ReactNode,
  type RefObject,
} from 'react';
import type { DocumentResponseDto } from '@/store/api/generated';
import { useDocumentCodexInternals } from '@/features/codex/context/codex';
import { useEditorBridgeInternals } from './editor-bridge';
import { useDocumentLockContext } from './lock';
import { useDocumentSync } from '../hooks/useDocumentSync';
import { useDocumentWorkingCopy } from '../hooks/useDocumentWorkingCopy';
import type {
  DocumentIdentityValue,
  DocumentManuscriptMetaValue,
  DocumentManuscriptValue,
  DocumentPersistenceValue,
  DocumentSessionInjectValue,
} from '@/lib/document-editor/public-types';

const DocumentManuscriptContext = createContext<DocumentManuscriptValue | undefined>(undefined);
const DocumentManuscriptMetaContext = createContext<DocumentManuscriptMetaValue | undefined>(
  undefined,
);
const DocumentPersistenceContext = createContext<DocumentPersistenceValue | undefined>(undefined);
const DocumentIdentityContext = createContext<DocumentIdentityValue | undefined>(undefined);

function useRequiredDocumentSessionContext<T>(
  context: Context<T | undefined>,
  hookName: string,
): T {
  const value = useContext(context);
  if (value === undefined) {
    throw new Error(`${hookName} must be used within DocumentSessionProvider`);
  }
  return value;
}

/** Live manuscript — RichTextEditor only. */
export function useDocumentManuscript(): DocumentManuscriptValue {
  return useRequiredDocumentSessionContext(DocumentManuscriptContext, 'useDocumentManuscript');
}

/** Debounced body, notes, metadata, apply/restore. */
export function useDocumentManuscriptMeta(): DocumentManuscriptMetaValue {
  return useRequiredDocumentSessionContext(
    DocumentManuscriptMetaContext,
    'useDocumentManuscriptMeta',
  );
}

/** Save status and dirty/save actions. */
export function useDocumentPersistence(): DocumentPersistenceValue {
  return useRequiredDocumentSessionContext(DocumentPersistenceContext, 'useDocumentPersistence');
}

/** Document id, lock, and metadata updates. */
export function useDocumentIdentity(): DocumentIdentityValue {
  return useRequiredDocumentSessionContext(DocumentIdentityContext, 'useDocumentIdentity');
}

function DocumentSessionContextStack({
  value,
  children,
}: {
  value: DocumentSessionInjectValue;
  children: ReactNode;
}) {
  const { manuscript, manuscriptMeta, persistence, identity } = value;
  return (
    <DocumentManuscriptContext.Provider value={manuscript}>
      <DocumentManuscriptMetaContext.Provider value={manuscriptMeta}>
        <DocumentPersistenceContext.Provider value={persistence}>
          <DocumentIdentityContext.Provider value={identity}>
            {children}
          </DocumentIdentityContext.Provider>
        </DocumentPersistenceContext.Provider>
      </DocumentManuscriptMetaContext.Provider>
    </DocumentManuscriptContext.Provider>
  );
}

type DocumentSessionProviderProps =
  | {
      /** Storybook / tests: inject controlled seam values instead of owning session state. */
      value: DocumentSessionInjectValue;
      documentId?: never;
      currentUserId?: never;
      loadedDocument?: never;
      canManagePublicShare?: never;
      revisionRef?: never;
      children: ReactNode;
    }
  | {
      documentId: string;
      currentUserId: string;
      loadedDocument: DocumentResponseDto;
      canManagePublicShare?: boolean;
      revisionRef: RefObject<number>;
      value?: never;
      children: ReactNode;
    };

/**
 * Working copy + sync façade + four narrow published contexts.
 *
 * Owned mode sits **inside** `EditorBridgeProvider` and `DocumentCodexProvider`.
 * Lock/`isReadOnly` is owned by {@link DocumentLockProvider} above codex.
 */
export function DocumentSessionProvider(props: DocumentSessionProviderProps) {
  if (props.value !== undefined) {
    return (
      <DocumentSessionContextStack value={props.value}>
        {props.children}
      </DocumentSessionContextStack>
    );
  }

  return (
    <OwnedDocumentSessionProvider
      documentId={props.documentId}
      currentUserId={props.currentUserId}
      loadedDocument={props.loadedDocument}
      canManagePublicShare={props.canManagePublicShare ?? false}
      revisionRef={props.revisionRef}
    >
      {props.children}
    </OwnedDocumentSessionProvider>
  );
}

function OwnedDocumentSessionProvider({
  documentId,
  currentUserId,
  loadedDocument,
  canManagePublicShare,
  revisionRef,
  children,
}: {
  documentId: string;
  currentUserId: string;
  loadedDocument: DocumentResponseDto;
  canManagePublicShare: boolean;
  revisionRef: RefObject<number>;
  children: ReactNode;
}) {
  const workingCopy = useDocumentWorkingCopy(loadedDocument, revisionRef);
  const lock = useDocumentLockContext();
  const editor = useEditorBridgeInternals();
  const codex = useDocumentCodexInternals();

  const sync = useDocumentSync({
    documentId,
    currentUserId,
    workingCopy,
    lock,
    editor,
    codex,
  });

  const { applyRemoteDocument, setContent } = workingCopy;

  useEffect(() => {
    applyRemoteDocument(loadedDocument);
  }, [loadedDocument, applyRemoteDocument]);

  const setContentGuarded = useCallback(
    (next: string) => {
      if (lock.isReadOnly) return;
      setContent(next);
    },
    [lock.isReadOnly, setContent],
  );

  const sessionValue = useMemo(
    (): DocumentSessionInjectValue => ({
      manuscript: {
        content: workingCopy.content,
        setContent: setContentGuarded,
      },
      manuscriptMeta: {
        debouncedContent: workingCopy.debouncedContent,
        notes: workingCopy.notes,
        setNotes: workingCopy.setNotes,
        metadata: workingCopy.metadata,
        setMetadata: workingCopy.setMetadata,
        apiPageCount: workingCopy.apiPageCount,
        setApiPageCount: workingCopy.setApiPageCount,
        activeNoteId: workingCopy.activeNoteId,
        setActiveNoteId: workingCopy.setActiveNoteId,
        notesRef: workingCopy.notesRef,
        revisionRef: workingCopy.revisionRef,
        metaRef: workingCopy.metaRef,
        bindApplyDeps: workingCopy.bindApplyDeps,
        applyRemoteDocument: workingCopy.applyRemoteDocument,
        applyRestoredRevision: workingCopy.applyRestoredRevision,
        syncCodexRef: workingCopy.syncCodexRef,
      },
      persistence: {
        saveStatus: sync.saveStatus,
        hasUnsavedChanges: sync.hasUnsavedChanges,
        onAutoSave: sync.handleAutoSave,
        onSave: sync.onSave,
        markDirty: sync.markDirty,
        saveDocument: sync.saveDocument,
        rememberPersisted: sync.rememberPersisted,
      },
      identity: {
        documentId,
        canManagePublicShare,
        updateMetadata: sync.updateMetadata,
        isUpdatingMetadata: sync.isUpdatingMetadata,
        isReadOnly: lock.isReadOnly,
        lockedByOther: lock.lockedByOther,
        retryAcquireLock: lock.retryAcquireLock,
        takeControl: lock.takeControl,
        isTakingControl: lock.isTakingControl,
      },
    }),
    [
      workingCopy.content,
      setContentGuarded,
      workingCopy.debouncedContent,
      workingCopy.notes,
      workingCopy.setNotes,
      workingCopy.metadata,
      workingCopy.setMetadata,
      workingCopy.apiPageCount,
      workingCopy.setApiPageCount,
      workingCopy.activeNoteId,
      workingCopy.setActiveNoteId,
      workingCopy.notesRef,
      workingCopy.revisionRef,
      workingCopy.metaRef,
      workingCopy.bindApplyDeps,
      workingCopy.applyRemoteDocument,
      workingCopy.applyRestoredRevision,
      workingCopy.syncCodexRef,
      sync.saveStatus,
      sync.hasUnsavedChanges,
      sync.handleAutoSave,
      sync.onSave,
      sync.markDirty,
      sync.saveDocument,
      sync.rememberPersisted,
      sync.updateMetadata,
      sync.isUpdatingMetadata,
      documentId,
      canManagePublicShare,
      lock.isReadOnly,
      lock.lockedByOther,
      lock.retryAcquireLock,
      lock.takeControl,
      lock.isTakingControl,
    ],
  );

  return <DocumentSessionContextStack value={sessionValue}>{children}</DocumentSessionContextStack>;
}
