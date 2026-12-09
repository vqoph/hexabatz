import { useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import clsx from 'clsx';
import { FormatToolbarButton } from './FormatToolbarButton';
import {
  formatToolbarQuietIconClassName,
  formatToolbarSepBesideExpandClassName,
  formatToolbarSepClassName,
} from '../helpers/formatToolbarClasses';

const MAX_COLLAPSED_ACTIONS = 3;

type FormatToolbarGroupProps = {
  groupId: string;
  groupLabel: string;
  expandLabel: string;
  collapseLabel: string;
  /** When true and there are more than three actions, collapse overflow behind a chevron. */
  collapseEnabled?: boolean;
  /** Render a `|` after this group (glued to the expand chevron when present). */
  showSeparatorAfter?: boolean;
  actions: ReactNode[];
};

export function FormatToolbarGroup({
  groupId,
  groupLabel,
  expandLabel,
  collapseLabel,
  collapseEnabled = false,
  showSeparatorAfter,
  actions,
}: FormatToolbarGroupProps) {
  const [expanded, setExpanded] = useState(false);
  const items = actions.filter(Boolean);
  if (items.length === 0) return null;

  const canCollapse = collapseEnabled && items.length > MAX_COLLAPSED_ACTIONS;
  const head = canCollapse ? items.slice(0, MAX_COLLAPSED_ACTIONS) : items;
  const overflow = canCollapse ? items.slice(MAX_COLLAPSED_ACTIONS) : [];
  const expandLabelResolved = expanded ? collapseLabel : expandLabel;

  return (
    <div
      role="group"
      aria-label={groupLabel}
      className={clsx('flex shrink-0 flex-nowrap items-center gap-[0.15rem]')}
      data-testid={`format-toolbar-group-${groupId}`}
    >
      {head}
      {canCollapse ? (
        <div
          className={clsx(
            'grid transition-[grid-template-columns] duration-200 ease-out',
            'motion-reduce:transition-none',
            expanded ? 'grid-cols-[1fr]' : 'grid-cols-[0fr]',
          )}
          data-testid={`format-toolbar-overflow-${groupId}`}
          data-expanded={expanded ? 'true' : 'false'}
          aria-hidden={!expanded}
        >
          <div
            className={clsx(
              'flex min-w-0 flex-nowrap items-center gap-[0.15rem] overflow-hidden',
              'transition-opacity duration-200 ease-out motion-reduce:transition-none',
              expanded ? 'opacity-100' : 'opacity-0',
              !expanded && 'pointer-events-none',
            )}
          >
            {overflow}
          </div>
        </div>
      ) : null}
      {canCollapse || showSeparatorAfter ? (
        <span
          className={clsx(
            'flex shrink-0 flex-nowrap items-center',
            canCollapse ? 'ml-1 gap-0' : null,
          )}
        >
          {canCollapse ? (
            <FormatToolbarButton
              label={expandLabelResolved}
              variant="quiet"
              ariaExpanded={expanded}
              onClick={() => setExpanded((wasExpanded) => !wasExpanded)}
              testId={`format-toolbar-expand-${groupId}`}
            >
              <ChevronRight
                className={clsx(
                  formatToolbarQuietIconClassName,
                  'transition-transform duration-200 ease-out motion-reduce:transition-none',
                  expanded && 'rotate-180',
                )}
                aria-hidden
              />
            </FormatToolbarButton>
          ) : null}
          {showSeparatorAfter ? (
            <span
              className={
                canCollapse ? formatToolbarSepBesideExpandClassName : formatToolbarSepClassName
              }
              aria-hidden
            />
          ) : null}
        </span>
      ) : null}
    </div>
  );
}
