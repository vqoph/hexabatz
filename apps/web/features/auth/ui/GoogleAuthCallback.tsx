import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDispatch } from 'react-redux';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';
import { setUser } from '@/store/slices/user.slice';
import { enhancedApi } from '@/store/api/generated';
import type { AppDispatch } from '@/store/store';

export function GoogleAuthCallback() {
  const t = useTranslations();
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const [error, setError] = useState(false);

  useEffect(() => {
    const promise = dispatch(enhancedApi.endpoints.getProfile.initiate(undefined));

    void promise.then((result) => {
      if ('data' in result && result.data) {
        dispatch(setUser(result.data));
        router.replace('/documents');
        return;
      }
      setError(true);
    });

    return () => {
      promise.abort();
    };
  }, [dispatch, router]);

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
            <p className="text-sm text-red-600 dark:text-red-400">{t('auth.googleSignInFailed')}</p>
            <button
              type="button"
              onClick={() => router.push('/')}
              className={clsx([
                'font-semibold text-indigo-600 dark:text-indigo-400',
                'hover:text-indigo-700 dark:hover:text-indigo-300',
              ])}
            >
              {t('auth.signIn')}
            </button>
          </>
        ) : (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t('auth.completingGoogleSignIn')}
          </p>
        )}
      </div>
    </div>
  );
}
