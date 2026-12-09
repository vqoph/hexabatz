import { useCallback, useEffect, type RefObject } from 'react';
import type { Editor } from '@tiptap/react';
import type { WasmDocumentEditWindowHandle } from 'ts-shared';
import {
  buildVisualHighlightMeta,
  getEditWindowMountedMeta,
  setDocumentFindHighlights,
} from '../documentFindHighlight';
import { isFindQueryActionable, type DocumentFindState } from '../documentFindCore';
import {
  clearFindDecorations,
  localFindRangesFromAbsoluteMatches,
  setFindMatchesEffect,
} from '../documentFindDecorations';
import { useScrollSettled } from './documentFindScrollSettle';
import type { SourceEditorHandle } from '../../hooks/source/sourceEditorHandle';

export interface DocumentFindSyncDeps {
  state: DocumentFindState;
  stateRef: React.RefObject<DocumentFindState>;
  markdownRef: React.RefObject<string>;
  editor: Editor | null;
  mode: 'visual' | 'source';
  editWindowRef: RefObject<WasmDocumentEditWindowHandle | null>;
  /** Canvas scroll root — refresh TipTap find marks after scroll settles. */
  scrollRootRef: RefObject<HTMLElement | null>;
  /** Source editor handle — dispatch CM6 find decorations. */
  sourceEditorRef: RefObject<SourceEditorHandle | null>;
  /**
   * Full-document UTF-16 length (render-safe). Re-paint when content remounts
   * after an edit-window shift; the absolute base is read from the ref at paint time.
   */
  markdownLength: number;
}

function clearVisualHighlights(editor: Editor): void {
  const textLen = editor.state.doc.textContent.length;
  setDocumentFindHighlights(editor, {
    matches: [],
    activeIndex: 0,
    mountedStart: 0,
    mountedLength: textLen,
    fullUtf16Length: textLen,
  });
}

/**
 * Paint TipTap find decorations for the current mounted slice from absolute
 * matches. Safe to call after edit-window edge shifts or scroll settle —
 * decoration-only, no loaders / remounts.
 */
export function refreshVisualFindHighlights(args: {
  editor: Editor;
  editWindow: WasmDocumentEditWindowHandle | null | undefined;
  state: Pick<
    DocumentFindState,
    'query' | 'caseSensitive' | 'matches' | 'activeIndex' | 'isSearching'
  >;
  fullMarkdownUtf16Length: number;
}): void {
  const { editor, editWindow, state, fullMarkdownUtf16Length } = args;
  if (editor.view.isDestroyed) return;

  // Hide stale highlights only while searching with no accumulated hits yet.
  if (state.isSearching && state.matches.length === 0) return;

  if (!isFindQueryActionable(state.query) || state.matches.length === 0) {
    clearVisualHighlights(editor);
    return;
  }

  const visual = buildVisualHighlightMeta({
    editor,
    editWindow,
    absoluteMatches: state.matches,
    activeIndex: state.activeIndex,
    query: state.query,
    caseSensitive: state.caseSensitive,
    fullMarkdownUtf16Length,
  });
  setDocumentFindHighlights(editor, visual);
}

/**
 * Paint CM6 find marks for absolute matches remapped onto the mounted source slice.
 *
 * `localLength` must be the CodeMirror document length (mounted slice), not the
 * full-markdown string length — otherwise matches past the slice paint out of range.
 */
export function refreshSourceFindDecorations(args: {
  handle: SourceEditorHandle;
  state: Pick<DocumentFindState, 'query' | 'matches' | 'activeIndex' | 'isSearching'>;
  localLength: number;
  absoluteOffsetBase: number;
}): void {
  const { handle, state, localLength, absoluteOffsetBase } = args;

  if (state.isSearching && state.matches.length === 0) return;

  if (!isFindQueryActionable(state.query) || state.matches.length === 0) {
    clearFindDecorations(handle.view);
    return;
  }

  const payload = localFindRangesFromAbsoluteMatches(
    localLength,
    state.matches,
    state.activeIndex,
    absoluteOffsetBase,
  );
  handle.view.dispatch({
    effects: setFindMatchesEffect.of(payload),
  });
}

/**
 * Keeps TipTap decorations in sync (TipTap textContent space, not markdown)
 * and CM6 source find marks via {@link setFindMatchesEffect}.
 *
 * Dispatches are deferred to a microtask: TipTap's React bridge may call
 * `flushSync` on view updates, which React forbids inside lifecycle/effects.
 *
 * After scroll settles (and any edit-window edge shift remount), visual
 * decorations are rebuilt for the current mounted TipTap slice — mapping alone
 * can leave them empty/stale after a full-doc replace.
 */
export function useSyncEffects(deps: DocumentFindSyncDeps) {
  const {
    state,
    stateRef,
    markdownRef,
    editor,
    mode,
    editWindowRef,
    scrollRootRef,
    sourceEditorRef,
    markdownLength,
  } = deps;

  const paintVisual = useCallback(() => {
    if (!editor || mode !== 'visual') return;
    const current = stateRef.current;
    refreshVisualFindHighlights({
      editor,
      editWindow: editWindowRef.current,
      state: {
        query: current.query,
        caseSensitive: current.caseSensitive,
        matches: current.matches,
        activeIndex: current.activeIndex,
        isSearching: current.isSearching,
      },
      fullMarkdownUtf16Length: markdownRef.current.length,
    });
  }, [editor, editWindowRef, mode, markdownRef, stateRef]);

  const paintSource = useCallback(() => {
    if (mode !== 'source') return;
    const handle = sourceEditorRef.current;
    if (!handle) return;
    const current = stateRef.current;
    const win = editWindowRef.current;
    const mounted = getEditWindowMountedMeta(win, markdownRef.current.length);
    refreshSourceFindDecorations({
      handle,
      state: {
        query: current.query,
        matches: current.matches,
        activeIndex: current.activeIndex,
        isSearching: current.isSearching,
      },
      localLength: handle.view.state.doc.length,
      absoluteOffsetBase: mounted.mountedStart,
    });
  }, [editWindowRef, markdownRef, mode, sourceEditorRef, stateRef]);

  useEffect(() => {
    if (!state.isOpen || mode !== 'visual' || !editor) return;

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      paintVisual();
    });

    return () => {
      cancelled = true;
    };
  }, [
    editor,
    mode,
    markdownLength,
    paintVisual,
    state.isOpen,
    state.isSearching,
    state.activeIndex,
    state.matches,
  ]);

  useEffect(() => {
    if (!state.isOpen || mode !== 'source') return;

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      paintSource();
    });

    return () => {
      cancelled = true;
    };
  }, [
    mode,
    markdownLength,
    paintSource,
    state.isOpen,
    state.isSearching,
    state.activeIndex,
    state.matches,
  ]);

  // Edge-scroll remounts TipTap then maps decorations away; scroll-within-window
  // can also leave marks stale until the next match-state update. Refresh paint
  // only — never trigger loaders here.
  useScrollSettled(
    scrollRootRef,
    Boolean(state.isOpen && mode === 'visual' && editor && !state.isSearching),
    () => {
      queueMicrotask(paintVisual);
    },
  );

  useEffect(() => {
    return () => {
      if (!editor || mode !== 'visual') return;
      // Cleanup must also leave the effect stack before dispatching.
      queueMicrotask(() => {
        if (editor.view.isDestroyed) return;
        clearVisualHighlights(editor);
      });
    };
  }, [editor, mode]);

  useEffect(() => {
    if (mode !== 'source') return;
    const handle = sourceEditorRef.current;
    return () => {
      if (!handle) return;
      queueMicrotask(() => {
        clearFindDecorations(handle.view);
      });
    };
  }, [mode, sourceEditorRef]);
}
