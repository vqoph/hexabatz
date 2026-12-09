import { Button } from '@/components/ui/Button';
import { useTranslations } from '@/i18n/hooks';

type DocumentLockBannerProps = {
  onRetry: () => void;
  onTakeControl: () => void;
  isTakingControl: boolean;
};

export function DocumentLockBanner({
  onRetry,
  onTakeControl,
  isTakingControl,
}: DocumentLockBannerProps) {
  const t = useTranslations();
  return (
    <div
      className="flex flex-wrap items-center gap-3 px-6 py-3 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100"
      data-testid="document-lock-banner"
      role="status"
    >
      <p className="flex-1 text-sm font-medium min-w-48">{t('documents.lockedReadOnly')}</p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() => void onRetry()}
          data-testid="document-lock-retry"
        >
          {t('documents.lockedRetry')}
        </Button>
        <Button
          type="button"
          onClick={() => void onTakeControl()}
          disabled={isTakingControl}
          data-testid="document-lock-take-control"
        >
          {t('documents.takeControl')}
        </Button>
      </div>
    </div>
  );
}
