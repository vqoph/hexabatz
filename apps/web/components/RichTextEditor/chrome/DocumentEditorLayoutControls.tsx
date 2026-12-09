import type { EditorMode } from '@/lib/document-editor/document-editor-api';
import type { DocumentViewMode } from '@/lib/document-display/document-view-mode';
import type { DocumentPagesLayout } from '@/lib/document-display/document-pages-layout';
import type { DocumentScrollWidth } from '@/lib/document-display/document-scroll-width';
import type { DocumentCanvasAlign } from '@/lib/document-display/document-canvas-align';
import {
  DocumentReaderLayoutToggle,
  type ReaderLayoutChoice,
} from '../reader/DocumentReaderLayoutToggle';
import { CanvasAlignToggle } from '../reader/DocumentCanvasAlignToggle';
import { DocumentScrollWidthToggle } from '../reader/DocumentScrollWidthToggle';
export type DocumentEditorLayoutControlsProps = {
  mode: EditorMode;
  effectiveViewMode: DocumentViewMode;
  canUsePagesView: boolean;
  effectivePagesLayout: DocumentPagesLayout;
  onReaderLayoutChange: (choice: ReaderLayoutChoice) => void;
  effectiveScrollWidth: DocumentScrollWidth;
  onScrollWidthChange: (width: DocumentScrollWidth) => void;
  effectiveCanvasAlign: DocumentCanvasAlign;
  onCanvasAlignChange: (align: DocumentCanvasAlign) => void;
};

export function DocumentEditorLayoutControls({
  mode,
  effectiveViewMode,
  canUsePagesView,
  effectivePagesLayout,
  onReaderLayoutChange,
  effectiveScrollWidth,
  onScrollWidthChange,
  effectiveCanvasAlign,
  onCanvasAlignChange,
}: DocumentEditorLayoutControlsProps) {
  const showScrollWidth = mode === 'visual' && effectiveViewMode === 'scroll';
  const showReaderLayout = mode === 'visual' && canUsePagesView;

  return (
    <>
      {showScrollWidth ? (
        <DocumentScrollWidthToggle
          scrollWidth={effectiveScrollWidth}
          onChange={onScrollWidthChange}
        />
      ) : null}
      {showReaderLayout ? (
        <DocumentReaderLayoutToggle
          viewMode={effectiveViewMode}
          pagesLayout={effectivePagesLayout}
          onChange={onReaderLayoutChange}
        />
      ) : null}
      <CanvasAlignToggle canvasAlign={effectiveCanvasAlign} onChange={onCanvasAlignChange} />
    </>
  );
}
