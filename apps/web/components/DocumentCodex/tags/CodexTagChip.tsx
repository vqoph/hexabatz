import type { DragEvent } from 'react';
import clsx from 'clsx';
import { Check, X } from 'lucide-react';
import type { SuggestedCodexTag } from 'ts-shared';

export type CodexTagChipProps = {
  label: string;
  selected: boolean;
  hint?: SuggestedCodexTag;
  reorderable?: boolean;
  isDragging?: boolean;
  isDropTarget?: boolean;
  onDragStart?: (e: DragEvent<HTMLButtonElement>) => void;
  onDragEnd?: () => void;
  onDragOver?: (e: DragEvent<HTMLButtonElement>) => void;
  onDragLeave?: () => void;
  onDrop?: (e: DragEvent<HTMLButtonElement>) => void;
  onToggle: () => void;
};

export function CodexTagChip({
  label,
  selected,
  hint,
  reorderable,
  isDragging,
  isDropTarget,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  onToggle,
}: CodexTagChipProps) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      draggable={reorderable ? true : undefined}
      title={hint?.alreadyInDocument ? `${label} (doc)` : label}
      className={clsx(
        'codex-tag cursor-pointer inline-flex items-center gap-1 max-w-full',
        selected && 'codex-tag--selected',
        reorderable && 'codex-tag--reorderable',
        isDragging && 'codex-tag--dragging',
        isDropTarget && 'codex-tag--drop-target',
        !selected && hint?.alreadyInDocument && 'codex-tag--document',
        !selected && hint?.fromPostIt && 'codex-tag--suggested',
      )}
      onClick={onToggle}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {selected ? <Check className="w-3 h-3 shrink-0" aria-hidden /> : null}
      <span className="truncate">{label}</span>
      {selected ? <X className="w-3 h-3 shrink-0 opacity-70" aria-hidden /> : null}
    </button>
  );
}
