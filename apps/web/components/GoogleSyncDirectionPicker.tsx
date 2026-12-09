import clsx from 'clsx';
import type { GoogleSyncDirection } from '@/store/store';
import { useTranslations } from '@/i18n/hooks';

const DIRECTIONS: GoogleSyncDirection[] = ['newest', 'google_to_app', 'app_to_google'];

type GoogleSyncDirectionPickerProps = {
  value: GoogleSyncDirection;
  onChange: (direction: GoogleSyncDirection) => void;
  disabled?: boolean;
};

export function GoogleSyncDirectionPicker({
  value,
  onChange,
  disabled = false,
}: GoogleSyncDirectionPickerProps) {
  const t = useTranslations();

  return (
    <div role="group" aria-label={t('googleDocs.directionLabel')} className="flex flex-col gap-2">
      {DIRECTIONS.map((direction) => {
        const selected = value === direction;
        return (
          <button
            key={direction}
            type="button"
            disabled={disabled}
            onClick={() => onChange(direction)}
            className={clsx(
              [
                'w-full text-left',
                'px-4 py-3',
                'rounded-lg border text-sm',
                'cursor-pointer',
                'transition-colors duration-150',
              ],
              selected
                ? 'border-indigo-400 bg-indigo-50 dark:border-indigo-600 dark:bg-indigo-950/40'
                : 'border-gray-200 dark:border-gray-700 hover:bg-surface-hover',
              disabled && 'opacity-50 cursor-not-allowed',
            )}
          >
            {t(`googleDocs.direction.${direction}`)}
          </button>
        );
      })}
    </div>
  );
}
