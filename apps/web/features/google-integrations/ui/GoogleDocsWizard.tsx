import { useEffect, useMemo, useState } from 'react';
import {
  useGetGoogleIntegrationStatusQuery,
  useListGoogleDocsQuery,
  useSyncGoogleDocsMutation,
  useGetAllDocumentsQuery,
  getGoogleLinkUrl,
  type GoogleSyncDirection,
} from '@/store/store';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/providers/ToastProvider';
import { useTranslations } from '@/i18n/hooks';
import { WizardShell } from './WizardShell';
import { SelectStep } from './SelectStep';
import {
  defaultDirection,
  isGoogleReauthRequiredError,
  resolveDirection,
  summarizeSyncResults,
  syncErrorMessage,
} from './utils';

type GoogleDocsWizardProps = {
  onCancel: () => void;
  onSyncSuccess: () => void;
};

export function GoogleDocsWizard({ onCancel, onSyncSuccess }: GoogleDocsWizardProps) {
  const t = useTranslations();
  const { showToast } = useToast();

  const {
    data: status,
    isLoading: statusLoading,
    isError: statusError,
    refetch: refetchStatus,
  } = useGetGoogleIntegrationStatusQuery();

  const linked = status?.linked === true;

  const {
    data: googleDocs,
    error: docsQueryError,
    isLoading: docsLoading,
    isFetching: docsFetching,
    isError: docsError,
    refetch: refetchDocs,
  } = useListGoogleDocsQuery(undefined, { skip: !linked });

  const needsReauth = isGoogleReauthRequiredError(docsQueryError);

  const { data: documents } = useGetAllDocumentsQuery(
    {},
    {
      skip: !linked || needsReauth,
    },
  );

  const [syncGoogleDocs, { isLoading: isSyncing }] = useSyncGoogleDocsMutation();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [directions, setDirections] = useState<Record<string, GoogleSyncDirection>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [didInitSelection, setDidInitSelection] = useState(false);

  useEffect(() => {
    if (needsReauth) {
      void refetchStatus();
    }
  }, [needsReauth, refetchStatus]);

  if (googleDocs && !didInitSelection) {
    const linkedDocs = googleDocs.filter((doc) => Boolean(doc.linkedDocumentId));
    setSelectedIds(new Set(linkedDocs.map((doc) => doc.id)));
    setDirections(Object.fromEntries(linkedDocs.map((doc) => [doc.id, defaultDirection(doc)])));
    setDidInitSelection(true);
  }

  const appUpdatedAtById = useMemo(() => {
    const map = new Map<string, string>();
    for (const doc of documents ?? []) {
      map.set(doc.id, doc.updatedAt);
    }
    return map;
  }, [documents]);

  const selectedDocs = useMemo(() => {
    if (!googleDocs) return [];
    return googleDocs.filter((doc) => selectedIds.has(doc.id));
  }, [googleDocs, selectedIds]);

  const toggleDoc = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        const doc = googleDocs?.find((item) => item.id === id);
        setDirections((dirs) =>
          dirs[id]
            ? dirs
            : {
                ...dirs,
                [id]: doc ? defaultDirection(doc) : 'newest',
              },
        );
      }
      return next;
    });
  };

  const setDirection = (id: string, direction: GoogleSyncDirection) => {
    setDirections((prev) => ({ ...prev, [id]: direction }));
  };

  const handleConnect = () => {
    try {
      window.location.href = getGoogleLinkUrl('/integrations/google');
    } catch {
      showToast('error', t('googleDocs.notAuthenticated'));
    }
  };

  const handleSyncAll = async () => {
    if (selectedDocs.length === 0) return;

    try {
      showToast('saving', t('googleDocs.syncing'));
      const results = await syncGoogleDocs({
        items: selectedDocs.map((doc) => ({
          googleFileId: doc.id,
          direction: resolveDirection(doc, directions),
          ...(doc.linkedDocumentId ? { documentId: doc.linkedDocumentId } : {}),
        })),
      }).unwrap();

      showToast(
        'saved',
        t('googleDocs.syncSuccess', {
          count: results.length,
          summary: summarizeSyncResults(results, t),
        }),
      );

      await refetchDocs();
      setSelectedIds(new Set());
      setDirections({});
      setDidInitSelection(false);
      onSyncSuccess();
    } catch (err) {
      if (isGoogleReauthRequiredError(err)) {
        showToast('error', t('googleDocs.reauthRequired'));
        void refetchStatus();
        return;
      }
      showToast('error', syncErrorMessage(err, t('googleDocs.syncFailed')));
    }
  };

  if (statusLoading) {
    return (
      <WizardShell title={t('googleDocs.wizardTitle')}>
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
      </WizardShell>
    );
  }

  if (statusError) {
    return (
      <WizardShell title={t('googleDocs.wizardTitle')}>
        <p className="text-sm text-red-600 dark:text-red-400 mb-4">
          {t('googleDocs.statusLoadFailed')}
        </p>
        <Button type="button" onClick={() => void refetchStatus()}>
          {t('common.retry')}
        </Button>
      </WizardShell>
    );
  }

  if (!linked || needsReauth) {
    return (
      <WizardShell title={t('googleDocs.wizardTitle')}>
        <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
          {needsReauth ? t('googleDocs.reauthRequired') : t('googleDocs.connectDescription')}
        </p>
        <div className="flex gap-3">
          <Button type="button" variant="secondary" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
          <Button type="button" onClick={handleConnect}>
            {needsReauth ? t('googleDocs.reconnect') : t('googleDocs.connectGoogle')}
          </Button>
        </div>
      </WizardShell>
    );
  }

  return (
    <WizardShell
      title={t('googleDocs.wizardTitle')}
      subtitle={status?.email ? t('googleDocs.linkedAs', { email: status.email }) : undefined}
    >
      <SelectStep
        docs={googleDocs}
        loading={docsLoading || docsFetching}
        error={docsError}
        selectedIds={selectedIds}
        directions={directions}
        appUpdatedAtById={appUpdatedAtById}
        searchQuery={searchQuery}
        isSyncing={isSyncing}
        onSearchChange={setSearchQuery}
        onToggle={toggleDoc}
        onDirectionChange={setDirection}
        onRetry={() => void refetchDocs()}
        onCancel={onCancel}
        onSyncAll={() => void handleSyncAll()}
      />
    </WizardShell>
  );
}
