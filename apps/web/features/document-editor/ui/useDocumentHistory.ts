import { useCallback, useState } from 'react';
import {
  useGetDocumentRevisionQuery,
  useListDocumentRevisionsQuery,
  useRestoreDocumentRevisionMutation,
} from '@/store/store';
import { useToast } from '@/providers/ToastProvider';
import { useTranslations } from '@/i18n/hooks';

export function useDocumentHistory(documentId: string, isOpen: boolean) {
  const t = useTranslations();
  const { showToast } = useToast();
  const [selectedRevision, setSelectedRevision] = useState<number | null>(null);
  const activeSelectedRevision = isOpen ? selectedRevision : null;

  const listQuery = useListDocumentRevisionsQuery(documentId, {
    skip: !isOpen || !documentId,
    refetchOnMountOrArgChange: true,
  });

  const snapshotQuery = useGetDocumentRevisionQuery(
    {
      id: documentId,
      revision: String(activeSelectedRevision ?? 0),
    },
    {
      skip: !isOpen || activeSelectedRevision === null,
    },
  );

  const [restoreRevision, restoreState] = useRestoreDocumentRevisionMutation();

  const resetSelection = useCallback(() => {
    setSelectedRevision(null);
  }, []);

  const selectRevision = useCallback((revision: number | null) => {
    setSelectedRevision(revision);
  }, []);

  const restore = useCallback(
    async (expectedRevision: number) => {
      if (activeSelectedRevision === null) return null;
      try {
        const result = await restoreRevision({
          id: documentId,
          revision: String(activeSelectedRevision),
          'If-Match': String(expectedRevision),
        }).unwrap();
        showToast('saved', t('documents.historyRestored'));
        return result;
      } catch (error) {
        console.error('Failed to restore document revision:', error);
        showToast('error', t('documents.historyRestoreFailed'));
        return null;
      }
    },
    [activeSelectedRevision, documentId, restoreRevision, showToast, t],
  );

  return {
    checkpoints: listQuery.data?.checkpoints ?? [],
    isLoadingList: listQuery.isFetching || listQuery.isLoading,
    selectedRevision: activeSelectedRevision,
    selectRevision,
    resetSelection,
    selectedBody: snapshotQuery.data?.body ?? null,
    /** Absent on legacy snapshots; callers should treat as empty Codex for diff. */
    selectedCodex: snapshotQuery.data?.codex,
    isLoadingSnapshot: snapshotQuery.isFetching || snapshotQuery.isLoading,
    restore,
    isRestoring: restoreState.isLoading,
    refetchList: listQuery.refetch,
  };
}
