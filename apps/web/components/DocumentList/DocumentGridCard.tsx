import Link from 'next/link';
import clsx from 'clsx';
import type { DocumentResponseDto } from '@/store/api/generated';
import { useLocale, useTranslations } from '@/i18n/hooks';
import { DocumentCardMenu } from './DocumentCardMenu';
import { DocumentPreview } from './DocumentPreview';
import type { DocumentItemMenuProps } from './types';
import { formatUpdatedAt } from './utils';

interface DocumentGridCardProps {
  document: DocumentResponseDto;
  menu: DocumentItemMenuProps;
}

export function DocumentGridCard({ document, menu }: DocumentGridCardProps) {
  const t = useTranslations();
  const locale = useLocale();

  return (
    <article className={clsx(['group relative flex flex-col'])}>
      {/* Portrait book face — overflow only here so the footer menu is not clipped */}
      <Link
        href={`/documents/${document.id}`}
        className={clsx([
          'relative block aspect-[2/3] w-full',
          'bg-surface-solid',
          'overflow-hidden border border-border-default',
          'transition-[border-color,box-shadow] duration-200',
          'hover:border-border-strong hover:shadow-md',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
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
          layout="grid"
        />
      </Link>

      {/* Backgroundless footer: title, date, actions */}
      <div className={clsx(['relative mt-2 flex items-start gap-2 pr-8'])}>
        <Link
          href={`/documents/${document.id}`}
          className={clsx([
            'min-w-0 flex-1',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2',
          ])}
        >
          <h3 className={clsx(['truncate text-xs font-semibold text-text-primary'])}>
            {document.title}
          </h3>
          <p className={clsx(['mt-px text-[10px] text-text-secondary'])}>
            {formatUpdatedAt(document.updatedAt, locale)}
          </p>
        </Link>
        <div className={clsx(['absolute top-0 right-0 z-20'])}>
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
      </div>
    </article>
  );
}
