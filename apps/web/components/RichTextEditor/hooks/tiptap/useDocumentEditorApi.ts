import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import type { Editor } from '@tiptap/react';
import { useLatestRef } from '@/hooks/useLatestRef';
import { wireNoteLinkLabel } from '@/lib/notes';
import {
  canDocumentHaveChapters,
  canDocumentHaveNotes,
  requireHexabatzCoreWasm,
  type DocumentType,
  type TypographyLocale,
} from 'ts-shared';
import { waitForNextPaint } from '../../editWindow/pageFlowSettle';
import { scrollVisualEditorToMarkdownLine } from '../../reader/scrollToOutlineLine';
import { recordGetMarkdownCall, recordSetContentFlush } from '../../helpers/editorPerfCounters';
import {
  escapeChapterTitle,
  initialMountedMarkdown,
  toWireMarkdown,
} from '../../helpers/markdownWire';
import { scrollSourceHandleToLine } from '../source/sourceScroll';
import { insertAtSourceCaret } from '../source/insertAtSourceCaret';
import type { SourceEditorHandle } from '../source/sourceEditorHandle';
import type { DocumentEditorApi, EditorMode } from '@/lib/document-editor/document-editor-api';
import type { UseDocumentEditWindowResult } from '../../editWindow/types';

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export type UseDocumentEditorApiParams = {
  editor: Editor | null;
  editable: boolean;
  mode: EditorMode;
  setModeState: Dispatch<SetStateAction<EditorMode>>;
  modeRef: RefObject<EditorMode>;
  markdownRef: RefObject<string>;
  onMarkdownChangeRef: RefObject<(markdown: string) => void>;
  localeRef: RefObject<TypographyLocale>;
  documentTypeRef: RefObject<DocumentType>;
  applyingExternalRef: RefObject<boolean>;
  isWindowModeRef: RefObject<boolean>;
  mountedLocalRef: RefObject<string>;
  editWindowChangeRef: RefObject<(local: string) => void>;
  assembleLocalRef: RefObject<(local: string) => string>;
  flushPendingMarkdown: () => void;
  /** Stable edit-window members only — avoid depending on the whole result object. */
  editWindow: Pick<
    UseDocumentEditWindowResult,
    'windowRef' | 'focusGlobalLine' | 'showNavigateLoader' | 'completeNavigateLoader'
  >;
  scrollContainerRef?: RefObject<HTMLElement | null>;
  /** Source-mode CM6 handle — used for outline scrollToLine. */
  sourceEditorRef?: RefObject<SourceEditorHandle | null>;
  apiRef?: RefObject<DocumentEditorApi | null>;
  onApiReady?: (api: DocumentEditorApi | null) => void;
};

export type UseDocumentEditorApiResult = {
  api: DocumentEditorApi;
  setMode: (mode: EditorMode) => void;
  /** Call when the SourceEditor handle mounts so a queued outline scroll can run. */
  flushPendingSourceScroll: () => void;
};

export function useDocumentEditorApi({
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
}: UseDocumentEditorApiParams): UseDocumentEditorApiResult {
  const { windowRef, focusGlobalLine, showNavigateLoader, completeNavigateLoader } = editWindow;
  const onApiReadyRef = useLatestRef(onApiReady);
  const pendingScrollLineRef = useRef<number | null>(null);
  const outlineNavAbortRef = useRef<AbortController | null>(null);
  const getMarkdown = useCallback(() => {
    flushPendingMarkdown();
    if (modeRef.current === 'visual' && editor) {
      recordGetMarkdownCall();
      const local = toWireMarkdown(editor.getMarkdown(), localeRef.current);
      if (isWindowModeRef.current) {
        return assembleLocalRef.current(local);
      }
      return local;
    }
    if (modeRef.current === 'source' && isWindowModeRef.current) {
      // Source edits splice into the WASM window immediately; prefer its full
      // body so replace/shift cannot be overwritten by a stale source-editor snapshot.
      const win = windowRef.current;
      if (win) return win.fullContent;
      return assembleLocalRef.current(mountedLocalRef.current);
    }
    return markdownRef.current;
  }, [
    assembleLocalRef,
    editor,
    flushPendingMarkdown,
    isWindowModeRef,
    localeRef,
    markdownRef,
    modeRef,
    mountedLocalRef,
    windowRef,
  ]);

  /** Insert at the CM6 caret in Source mode. Returns false when the handle is not mounted. */
  const insertInSource = useCallback(
    (text: string): boolean => {
      const handle = sourceEditorRef?.current;
      if (handle === undefined || handle === null) return false;
      insertAtSourceCaret(handle, text);
      return true;
    },
    [sourceEditorRef],
  );

  const setMarkdown = useCallback(
    (md: string) => {
      flushPendingMarkdown();
      const wire = toWireMarkdown(md, localeRef.current);
      markdownRef.current = wire;
      onMarkdownChangeRef.current(wire);
      if (modeRef.current === 'visual' && editor) {
        const mount = initialMountedMarkdown(wire);
        applyingExternalRef.current = true;
        recordSetContentFlush();
        editor.commands.setContent(mount, {
          contentType: 'markdown',
          emitUpdate: false,
        });
        applyingExternalRef.current = false;

        mountedLocalRef.current = mount;
      }
    },
    [
      applyingExternalRef,
      editor,
      flushPendingMarkdown,
      localeRef,
      markdownRef,
      modeRef,
      mountedLocalRef,
      onMarkdownChangeRef,
    ],
  );

  const insertText = useCallback(
    (text: string) => {
      if (!editable) return;
      if (modeRef.current === 'visual' && editor) {
        editor.chain().focus().insertContent(text).run();
        return;
      }
      if (modeRef.current === 'source' && insertInSource(text)) return;
      setMarkdown(`${markdownRef.current}${text}`);
    },
    [editable, editor, insertInSource, markdownRef, modeRef, setMarkdown],
  );

  const insertChapter = useCallback(
    (title: string) => {
      if (!editable) return;
      if (!canDocumentHaveChapters(documentTypeRef.current)) return;
      const escaped = escapeChapterTitle(title);
      if (!escaped) return;
      if (modeRef.current === 'visual' && editor) {
        if (typeof editor.commands.insertChapterMarker !== 'function') return;
        editor.chain().focus().insertChapterMarker(escaped).run();
        return;
      }
      if (
        modeRef.current === 'source' &&
        insertInSource(`\n\n<!-- section: chapter title="${escaped}" -->\n\n`)
      ) {
        return;
      }
      setMarkdown(`${markdownRef.current}\n\n<!-- section: chapter title="${escaped}" -->\n\n`);
    },
    [documentTypeRef, editable, editor, insertInSource, markdownRef, modeRef, setMarkdown],
  );

  const insertNoteLink = useCallback(
    (noteId: string, displayNumber: number): boolean => {
      if (!editable) return false;
      if (!canDocumentHaveNotes(documentTypeRef.current)) return false;
      const id = noteId.trim();
      if (!id || displayNumber < 1) return false;
      const linkMarkdown = requireHexabatzCoreWasm().insertNoteLink(id, displayNumber);
      if (modeRef.current === 'visual' && editor) {
        // NoteLink (link mark) is omitted when neither web links nor notes are allowed.
        if (!editor.schema.marks.link) return false;
        const bareLabel = wireNoteLinkLabel(displayNumber);
        const { to } = editor.state.selection;
        editor
          .chain()
          .focus()
          .setTextSelection(to)
          .insertContent({
            type: 'text',
            text: bareLabel,
            marks: [{ type: 'link', attrs: { href: `note:${id}` } }],
          })
          .run();
        return true;
      }
      if (modeRef.current === 'source' && insertInSource(linkMarkdown)) return true;
      setMarkdown(`${markdownRef.current}${linkMarkdown}`);
      return true;
    },
    [documentTypeRef, editable, editor, insertInSource, markdownRef, modeRef, setMarkdown],
  );

  const focus = useCallback(() => {
    if (modeRef.current === 'visual') {
      editor?.commands.focus();
      return;
    }
    sourceEditorRef?.current?.focus();
  }, [editor, modeRef, sourceEditorRef]);

  const isFocused = useCallback(() => {
    if (modeRef.current === 'visual') {
      return editor?.view.hasFocus() ?? false;
    }
    return sourceEditorRef?.current?.view.hasFocus ?? false;
  }, [editor, modeRef, sourceEditorRef]);

  const flushPendingSourceScroll = useCallback(() => {
    const line = pendingScrollLineRef.current;
    if (line === null) return;
    const handle = sourceEditorRef?.current;
    if (handle === undefined || handle === null) return;
    pendingScrollLineRef.current = null;
    scrollSourceHandleToLine(handle, line);
  }, [sourceEditorRef]);

  const scrollToLine = useCallback(
    (line: number) => {
      if (line < 1) return;

      if (modeRef.current === 'source') {
        if (!isWindowModeRef.current) {
          const handle = sourceEditorRef?.current;
          if (handle !== undefined && handle !== null) {
            pendingScrollLineRef.current = null;
            scrollSourceHandleToLine(handle, line);
            return;
          }
          pendingScrollLineRef.current = line;
          return;
        }

        // Edit-window: the Source editor only holds a slice, so shift the
        // window first and scroll using the slice-local line.
        outlineNavAbortRef.current?.abort();
        const sourceAbort = new AbortController();
        outlineNavAbortRef.current = sourceAbort;
        const sourceSignal = sourceAbort.signal;

        void (async () => {
          showNavigateLoader();
          await waitForNextPaint();
          try {
            if (sourceSignal.aborted) return;
            const { localLine, navigated } = focusGlobalLine(line);
            if (navigated) {
              // Let React commit the new slice into CodeMirror (same two-frame wait as find).
              await waitForNextPaint();
              await waitForNextPaint();
            }
            if (sourceSignal.aborted) return;
            const targetLine = localLine ?? line;
            const handle = sourceEditorRef?.current;
            if (handle === undefined || handle === null) {
              pendingScrollLineRef.current = targetLine;
              return;
            }
            pendingScrollLineRef.current = null;
            scrollSourceHandleToLine(handle, targetLine);
          } catch (error) {
            if (!isAbortError(error)) throw error;
          } finally {
            if (!sourceSignal.aborted) completeNavigateLoader();
          }
        })();
        return;
      }

      if (!editor) return;

      // Cancel any in-flight outline jump before starting a new one.
      outlineNavAbortRef.current?.abort();
      const abort = new AbortController();
      outlineNavAbortRef.current = abort;
      const { signal } = abort;

      const withNavigateLoader = isWindowModeRef.current;

      void (async () => {
        if (withNavigateLoader) {
          // 1. Show loader and let it paint before remount blocks the main thread.
          showNavigateLoader();
          await waitForNextPaint();
        }

        try {
          if (signal.aborted) return;

          // 2. Shift edit-window slice if the target line is outside the mount.
          //    Remount is sync TipTap setContent + page-flow request.
          const { localLine, navigated } = focusGlobalLine(line);
          const effectiveLine = localLine ?? line;
          const md = toWireMarkdown(editor.getMarkdown(), localeRef.current);

          // 3–5. Await NEW-slice page-flow settle → scroll → confirm re-scroll.
          await scrollVisualEditorToMarkdownLine(editor, md, effectiveLine, {
            scrollRoot: scrollContainerRef?.current ?? null,
            scrollBehavior: withNavigateLoader ? 'instant' : 'smooth',
            remountedSlice: navigated,
            signal,
          });
        } catch (error) {
          if (!isAbortError(error)) throw error;
        } finally {
          // 6. Always dismiss loader for this generation (never leave it stuck).
          if (!signal.aborted && withNavigateLoader) {
            completeNavigateLoader();
          }
        }
      })();
    },
    [
      completeNavigateLoader,
      editor,
      focusGlobalLine,
      isWindowModeRef,
      localeRef,
      modeRef,
      scrollContainerRef,
      showNavigateLoader,
      sourceEditorRef,
    ],
  );

  const setMode = useCallback(
    (next: EditorMode) => {
      if (next === modeRef.current) return;
      flushPendingMarkdown();
      if (next === 'source' && editor) {
        recordGetMarkdownCall();
        const local = toWireMarkdown(editor.getMarkdown(), localeRef.current);
        if (isWindowModeRef.current) {
          // Flush TipTap into the window only — do not assemble the full document.
          editWindowChangeRef.current(local);
        } else if (local !== markdownRef.current) {
          markdownRef.current = local;
          onMarkdownChangeRef.current(local);
        }
      }
      setModeState(next);
    },
    [
      editWindowChangeRef,
      editor,
      flushPendingMarkdown,
      isWindowModeRef,
      localeRef,
      markdownRef,
      modeRef,
      onMarkdownChangeRef,
      setModeState,
    ],
  );

  const api = useMemo<DocumentEditorApi>(
    () => ({
      getMarkdown,
      setMarkdown,
      insertText,
      insertChapter,
      insertNoteLink,
      focus,
      isFocused,
      mode,
      setMode,
      scrollToLine,
    }),
    [
      getMarkdown,
      setMarkdown,
      insertText,
      insertChapter,
      insertNoteLink,
      focus,
      isFocused,
      mode,
      setMode,
      scrollToLine,
    ],
  );

  useEffect(() => {
    const onApiReady = onApiReadyRef.current;
    if (apiRef) apiRef.current = api;
    onApiReady?.(api);
    return () => {
      if (apiRef) apiRef.current = null;
      onApiReady?.(null);
    };
  }, [api, apiRef, onApiReadyRef]);

  return { api, setMode, flushPendingSourceScroll };
}
