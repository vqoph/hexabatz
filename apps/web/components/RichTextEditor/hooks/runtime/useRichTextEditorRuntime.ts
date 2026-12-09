import { useMemo, useRef } from 'react';
import { resolveDocumentTypography } from '@/lib/document-metadata/document-typography';
import { useMobileEditorLayout } from '@/hooks/useMobileEditorLayout';
import { usePagesPreviewEditHere } from '../chrome/usePagesPreviewEditHere';
import { useEditorInsertActions } from '../chrome/useEditorInsertActions';
import { useEditorNotesChrome } from '../chrome/useEditorNotesChrome';
import { createSaveShortcutHandler } from '../../helpers/saveShortcut';
import { useSourceModeBridge } from '../source/useSourceModeBridge';
import { useDocumentFindKeyboard } from '../../find/_hooks/documentFindKeyboard';
import { useDocumentFind } from '../../find/useDocumentFind';
import { useRichTextEditorDocumentCore } from './useRichTextEditorDocumentCore';
import { useRichTextEditorChromeBindings } from './useRichTextEditorChromeBindings';
import { useRichTextEditorPaneBindings } from './useRichTextEditorPaneBindings';
import type {
  RichTextEditorRuntime,
  UseRichTextEditorRuntimeParams,
} from '../../types/richTextEditorRuntimeTypes';

export type {
  RichTextEditorRuntime,
  UseRichTextEditorRuntimeParams,
} from '../../types/richTextEditorRuntimeTypes';

/**
 * Owns TipTap, view prefs, find, source bridge and chrome wiring.
 * Returns JSX-ready handles so RichTextEditor stays a short compose.
 */
export function useRichTextEditorRuntime({
  placeholder,
  minHeight,
  editorApiRef,
  onEditorApiReady,
  onOpenSettings,
  noteCitationStyle,
  identity,
  manuscript,
  manuscriptMeta,
  persistence,
  notes,
  shell,
  codexChrome,
}: UseRichTextEditorRuntimeParams): RichTextEditorRuntime {
  const { isReadOnly } = identity;
  const { openNotePanel, createNote, resolvedNotes } = notes;

  const editorLayoutRef = useRef<HTMLDivElement>(null);
  const { isMobileViewport, isMobileEditorLayout } = useMobileEditorLayout(editorLayoutRef);

  const core = useRichTextEditorDocumentCore({
    placeholder,
    isMobileEditorLayout,
    isReadOnly,
    editorApiRef,
    onEditorApiReady,
    manuscript,
    manuscriptMeta,
    persistence,
    openNotePanel,
  });

  const {
    canvasScrollRef,
    sourceEditorRef,
    resolvedEditorApiRef,
    scheduleAutoSave,
    pagesPreviewOnly,
    editHereTooltip,
    setEditHereTooltip,
    editor,
    mode,
    setMode,
    editWindow,
    handleEditorMarkdownChange,
    flushPendingSourceScroll,
    content,
    setContent,
    metadata,
    effectiveViewMode,
  } = core;

  const find = useDocumentFind({
    markdown: content,
    setMarkdownAction: setContent,
    mode,
    editor,
    scrollRootRef: canvasScrollRef,
    sourceEditorRef,
    editWindowRef: editWindow.windowRef,
    focusAbsoluteOffsetAction: editWindow.focusAbsoluteOffset,
    showNavigateLoader: editWindow.showNavigateLoader,
    completeNavigateLoader: editWindow.completeNavigateLoader,
    isReadOnly,
  });

  usePagesPreviewEditHere({
    pagesPreviewOnly,
    isReadOnly,
    editor,
    canvasScrollRef,
    editHereTooltip,
    setEditHereTooltip,
  });

  const { showFoldAllNotes, foldAllCollapsed, handleFoldAllNotes } = useEditorNotesChrome({
    editor,
    mode,
    effectiveViewMode,
    metadata,
    apiPageCount: manuscriptMeta.apiPageCount,
    resolvedNotes,
    openNotePanel,
  });

  const { handleSourceChange } = useSourceModeBridge({
    mode,
    isReadOnly,
    scheduleAutoSave,
    handleEditorMarkdownChange,
    flushPendingSourceScroll,
  });

  useDocumentFindKeyboard({ openFind: find.openFind, isReadOnly });

  const { handleInsertChapter, handleInsertNote } = useEditorInsertActions({
    visualEditable: core.visualEditable,
    editorApiRef: resolvedEditorApiRef,
    createNote,
  });
  const handleKeyDown = createSaveShortcutHandler({
    isReadOnly,
    onSave: persistence.onSave,
  });

  const bodyFontFamily = resolveDocumentTypography(metadata.typography).fontFamily;
  const sourceEditorStyle = useMemo(
    () => ({
      minHeight: '100%',
      fontFamily: bodyFontFamily,
    }),
    [bodyFontFamily],
  );

  const chrome = useRichTextEditorChromeBindings({
    isMobileViewport,
    isMobileEditorLayout,
    isReadOnly,
    onOpenSettings,
    manuscriptMeta,
    persistence,
    shell,
    codexChrome,
    core,
    editor,
    mode,
    setMode,
    onOpenFind: () => find.openFind(false),
    onInsertChapter: handleInsertChapter,
    onInsertNote: handleInsertNote,
    onFoldAllNotes: showFoldAllNotes ? handleFoldAllNotes : undefined,
    allNotesCollapsed: foldAllCollapsed,
  });

  const pane = useRichTextEditorPaneBindings({
    identity,
    core,
    find,
    minHeight,
    noteCitationStyle,
    placeholder,
    bodyFontFamily,
    sourceEditorStyle,
    onSourceChange: handleSourceChange,
  });

  return {
    editorLayoutRef,
    canvasScrollRef,
    sourceEditorRef,
    onKeyDown: handleKeyDown,
    isMobileEditorLayout,
    lock: pane.lock,
    chrome,
    find: pane.find,
    mode,
    editor,
    canvas: pane.canvas,
    source: pane.source,
    editHere: pane.editHere,
  };
}
