import { useCallback, type RefObject } from 'react';
import type { Editor } from '@tiptap/react';
import { MOUNTED_DEBOUNCE_MS, initialDocumentFindState } from '../documentFindCore';
import { setDocumentFindHighlights } from '../documentFindHighlight';
import type { DocumentFindState } from '../documentFindCore';
import { getDocumentFindSelectionText } from '../documentFindSelection';
import { clearFindDecorations } from '../documentFindDecorations';
import type { ScheduleRefreshOptions } from './documentFindScan';
import type { SourceEditorHandle } from '../../hooks/source/sourceEditorHandle';

export interface DocumentFindCommandsDeps {
  commit: (next: DocumentFindState) => void;
  stateRef: React.RefObject<DocumentFindState>;
  refreshGenerationRef: React.RefObject<number>;
  editor: Editor | null;
  mode: 'visual' | 'source';
  sourceEditorRef: RefObject<SourceEditorHandle | null>;
  markdown: string;
  clearDebounce: () => void;
  scheduleRefreshMatches: (debounceMs?: number, options?: ScheduleRefreshOptions) => void;
}

/**
 * Provides UI command callbacks for the find feature.
 *
 * Handles state mutation commands:
 * - `openFind`: Opens the find bar with optional replace panel; seeds query from selection
 * - `closeFind`: Closes the find bar and clears state
 * - `setQuery`: Updates the search query on stateRef (no React setState) and
 *   schedules a debounced rescan — keeps source-mode typing off the find-decoration path
 * - `setReplacement`: Updates the replacement text
 * - `setShowReplace`: Expands / collapses the replace row
 * - `setCaseSensitive`: Toggles case-sensitive search
 */
export function useCommandCallbacks(deps: DocumentFindCommandsDeps) {
  const {
    commit,
    stateRef,
    refreshGenerationRef,
    editor,
    mode,
    sourceEditorRef,
    markdown,
    clearDebounce,
    scheduleRefreshMatches,
  } = deps;

  const openFind = useCallback(
    (showReplace = false) => {
      const current = stateRef.current;
      const selected = getDocumentFindSelectionText({ mode, editor, sourceEditorRef });
      const seeded = selected !== null;
      const next: DocumentFindState = {
        ...current,
        isOpen: true,
        // Ctrl/Cmd+F must not collapse an already-open replace panel.
        showReplace: showReplace || current.showReplace,
        ...(seeded ? { query: selected, querySeedRevision: current.querySeedRevision + 1 } : {}),
      };
      commit(next);
      // Markdown-open effect also refreshes; this covers an already-open query.
      scheduleRefreshMatches(0, { reveal: true });
    },
    [commit, editor, mode, scheduleRefreshMatches, sourceEditorRef, stateRef],
  );

  const closeFind = useCallback(() => {
    clearDebounce();

    refreshGenerationRef.current += 1;
    commit(initialDocumentFindState);
    if (editor) {
      setDocumentFindHighlights(editor, {
        matches: [],
        activeIndex: 0,
        mountedStart: 0,
        mountedLength: markdown.length,
        fullUtf16Length: markdown.length,
      });
    }
    const handle = sourceEditorRef.current;
    if (handle) {
      clearFindDecorations(handle.view);
    }
  }, [clearDebounce, commit, editor, markdown.length, refreshGenerationRef, sourceEditorRef]);

  const setQuery = useCallback(
    (query: string) => {
      // Update stateRef only — do not setState on every keystroke. DocumentFindBar
      // owns the draft display; React state.query catches up when the debounced
      // scan (or empty-query clear) calls commit.
      // Ignore late timers after close (draft onChange uses setTimeout(0)).
      if (!stateRef.current.isOpen) return;
      stateRef.current = { ...stateRef.current, query };
      scheduleRefreshMatches(MOUNTED_DEBOUNCE_MS, { reveal: true });
    },
    [scheduleRefreshMatches, stateRef],
  );

  const setReplacement = useCallback(
    (replacement: string) => {
      commit({ ...stateRef.current, replacement });
    },
    [commit, stateRef],
  );

  const setShowReplace = useCallback(
    (showReplace: boolean) => {
      commit({ ...stateRef.current, showReplace });
    },
    [commit, stateRef],
  );

  const setCaseSensitive = useCallback(
    (caseSensitive: boolean) => {
      // Same as setQuery: option change is cheap; searching UI waits for debounce.
      commit({ ...stateRef.current, caseSensitive });
      scheduleRefreshMatches(MOUNTED_DEBOUNCE_MS, { reveal: true });
    },
    [commit, scheduleRefreshMatches, stateRef],
  );

  return {
    openFind,
    closeFind,
    setQuery,
    setReplacement,
    setShowReplace,
    setCaseSensitive,
  };
}
