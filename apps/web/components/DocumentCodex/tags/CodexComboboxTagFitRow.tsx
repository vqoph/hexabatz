import clsx from 'clsx';
import { Check, X } from 'lucide-react';
import { tagKey } from 'ts-shared';
import { CODEX_TAG_COMBOBOX_MAX_LINES } from '@/lib/codex/codex-post-it-tags-fit';
import { useCodexTagLineFit } from '@/lib/codex/use-codex-tag-line-fit';
import { CodexTagOverflowBadge } from '@/components/DocumentCodex/tags/CodexTagOverflowBadge';
import '../post-it/codex-post-it.css';

const COMBOBOX_TAG_SELECTOR = '[data-codex-combobox-tag]';
const COMBOBOX_OVERFLOW_SELECTOR = '[data-codex-combobox-overflow]';

type CodexComboboxTagChipProps = {
  tag: string;
  variant: 'trigger' | 'readonly';
};

function CodexComboboxTagChip({ tag, variant }: CodexComboboxTagChipProps) {
  if (variant === 'readonly') {
    return (
      <span data-codex-combobox-tag className="codex-tag max-w-full" title={tag}>
        <span className="truncate">{tag}</span>
      </span>
    );
  }
  return (
    <span
      data-codex-combobox-tag
      className="codex-tag codex-tag--selected inline-flex items-center gap-1 max-w-full"
      title={tag}
    >
      <Check className="w-3 h-3 shrink-0" aria-hidden />
      <span className="truncate">{tag}</span>
      <X className="w-3 h-3 shrink-0 opacity-70" aria-hidden />
    </span>
  );
}

export type CodexComboboxTagFitRowProps = {
  selected: string[];
  variant: 'trigger' | 'readonly';
};

export function CodexComboboxTagFitRow({ selected, variant }: CodexComboboxTagFitRowProps) {
  const { visibleRef, measureRef, visibleCount } = useCodexTagLineFit(selected, {
    tagSelector: COMBOBOX_TAG_SELECTOR,
    overflowSelector: COMBOBOX_OVERFLOW_SELECTOR,
    maxLines: CODEX_TAG_COMBOBOX_MAX_LINES,
  });
  const shown = selected.slice(0, visibleCount);
  const hidden = selected.slice(visibleCount);

  return (
    <div className="codex-post-it__meta-chips min-w-0">
      <div ref={measureRef} className="codex-post-it__meta-chips-measure" aria-hidden>
        {selected.map((tag) => (
          <CodexComboboxTagChip key={`measure-${tagKey(tag)}`} tag={tag} variant={variant} />
        ))}
        <span data-codex-combobox-overflow className="codex-tag codex-tag--overflow shrink-0">
          +0
        </span>
      </div>
      <div
        ref={visibleRef}
        className={clsx(
          'flex flex-wrap items-center gap-1.5 min-w-0',
          variant === 'trigger' && 'codex-combobox-trigger-chips',
        )}
      >
        {shown.map((tag) => (
          <CodexComboboxTagChip key={tagKey(tag)} tag={tag} variant={variant} />
        ))}
        <CodexTagOverflowBadge hiddenTags={hidden} />
      </div>
    </div>
  );
}
