import { useRef, type RefObject } from 'react';
import { canDocumentHavePagesView } from 'ts-shared';
import type { SourceEditorHandle } from '../source/sourceEditorHandle';
import { useDocumentTipTap } from '../useDocumentTipTap';
import { useDocumentViewPrefs, useDocumentViewAnchorRestore } from '../view/useDocumentViewPrefs';
import { useScheduleAutoSave } from '../source/useScheduleAutoSave';
import type {
  DocumentManuscriptValue,
  DocumentNotesPublicValue,
} from '@/lib/document-editor/public-types';
import type { DocumentEditorApi } from '@/lib/document-editor/document-editor-api';
import type {
  RichTextEditorManuscriptMetaWire,
  RichTextEditorPersistenceWire,
} from '../../types/documentWire';

export type UseRichTextEditorDocumentCoreParams = {
  placeholder: string;
  isMobileEditorLayout: boolean;
  isReadOnly: boolean;
  editorApiRef?: RefObject<DocumentEditorApi | null>;
  onEditorApiReady?: (api: DocumentEditorApi | null) => void;
  manuscript: DocumentManuscriptValue;
  manuscriptMeta: RichTextEditorManuscriptMetaWire;
  persistence: RichTextEditorPersistenceWire;
  openNotePanel: DocumentNotesPublicValue['openNotePanel'];
};

export function useRichTextEditorDocumentCore({
  placeholder,
  isMobileEditorLayout,
  isReadOnly,
  editorApiRef,
  onEditorApiReady,
  manuscript,
  manuscriptMeta,
  persistence,
  openNotePanel,
}: UseRichTextEditorDocumentCoreParams) {
  const { metadata } = manuscriptMeta;
  const { content, setContent } = manuscript;
  const { onAutoSave, markDirty } = persistence;

  const documentType = metadata.documentType;
  const canUsePagesView = canDocumentHavePagesView(documentType);

  const sourceEditorRef = useRef<SourceEditorHandle | null>(null);
  const internalEditorApiRef = useRef<DocumentEditorApi | null>(null);
  const resolvedEditorApiRef = editorApiRef ?? internalEditorApiRef;
  const canvasScrollRef = useRef<HTMLDivElement | null>(null);

  const viewPrefs = useDocumentViewPrefs({
    isMobileViewport: isMobileEditorLayout,
    canUsePagesView,
    isReadOnly,
  });

  const {
    effectiveViewMode,
    effectivePagesLayout,
    pagesPreviewOnly,
    visualEditable,
    effectiveCanvasAlign,
    effectiveScrollWidth,
    editHereTooltip,
    setEditHereTooltip,
    handleReaderLayoutChange,
    switchToScrollAtAnchor,
    handleCanvasAlignChange,
    handleScrollWidthChange,
    editorRef,
    viewAnchorRef,
    pendingEditCaretRef,
  } = viewPrefs;

  const { scheduleAutoSave } = useScheduleAutoSave({
    content,
    isReadOnly,
    markDirty,
    onAutoSave,
    resolvedEditorApiRef,
  });

  const tipTap = useDocumentTipTap({
    markdown: content,
    onMarkdownChange: setContent,
    onEditorActivity: scheduleAutoSave,
    editable: visualEditable,
    placeholder,
    language: metadata.language,
    documentType,
    apiRef: resolvedEditorApiRef,
    onApiReady: onEditorApiReady,
    onNoteLinkClick: openNotePanel,
    scrollContainerRef: canvasScrollRef,
    sourceEditorRef,
  });

  const {
    editor,
    mode,
    setMode,
    editWindow,
    handleEditorMarkdownChange,
    flushPendingSourceScroll,
  } = tipTap;

  useDocumentViewAnchorRestore({
    editor,
    editorRef,
    effectiveViewMode,
    effectivePagesLayout,
    isReadOnly,
    viewAnchorRef,
    pendingEditCaretRef,
  });

  return {
    canUsePagesView,
    canvasScrollRef,
    sourceEditorRef,
    resolvedEditorApiRef,
    scheduleAutoSave,
    effectiveViewMode,
    effectivePagesLayout,
    pagesPreviewOnly,
    visualEditable,
    effectiveCanvasAlign,
    effectiveScrollWidth,
    editHereTooltip,
    setEditHereTooltip,
    handleReaderLayoutChange,
    switchToScrollAtAnchor,
    handleCanvasAlignChange,
    handleScrollWidthChange,
    editor,
    mode,
    setMode,
    editWindow,
    handleEditorMarkdownChange,
    flushPendingSourceScroll,
    content,
    setContent,
    metadata,
  };
}

export type RichTextEditorDocumentCore = ReturnType<typeof useRichTextEditorDocumentCore>;
