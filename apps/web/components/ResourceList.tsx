import { ReactNode } from 'react';
import { Button } from './ui/Button';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';

interface ResourceListProps<T extends { id: string }> {
  items: T[];
  isLoading: boolean;
  renderItem: (item: T) => ReactNode;
  onDelete?: (id: string) => void;
  emptyMessage?: string;
  createLabel?: string;
  onCreate?: () => void;
}

export function ResourceList<T extends { id: string }>({
  items,
  isLoading,
  renderItem,
  onDelete,
  emptyMessage,
  createLabel,
  onCreate,
}: ResourceListProps<T>) {
  const t = useTranslations();

  if (isLoading) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 dark:text-gray-400">{t('common.loading')}</p>
      </div>
    );
  }

  if (!items || items.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 dark:text-gray-400 mb-4">
          {emptyMessage ?? t('common.noItemsYet')}
        </p>
        {onCreate && <Button onClick={onCreate}>{createLabel ?? t('common.create')}</Button>}
      </div>
    );
  }

  return (
    <div
      className={clsx([
        // Layout
        'space-y-4',
      ])}
    >
      {items.map((item) => (
        <div
          key={item.id}
          className={clsx([
            // Colors
            'bg-surface',
            // Borders
            'rounded-lg border border-gray-200',
            // Spacing
            'p-4',
            // Layout
            'flex justify-between items-start',
          ])}
        >
          <div className="flex-1">{renderItem(item)}</div>
          {onDelete && (
            <Button
              variant="danger"
              onClick={() => {
                if (confirm(t('common.deleteItemConfirm'))) {
                  onDelete(item.id);
                }
              }}
            >
              {t('common.delete')}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
