import clsx from 'clsx';
import { Link2, LocateFixed, StickyNote } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  scopeKey,
  type ResolvedDocumentNote,
  type ResolvedNotesGroup,
  type ResolvedNotesResult,
} from 'ts-shared';
import { useTranslations } from '@/i18n/hooks';

const PREVIEW_COUNT = 4;

function scopeLabel(group: ResolvedNotesGroup, t: (key: string) => string): string {
  if (group.scope.type === 'chapter') {
    return group.scope.chapterTitle || t('common.chapter');
  }
  return t('documents.documentScope');
}

function NoteListItem({
  note,
  onOpen,
  onGoTo,
  goToLabel,
}: {
  note: ResolvedDocumentNote;
  onOpen: () => void;
  onGoTo?: () => void;
  goToLabel?: string;
}) {
  const preview = (note.body ?? '').replace(/\s+/g, ' ').trim();

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onOpen}
        className={clsx([
          'flex-1 min-w-0 text-left px-2 py-1.5 rounded-md text-sm truncate',
          'text-gray-700 dark:text-gray-300 hover:bg-surface-hover',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60',
        ])}
        title={preview || note.id}
      >
        {note.displayNumber !== undefined ? (
          <span className="font-medium tabular-nums mr-1.5">{note.displayNumber}.</span>
        ) : null}
        <Link2 className="inline w-3.5 h-3.5 mr-1 text-indigo-500" />
        {preview || note.id}
      </button>
      {onGoTo ? (
        <button
          type="button"
          onClick={onGoTo}
          className="shrink-0 p-1.5 rounded-md text-indigo-500 hover:bg-surface-hover hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60"
          title={goToLabel}
          aria-label={goToLabel}
          data-testid={`goto-note-${note.id}`}
        >
          <LocateFixed className="w-3.5 h-3.5" />
        </button>
      ) : null}
    </div>
  );
}

type FlatNoteRow = {
  key: string;
  group: ResolvedNotesGroup;
  note: ResolvedDocumentNote;
};

export type DocumentNotesSectionProps = {
  resolvedNotes: ResolvedNotesResult;
  openNotePanel: (noteId: string) => void;
  createNote: () => void;
  scrollToLine: (line: number) => void;
  isReadOnly: boolean;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
};

export function DocumentNotesSection({
  resolvedNotes: resolved,
  openNotePanel,
  createNote,
  scrollToLine,
  isReadOnly,
  expanded: expandedProp,
  onExpandedChange,
}: DocumentNotesSectionProps) {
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

  const flatRows = useMemo((): FlatNoteRow[] => {
    const rows: FlatNoteRow[] = [];
    for (const group of resolved.groups) {
      for (const note of group.cited) {
        rows.push({ key: `cited-${note.id}`, group, note });
      }
    }
    return rows;
  }, [resolved.groups]);

  const needsCollapse = flatRows.length > PREVIEW_COUNT;
  const showAll = expanded || !needsCollapse;
  const visibleRows = showAll ? flatRows : flatRows.slice(0, PREVIEW_COUNT);

  return (
    <section
      data-testid="document-notes"
      className={clsx('flex flex-col min-h-0', expanded && needsCollapse ? 'flex-1' : 'shrink-0')}
    >
      <div className="shrink-0 -mx-1 mb-2 flex items-center justify-between gap-2 px-1 py-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          <StickyNote className="w-3.5 h-3.5" />
          {t('documents.notes')}
        </div>
        {!isReadOnly ? (
          <button
            type="button"
            onClick={() => createNote()}
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700"
          >
            + {t('documents.insertNote')}
          </button>
        ) : null}
      </div>

      {flatRows.length === 0 ? (
        <p className="text-xs text-gray-400 dark:text-gray-500">{t('documents.noNotes')}</p>
      ) : (
        <div className={clsx('min-h-0 flex flex-col', expanded && needsCollapse ? 'flex-1' : null)}>
          <div
            className={clsx(
              'space-y-0.5',
              expanded && needsCollapse
                ? 'flex-1 min-h-0 overflow-y-auto overscroll-contain'
                : null,
            )}
          >
            {visibleRows.map((row, index) => {
              const prev = visibleRows[index - 1];
              const showGroupLabel =
                resolved.groups.length > 1 &&
                (!prev || scopeKey(prev.group.scope) !== scopeKey(row.group.scope));
              const citationLine = row.note.linkLines[0];

              return (
                <div key={row.key}>
                  {showGroupLabel ? (
                    <p className="mb-1 mt-2 first:mt-0 px-2 text-xs font-medium text-gray-500 dark:text-gray-400">
                      {scopeLabel(row.group, t)}
                    </p>
                  ) : null}
                  <NoteListItem
                    note={row.note}
                    onOpen={() => openNotePanel(row.note.id)}
                    onGoTo={
                      citationLine !== undefined ? () => scrollToLine(citationLine) : undefined
                    }
                    goToLabel={t('documents.goToCitation')}
                  />
                </div>
              );
            })}
          </div>
          {needsCollapse && !expanded ? (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="mt-1 shrink-0 w-full px-2 py-1 text-left text-xs font-medium text-accent-text hover:text-accent-hover"
              data-testid="document-notes-see-more"
            >
              {t('documents.seeMore')}
            </button>
          ) : null}
          {needsCollapse && expanded ? (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="mt-1 shrink-0 w-full px-2 py-1 text-left text-xs font-medium text-accent-text hover:text-accent-hover"
              data-testid="document-notes-see-less"
            >
              {t('documents.seeLess')}
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}
