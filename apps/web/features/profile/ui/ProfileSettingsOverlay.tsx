import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { X } from 'lucide-react';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';
import type { RootState } from '@/store/store';
import { ProfileSettingsSidebar } from '@/features/profile/ui/ProfileSettingsSidebar';

type ProfileSettingsOverlayProps = {
  children: ReactNode;
};

export function ProfileSettingsOverlay({ children }: ProfileSettingsOverlayProps) {
  const t = useTranslations();
  const router = useRouter();
  const { user, isLoading: isUserLoading } = useSelector((state: RootState) => state.user);

  const closeOverlay = () => {
    // Soft-nav intercept is dismissed by popping history (keeps @modal in sync).
    router.back();
  };

  useEffect(() => {
    if (!isUserLoading && !user) {
      router.replace('/');
    }
  }, [user, isUserLoading, router]);

  useEffect(() => {
    if (isUserLoading || !user) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeOverlay();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isUserLoading]);

  // Initial auth hydration only — never keep the overlay open after logout.
  if (isUserLoading) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
        data-testid="profile-settings-overlay-loading"
      >
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-indigo-600 border-r-transparent" />
          <p className="mt-4 text-gray-600 dark:text-gray-400">{t('profile.loadingProfile')}</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-settings-title"
      data-testid="profile-settings-overlay"
    >
      {/* Dimmer — page underneath stays faintly visible through a denser surface */}
      <div className="absolute inset-0 bg-black/50" aria-hidden />

      <div
        className={clsx([
          'relative flex h-full w-full flex-col',
          'bg-[rgb(255_255_255_/0.97)] dark:bg-[rgb(17_24_39_/0.92)]',
        ])}
      >
        <header
          className={clsx([
            'flex shrink-0 items-start justify-between gap-4',
            'border-b border-gray-200 px-4 py-4 dark:border-gray-700',
            'sm:px-6 lg:px-8',
          ])}
        >
          <div className="min-w-0">
            <h1
              id="profile-settings-title"
              className="text-xl font-bold text-gray-900 dark:text-white"
            >
              {t('profile.settingsTitle')}
            </h1>
            <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
              {t('profile.settingsSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={closeOverlay}
            aria-label={t('profile.closeSettings')}
            className={clsx([
              'flex size-8 shrink-0 items-center justify-center rounded-lg',
              'text-gray-400 transition-colors',
              'hover:bg-surface-hover hover:text-gray-700',
              'dark:text-gray-500 dark:hover:text-gray-200',
            ])}
          >
            <X className="size-5" aria-hidden />
          </button>
        </header>

        <div
          className={clsx([
            'flex min-h-0 w-full flex-1 flex-col',
            'md:flex-row',
            'px-4 sm:px-6 lg:px-8',
          ])}
        >
          <ProfileSettingsSidebar />
          <main
            className={clsx([
              'min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain',
              'py-6 md:pl-8',
            ])}
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
