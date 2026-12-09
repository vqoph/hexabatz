import Link from 'next/link';
import { LayoutGrid, List } from 'lucide-react';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';
import type { ViewMode } from './utils';

interface DocumentListControlsProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
}

export function DocumentListControls({ viewMode, onViewModeChange }: DocumentListControlsProps) {
  const t = useTranslations();

  return (
    <div className={clsx(['flex h-8 items-center justify-between gap-4', 'mb-6'])}>
      <p className={clsx(['text-[13px] font-medium text-text-secondary'])}>
        {t('documents.lastModified')} ↓
      </p>
      <div className={clsx(['flex items-center gap-4'])}>
        <Link
          href="/integrations/google"
          className={clsx([
            'text-[13px] font-semibold text-accent-text',
            'hover:text-accent-hover',
            'focus:outline-none focus-visible:underline',
          ])}
        >
          {t('documents.importGoogleDocs')}
        </Link>
        <div
          className={clsx([
            'inline-flex items-center overflow-hidden',
            'rounded-lg border border-border-default p-1',
            'bg-surface',
          ])}
          role="group"
          aria-label={t('documents.viewMode')}
        >
          <button
            type="button"
            aria-label={t('documents.viewGrid')}
            aria-pressed={viewMode === 'grid'}
            onClick={() => onViewModeChange('grid')}
            className={clsx(
              [
                'flex size-6 items-center justify-center',
                'rounded-md',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                'cursor-pointer',
              ],
              viewMode === 'grid'
                ? 'bg-accent-soft text-accent-text'
                : 'text-text-secondary hover:bg-surface-hover',
            )}
          >
            <LayoutGrid className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            aria-label={t('documents.viewList')}
            aria-pressed={viewMode === 'list'}
            onClick={() => onViewModeChange('list')}
            className={clsx(
              [
                'flex size-6 items-center justify-center',
                'rounded-md',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                'cursor-pointer',
              ],
              viewMode === 'list'
                ? 'bg-accent-soft text-accent-text'
                : 'text-text-secondary hover:bg-surface-hover',
            )}
          >
            <List className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
