import clsx from 'clsx';
import { ListTree } from 'lucide-react';
import { useState } from 'react';
import type { DocumentOutline } from 'ts-shared';
import { useTranslations } from '@/i18n/hooks';

const PREVIEW_COUNT = 4;

export type DocumentOutlineNavProps = {
  outline: DocumentOutline;
  onSelectLine: (line: number) => void;
  /** Controlled accordion: when true, list fills remaining sidebar height. */
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
};

export function DocumentOutlineNav({
  outline,
  onSelectLine,
  expanded: expandedProp,
  onExpandedChange,
}: DocumentOutlineNavProps) {
  const t = useTranslations();
  const [uncontrolledExpanded, setUncontrolledExpanded] = useState(false);
  const isControlled = onExpandedChange !== undefined;
  const expanded = isControlled ? Boolean(expandedProp) : uncontrolledExpanded;
  const setExpanded = (next: boolean) => {
    if (isControlled) {
      onExpandedChange(next);
    } else {
      setUncontrolledExpanded(next);
    }
  };

  const headings = outline.headings;
  const needsCollapse = headings.length > PREVIEW_COUNT;
  const showAll = expanded || !needsCollapse;
  const visibleHeadings = showAll ? headings : headings.slice(0, PREVIEW_COUNT);

  return (
    <section
      data-testid="document-outline"
      className={clsx('flex flex-col min-h-0', expanded && needsCollapse ? 'flex-1' : 'shrink-0')}
    >
      <div className="shrink-0 -mx-1 mb-2 flex items-center gap-2 px-1 py-1 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        <ListTree className="w-3.5 h-3.5" />
        {t('documents.outline')}
      </div>
      {headings.length === 0 ? (
        <p className="text-xs text-gray-400 dark:text-gray-500">{t('documents.noOutline')}</p>
      ) : (
        <div className={clsx('min-h-0 flex flex-col', expanded && needsCollapse ? 'flex-1' : null)}>
          <ul
            className={clsx(
              'space-y-0.5',
              expanded && needsCollapse
                ? 'flex-1 min-h-0 overflow-y-auto overscroll-contain'
                : null,
            )}
          >
            {visibleHeadings.map((heading) => (
              <li key={`${heading.line}-${heading.title}`}>
                <button
                  type="button"
                  onClick={() => onSelectLine(heading.line)}
                  className={clsx([
                    'w-full text-left',
                    'px-2 py-1.5',
                    'rounded-md',
                    'text-sm truncate',
                    'cursor-pointer',
                    'text-gray-700 dark:text-gray-300 hover:bg-surface-hover',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-gray-900',
                    'transition-colors',
                  ])}
                  style={{
                    paddingLeft: `${(heading.level - 1) * 10 + 8}px`,
                  }}
                  title={heading.title}
                >
                  {heading.type === 'section' ? '§ ' : ''}
                  {heading.title || t('common.chapter')}
                </button>
              </li>
            ))}
          </ul>
          {needsCollapse && !expanded ? (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="mt-1 shrink-0 w-full px-2 py-1 text-left text-xs font-medium text-accent-text hover:text-accent-hover"
              data-testid="document-outline-see-more"
            >
              {t('documents.seeMore')}
            </button>
          ) : null}
          {needsCollapse && expanded ? (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="mt-1 shrink-0 w-full px-2 py-1 text-left text-xs font-medium text-accent-text hover:text-accent-hover"
              data-testid="document-outline-see-less"
            >
              {t('documents.seeLess')}
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}
