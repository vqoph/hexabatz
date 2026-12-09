import type { ComponentProps, RefObject } from 'react';
import type { NoteCitationStyle } from '@/lib/document-display/note-citation-style';
import type {
  DocumentManuscriptValue,
  DocumentNotesPublicValue,
} from '@/lib/document-editor/public-types';
import type { DocumentLockBanner } from '../chrome/DocumentLockBanner';
import type { DocumentEditorChrome } from '../chrome/DocumentEditorChrome';
import type { DocumentSourcePane } from '../chrome/DocumentSourcePane';
import type { EditHereTooltip } from '../chrome/EditHereTooltip';
import type { SourceEditorHandle } from '../hooks/source/sourceEditorHandle';
import type { DocumentPageCanvas } from '../reader/DocumentPageCanvas';
import type { DocumentFindBar } from '../find/DocumentFindBar';
import type { createSaveShortcutHandler } from '../helpers/saveShortcut';
import type { useDocumentTipTap } from '../hooks/useDocumentTipTap';
import type { DocumentEditorApi, EditorMode } from '@/lib/document-editor/document-editor-api';
import type {
  RichTextEditorCodexChromeWire,
  RichTextEditorIdentityWire,
  RichTextEditorManuscriptMetaWire,
  RichTextEditorPersistenceWire,
  RichTextEditorShellWire,
} from './documentWire';

export type RichTextEditorLockHandle = ComponentProps<typeof DocumentLockBanner>;
export type RichTextEditorChromeHandle = ComponentProps<typeof DocumentEditorChrome>;
export type RichTextEditorFindHandle = ComponentProps<typeof DocumentFindBar>;
export type RichTextEditorCanvasHandle = Omit<
  ComponentProps<typeof DocumentPageCanvas>,
  'children'
>;
export type RichTextEditorSourceHandle = Omit<
  ComponentProps<typeof DocumentSourcePane>,
  'canvasScrollRef' | 'sourceEditorRef'
>;
export type RichTextEditorEditHereHandle = ComponentProps<typeof EditHereTooltip>;

export type UseRichTextEditorRuntimeParams = {
  placeholder: string;
  minHeight: number;
  editorApiRef?: RefObject<DocumentEditorApi | null>;
  onEditorApiReady?: (api: DocumentEditorApi | null) => void;
  onOpenSettings: () => void;
  noteCitationStyle: NoteCitationStyle;
  identity: RichTextEditorIdentityWire;
  manuscript: DocumentManuscriptValue;
  manuscriptMeta: RichTextEditorManuscriptMetaWire;
  persistence: RichTextEditorPersistenceWire;
  notes: DocumentNotesPublicValue;
  shell: RichTextEditorShellWire;
  codexChrome: RichTextEditorCodexChromeWire;
};

export type RichTextEditorRuntime = {
  /** Refs stay top-level — nesting them in render objects trips react-hooks/refs. */
  editorLayoutRef: RefObject<HTMLDivElement | null>;
  canvasScrollRef: RefObject<HTMLDivElement | null>;
  /** Source-mode CM6 handle. */
  sourceEditorRef: RefObject<SourceEditorHandle | null>;
  onKeyDown: ReturnType<typeof createSaveShortcutHandler>;
  isMobileEditorLayout: boolean;
  lock: RichTextEditorLockHandle | null;
  chrome: RichTextEditorChromeHandle;
  find: RichTextEditorFindHandle | null;
  mode: EditorMode;
  editor: ReturnType<typeof useDocumentTipTap>['editor'];
  canvas: RichTextEditorCanvasHandle;
  source: RichTextEditorSourceHandle;
  editHere: RichTextEditorEditHereHandle | null;
};
