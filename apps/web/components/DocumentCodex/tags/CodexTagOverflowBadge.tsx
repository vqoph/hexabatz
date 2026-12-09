import { useState } from 'react';
import clsx from 'clsx';
import { useTranslations } from '@/i18n/hooks';

type CodexTagOverflowBadgeProps = {
  hiddenTags: string[];
  className?: string;
};

/** +N chip for tags omitted from a compact preview; hover reveals hidden labels. */
export function CodexTagOverflowBadge({ hiddenTags, className }: CodexTagOverflowBadgeProps) {
  const t = useTranslations();
  const [showPopover, setShowPopover] = useState(false);

  if (hiddenTags.length === 0) return null;

  const summary = hiddenTags.join(', ');

  return (
    <span
      className="relative inline-flex max-w-full"
      onMouseEnter={() => setShowPopover(true)}
      onMouseLeave={() => setShowPopover(false)}
      data-testid="codex-tag-overflow"
    >
      <span
        className={clsx('codex-tag codex-tag--overflow shrink-0 cursor-help', className)}
        title={summary}
        aria-label={t('codex.hiddenTagsOverflow', { count: hiddenTags.length, tags: summary })}
      >
        +{hiddenTags.length}
      </span>
      {showPopover ? (
        <span
          role="tooltip"
          className="absolute z-50 bottom-[calc(100%+0.25rem)] left-0 flex flex-wrap gap-1 min-w-max max-w-[min(16rem,70vw)] p-1.5 rounded-md border border-border-default bg-surface-solid shadow-md pointer-events-none"
        >
          {hiddenTags.map((tag) => (
            <span key={tag} className="codex-tag max-w-full" title={tag}>
              <span className="truncate">{tag}</span>
            </span>
          ))}
        </span>
      ) : null}
    </span>
  );
}
