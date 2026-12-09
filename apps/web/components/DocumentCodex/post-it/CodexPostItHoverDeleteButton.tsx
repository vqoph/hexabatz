import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import clsx from 'clsx';
import { Trash2 } from 'lucide-react';
import { useTranslations } from '@/i18n/hooks';
import './codex-post-it.css';

type CodexPostItHoverDeleteButtonProps = {
  onDelete: () => void;
  className?: string;
  testId?: string;
};

/** Compact delete control shown on post-it hover; keeps click from selecting/opening the card. */
export function CodexPostItHoverDeleteButton({
  onDelete,
  className,
  testId,
}: CodexPostItHoverDeleteButtonProps) {
  const t = useTranslations();
  const label = t('codex.deleteCard');

  const stopCardActivation = (event: ReactMouseEvent | ReactPointerEvent) => {
    event.stopPropagation();
    event.preventDefault();
  };

  return (
    <button
      type="button"
      className={clsx('codex-post-it__delete nodrag nopan text-red-500', className)}
      title={label}
      aria-label={label}
      data-testid={testId}
      onPointerDown={stopCardActivation}
      onClick={(event) => {
        stopCardActivation(event);
        onDelete();
      }}
    >
      <Trash2 className="w-3.5 h-3.5" aria-hidden />
    </button>
  );
}
