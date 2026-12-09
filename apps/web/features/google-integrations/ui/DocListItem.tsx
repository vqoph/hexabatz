import clsx from 'clsx';
import type { GoogleDocListItem, GoogleSyncDirection } from '@/store/store';
import { useLocale, useTranslations } from '@/i18n/hooks';
import { DIRECTIONS, formatDate } from './utils';

type DocListItemProps = {
  doc: GoogleDocListItem;
  checked: boolean;
  direction: GoogleSyncDirection;
  appUpdatedAt: string | undefined;
  isSyncing: boolean;
  onToggle: (id: string) => void;
  onDirectionChange: (id: string, direction: GoogleSyncDirection) => void;
};

export function DocListItem({
  doc,
  checked,
  direction,
  appUpdatedAt,
  isSyncing,
  onToggle,
  onDirectionChange,
}: DocListItemProps) {
  const t = useTranslations();
  const locale = useLocale();
  const canExportToGoogle = Boolean(doc.linkedDocumentId);

  return (
    <li
      className={clsx(
        ['w-full', 'px-4 py-3', 'rounded-lg border', 'space-y-3', 'transition-colors duration-150'],
        checked
          ? 'border-indigo-400 bg-indigo-50 dark:border-indigo-600 dark:bg-indigo-950/40'
          : 'border-gray-200 dark:border-gray-700',
      )}
    >
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={checked}
          onChange={() => onToggle(doc.id)}
          className="mt-1 h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
          aria-label={doc.name}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{doc.name}</p>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {t('googleDocs.googleDate')}: {formatDate(doc.modifiedTime, locale)}
            {doc.linkedDocumentId ? ` · ${t('googleDocs.alreadyLinked')}` : ''}
          </p>
          {doc.linkedDocumentId && (
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {t('googleDocs.appDate')}: {formatDate(appUpdatedAt, locale)}
            </p>
          )}
        </div>
      </div>

      {checked && (
        <div
          role="group"
          aria-label={t('googleDocs.directionLabel')}
          className="flex flex-col gap-2 pl-7 sm:flex-row sm:flex-wrap"
        >
          {DIRECTIONS.map((value) => {
            const disabled = value === 'app_to_google' && !canExportToGoogle;
            const selected = direction === value;
            return (
              <button
                key={value}
                type="button"
                disabled={disabled || isSyncing}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onDirectionChange(doc.id, value);
                }}
                className={clsx(
                  ['inline-flex items-center', 'px-3 py-2', 'rounded-lg border text-sm text-left'],
                  selected
                    ? 'border-indigo-400 bg-surface dark:border-indigo-600'
                    : 'border-gray-200 bg-surface dark:border-gray-700',
                  disabled
                    ? 'opacity-50 cursor-not-allowed'
                    : 'cursor-pointer hover:border-indigo-300 dark:hover:border-indigo-500',
                )}
              >
                {t(`googleDocs.direction.${value}`)}
              </button>
            );
          })}
          {!canExportToGoogle && (
            <p className="w-full text-xs text-gray-500 dark:text-gray-400">
              {t('googleDocs.appToGoogleRequiresLink')}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
