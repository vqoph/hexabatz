import { requireHexabatzCoreWasm } from 'ts-shared';
import type { NoteCitationStyle } from '@/lib/document-display/note-citation-style';
import type {
  RichTextEditorCanvasHandle,
  RichTextEditorEditHereHandle,
  RichTextEditorFindHandle,
  RichTextEditorLockHandle,
  RichTextEditorSourceHandle,
} from '../../types/richTextEditorRuntimeTypes';
import type { RichTextEditorDocumentCore } from './useRichTextEditorDocumentCore';
import type { RichTextEditorIdentityWire } from '../../types/documentWire';
import type { useDocumentFind } from '../../find/useDocumentFind';

type DocumentFind = ReturnType<typeof useDocumentFind>;

type UseRichTextEditorPaneBindingsParams = {
  identity: RichTextEditorIdentityWire;
  core: RichTextEditorDocumentCore;
  find: DocumentFind;
  minHeight: number;
  noteCitationStyle: NoteCitationStyle;
  placeholder: string;
  bodyFontFamily: string;
  sourceEditorStyle: RichTextEditorSourceHandle['sourceEditorStyle'];
  onSourceChange: RichTextEditorSourceHandle['onSourceChange'];
};

export type RichTextEditorPaneBindings = {
  lock: RichTextEditorLockHandle | null;
  find: RichTextEditorFindHandle | null;
  canvas: RichTextEditorCanvasHandle;
  source: RichTextEditorSourceHandle;
  editHere: RichTextEditorEditHereHandle | null;
};

export function useRichTextEditorPaneBindings({
  identity,
  core,
  find,
  minHeight,
  noteCitationStyle,
  placeholder,
  bodyFontFamily,
  sourceEditorStyle,
  onSourceChange,
}: UseRichTextEditorPaneBindingsParams): RichTextEditorPaneBindings {
  const { lockedByOther, retryAcquireLock, takeControl, isTakingControl, isReadOnly } = identity;
  const {
    metadata,
    effectiveViewMode,
    effectivePagesLayout,
    effectiveCanvasAlign,
    effectiveScrollWidth,
    pagesPreviewOnly,
    editWindow,
    editHereTooltip,
    setEditHereTooltip,
    switchToScrollAtAnchor,
  } = core;

  const lock: RichTextEditorLockHandle | null = lockedByOther
    ? {
        onRetry: retryAcquireLock,
        onTakeControl: takeControl,
        isTakingControl,
      }
    : null;

  const findHandle: RichTextEditorFindHandle | null = find.state.isOpen
    ? {
        state: find.state,
        onQueryChange: find.setQuery,
        onReplacementChange: find.setReplacement,
        onCaseSensitiveChange: find.setCaseSensitive,
        onShowReplaceChange: find.setShowReplace,
        onPrevious: find.goToPrevious,
        onNext: find.goToNext,
        onReplace: find.replaceCurrent,
        onReplaceAll: find.replaceAll,
        onClose: find.closeFind,
        disabled: isReadOnly || pagesPreviewOnly,
      }
    : null;

  const canvas: RichTextEditorCanvasHandle = {
    pageLayout: metadata.pageLayout,
    viewMode: effectiveViewMode,
    pagesLayout: effectivePagesLayout,
    canvasAlign: effectiveCanvasAlign,
    scrollWidth: effectiveScrollWidth,
    pagePreset: metadata.pageLayout.preset,
    bodyFontFamily,
    editWindowLoader: editWindow.loader,
    editWindowLoaderEpoch: editWindow.loaderEpoch,
    shellDataAttributes: {
      'data-typography': metadata.typography,
      'data-note-citation-style': noteCitationStyle,
      'data-language': metadata.language ?? '',
      lang: requireHexabatzCoreWasm().resolveTypographyLocaleId(metadata.language),
    },
    shellStyle: effectiveViewMode === 'pages' ? { minHeight: `${minHeight}px` } : undefined,
  };

  const source: RichTextEditorSourceHandle = {
    canvasAlign: effectiveCanvasAlign,
    editWindowLoader: editWindow.loader,
    editWindowLoaderEpoch: editWindow.loaderEpoch,
    editorMarkdown: editWindow.editorMarkdown,
    onSourceChange,
    isReadOnly,
    minHeight,
    placeholder,
    sourceEditorStyle,
  };

  const editHere: RichTextEditorEditHereHandle | null =
    editHereTooltip !== null
      ? {
          state: editHereTooltip,
          onDismiss: () => setEditHereTooltip(null),
          onEdit: () => {
            switchToScrollAtAnchor(
              {
                pos: editHereTooltip.pos,
                offsetFromTop: editHereTooltip.offsetFromTop,
              },
              true,
            );
          },
        }
      : null;

  return {
    lock,
    find: findHandle,
    canvas,
    source,
    editHere,
  };
}
