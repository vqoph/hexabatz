'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { PublicDocumentReader } from '@/components/PublicDocumentReader';
import { useBrowserDocumentTitle } from '@/hooks/useBrowserDocumentTitle';
import { useGetPublicDocumentQuery } from '@/store/store';
import { useTranslations } from '@/i18n/hooks';

export default function PublicDocumentPage() {
  const t = useTranslations();
  const params = useParams();
  const token = typeof params.token === 'string' ? params.token : '';
  const { data, isLoading, isError } = useGetPublicDocumentQuery(token, {
    skip: !token,
  });

  useBrowserDocumentTitle(data?.title);

  if (!token || isError) {
    return (
      <main className="min-h-screen bg-surface px-4 py-16" data-testid="public-document-missing">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-gray-100">
            {t('documents.publicDocumentNotFound')}
          </h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            {t('documents.publicDocumentNotFoundHint')}
          </p>
          <Link
            href="/"
            className="mt-6 inline-block text-sm text-gray-800 underline dark:text-gray-200"
          >
            {t('common.back')}
          </Link>
        </div>
      </main>
    );
  }

  if (isLoading || !data) {
    return (
      <main className="min-h-screen bg-surface px-4 py-16">
        <p className="mx-auto max-w-2xl text-center text-sm text-gray-500">{t('common.loading')}</p>
      </main>
    );
  }

  return (
    <main
      className="flex h-screen flex-col overflow-hidden bg-surface"
      data-testid="public-document"
    >
      <div
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
        data-testid="public-document-body"
      >
        <PublicDocumentReader
          title={data.title}
          author={data.author}
          body={data.body}
          typography={data.typography}
          language={data.language}
          documentType={data.documentType}
          pageLayout={data.pageLayout}
          pageCount={data.pageCount}
          notes={data.notes}
        />
      </div>
    </main>
  );
}
