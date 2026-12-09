import type { CSSProperties, RefObject } from 'react';
import type { DocumentCanvasAlign } from '@/lib/document-display/document-canvas-align';
import type { EditWindowLoader as EditWindowLoaderKind } from '../editWindow/types';
import type { SourceEditorHandle } from '../hooks/source/sourceEditorHandle';
import { EditWindowLoader } from './EditWindowLoader';
import { SourceEditor } from './SourceEditor';

export type DocumentSourcePaneProps = {
  canvasScrollRef: RefObject<HTMLDivElement | null>;
  sourceEditorRef: RefObject<SourceEditorHandle | null>;
  canvasAlign: DocumentCanvasAlign;
  editWindowLoader: EditWindowLoaderKind;
  editWindowLoaderEpoch: number;
  editorMarkdown: string;
  onSourceChange: (value: string) => void;
  isReadOnly: boolean;
  minHeight: number;
  placeholder: string;
  sourceEditorStyle: CSSProperties;
};

export function DocumentSourcePane({
  canvasScrollRef,
  sourceEditorRef,
  canvasAlign,
  editWindowLoader,
  editWindowLoaderEpoch,
  editorMarkdown,
  onSourceChange,
  isReadOnly,
  minHeight,
  placeholder,
  sourceEditorStyle,
}: DocumentSourcePaneProps) {
  return (
    <div
      ref={canvasScrollRef}
      className="document-source-canvas"
      data-testid="document-source-canvas"
      data-canvas-align={canvasAlign}
    >
      <div className="document-source-pane document-editor-writing-column">
        {(editWindowLoader === 'previous' || editWindowLoader === 'next') && (
          <EditWindowLoader kind="edge" direction={editWindowLoader} />
        )}
        <SourceEditor
          editorRef={sourceEditorRef}
          value={editorMarkdown}
          onChange={onSourceChange}
          readOnly={isReadOnly}
          minHeight={minHeight}
          placeholder={placeholder}
          wrapperClassName="min-h-full"
          style={sourceEditorStyle}
        />
      </div>
      {editWindowLoader === 'navigate' && (
        <EditWindowLoader key={`navigate-${editWindowLoaderEpoch}`} kind="navigate" />
      )}
    </div>
  );
}
