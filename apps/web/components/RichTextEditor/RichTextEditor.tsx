import type { RefObject } from 'react';
import { EditorContent } from '@tiptap/react';
import '@/lib/document-metadata/document-typography-fonts';
import type { NoteCitationStyle } from '@/lib/document-display/note-citation-style';
import { DocumentSourcePane } from './chrome/DocumentSourcePane';
import { EditHereTooltip } from './chrome/EditHereTooltip';
import { DocumentLockBanner } from './chrome/DocumentLockBanner';
import { DocumentEditorChrome } from './chrome/DocumentEditorChrome';
import { DocumentPageCanvas } from './reader/DocumentPageCanvas';
import { DocumentFindBar } from './find/DocumentFindBar';
import { useRichTextEditorRuntime } from './hooks/runtime/useRichTextEditorRuntime';
import type { DocumentEditorApi } from '@/lib/document-editor/document-editor-api';
import type {
  DocumentManuscriptValue,
  DocumentNotesPublicValue,
} from '@/lib/document-editor/public-types';
import type {
  RichTextEditorCodexChromeWire,
  RichTextEditorIdentityWire,
  RichTextEditorManuscriptMetaWire,
  RichTextEditorPersistenceWire,
  RichTextEditorShellWire,
} from './types/documentWire';
import './styles/index.css';

interface RichTextEditorProps {
  placeholder?: string;
  minHeight?: number;
  /** Ref filled with DocumentEditorApi for Agent C / adapters. */
  editorApiRef?: RefObject<DocumentEditorApi | null>;
  onEditorApiReady?: (api: DocumentEditorApi | null) => void;
  /** Opens the feature-owned settings host (sibling of this editor). */
  onOpenSettings: () => void;
  /** Local display pref; owned by the feature container with the settings host. */
  noteCitationStyle: NoteCitationStyle;
  identity: RichTextEditorIdentityWire;
  manuscript: DocumentManuscriptValue;
  manuscriptMeta: RichTextEditorManuscriptMetaWire;
  persistence: RichTextEditorPersistenceWire;
  notes: DocumentNotesPublicValue;
  shell: RichTextEditorShellWire;
  codexChrome: RichTextEditorCodexChromeWire;
}

/**
 * Wires TipTap, the source editor, view prefs, find and the chrome together.
 * Document session data is injected via props (see DocumentRichTextEditor container).
 */
export function RichTextEditor({
  placeholder = 'Enter text...',
  minHeight = 800,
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
}: RichTextEditorProps) {
  const {
    editorLayoutRef,
    canvasScrollRef,
    sourceEditorRef,
    onKeyDown,
    isMobileEditorLayout,
    lock,
    chrome,
    find,
    mode,
    editor,
    canvas,
    source,
    editHere,
  } = useRichTextEditorRuntime({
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
  });

  return (
    <div
      ref={editorLayoutRef}
      className="flex flex-col min-h-0 h-full"
      onKeyDown={onKeyDown}
      data-mobile-editor={isMobileEditorLayout ? 'true' : 'false'}
    >
      {lock !== null ? <DocumentLockBanner {...lock} /> : null}
      <DocumentEditorChrome {...chrome} />
      {find !== null ? <DocumentFindBar {...find} /> : null}
      <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
        {mode === 'visual' ? (
          <DocumentPageCanvas ref={canvasScrollRef} {...canvas}>
            <EditorContent editor={editor} />
          </DocumentPageCanvas>
        ) : (
          <DocumentSourcePane
            canvasScrollRef={canvasScrollRef}
            sourceEditorRef={sourceEditorRef}
            {...source}
          />
        )}
      </div>

      {editHere !== null ? <EditHereTooltip {...editHere} /> : null}
    </div>
  );
}
