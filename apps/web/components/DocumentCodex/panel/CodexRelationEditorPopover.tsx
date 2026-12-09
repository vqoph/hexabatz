import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import type { CodexRelation } from 'ts-shared';
import { Button } from '@/components/ui/Button';
import { useTranslations } from '@/i18n/hooks';

const RELATION_POPOVER_OFFSET_PX = 12;
const RELATION_POPOVER_VIEWPORT_PADDING_PX = 8;

function clampRelationPopoverPosition(
  anchor: { x: number; y: number },
  size: { width: number; height: number },
): { left: number; top: number } {
  const maxLeft = Math.max(
    RELATION_POPOVER_VIEWPORT_PADDING_PX,
    window.innerWidth - size.width - RELATION_POPOVER_VIEWPORT_PADDING_PX,
  );
  const maxTop = Math.max(
    RELATION_POPOVER_VIEWPORT_PADDING_PX,
    window.innerHeight - size.height - RELATION_POPOVER_VIEWPORT_PADDING_PX,
  );
  const left = Math.min(
    Math.max(RELATION_POPOVER_VIEWPORT_PADDING_PX, anchor.x + RELATION_POPOVER_OFFSET_PX),
    maxLeft,
  );
  const top = Math.min(
    Math.max(RELATION_POPOVER_VIEWPORT_PADDING_PX, anchor.y + RELATION_POPOVER_OFFSET_PX),
    maxTop,
  );
  return { left, top };
}

export type CodexRelationEditorPopoverProps = {
  anchor: { x: number; y: number };
  relation: CodexRelation;
  isReadOnly: boolean;
  onSaveLabel: (label: string) => void;
  onDelete: () => void;
  onDismiss: () => void;
};

export function CodexRelationEditorPopover({
  anchor,
  relation,
  isReadOnly,
  onSaveLabel,
  onDelete,
  onDismiss,
}: CodexRelationEditorPopoverProps) {
  const t = useTranslations();
  const popoverRef = useRef<HTMLDivElement>(null);
  const labelInputRef = useRef<HTMLInputElement>(null);
  const [draftLabel, setDraftLabel] = useState(relation.label ?? '');
  const [position, setPosition] = useState(() => ({
    left: anchor.x + RELATION_POPOVER_OFFSET_PX,
    top: anchor.y + RELATION_POPOVER_OFFSET_PX,
  }));

  useLayoutEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    setPosition(clampRelationPopoverPosition(anchor, { width, height }));
  }, [anchor, relation.id, isReadOnly]);

  useEffect(() => {
    if (!isReadOnly) {
      labelInputRef.current?.focus({ preventScroll: true });
    }
  }, [isReadOnly, relation.id]);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (popoverRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest('.react-flow__edge')) return;
      onDismiss();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onDismiss();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [onDismiss]);

  const commitLabel = () => {
    const trimmed = draftLabel.trim();
    const next = trimmed.length > 0 ? trimmed : undefined;
    if (next !== relation.label) {
      onSaveLabel(trimmed);
    }
  };

  const handleDelete = () => {
    onDelete();
    onDismiss();
  };

  return (
    <div
      ref={popoverRef}
      className={clsx(
        'fixed z-50 flex flex-col items-stretch gap-2',
        'min-w-56 max-w-[min(20rem,calc(100vw-1rem))]',
        'rounded-md px-3 py-2.5',
        'bg-[color-mix(in_srgb,var(--color-accent)_8%,var(--color-surface))]',
        'border border-[color-mix(in_srgb,var(--color-accent)_22%,var(--color-border-default))]',
        'shadow-lg',
      )}
      data-testid="codex-relation-editor"
      role="dialog"
      aria-label={t('codex.relationLabel')}
      style={{ left: position.left, top: position.top }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <label
        className="text-xs text-text-secondary shrink-0"
        htmlFor={`codex-relation-label-${relation.id}`}
      >
        {t('codex.relationLabel')}
      </label>
      <input
        ref={labelInputRef}
        id={`codex-relation-label-${relation.id}`}
        type="text"
        className={clsx(
          'min-w-0 flex-1 basis-32 rounded px-2 py-1 text-[0.8125rem]',
          'border border-border-default bg-surface text-text-primary',
          'focus:outline-2 focus:outline-offset-0 focus:outline-accent/45',
        )}
        value={draftLabel}
        placeholder={t('codex.relationLabelPlaceholder')}
        readOnly={isReadOnly}
        onChange={(e) => setDraftLabel(e.target.value)}
        onBlur={commitLabel}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
          }
        }}
      />
      {!isReadOnly ? (
        <Button type="button" variant="danger" size="sm" onClick={handleDelete}>
          {t('codex.deleteRelation')}
        </Button>
      ) : null}
    </div>
  );
}
