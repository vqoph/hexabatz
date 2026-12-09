import clsx from 'clsx';
import { IconButton, iconButtonIconClassName } from '@/components/ui/IconButton';
import { useTranslations } from '@/i18n/hooks';
import { cloudSyncPhase, cloudSyncViewModel, type SaveStatus } from './cloudSyncPhase';

export type CloudSyncButtonProps = {
  status: SaveStatus;
  hasUnsavedChanges: boolean;
  /** When false (read-only / locked), the control never accepts clicks. */
  isInteractionEnabled: boolean;
  onSync: () => void;
};

export function CloudSyncButton({
  status,
  hasUnsavedChanges,
  isInteractionEnabled,
  onSync,
}: CloudSyncButtonProps) {
  const t = useTranslations();
  const phase = cloudSyncPhase(status, hasUnsavedChanges);
  const view = cloudSyncViewModel(phase);
  const label = view.labelOverride ?? t(`documents.${view.labelKey}`);
  const hint = view.hintKey ? t(`documents.${view.hintKey}`) : undefined;
  const { Icon } = view;

  return (
    <IconButton
      onClick={onSync}
      disabled={!(isInteractionEnabled && view.interactive)}
      title={hint ? `${label} — ${hint}` : label}
      aria-label={label}
      data-testid="document-save"
      data-sync-phase={phase.kind}
    >
      <Icon
        className={clsx(
          iconButtonIconClassName,
          view.className,
          phase.kind === 'syncing' && 'animate-pulse',
        )}
        aria-hidden
      />
    </IconButton>
  );
}
