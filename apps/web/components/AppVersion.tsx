import clsx from 'clsx';
import { useAppVersion } from '@/providers/AppVersionProvider';
import { useTranslations } from '@/i18n/hooks';

type AppVersionProps = {
  className?: string;
};

/**
 * Discrete product version from the root layout (runtime `APP_VERSION`).
 * Renders nothing when the version is unavailable.
 */
export function AppVersion({ className }: AppVersionProps) {
  const t = useTranslations();
  const version = useAppVersion();

  if (version === '') {
    return null;
  }

  return (
    <p
      className={clsx('text-[11px] tabular-nums tracking-wide text-text-muted', className)}
      aria-label={`App version ${version}`}
    >
      {t('common.version', { version })}
    </p>
  );
}
