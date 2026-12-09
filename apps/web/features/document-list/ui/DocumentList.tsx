import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  useGetAllDocumentsQuery,
  useDeleteDocumentMutation,
  useDuplicateDocumentMutation,
  useGetGoogleIntegrationStatusQuery,
  useListGoogleDocsQuery,
  useSyncGoogleDocsMutation,
  type GoogleSyncDirection,
} from '@/store/store';
import type { DocumentResponseDto } from '@/store/api/generated';
import { Button } from '@/components/ui/Button';
import { DocumentGridCard } from '@/components/DocumentList/DocumentGridCard';
import { DocumentListControls } from '@/components/DocumentList/DocumentListControls';
import { DocumentListRow } from '@/components/DocumentList/DocumentListRow';
import { DocumentSearchBar } from '@/components/DocumentList/DocumentSearchBar';
import {
  DocumentSyncModal,
  type SyncDialogState,
} from '@/components/DocumentList/DocumentSyncModal';
import {
  matchesSearch,
  sortByLastModifiedDesc,
  syncErrorMessage,
  type ViewMode,
} from '@/components/DocumentList/utils';
import { useToast } from '@/providers/ToastProvider';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';
import { NewDocumentFab } from './NewDocumentFab';

interface DocumentListProps {
  /** Optional trailing slot in the search bar (e.g. avatar menu). */
  trailing?: ReactNode;
}

export function DocumentList({ trailing }: DocumentListProps) {
  const t = useTranslations();
  const { showToast } = useToast();
  const { data: documents, isLoading } = useGetAllDocumentsQuery({});
  const [deleteDocument] = useDeleteDocumentMutation();
  const [duplicateDocument, { isLoading: isDuplicating }] = useDuplicateDocumentMutation();
  const { data: googleStatus } = useGetGoogleIntegrationStatusQuery();
  const googleLinked = googleStatus?.linked === true;
  const { data: googleDocs } = useListGoogleDocsQuery(undefined, {
    skip: !googleLinked,
  });
  const [syncGoogleDocs, { isLoading: isSyncingGoogle }] = useSyncGoogleDocsMutation();
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [syncingDocumentId, setSyncingDocumentId] = useState<string | null>(null);
  const [duplicatingDocumentId, setDuplicatingDocumentId] = useState<string | null>(null);
  const [syncDialog, setSyncDialog] = useState<SyncDialogState | null>(null);

  const googleLinkByDocumentId = useMemo(() => {
    const map = new Map<string, { googleFileId: string; direction: GoogleSyncDirection }>();
    for (const doc of googleDocs ?? []) {
      if (doc.linkedDocumentId) {
        map.set(doc.linkedDocumentId, {
          googleFileId: doc.id,
          direction: doc.direction ?? 'newest',
        });
      }
    }
    return map;
  }, [googleDocs]);

  const filteredDocuments = useMemo(() => {
    if (!documents) return [];
    return documents
      .filter((document) => matchesSearch(document, searchQuery))
      .sort(sortByLastModifiedDesc);
  }, [documents, searchQuery]);

  const handleDelete = async (id: string) => {
    setOpenMenuId(null);
    if (confirm(t('documents.deleteConfirm'))) {
      await deleteDocument(id);
    }
  };

  const handleDuplicate = async (id: string) => {
    setOpenMenuId(null);
    setDuplicatingDocumentId(id);
    try {
      await duplicateDocument(id).unwrap();
      // Access cookie updated via Set-Cookie (membership JWT refresh)
      showToast('saved', t('documents.duplicated'));
    } catch (err) {
      showToast('error', syncErrorMessage(err, t('documents.duplicateFailed')));
    } finally {
      setDuplicatingDocumentId(null);
    }
  };

  const openSyncDialog = (document: DocumentResponseDto) => {
    const link = googleLinkByDocumentId.get(document.id);
    if (!link) return;
    setOpenMenuId(null);
    setSyncDialog({
      documentId: document.id,
      title: document.title,
      direction: link.direction,
    });
  };

  const handleSyncGoogle = async (documentId: string, direction: GoogleSyncDirection) => {
    const link = googleLinkByDocumentId.get(documentId);
    if (!link) return;

    setSyncDialog(null);
    setSyncingDocumentId(documentId);
    try {
      showToast('saving', t('googleDocs.syncing'));
      const results = await syncGoogleDocs({
        items: [
          {
            googleFileId: link.googleFileId,
            documentId,
            direction,
          },
        ],
      }).unwrap();
      const result = results[0];
      showToast(
        'saved',
        t('googleDocs.syncSuccess', {
          count: results.length,
          summary: result?.title ?? String(results.length),
        }),
      );
    } catch (err) {
      showToast('error', syncErrorMessage(err, t('googleDocs.syncFailed')));
    } finally {
      setSyncingDocumentId(null);
    }
  };

  const getMenuProps = (document: DocumentResponseDto) => ({
    open: openMenuId === document.id,
    onToggle: () => setOpenMenuId((current) => (current === document.id ? null : document.id)),
    onClose: () => setOpenMenuId(null),
    onDuplicate: () => void handleDuplicate(document.id),
    onDelete: () => void handleDelete(document.id),
    onRequestSyncGoogle: googleLinkByDocumentId.has(document.id)
      ? () => openSyncDialog(document)
      : undefined,
    isSyncingGoogle: isSyncingGoogle && syncingDocumentId === document.id,
    isDuplicating: isDuplicating && duplicatingDocumentId === document.id,
  });

  if (isLoading) {
    return (
      <div>
        <DocumentSearchBar value={searchQuery} onChange={setSearchQuery} trailing={trailing} />
        <div className="py-12 text-center">
          <p className="text-text-secondary">{t('documents.loadingDocuments')}</p>
        </div>
      </div>
    );
  }

  if (!documents || documents.length === 0) {
    return (
      <div>
        <DocumentSearchBar value={searchQuery} onChange={setSearchQuery} trailing={trailing} />
        <div className="py-12 text-center">
          <p className="mb-4 text-text-secondary">{t('documents.noDocuments')}</p>
          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/documents/new">
              <Button>{t('documents.createFirstDocument')}</Button>
            </Link>
            <Link href="/integrations/google">
              <Button variant="secondary">{t('documents.importGoogleDocs')}</Button>
            </Link>
          </div>
        </div>
        <NewDocumentFab />
      </div>
    );
  }

  return (
    <div>
      <DocumentSearchBar value={searchQuery} onChange={setSearchQuery} trailing={trailing} />
      <DocumentListControls viewMode={viewMode} onViewModeChange={setViewMode} />

      {filteredDocuments.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-text-secondary">{t('documents.noSearchResults')}</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div
          className={clsx([
            'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4',
            'gap-x-4 gap-y-6 pb-24',
          ])}
        >
          {filteredDocuments.map((document) => (
            <DocumentGridCard key={document.id} document={document} menu={getMenuProps(document)} />
          ))}
        </div>
      ) : (
        <ul className={clsx(['flex flex-col', 'gap-2 pb-24'])}>
          {filteredDocuments.map((document) => (
            <li key={document.id}>
              <DocumentListRow document={document} menu={getMenuProps(document)} />
            </li>
          ))}
        </ul>
      )}

      <DocumentSyncModal
        syncDialog={syncDialog}
        isSyncing={isSyncingGoogle}
        onClose={() => setSyncDialog(null)}
        onDirectionChange={(direction) =>
          setSyncDialog((current) => (current ? { ...current, direction } : current))
        }
        onConfirm={(documentId, direction) => {
          void handleSyncGoogle(documentId, direction);
        }}
      />

      <NewDocumentFab />
    </div>
  );
}
