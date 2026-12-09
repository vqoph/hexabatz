import { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/react';
import {
  DOCUMENT_ENDNOTES_FOLD_EVENT,
  DOCUMENT_PAGE_FLOW_EVENT,
  areAllChapterEndnotesCollapsed,
  hasChapterEndnotes,
  setAllChapterEndnotesCollapsed,
} from '../../extensions';
import type { EditorMode } from '@/lib/document-editor/document-editor-api';
import type { DocumentViewMode } from '@/lib/document-display/document-view-mode';
import type { ResolvedNotesResult } from 'ts-shared';

type UseEndnotesFoldChromeParams = {
  editor: Editor | null;
  canUseNotes: boolean;
  mode: EditorMode;
  effectiveViewMode: DocumentViewMode;
  resolvedNotes: ResolvedNotesResult;
};

/** Scroll-mode "fold all notes" toolbar state synced to chapter endnote widgets. */
export function useEndnotesFoldChrome({
  editor,
  canUseNotes,
  mode,
  effectiveViewMode,
  resolvedNotes,
}: UseEndnotesFoldChromeParams) {
  const [allNotesCollapsed, setAllNotesCollapsed] = useState(false);
  const [hasEndnoteGroups, setHasEndnoteGroups] = useState(false);

  const foldTrackingEnabled =
    canUseNotes && mode === 'visual' && effectiveViewMode === 'scroll' && editor !== null;
  const showFoldAllNotes = foldTrackingEnabled && hasEndnoteGroups;
  const foldAllCollapsed = foldTrackingEnabled && allNotesCollapsed;

  useEffect(() => {
    if (!foldTrackingEnabled || !editor) return;

    const syncFoldState = () => {
      setHasEndnoteGroups(hasChapterEndnotes(editor.view));
      setAllNotesCollapsed(areAllChapterEndnotesCollapsed(editor.view));
    };

    syncFoldState();
    const canvas = editor.view.dom.closest('.document-page-canvas');
    const target = canvas ?? document;
    target.addEventListener(DOCUMENT_ENDNOTES_FOLD_EVENT, syncFoldState);
    target.addEventListener(DOCUMENT_PAGE_FLOW_EVENT, syncFoldState);
    return () => {
      target.removeEventListener(DOCUMENT_ENDNOTES_FOLD_EVENT, syncFoldState);
      target.removeEventListener(DOCUMENT_PAGE_FLOW_EVENT, syncFoldState);
    };
  }, [editor, foldTrackingEnabled, resolvedNotes]);

  const handleFoldAllNotes = () => {
    if (!editor || !canUseNotes) return;
    const nextCollapsed = !areAllChapterEndnotesCollapsed(editor.view);
    setAllChapterEndnotesCollapsed(editor.view, nextCollapsed);
    setAllNotesCollapsed(nextCollapsed);
    setHasEndnoteGroups(hasChapterEndnotes(editor.view));
  };

  return {
    showFoldAllNotes,
    foldAllCollapsed,
    handleFoldAllNotes,
  };
}
