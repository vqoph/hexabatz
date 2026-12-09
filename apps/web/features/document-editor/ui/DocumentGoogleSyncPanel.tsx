import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, Input } from '@/components/ui/FormField';
import { GoogleSyncDirectionPicker } from '@/components/GoogleSyncDirectionPicker';
import {
  isGoogleReauthRequiredError,
  summarizeSyncResults,
  syncErrorMessage,
} from '@/features/google-integrations/ui/utils';
import { useTranslations } from '@/i18n/hooks';
import { useToast } from '@/providers/ToastProvider';
import {
  getGoogleLinkUrl,
  useGetGoogleIntegrationStatusQuery,
  useListGoogleDocsQuery,
  useSyncGoogleDocsMutation,
  useUnlinkGoogleDocumentLinkMutation,
  type GoogleSyncDirection,
} from '@/store/store';

/** Placeholder Drive file id — API create-on-export when the file does not exist. */
export const GOOGLE_CREATE_FILE_PLACEHOLDER = '__create__';

type DocumentGoogleSyncPanelProps = {
  documentId: string;
  readOnly: boolean;
};

export function DocumentGoogleSyncPanel({ documentId, readOnly }: DocumentGoogleSyncPanelProps) {
  const t = useTranslations();
  const { showToast } = useToast();
  const disabled = readOnly;

  const {
    data: status,
    isLoading: statusLoading,
    refetch: refetchStatus,
  } = useGetGoogleIntegrationStatusQuery();

  const linked = status?.linked === true;

  const {
    data: googleDocs,
    error: docsError,
    isLoading: docsLoading,
    isFetching: docsFetching,
    refetch: refetchDocs,
  } = useListGoogleDocsQuery(undefined, { skip: !linked });

  const needsReauth = isGoogleReauthRequiredError(docsError);

  const [syncGoogleDocs, { isLoading: isSyncing }] = useSyncGoogleDocsMutation();
  const [unlinkLink, { isLoading: isUnlinking }] = useUnlinkGoogleDocumentLinkMutation();

  const [linkDirection, setLinkDirection] = useState<GoogleSyncDirection | null>(null);
  const [pickDirection, setPickDirection] = useState<GoogleSyncDirection>('newest');
  const [selectedGoogleFileId, setSelectedGoogleFileId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const busy = isSyncing || isUnlinking || docsFetching;

  const linkForDocument = useMemo(() => {
    for (const doc of googleDocs ?? []) {
      if (doc.linkedDocumentId === documentId) {
        return doc;
      }
    }
    return null;
  }, [googleDocs, documentId]);

  const linkedSyncDirection =
    linkDirection ?? linkForDocument?.direction ?? ('newest' as GoogleSyncDirection);

  const availableGoogleDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (googleDocs ?? []).filter((doc) => {
      if (doc.linkedDocumentId && doc.linkedDocumentId !== documentId) {
        return false;
      }
      if (!q) return true;
      return doc.name.toLowerCase().includes(q);
    });
  }, [googleDocs, documentId, searchQuery]);

  const handleConnect = () => {
    try {
      window.location.href = getGoogleLinkUrl(`/documents/${documentId}`);
    } catch {
      showToast('error', t('googleDocs.notAuthenticated'));
    }
  };

  const runSync = async (
    googleFileId: string,
    syncDirection: GoogleSyncDirection,
    targetDocumentId: string,
  ) => {
    try {
      showToast('saving', t('googleDocs.syncing'));
      const results = await syncGoogleDocs({
        items: [
          {
            googleFileId,
            documentId: targetDocumentId,
            direction: syncDirection,
          },
        ],
      }).unwrap();
      showToast(
        'saved',
        t('googleDocs.syncSuccess', {
          count: results.length,
          summary: summarizeSyncResults(results, t),
        }),
      );
      await refetchDocs();
    } catch (err) {
      if (isGoogleReauthRequiredError(err)) {
        void refetchStatus();
        showToast('error', t('googleDocs.reauthRequired'));
        return;
      }
      showToast('error', syncErrorMessage(err, t('googleDocs.syncFailed')));
    }
  };

  const handlePushToGoogle = () => {
    void runSync(GOOGLE_CREATE_FILE_PLACEHOLDER, 'app_to_google', documentId);
  };

  const handleLinkSelected = () => {
    if (!selectedGoogleFileId) return;
    void runSync(selectedGoogleFileId, pickDirection, documentId);
  };

  const handleSyncLinked = () => {
    if (!linkForDocument) return;
    void runSync(linkForDocument.id, linkedSyncDirection, documentId);
  };

  const handleUnlink = async () => {
    if (!confirm(t('documents.unlinkGoogleDocConfirm'))) return;
    try {
      await unlinkLink(documentId).unwrap();
      showToast('saved', t('documents.unlinkGoogleDocSuccess'));
      setSelectedGoogleFileId(null);
      await refetchDocs();
    } catch (err) {
      showToast('error', syncErrorMessage(err, t('documents.unlinkGoogleDocFailed')));
    }
  };

  if (statusLoading) {
    return <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>;
  }

  if (!linked) {
    return (
      <div className="space-y-3" data-testid="document-google-sync">
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {t('documents.settingsGoogleHint')}
        </p>
        <Button type="button" disabled={disabled} onClick={handleConnect}>
          {t('googleDocs.connectGoogle')}
        </Button>
      </div>
    );
  }

  if (needsReauth) {
    return (
      <div className="space-y-3" data-testid="document-google-sync">
        <p className="text-sm text-amber-800 dark:text-amber-200">
          {t('googleDocs.reauthRequired')}
        </p>
        <Button type="button" disabled={disabled} onClick={handleConnect}>
          {t('googleDocs.reconnect')}
        </Button>
      </div>
    );
  }

  if (docsLoading && !googleDocs) {
    return <p className="text-sm text-gray-500 dark:text-gray-400">{t('common.loading')}</p>;
  }

  if (linkForDocument) {
    return (
      <div className="space-y-4" data-testid="document-google-sync">
        {status?.email ? (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t('googleDocs.linkedAs', { email: status.email })}
          </p>
        ) : null}
        <div>
          <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100">
            {linkForDocument.name}
          </h3>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {t('documents.settingsGoogleLinkedHint')}
          </p>
        </div>
        <GoogleSyncDirectionPicker
          value={linkedSyncDirection}
          onChange={setLinkDirection}
          disabled={disabled || busy}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={disabled || busy}
            onClick={handleSyncLinked}
            data-testid="document-google-sync-now"
          >
            {isSyncing ? t('googleDocs.syncing') : t('googleDocs.sync')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() =>
              window.open(
                `https://docs.google.com/document/d/${linkForDocument.id}/edit`,
                '_blank',
                'noopener,noreferrer',
              )
            }
          >
            {t('documents.openInGoogle')}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={disabled || busy}
            onClick={() => void handleUnlink()}
            data-testid="document-google-unlink"
          >
            {t('documents.unlinkGoogleDoc')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="document-google-sync">
      {status?.email ? (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {t('googleDocs.linkedAs', { email: status.email })}
        </p>
      ) : null}
      <p className="text-sm text-gray-600 dark:text-gray-300">
        {t('documents.settingsGoogleHint')}
      </p>

      <div className="space-y-2">
        <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100">
          {t('documents.pushToGoogle')}
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {t('documents.pushToGoogleHint')}
        </p>
        <Button type="button" disabled={disabled || busy} onClick={handlePushToGoogle}>
          {isSyncing ? t('googleDocs.syncing') : t('documents.pushToGoogle')}
        </Button>
      </div>

      <div className="space-y-3 border-t border-border-default pt-4">
        <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100">
          {t('documents.linkExistingGoogleDoc')}
        </h3>
        <FormField label={t('googleDocs.searchPlaceholder')}>
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            disabled={disabled || busy}
            placeholder={t('googleDocs.searchPlaceholder')}
          />
        </FormField>
        {availableGoogleDocs.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t('googleDocs.noSearchResults')}
          </p>
        ) : (
          <ul className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-border-default p-2">
            {availableGoogleDocs.map((doc) => {
              const selected = selectedGoogleFileId === doc.id;
              return (
                <li key={doc.id}>
                  <button
                    type="button"
                    disabled={disabled || busy}
                    onClick={() => {
                      setSelectedGoogleFileId(doc.id);
                      setPickDirection(doc.direction ?? 'newest');
                    }}
                    className={
                      selected
                        ? 'w-full rounded-md bg-indigo-50 px-3 py-2 text-left text-sm dark:bg-indigo-950/40'
                        : 'w-full rounded-md px-3 py-2 text-left text-sm hover:bg-surface-hover'
                    }
                  >
                    {doc.name}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <GoogleSyncDirectionPicker
          value={pickDirection}
          onChange={setPickDirection}
          disabled={disabled || busy || !selectedGoogleFileId}
        />
        <Button
          type="button"
          disabled={disabled || busy || !selectedGoogleFileId}
          onClick={handleLinkSelected}
        >
          {isSyncing ? t('googleDocs.syncing') : t('googleDocs.sync')}
        </Button>
      </div>
    </div>
  );
}
