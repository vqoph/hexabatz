import type { RichTextEditorChromeHandle } from '../../types/richTextEditorRuntimeTypes';
import type { RichTextEditorDocumentCore } from './useRichTextEditorDocumentCore';
import type {
  RichTextEditorCodexChromeWire,
  RichTextEditorManuscriptMetaWire,
  RichTextEditorPersistenceWire,
  RichTextEditorShellWire,
} from '../../types/documentWire';
import type { Editor } from '@tiptap/react';
import type { EditorMode } from '@/lib/document-editor/document-editor-api';

type UseRichTextEditorChromeBindingsParams = {
  isMobileViewport: boolean;
  isMobileEditorLayout: boolean;
  isReadOnly: boolean;
  onOpenSettings: () => void;
  manuscriptMeta: RichTextEditorManuscriptMetaWire;
  persistence: RichTextEditorPersistenceWire;
  shell: RichTextEditorShellWire;
  codexChrome: RichTextEditorCodexChromeWire;
  core: RichTextEditorDocumentCore;
  editor: Editor | null;
  mode: EditorMode;
  setMode: (mode: EditorMode) => void;
  onOpenFind: () => void;
  onInsertChapter: () => void;
  onInsertNote: () => void;
  onFoldAllNotes: (() => void) | undefined;
  allNotesCollapsed: boolean;
};

export function useRichTextEditorChromeBindings({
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
  onOpenFind,
  onInsertChapter,
  onInsertNote,
  onFoldAllNotes,
  allNotesCollapsed,
}: UseRichTextEditorChromeBindingsParams): RichTextEditorChromeHandle {
  const {
    canUsePagesView,
    visualEditable,
    effectiveViewMode,
    effectivePagesLayout,
    handleReaderLayoutChange,
    effectiveScrollWidth,
    handleScrollWidthChange,
    effectiveCanvasAlign,
    handleCanvasAlignChange,
  } = core;

  return {
    isMobileViewport,
    isMobileEditorLayout,
    mode,
    onModeChange: setMode,
    editor,
    visualEditable,
    onInsertChapter,
    onInsertNote,
    onFoldAllNotes,
    allNotesCollapsed,
    viewOptions: {
      canUsePagesView,
      effectiveViewMode,
      effectivePagesLayout,
      onReaderLayoutChange: handleReaderLayoutChange,
      effectiveScrollWidth,
      onScrollWidthChange: handleScrollWidthChange,
      effectiveCanvasAlign,
      onCanvasAlignChange: handleCanvasAlignChange,
    },
    onOpenFind,
    onOpenSettings,
    isReadOnly,
    manuscriptMeta,
    persistence,
    shell,
    codexChrome,
  };
}
