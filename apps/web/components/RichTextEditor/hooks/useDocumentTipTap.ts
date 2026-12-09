import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { useEditor, type Editor } from '@tiptap/react';
import { flashScrollToChapterEndnote } from '@/lib/notes';
import { handleFacingMirrorClick } from '@/lib/document-layout/facing-mirror-clicks';
import { noteIdFromNoteLinkElement } from '@/lib/editor/safe-editor-link';
import { useLatestRef } from '@/hooks/useLatestRef';
import { createDocumentEditorExtensions } from '../helpers/documentEditorExtensions';
import { requireHexabatzCoreWasm, type DocumentType } from 'ts-shared';
import { useDocumentEditWindow } from '../editWindow/useDocumentEditWindow';
import { recordGetMarkdownCall } from '../helpers/editorPerfCounters';
import { initialMountedMarkdown, toWireMarkdown } from '../helpers/markdownWire';
import type { SourceEditorHandle } from './source/sourceEditorHandle';
import { useDocumentEditorApi } from './tiptap/useDocumentEditorApi';
import { useMarkdownFlush } from './tiptap/useMarkdownFlush';
import { useTipTapDocumentTypeRemount } from './tiptap/useTipTapDocumentTypeRemount';
import { useTipTapStoreSync } from './tiptap/useTipTapStoreSync';
import type { DocumentEditorApi, EditorMode } from '@/lib/document-editor/document-editor-api';

type UseDocumentTipTapOptions = {
  markdown: string;
  onMarkdownChange: (markdown: string) => void;
  /** Fired on visual editor keystrokes — used to schedule autosave independently of store content. */
  onEditorActivity?: () => void;
  editable?: boolean;
  placeholder?: string;
  language?: string;
  documentType?: DocumentType;
  apiRef?: RefObject<DocumentEditorApi | null>;
  onApiReady?: (api: DocumentEditorApi | null) => void;
  onNoteLinkClick?: (noteId: string) => void;
  scrollContainerRef?: RefObject<HTMLElement | null>;
  /** Source-mode CM6 handle. */
  sourceEditorRef?: RefObject<SourceEditorHandle | null>;
};

type UseDocumentTipTapResult = {
  editor: Editor | null;
  mode: EditorMode;
  setMode: (mode: EditorMode) => void;
  api: DocumentEditorApi;
  /**
   * Edit-window state (loaders, mounted slice, navigation helpers). Passed
   * through as-is: it is not a TipTap concern, callers pick what they need.
   */
  editWindow: ReturnType<typeof useDocumentEditWindow>;
  /** Source editor change → edit window (local slice, not the full document). */
  handleEditorMarkdownChange: (localMarkdown: string) => void;
  flushPendingSourceScroll: () => void;
};

/**
 * Creates the TipTap editor and wires it to the document store, the edit window
 * and the editor API. The debounced store writes live in `useMarkdownFlush`,
 * the store ↔ editor alignment in `useTipTapStoreSync` and the document-type
 * extension swap in `useTipTapDocumentTypeRemount`.
 */
export function useDocumentTipTap({
  markdown,
  onMarkdownChange,
  onEditorActivity,
  editable = true,
  placeholder,
  language,
  documentType = 'publication',
  apiRef,
  onApiReady,
  onNoteLinkClick,
  scrollContainerRef,
  sourceEditorRef,
}: UseDocumentTipTapOptions): UseDocumentTipTapResult {
  const [mode, setModeState] = useState<EditorMode>('visual');
  const modeRef = useLatestRef(mode);
  const applyingExternalRef = useRef(false);
  const locale = requireHexabatzCoreWasm().resolveTypographyLocaleId(language);
  const localeRef = useLatestRef(locale);
  const [initialLocale] = useState(locale);
  const [initialDocumentType] = useState(documentType);
  const documentTypeRef = useLatestRef(documentType);
  const onEditorActivityRef = useLatestRef(onEditorActivity);
  const onNoteLinkClickRef = useLatestRef(onNoteLinkClick);

  const {
    markdownRef,
    onMarkdownChangeRef,
    flushMarkdownToStore,
    flushPendingMarkdown,
    scheduleMarkdownFlush,
    scheduleVisualSerialize,
    takePendingVisualEditor,
    drainVisualSerializeRef,
  } = useMarkdownFlush({ markdown, onMarkdownChange });

  const activateNoteLink = useCallback(
    (view: Editor['view'], noteId: string) => {
      const pagesMode =
        view.dom.closest('[data-view-mode]')?.getAttribute('data-view-mode') === 'pages';
      if (pagesMode && flashScrollToChapterEndnote(view, noteId)) {
        return;
      }
      onNoteLinkClickRef.current?.(noteId);
    },
    [onNoteLinkClickRef],
  );
  const activateNoteLinkRef = useLatestRef(activateNoteLink);

  const extensions = useMemo(
    () => createDocumentEditorExtensions(placeholder, initialLocale, initialDocumentType),
    [placeholder, initialLocale, initialDocumentType],
  );

  const [initialWireContent] = useState(() => initialMountedMarkdown(markdown));

  const editor = useEditor({
    extensions,
    content: initialWireContent,
    contentType: 'markdown',
    editable,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        class: 'document-tiptap-prose',
        'data-testid': 'document-visual-editor',
        lang: initialLocale,
      },
      handleClick: (view, _pos, event) => {
        const target = event.target;
        if (!(target instanceof HTMLElement)) return false;
        const noteTarget = target.closest('[data-note-link]');
        if (!(noteTarget instanceof HTMLElement)) return false;
        event.preventDefault();
        event.stopPropagation();
        const noteId = noteIdFromNoteLinkElement(noteTarget);
        if (!noteId) return true;
        activateNoteLink(view, noteId);
        return true;
      },
    },
    onUpdate: ({ editor: ed }) => {
      if (applyingExternalRef.current) return;
      if (modeRef.current !== 'visual') return;
      onEditorActivityRef.current?.();
      scheduleVisualSerialize(ed);
    },
  });

  const isWindowModeRef = useRef(false);
  const mountedLocalRef = useRef(initialWireContent);
  const editWindowChangeRef = useRef<(local: string) => void>(() => undefined);
  const assembleLocalRef = useRef<(local: string) => string>((local) => local);

  useLayoutEffect(() => {
    drainVisualSerializeRef.current = () => {
      const ed = takePendingVisualEditor();
      if (!ed || modeRef.current !== 'visual') return;
      recordGetMarkdownCall();
      const next = toWireMarkdown(ed.getMarkdown(), localeRef.current);
      if (next === mountedLocalRef.current) return;
      if (isWindowModeRef.current) {
        editWindowChangeRef.current(next);
        return;
      }
      if (next === markdownRef.current) return;
      flushMarkdownToStore(next);
    };
  }, [
    flushMarkdownToStore,
    takePendingVisualEditor,
    drainVisualSerializeRef,
    modeRef,
    localeRef,
    markdownRef,
  ]);

  const editWindow = useDocumentEditWindow({
    fullMarkdown: markdown,
    onFullMarkdownChange: scheduleMarkdownFlush,
    editor,
    isVisualMode: mode === 'visual',
    editable,
    edgeScrollEnabled: mode === 'visual' || mode === 'source',
    scrollContainerRef: scrollContainerRef ?? { current: null },
  });

  useLayoutEffect(() => {
    isWindowModeRef.current = editWindow.isWindowMode;
    editWindowChangeRef.current = editWindow.handleEditorMarkdownChange;
    assembleLocalRef.current = editWindow.assembleLocalMarkdown;
    mountedLocalRef.current = editWindow.editorMarkdown;
  }, [
    editWindow.isWindowMode,
    editWindow.handleEditorMarkdownChange,
    editWindow.assembleLocalMarkdown,
    editWindow.editorMarkdown,
  ]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable);
  }, [editor, editable]);

  // Facing preview: citations/endnotes live on inert mirrors, not TipTap.
  useEffect(() => {
    const root = scrollContainerRef?.current;
    if (!editor || !root) return;

    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const handled = handleFacingMirrorClick(editor.view, target, (view, noteId) => {
        activateNoteLinkRef.current(view, noteId);
      });
      if (!handled) return;
      event.preventDefault();
      event.stopPropagation();
    };

    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, [editor, scrollContainerRef, activateNoteLinkRef]);

  useEffect(() => {
    if (!editor) return;
    editor.commands.setTypographyLocale(locale);
    editor.view?.dom?.setAttribute('lang', locale);
  }, [editor, locale]);

  useTipTapDocumentTypeRemount({
    editor,
    documentType,
    initialDocumentType,
    placeholder,
    locale,
    localeRef,
    applyingExternalRef,
    flushPendingMarkdown,
  });

  useEffect(() => {
    if (!editor) return;
    editor.commands.setPageFlowDestination({
      // Always the store body (full assembled markdown), never the TipTap
      // edit-window slice — PageFlow pageCount depends on this.
      // The provider reads markdownRef, so this must not re-run on every
      // keystroke flush (that dispatched a full remeasure and jumped scroll).
      assembledMarkdownProvider: () => markdownRef.current,
    });
  }, [editor, markdownRef]);

  useTipTapStoreSync({
    editor,
    mode,
    markdown,
    locale,
    editable,
    isWindowMode: editWindow.isWindowMode,
    modeRef,
    localeRef,
    markdownRef,
    onMarkdownChangeRef,
    applyingExternalRef,
    mountedLocalRef,
    isWindowModeRef,
    assembleLocalRef,
    flushPendingMarkdown,
    flushMarkdownToStore,
  });

  const handleSourceMarkdownChange = useCallback((localMarkdown: string) => {
    mountedLocalRef.current = localMarkdown;
    editWindowChangeRef.current(localMarkdown);
  }, []);

  const { api, setMode, flushPendingSourceScroll } = useDocumentEditorApi({
    editor,
    editable,
    mode,
    setModeState,
    modeRef,
    markdownRef,
    onMarkdownChangeRef,
    localeRef,
    documentTypeRef,
    applyingExternalRef,
    isWindowModeRef,
    mountedLocalRef,
    editWindowChangeRef,
    assembleLocalRef,
    flushPendingMarkdown,
    editWindow,
    scrollContainerRef,
    sourceEditorRef,
    apiRef,
    onApiReady,
  });

  return {
    editor,
    mode,
    setMode,
    api,
    editWindow,
    handleEditorMarkdownChange: handleSourceMarkdownChange,
    flushPendingSourceScroll,
  };
}
