import clsx from 'clsx';
import { useState } from 'react';
import { getHexabatzCoreWasm, type DocumentPageLayout } from 'ts-shared';
import { useHexabatzCoreReady } from '@/providers/CoreWasmProvider';
import { resolveDocumentTypography } from '@/lib/document-metadata/document-typography';
import '@/lib/document-metadata/document-typography-fonts';
import type { DocumentPageBreakDto } from '@/store/api/generated';
import { DocumentThumbnail } from './DocumentThumbnail';

function ExcerptPreview({
  excerpt,
  typography,
  layout = 'grid',
}: {
  excerpt?: string;
  typography?: string | null;
  layout?: 'grid' | 'list';
}) {
  const coreReady = useHexabatzCoreReady();
  const resolved = resolveDocumentTypography(typography);

  const preview =
    excerpt && coreReady ? (getHexabatzCoreWasm()?.toPlainPreview(excerpt) ?? '') : '';

  if (preview) {
    return (
      <p
        className={clsx([
          'h-full w-full overflow-hidden text-gray-600 dark:text-gray-400 whitespace-pre-wrap',
          layout === 'list'
            ? 'p-1.5 text-[7px] leading-snug line-clamp-5'
            : 'box-border p-4 pt-5 text-[11px] leading-relaxed line-clamp-[14]',
        ])}
        style={{ fontFamily: resolved.fontFamily }}
        data-typography={resolved.id}
      >
        {preview}
      </p>
    );
  }

  return (
    <div
      className={clsx([
        'flex h-full w-full flex-col',
        layout === 'list' ? 'gap-1 p-1.5 pt-2' : 'gap-2.5 p-4 pt-5',
      ])}
      aria-hidden
    >
      {(layout === 'list' ? [100, 85, 70, 92] : [100, 92, 88, 96, 80, 90, 70, 85]).map(
        (width, index) => (
          <div
            key={index}
            className={clsx([
              'rounded bg-gray-200 dark:bg-gray-700',
              layout === 'list' ? 'h-1' : 'h-2',
            ])}
            style={{ width: `${width}%` }}
          />
        ),
      )}
    </div>
  );
}

function CoverPreview({
  title,
  author,
  typography,
  layout = 'grid',
}: {
  title: string;
  author?: string | null;
  typography?: string | null;
  layout?: 'grid' | 'list';
}) {
  const resolved = resolveDocumentTypography(typography);

  return (
    <div
      className={clsx([
        'flex h-full w-full flex-col items-center justify-center text-center',
        layout === 'list' ? 'p-1.5 pb-2' : 'p-4 pb-6',
      ])}
      style={{ fontFamily: resolved.fontFamily }}
      data-typography={resolved.id}
    >
      <p
        className={clsx([
          'font-semibold text-text-primary leading-tight',
          layout === 'list'
            ? 'text-[11px] line-clamp-2 max-w-[90%]'
            : 'text-2xl line-clamp-4 max-w-[90%]',
        ])}
      >
        {title}
      </p>
      {author && (
        <>
          <div
            className={clsx([
              'border-t border-text-secondary/40',
              layout === 'list' ? 'my-1 w-3' : 'my-2.5 w-7',
            ])}
          />
          <p
            className={clsx([
              'text-text-secondary tracking-wider font-normal',
              layout === 'list'
                ? 'text-[8px] line-clamp-1 max-w-[90%]'
                : 'text-base line-clamp-2 max-w-[90%]',
            ])}
          >
            {author}
          </p>
        </>
      )}
    </div>
  );
}

function ListThumbnailPreview({
  lightUrl,
  darkUrl,
  cacheKey,
  title,
  author,
  documentType,
  excerpt,
  typography,
  layout,
}: {
  lightUrl: string;
  darkUrl: string;
  cacheKey: string | number;
  title?: string;
  author?: string | null;
  documentType?: 'plain' | 'publication' | 'poem' | string;
  excerpt?: string;
  typography?: string | null;
  layout?: 'grid' | 'list';
}) {
  const [failed, setFailed] = useState(false);

  if (!failed) {
    return (
      <DocumentThumbnail
        lightUrl={lightUrl}
        darkUrl={darkUrl}
        cacheKey={cacheKey}
        fit={layout === 'grid' ? 'grid' : 'list'}
        onError={() => setFailed(true)}
        className="h-full min-h-0"
      />
    );
  }

  if (documentType === 'publication' && title) {
    return (
      <div className="h-full min-h-0">
        <CoverPreview title={title} author={author} typography={typography} layout={layout} />
      </div>
    );
  }

  return (
    <div className="h-full min-h-0">
      <ExcerptPreview excerpt={excerpt} typography={typography} layout={layout} />
    </div>
  );
}

export function DocumentPreview({
  hasListThumbnail,
  listThumbnailLightUrl,
  listThumbnailDarkUrl,
  thumbnailCacheKey,
  title,
  author,
  documentType,
  excerpt,
  typography,
  layout = 'grid',
}: {
  hasListThumbnail?: boolean;
  listThumbnailLightUrl?: string | null;
  listThumbnailDarkUrl?: string | null;
  /** Changes when the thumbnail PNG may have been regenerated (revision). */
  thumbnailCacheKey?: string | number;
  title?: string;
  author?: string | null;
  documentType?: 'plain' | 'publication' | 'poem' | string;
  excerpt?: string;
  /** Document typography id (Literata, Inter, …); falls back to default. */
  typography?: string | null;
  /** Kept for call-site compatibility; thumbnails no longer depend on layout. */
  pageLayout?: DocumentPageLayout;
  pageBreaks?: DocumentPageBreakDto[] | null;
  pageCount?: number;
  layout?: 'grid' | 'list';
}) {
  if (
    hasListThumbnail &&
    listThumbnailLightUrl &&
    listThumbnailDarkUrl &&
    thumbnailCacheKey !== undefined
  ) {
    return (
      <div className="h-full min-h-0">
        <ListThumbnailPreview
          key={`${listThumbnailLightUrl}:${listThumbnailDarkUrl}:${thumbnailCacheKey}`}
          lightUrl={listThumbnailLightUrl}
          darkUrl={listThumbnailDarkUrl}
          cacheKey={thumbnailCacheKey}
          title={title}
          author={author}
          documentType={documentType}
          excerpt={excerpt}
          typography={typography}
          layout={layout}
        />
      </div>
    );
  }

  if (documentType === 'publication' && title) {
    return (
      <div className="h-full min-h-0">
        <CoverPreview title={title} author={author} typography={typography} layout={layout} />
      </div>
    );
  }

  return (
    <div className="h-full min-h-0">
      <ExcerptPreview excerpt={excerpt} typography={typography} layout={layout} />
    </div>
  );
}
