import { useCallback, useRef, type ReactNode, type RefObject } from 'react';
import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import { useGetDocumentQuery, type RootState } from '@/store/store';
import type { DocumentResponseDto } from '@/store/api/generated';
import { useTranslations } from '@/i18n/hooks';
import { useHexabatzCoreReady } from '@/providers/CoreWasmProvider';

import { DocumentEditorPanels } from '@/features/document-editor/ui/DocumentEditorPanels';
import { DocumentCodexProvider } from '@/features/codex/context/codex';
import {
  EditorBridgeProvider,
  EditorBridgeShellScrollBinder,
} from '@/features/document-editor/context/editor-bridge';
import { DocumentNotesProvider } from '@/features/document-editor/context/notes';
import { DocumentShellProvider } from '@/features/document-editor/context/shell';
import {
  DocumentLockProvider,
  useDocumentLockContext,
} from '@/features/document-editor/context/lock';
import {
  DocumentSessionProvider,
  useDocumentManuscriptMeta,
} from '@/features/document-editor/context/session';
import { queryErrorStatus } from '@/features/document-editor/helpers/document-editor-helpers';

function DocumentShellWithManuscriptMeta({ children }: { children: ReactNode }) {
  const { setActiveNoteId } = useDocumentManuscriptMeta();
  const onBeforeOpenHistory = useCallback(() => {
    setActiveNoteId(null);
  }, [setActiveNoteId]);
  return (
    <DocumentShellProvider onBeforeOpenHistory={onBeforeOpenHistory}>
      <EditorBridgeShellScrollBinder />
      {children}
    </DocumentShellProvider>
  );
}

function DocumentCodexWithLockReadOnly({
  loadedDocument,
  documentId,
  currentUserId,
  canManagePublicShare,
  revisionRef,
  children,
}: {
  loadedDocument: DocumentResponseDto;
  documentId: string;
  currentUserId: string;
  canManagePublicShare: boolean;
  revisionRef: RefObject<number>;
  children: ReactNode;
}) {
  const { isReadOnly } = useDocumentLockContext();
  return (
    <DocumentCodexProvider
      documentId={documentId}
      serverCodex={loadedDocument.codex}
      documentType={loadedDocument.documentType ?? 'publication'}
      revisionRef={revisionRef}
      isReadOnly={isReadOnly}
    >
      <DocumentSessionProvider
        documentId={documentId}
        currentUserId={currentUserId}
        loadedDocument={loadedDocument}
        canManagePublicShare={canManagePublicShare}
        revisionRef={revisionRef}
      >
        <DocumentShellWithManuscriptMeta>
          <DocumentNotesProvider>
            {children}
            <DocumentEditorPanels documentId={documentId} />
          </DocumentNotesProvider>
        </DocumentShellWithManuscriptMeta>
      </DocumentSessionProvider>
    </DocumentCodexProvider>
  );
}

function DocumentEditorStateProvider({
  loadedDocument,
  documentId,
  currentUserId,
  canManagePublicShare,
  children,
}: {
  loadedDocument: DocumentResponseDto;
  documentId: string;
  currentUserId: string;
  canManagePublicShare: boolean;
  children: ReactNode;
}) {
  const revisionRef = useRef(loadedDocument.revision);

  return (
    <EditorBridgeProvider>
      <DocumentLockProvider documentId={documentId}>
        <DocumentCodexWithLockReadOnly
          loadedDocument={loadedDocument}
          documentId={documentId}
          currentUserId={currentUserId}
          canManagePublicShare={canManagePublicShare}
          revisionRef={revisionRef}
        >
          {children}
        </DocumentCodexWithLockReadOnly>
      </DocumentLockProvider>
    </EditorBridgeProvider>
  );
}

export function DocumentProvider({ children }: { children: ReactNode }) {
  const params = useParams();
  const documentId = params.id as string;
  const t = useTranslations();
  const coreReady = useHexabatzCoreReady();
  const { user, isLoading: isUserLoading } = useSelector((state: RootState) => state.user);

  const {
    data: document,
    isLoading,
    isError,
    error,
  } = useGetDocumentQuery(documentId, {
    skip: !documentId || isUserLoading || !user,
  });

  if (isUserLoading || isLoading || !coreReady || (!document && !isError && user)) {
    return (
      <div className="flex h-screen items-center justify-center">
        <p className="text-gray-500 dark:text-gray-400">{t('documents.loadingDocument')}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center">
        <p className="text-gray-500 dark:text-gray-400">{t('documents.loadingDocument')}</p>
      </div>
    );
  }

  if (isError || !document) {
    const status = queryErrorStatus(error);
    const message =
      status === 404
        ? t('documents.documentNotFound')
        : t('documents.documentLoadFailed') || t('documents.documentNotFound');
    return (
      <div className="flex h-screen items-center justify-center">
        <p className="text-gray-500 dark:text-gray-400">{message}</p>
      </div>
    );
  }

  const ownerId = (document as DocumentResponseDto & { ownerId?: string | null }).ownerId;
  const canManagePublicShare =
    user.isSuperAdmin === true || (typeof ownerId === 'string' && ownerId === user.id);

  return (
    <DocumentEditorStateProvider
      key={documentId}
      loadedDocument={document}
      documentId={documentId}
      currentUserId={user.id}
      canManagePublicShare={canManagePublicShare}
    >
      {children}
    </DocumentEditorStateProvider>
  );
}
