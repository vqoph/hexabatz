import type { RefObject } from 'react';
import { useTranslations } from '@/i18n/hooks';
import type { DocumentEditorApi } from '@/lib/document-editor/document-editor-api';
import { escapeChapterTitle } from '../../helpers/markdownWire';

type UseEditorInsertActionsParams = {
  visualEditable: boolean;
  editorApiRef: RefObject<DocumentEditorApi | null>;
  createNote: () => void;
};

/** Toolbar actions that insert a chapter marker or a new note at the caret. */
export function useEditorInsertActions({
  visualEditable,
  editorApiRef,
  createNote,
}: UseEditorInsertActionsParams) {
  const t = useTranslations();

  const handleInsertChapter = () => {
    if (!visualEditable) return;
    const api = editorApiRef.current;
    if (!api) {
      window.alert(t('documents.editorNotReady'));
      return;
    }
    const title = window.prompt(t('documents.insertChapter'), t('common.chapter')) ?? '';
    const escaped = escapeChapterTitle(title);
    if (!escaped) return;
    api.insertChapter(escaped);
  };

  const handleInsertNote = () => {
    if (!visualEditable) return;
    if (!editorApiRef.current) {
      window.alert(t('documents.editorNotReady'));
      return;
    }
    createNote();
  };

  return { handleInsertChapter, handleInsertNote };
}
