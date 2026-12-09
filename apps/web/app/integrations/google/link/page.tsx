'use client';

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';

/**
 * Legacy OAuth landing URL. New link flows return to profile integrations
 * (or the sync wizard when reconnecting from there). Keep this route so old
 * bookmarks / in-flight redirects still resolve.
 */
function GoogleLinkCallbackContent() {
  const t = useTranslations();
  const router = useRouter();
  const searchParams = useSearchParams();
  const linked = searchParams.get('linked') === '1';
  const error = !linked;

  useEffect(() => {
    if (!linked) return;
    router.replace('/profile/integrations?linked=1');
  }, [linked, router]);

  return (
    <div className={clsx(['flex items-center justify-center', 'min-h-screen', 'px-4 py-12'])}>
      <div
        className={clsx([
          'w-full max-w-md',
          'p-10 space-y-4',
          'bg-surface',
          'rounded-2xl border border-gray-100 dark:border-gray-700',
          'shadow-xl',
          'text-center',
        ])}
      >
        {error ? (
          <>
            <p className="text-sm text-red-600 dark:text-red-400">{t('googleDocs.linkFailed')}</p>
            <button
              type="button"
              onClick={() => router.push('/profile/integrations')}
              className={clsx([
                'font-semibold text-indigo-600 dark:text-indigo-400',
                'hover:text-indigo-700 dark:hover:text-indigo-300',
              ])}
            >
              {t('googleDocs.tryAgain')}
            </button>
          </>
        ) : (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t('googleDocs.completingLink')}
          </p>
        )}
      </div>
    </div>
  );
}

export default function GoogleLinkCallbackPage() {
  return (
    <Suspense fallback={null}>
      <GoogleLinkCallbackContent />
    </Suspense>
  );
}
