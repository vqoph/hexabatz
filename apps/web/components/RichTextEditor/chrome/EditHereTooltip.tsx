import { useEffect, useRef } from 'react';
import { useTranslations } from '@/i18n/hooks';
import { DOCUMENT_INTERACTIVE_ATTR } from '../helpers/documentInteractive';

export type EditHereTooltipState = {
  clientX: number;
  clientY: number;
  pos: number;
  offsetFromTop: number;
};

export function EditHereTooltip({
  state,
  onEdit,
  onDismiss,
}: {
  state: EditHereTooltipState;
  onEdit: () => void;
  onDismiss: () => void;
}) {
  const t = useTranslations();
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss();
    };
    const onPointerDown = (event: PointerEvent) => {
      const root = rootRef.current;
      if (root && event.target instanceof Node && root.contains(event.target)) return;
      onDismiss();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [onDismiss]);

  const offset = 12;
  const maxLeft = typeof window !== 'undefined' ? window.innerWidth - 160 : state.clientX;
  const left = Math.max(8, Math.min(state.clientX + offset, maxLeft));
  const top = Math.max(8, state.clientY + offset);

  return (
    <div
      ref={rootRef}
      className="fixed z-60 rounded-md border border-border-default bg-surface p-1 shadow-[0_1px_2px_rgb(0_0_0_/_0.08),0_8px_24px_rgb(0_0_0_/_0.12)]"
      {...{ [DOCUMENT_INTERACTIVE_ATTR]: '' }}
      data-testid="document-edit-here-tooltip"
      style={{ left, top }}
      role="dialog"
      aria-label={t('documents.editHere')}
    >
      <button
        type="button"
        className="inline-flex min-h-7 cursor-pointer items-center rounded border-0 bg-accent px-[0.65rem] py-1 text-[0.8125rem] font-medium text-text-on-accent hover:brightness-105"
        data-testid="document-edit-here-button"
        onClick={onEdit}
      >
        {t('documents.editHere')}
      </button>
    </div>
  );
}
