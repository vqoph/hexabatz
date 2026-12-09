import { useCallback, useEffect } from 'react';
import type { Editor } from '@tiptap/react';
import type { DocumentPageLayout, ResolvedNotesResult } from 'ts-shared';
import { requireHexabatzCoreWasm } from 'ts-shared';
import { useLatestRef } from '@/hooks/useLatestRef';
import { notesSignature } from '../../extensions/chapterEndNotes/chapterEndNotesPlacement';

type UseEditorExtensionSyncParams = {
  editor: Editor | null;
  canUseNotes: boolean;
  pageLayout: DocumentPageLayout;
  typography: string;
  language: string | undefined;
  apiPageCount: number | null | undefined;
  resolvedNotes: ResolvedNotesResult;
  openNotePanel: (noteId: string) => void;
  editNoteLabel: string;
  notesLabel: string;
  formatPagesRange: (from: number, to: number) => string;
  /** Public reader hides the pencil; editor keeps the default. */
  showEditAffordance?: boolean;
};

/** Keep TipTap PageFlow destination + chapter endnotes storage in sync with app state. */
export function useEditorExtensionSync({
  editor,
  canUseNotes,
  pageLayout,
  typography,
  language,
  apiPageCount,
  resolvedNotes,
  openNotePanel,
  editNoteLabel,
  notesLabel,
  formatPagesRange,
  showEditAffordance = true,
}: UseEditorExtensionSyncParams) {
  const openNotePanelRef = useLatestRef(openNotePanel);
  const formatPagesRangeRef = useLatestRef(formatPagesRange);
  const notesRef = useLatestRef(resolvedNotes.notes);
  const notesKey = notesSignature(resolvedNotes.notes);

  const onEditNote = useCallback(
    (noteId: string) => {
      openNotePanelRef.current(noteId);
    },
    [openNotePanelRef],
  );

  const onFormatPagesRange = useCallback(
    (from: number, to: number) => formatPagesRangeRef.current(from, to),
    [formatPagesRangeRef],
  );

  // Destination format for shared PageFlow measure (not live column width).
  useEffect(() => {
    if (!editor) return;
    editor.commands.setPageFlowDestination({
      pageLayout,
      typographyId: typography,
      locale: requireHexabatzCoreWasm().resolveTypographyLocaleId(language),
      apiPageCount,
    });
  }, [editor, pageLayout, typography, language, apiPageCount]);

  // ChapterEndNotes is only registered when canDocumentHaveNotes(documentType).
  // Plain docs omit it — never call setChapterEndNotes without the command.
  // Depend on notesKey (content signature), not resolvedNotes identity, so TipTap
  // transactions / fresh resolve arrays do not re-enter setChapterEndNotes.
  useEffect(() => {
    if (!editor || !canUseNotes) return;
    if (typeof editor.commands.setChapterEndNotes !== 'function') return;
    editor.commands.setChapterEndNotes({
      notes: notesRef.current,
      onEditNote,
      editLabel: editNoteLabel,
      notesLabel,
      formatPagesRange: onFormatPagesRange,
      showEditAffordance,
    });
  }, [
    editor,
    canUseNotes,
    notesKey,
    notesRef,
    onEditNote,
    editNoteLabel,
    notesLabel,
    onFormatPagesRange,
    showEditAffordance,
  ]);
}
