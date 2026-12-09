import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import { Rows3, StickyNote } from 'lucide-react';
import type { Editor } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { useTranslations } from '@/i18n/hooks';
import { useToast } from '@/providers/ToastProvider';
import {
  draftsFromSelection,
  selectionHasMultipleListItems,
  type SelectionPostItMode,
} from '@/lib/codex/selection-to-postits';
import { newCodexCardGridPosition } from '@/components/DocumentCodex/panel/newCodexCardGridPosition';
import {
  formatToolbarBtnClassName,
  formatToolbarIconClassName,
} from '@/components/RichTextEditor/helpers/formatToolbarClasses';

export type CodexSelectionPostItMenuProps = {
  editor: Editor;
  cardCount: number;
  onCreateCards: (
    drafts: Array<{
      title?: string;
      body?: string;
      position?: { x: number; y: number };
    }>,
    options?: { expand?: boolean },
  ) => string[];
};

const BUBBLE_OPTIONS = { placement: 'top' as const, offset: 8 };

export function CodexSelectionPostItMenu({
  editor,
  cardCount,
  onCreateCards,
}: CodexSelectionPostItMenuProps) {
  const t = useTranslations();
  const { showToast } = useToast();
  const [canSplitList, setCanSplitList] = useState(() => selectionHasMultipleListItems(editor));

  useEffect(() => {
    const sync = () => {
      const next = selectionHasMultipleListItems(editor);
      setCanSplitList((prev) => (prev === next ? prev : next));
    };
    editor.on('selectionUpdate', sync);
    return () => {
      editor.off('selectionUpdate', sync);
    };
  }, [editor]);

  const shouldShow = useCallback(
    ({ editor: ed, state }: { editor: Editor; state: { selection: { empty: boolean } } }) =>
      ed.isEditable && !state.selection.empty,
    [],
  );

  const createFromSelection = useCallback(
    (mode: SelectionPostItMode) => {
      const drafts = draftsFromSelection(editor, mode);
      if (drafts.length === 0) return;

      const positioned = drafts.map((draft, index) => ({
        ...draft,
        position: newCodexCardGridPosition(cardCount + index),
      }));
      const ids = onCreateCards(positioned, { expand: false });
      if (ids.length === 0) return;

      showToast(
        'saved',
        t('codex.cardsCreated', {
          count: ids.length,
        }),
      );
      editor.commands.focus();
    },
    [cardCount, editor, onCreateCards, showToast, t],
  );

  const onMouseDown = useCallback((event: MouseEvent) => {
    // Keep the editor selection while clicking menu buttons.
    event.preventDefault();
  }, []);

  const menuClassName = useMemo(
    () =>
      'flex items-center gap-0.5 rounded-md border border-border-default bg-surface p-0.5 shadow-md',
    [],
  );

  return (
    <BubbleMenu
      editor={editor}
      options={BUBBLE_OPTIONS}
      shouldShow={shouldShow}
      className={menuClassName}
      data-testid="codex-selection-postit-menu"
    >
      <button
        type="button"
        title={t('codex.createPostItFromSelection')}
        aria-label={t('codex.createPostItFromSelection')}
        data-testid="codex-create-postit-from-selection"
        className={formatToolbarBtnClassName}
        onMouseDown={onMouseDown}
        onClick={() => createFromSelection('single')}
      >
        <StickyNote className={formatToolbarIconClassName} />
      </button>
      {canSplitList ? (
        <button
          type="button"
          title={t('codex.createPostItsFromList')}
          aria-label={t('codex.createPostItsFromList')}
          data-testid="codex-create-postits-from-list"
          className={formatToolbarBtnClassName}
          onMouseDown={onMouseDown}
          onClick={() => createFromSelection('splitList')}
        >
          <Rows3 className={formatToolbarIconClassName} />
        </button>
      ) : null}
    </BubbleMenu>
  );
}
