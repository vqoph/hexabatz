import { useMemo } from 'react';
import { Search } from 'lucide-react';
import clsx from 'clsx';
import type { GoogleDocListItem, GoogleSyncDirection } from '@/store/store';
import { Button } from '@/components/ui/Button';
import { useTranslations } from '@/i18n/hooks';
import { DocListItem } from './DocListItem';
import { defaultDirection } from './utils';

type SelectStepProps = {
  docs: GoogleDocListItem[] | undefined;
  loading: boolean;
  error: boolean;
  selectedIds: Set<string>;
  directions: Record<string, GoogleSyncDirection>;
  appUpdatedAtById: Map<string, string>;
  searchQuery: string;
  isSyncing: boolean;
  onSearchChange: (value: string) => void;
  onToggle: (id: string) => void;
  onDirectionChange: (id: string, direction: GoogleSyncDirection) => void;
  onRetry: () => void;
  onCancel: () => void;
  onSyncAll: () => void;
};

export function SelectStep({
  docs,
  loading,
  error,
  selectedIds,
  directions,
  appUpdatedAtById,
  searchQuery,
  isSyncing,
  onSearchChange,
  onToggle,
  onDirectionChange,
  onRetry,
  onCancel,
  onSyncAll,
}: SelectStepProps) {
  const t = useTranslations();

  const filteredDocs = useMemo(() => {
    if (!docs) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter((doc) => doc.name.toLowerCase().includes(q));
  }, [docs, searchQuery]);

  if (loading && !docs) {
    return (
      <p className="text-sm text-gray-500 dark:text-gray-400">{t('googleDocs.loadingDocs')}</p>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-red-600 dark:text-red-400">{t('googleDocs.docsLoadFailed')}</p>
        <Button type="button" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      </div>
    );
  }

  if (!docs || docs.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('googleDocs.noDocs')}</p>
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t('common.back')}
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="shrink-0 space-y-3">
        <p className="text-sm text-gray-600 dark:text-gray-300">
          {t('googleDocs.selectDescription')}
        </p>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            aria-hidden
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={t('googleDocs.searchPlaceholder')}
            aria-label={t('googleDocs.searchPlaceholder')}
            className={clsx([
              'w-full',
              'pl-9 pr-3 py-2.5',
              'text-sm text-gray-900 dark:text-white placeholder:text-gray-400',
              'bg-surface',
              'rounded-lg border border-gray-200 dark:border-gray-700',
              'focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent',
            ])}
          />
        </div>
        <Button
          type="button"
          className="w-full sm:w-auto"
          disabled={selectedIds.size === 0 || isSyncing}
          onClick={onSyncAll}
        >
          {isSyncing ? t('googleDocs.syncing') : t('googleDocs.syncAll')}
        </Button>
      </div>

      {filteredDocs.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t('googleDocs.noSearchResults')}
        </p>
      ) : (
        <ul
          className={clsx([
            'flex flex-col gap-3',
            'max-h-[55vh] overflow-y-auto overscroll-contain',
            'pr-1',
          ])}
        >
          {filteredDocs.map((doc) => (
            <DocListItem
              key={doc.id}
              doc={doc}
              checked={selectedIds.has(doc.id)}
              direction={directions[doc.id] ?? defaultDirection(doc)}
              appUpdatedAt={
                doc.linkedDocumentId ? appUpdatedAtById.get(doc.linkedDocumentId) : undefined
              }
              isSyncing={isSyncing}
              onToggle={onToggle}
              onDirectionChange={onDirectionChange}
            />
          ))}
        </ul>
      )}

      <div className="flex shrink-0 justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      </div>
    </div>
  );
}
