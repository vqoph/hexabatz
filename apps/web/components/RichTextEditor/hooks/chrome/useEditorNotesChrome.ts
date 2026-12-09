import { useCallback } from 'react';
import type { Editor } from '@tiptap/react';
import { canDocumentHaveNotes, type ResolvedNotesResult } from 'ts-shared';
import { useTranslations } from '@/i18n/hooks';
import type { DocumentSettingsValues } from '@/components/DocumentSettings/types';
import type { DocumentViewMode } from '@/lib/document-display/document-view-mode';
import type { EditorMode } from '@/lib/document-editor/document-editor-api';
import { useEditorExtensionSync } from '../tiptap/useEditorExtensionSync';
import { useEndnotesFoldChrome } from './useEndnotesFoldChrome';

type UseEditorNotesChromeParams = {
  editor: Editor | null;
  mode: EditorMode;
  effectiveViewMode: DocumentViewMode;
  metadata: DocumentSettingsValues;
  apiPageCount: number | null;
  resolvedNotes: ResolvedNotesResult;
  openNotePanel: (noteId: string) => void;
};

/** Syncs page layout + chapter endnotes into TipTap and exposes the fold-all-notes chrome. */
export function useEditorNotesChrome({
  editor,
  mode,
  effectiveViewMode,
  metadata,
  apiPageCount,
  resolvedNotes,
  openNotePanel,
}: UseEditorNotesChromeParams) {
  const t = useTranslations();
  const canUseNotes = canDocumentHaveNotes(metadata.documentType);

  const formatPagesRange = useCallback(
    (from: number, to: number) =>
      from === to
        ? t('documents.endnotesPage', { page: from })
        : t('documents.endnotesPages', { from, to }),
    [t],
  );

  useEditorExtensionSync({
    editor,
    canUseNotes,
    pageLayout: metadata.pageLayout,
    typography: metadata.typography,
    language: metadata.language,
    apiPageCount,
    resolvedNotes,
    openNotePanel,
    editNoteLabel: t('documents.editNote'),
    notesLabel: t('documents.notes'),
    formatPagesRange,
  });

  return useEndnotesFoldChrome({ editor, canUseNotes, mode, effectiveViewMode, resolvedNotes });
}
