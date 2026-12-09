import { useEffect } from 'react';
import { useDocumentFindState } from './_hooks/documentFindState';
import { useScanLogic } from './_hooks/documentFindScan';
import { useNavigationLogic } from './_hooks/documentFindNavigate';
import { useReplacementLogic } from './_hooks/documentFindReplace';
import { useCommandCallbacks } from './_hooks/documentFindCommands';
import { useSyncEffects } from './_hooks/documentFindSync';
import type { UseDocumentFindOptions } from './_hooks/documentFindTypes';

/**
 * Main hook for document find and replace functionality.
 *
 * Composes multiple sub-hooks to provide:
 * - Find/replace state management
 * - Dual-phase search scanning (mounted + deferred full progressive)
 * - Navigation between matches
 * - Replacement operations (gated on search complete)
 * - UI commands (open, close, query updates, etc.)
 * - Visual synchronization of highlights and selections
 *
 * Returns a public API for find/replace operations.
 */
export function useDocumentFind({
  markdown,
  setMarkdownAction,
  mode,
  editor,
  scrollRootRef,
  sourceEditorRef,
  editWindowRef,
  focusAbsoluteOffsetAction,
  showNavigateLoader,
  completeNavigateLoader,
  isReadOnly,
}: UseDocumentFindOptions) {
  const {
    state,
    commit,
    stateRef,
    markdownRef,
    refreshGenerationRef,
    mountedDebounceTimerRef,
    fullDebounceTimerRef,
    scanGateRef,
    revealOnNextScanRef,
  } = useDocumentFindState();

  // Keep markdownRef in sync with markdown prop
  useEffect(() => {
    markdownRef.current = markdown;
  }, [markdown, markdownRef]);

  const markdownLength = markdown.length;

  const { revealActiveMatch, goToNext, goToPrevious } = useNavigationLogic({
    commit,
    stateRef,
    markdownRef,
    editor,
    mode,
    scrollRootRef,
    sourceEditorRef,
    editWindowRef,
    focusAbsoluteOffsetAction,
    showNavigateLoader,
    completeNavigateLoader,
  });

  const { clearDebounce, scheduleRefreshMatches } = useScanLogic({
    state,
    commit,
    stateRef,
    markdownRef,
    markdownLength,
    refreshGenerationRef,
    mountedDebounceTimerRef,
    fullDebounceTimerRef,
    scanGateRef,
    revealOnNextScanRef,
    editor,
    editWindowRef,
    mode,
    revealActiveMatch,
  });

  const { replaceCurrent, replaceAll } = useReplacementLogic({
    stateRef,
    markdownRef,
    editor,
    mode,
    editWindowRef,
    setMarkdownAction,
    isReadOnly,
    scheduleRefreshMatches,
  });

  const { openFind, closeFind, setQuery, setReplacement, setShowReplace, setCaseSensitive } =
    useCommandCallbacks({
      commit,
      stateRef,
      refreshGenerationRef,
      editor,
      mode,
      sourceEditorRef,
      markdown,
      clearDebounce,
      scheduleRefreshMatches,
    });

  useSyncEffects({
    state,
    stateRef,
    markdownRef,
    editor,
    mode,
    editWindowRef,
    scrollRootRef,
    sourceEditorRef,
    markdownLength,
  });

  return {
    state,
    openFind,
    closeFind,
    setQuery,
    setReplacement,
    setShowReplace,
    setCaseSensitive,
    goToNext,
    goToPrevious,
    replaceCurrent,
    replaceAll,
  };
}
