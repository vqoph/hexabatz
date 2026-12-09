import Link from 'next/link';
import { FileText } from 'lucide-react';
import clsx from 'clsx';
import type { DocumentResponseDto } from '@/store/api/generated';
import { useLocale, useTranslations } from '@/i18n/hooks';
import { DocumentCardMenu } from './DocumentCardMenu';
import { DocumentPreview } from './DocumentPreview';
import type { DocumentItemMenuProps } from './types';
import { formatUpdatedAt } from './utils';

interface DocumentListRowProps {
  document: DocumentResponseDto;
  menu: DocumentItemMenuProps;
}

export function DocumentListRow({ document, menu }: DocumentListRowProps) {
  const t = useTranslations();
  const locale = useLocale();

  return (
    <article
      className={clsx([
        // Layout
        'relative flex items-stretch',
        // Colors
        'bg-surface',
        // Borders
        'rounded-xl border border-gray-200 dark:border-gray-700',
        // Effects
        'shadow-sm',
        // Transitions
        'transition-shadow duration-200',
        // Interactivity
        'hover:shadow-md hover:border-indigo-200 dark:hover:border-indigo-800',
      ])}
    >
      <Link
        href={`/documents/${document.id}`}
        className={clsx([
          // Layout
          'flex flex-1 items-center gap-4 min-w-0',
          // Spacing
          'p-3 pr-12',
          // Interactivity
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 rounded-xl',
        ])}
      >
        <div
          className={clsx([
            // Sizing — portrait outer chrome (matches iOS list preview 56×72)
            'hidden sm:flex w-14 h-[4.5rem] shrink-0',
            // Spacing — inset before inner page
            'p-1',
            // Colors
            'bg-gray-50 dark:bg-gray-800/60',
            // Borders
            'rounded-lg border border-gray-100 dark:border-gray-700',
            // Layout
            'items-center justify-center',
          ])}
        >
          <div
            className={clsx([
              // Sizing
              'relative h-full w-full min-h-0 min-w-0',
              // Colors — mini page surface
              'bg-white dark:bg-gray-900',
              // Borders
              'rounded-sm border border-gray-200/80 dark:border-gray-600',
              // Effects
              'shadow-sm',
              // Layout
              'overflow-hidden',
            ])}
          >
            <DocumentPreview
              hasListThumbnail={document.hasListThumbnail}
              listThumbnailLightUrl={document.listThumbnailLightUrl}
              listThumbnailDarkUrl={document.listThumbnailDarkUrl}
              thumbnailCacheKey={document.revision}
              title={document.title}
              author={document.author}
              documentType={document.documentType}
              excerpt={document.bodyExcerpt}
              typography={document.typography}
              pageLayout={document.pageLayout}
              pageBreaks={document.pageBreaks}
              pageCount={document.pageCount}
              layout="list"
            />
          </div>
        </div>
        <FileText
          className={clsx([
            // Sizing
            'h-5 w-5 shrink-0 sm:hidden',
            // Colors
            'text-indigo-600 dark:text-indigo-400',
          ])}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <h3
            className={clsx([
              // Typography
              'text-sm font-semibold text-gray-900 dark:text-white truncate',
            ])}
          >
            {document.title}
          </h3>
          <p
            className={clsx([
              // Typography
              'text-xs text-gray-500 dark:text-gray-400 truncate',
              // Spacing
              'mt-0.5',
            ])}
          >
            {document.author ? `${t('documents.by')} ${document.author} · ` : ''}
            {formatUpdatedAt(document.updatedAt, locale)}
          </p>
        </div>
      </Link>
      <div
        className={clsx([
          // Positioning
          'absolute right-2 top-1/2 -translate-y-1/2',
        ])}
      >
        <DocumentCardMenu
          documentId={document.id}
          open={menu.open}
          onToggle={menu.onToggle}
          onClose={menu.onClose}
          onDuplicate={menu.onDuplicate}
          onDelete={menu.onDelete}
          onRequestSyncGoogle={menu.onRequestSyncGoogle}
          isSyncingGoogle={menu.isSyncingGoogle}
          isDuplicating={menu.isDuplicating}
          syncGoogleLabel={t('googleDocs.syncWithGoogle')}
          duplicateLabel={t('common.duplicate')}
          deleteLabel={t('common.delete')}
          menuLabel={t('documents.documentActions')}
        />
      </div>
    </article>
  );
}
