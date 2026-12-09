import { useCallback, useEffect, type RefObject } from 'react';
import type { Editor } from '@tiptap/react';
import type { WasmDocumentEditWindowHandle } from 'ts-shared';
import {
  FULL_DEBOUNCE_MS,
  MAX_FIND_MATCHES,
  MOUNTED_DEBOUNCE_MS,
  computeFindMatches,
  computeFindMatchesInRange,
  isFindQueryActionable,
  mergeFindMatches,
  parseSegmentRanges,
  rangeWithOverlap,
  remapFindMatchesToAbsolute,
  resolveActiveIndexAfterMerge,
  resolveDocumentFindScanSource,
  shouldContinueToFullProgressiveAfterMounted,
  shouldRunFullProgressiveScan,
  type DocumentFindState,
} from '../documentFindCore';
import { setDocumentFindHighlights } from '../documentFindHighlight';

export type ScheduleRefreshOptions = {
  /** When true, the next successful scan reveals (scrolls/selects) the active match. */
  reveal?: boolean;
};

export interface DocumentFindScanDeps {
  state: DocumentFindState;
  commit: (next: DocumentFindState) => void;
  stateRef: React.RefObject<DocumentFindState>;
  markdownRef: React.RefObject<string>;
  markdownLength: number;
  refreshGenerationRef: React.RefObject<number>;
  mountedDebounceTimerRef: React.RefObject<ReturnType<typeof setTimeout> | null>;
  fullDebounceTimerRef: React.RefObject<ReturnType<typeof setTimeout> | null>;
  scanGateRef: React.RefObject<Promise<void>>;
  revealOnNextScanRef: React.RefObject<boolean>;
  editor: Editor | null;
  editWindowRef: RefObject<WasmDocumentEditWindowHandle | null>;
  mode: 'visual' | 'source';
  revealActiveMatch: (matches: DocumentFindState['matches'], activeIndex: number) => void;
}

/**
 * Provides dual-phase search scanning for the find feature.
 *
 * - 250ms mounted / visible scan
 * - 700ms full progressive scan when the edit window is multi-slice
 * - Merge / dedupe / sort absolute matches (cap MAX_FIND_MATCHES)
 * - Serialized WASM scan gate
 */
export function useScanLogic(deps: DocumentFindScanDeps) {
  const {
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
  } = deps;

  const clearDebounce = useCallback(() => {
    if (mountedDebounceTimerRef.current !== null) {
      clearTimeout(mountedDebounceTimerRef.current);
      mountedDebounceTimerRef.current = null;
    }
    if (fullDebounceTimerRef.current !== null) {
      clearTimeout(fullDebounceTimerRef.current);
      fullDebounceTimerRef.current = null;
    }
  }, [mountedDebounceTimerRef, fullDebounceTimerRef]);

  const enqueueScan = useCallback(
    (task: () => Promise<void>) => {
      const run = scanGateRef.current.then(task, task);
      scanGateRef.current = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    },
    [scanGateRef],
  );

  const maybeReveal = useCallback(
    (matches: DocumentFindState['matches'], activeIndex: number) => {
      if (matches.length === 0 || !revealOnNextScanRef.current) return;
      revealOnNextScanRef.current = false;
      revealActiveMatch(matches, activeIndex);
    },
    [revealActiveMatch, revealOnNextScanRef],
  );

  const clearMatchesForEmptyQuery = useCallback(() => {
    commit({
      ...stateRef.current,
      matches: [],
      activeIndex: 0,
      isSearching: false,
      isSearchComplete: true,
      searchPhase: 'visible',
    });
    if (editor) {
      setDocumentFindHighlights(editor, {
        matches: [],
        activeIndex: 0,
        mountedStart: 0,
        mountedLength: markdownRef.current.length,
        fullUtf16Length: markdownRef.current.length,
      });
    }
  }, [commit, editor, markdownRef, stateRef]);

  const runMountedScan = useCallback(
    async (generation: number, planFull: boolean) => {
      await enqueueScan(async () => {
        try {
          if (generation !== refreshGenerationRef.current) return;

          const current = stateRef.current;
          if (!isFindQueryActionable(current.query)) {
            clearMatchesForEmptyQuery();
            return;
          }

          // Yield so React can paint `isSearching` before WASM blocks the main thread.
          await new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
          });
          if (generation !== refreshGenerationRef.current) return;

          const querySnapshot = stateRef.current.query;
          const caseSensitiveSnapshot = stateRef.current.caseSensitive;
          const previousMatches = stateRef.current.matches;
          const activeIndexHint = stateRef.current.activeIndex;

          const source = resolveDocumentFindScanSource(markdownRef.current, editWindowRef.current);

          const localMatches = computeFindMatches(
            source.markdown,
            querySnapshot,
            caseSensitiveSnapshot,
          );
          if (generation !== refreshGenerationRef.current) return;

          const matches = remapFindMatchesToAbsolute(source, localMatches);
          const activeIndex = resolveActiveIndexAfterMerge(
            previousMatches,
            activeIndexHint,
            matches,
          );

          const stillNeedsFull = shouldContinueToFullProgressiveAfterMounted(
            planFull,
            matches.length,
          );
          commit({
            ...stateRef.current,
            matches,
            activeIndex,
            isSearching: stillNeedsFull,
            isSearchComplete: !stillNeedsFull,
            searchPhase: stillNeedsFull ? 'full' : 'visible',
          });

          maybeReveal(matches, activeIndex);

          // Cap already reached — cancel a pending full scan.
          if (!shouldContinueToFullProgressiveAfterMounted(planFull, matches.length)) {
            if (planFull && fullDebounceTimerRef.current !== null) {
              clearTimeout(fullDebounceTimerRef.current);
              fullDebounceTimerRef.current = null;
            }
          }
        } catch {
          if (generation === refreshGenerationRef.current) {
            commit({
              ...stateRef.current,
              isSearching: false,
              isSearchComplete: true,
            });
          }
        }
      });
    },
    [
      clearMatchesForEmptyQuery,
      commit,
      editWindowRef,
      enqueueScan,
      fullDebounceTimerRef,
      markdownRef,
      maybeReveal,
      refreshGenerationRef,
      stateRef,
    ],
  );

  const runFullProgressiveScan = useCallback(
    async (generation: number) => {
      await enqueueScan(async () => {
        try {
          if (generation !== refreshGenerationRef.current) return;

          if (!isFindQueryActionable(stateRef.current.query)) return;

          // Skip if mounted already filled the cap (or search already complete).
          if (
            stateRef.current.isSearchComplete ||
            stateRef.current.matches.length >= MAX_FIND_MATCHES
          ) {
            return;
          }

          const markdown = markdownRef.current;
          const querySnapshot = stateRef.current.query;
          const caseSensitiveSnapshot = stateRef.current.caseSensitive;
          const docUtf16 = markdown.length;
          const segments = parseSegmentRanges(markdown);

          commit({
            ...stateRef.current,
            isSearching: true,
            isSearchComplete: false,
            searchPhase: 'full',
          });

          let accumulated = stateRef.current.matches;
          let revealedFirst = accumulated.length > 0;

          for (let i = 0; i < segments.length; i++) {
            if (generation !== refreshGenerationRef.current) return;
            if (accumulated.length >= MAX_FIND_MATCHES) break;

            const range = rangeWithOverlap(segments[i]!, docUtf16);
            const chunkMatches = computeFindMatchesInRange(
              markdown,
              querySnapshot,
              caseSensitiveSnapshot,
              range,
            );
            const previous = accumulated;
            accumulated = mergeFindMatches(accumulated, chunkMatches);
            const activeIndex = resolveActiveIndexAfterMerge(
              previous,
              stateRef.current.activeIndex,
              accumulated,
            );

            commit({
              ...stateRef.current,
              matches: accumulated,
              activeIndex,
              isSearching: true,
              isSearchComplete: false,
              searchPhase: 'full',
            });

            if (accumulated.length > 0 && !revealedFirst) {
              revealedFirst = true;
              maybeReveal(accumulated, activeIndex);
            }

            // Yield between chunks so the find bar stays responsive.
            await new Promise<void>((resolve) => {
              setTimeout(resolve, 0);
            });
          }

          if (generation !== refreshGenerationRef.current) return;

          const activeIndex = resolveActiveIndexAfterMerge(
            stateRef.current.matches,
            stateRef.current.activeIndex,
            accumulated,
          );
          commit({
            ...stateRef.current,
            matches: accumulated,
            activeIndex,
            isSearching: false,
            isSearchComplete: true,
            searchPhase: 'full',
          });

          if (accumulated.length > 0 && !revealedFirst) {
            maybeReveal(accumulated, activeIndex);
          }
        } catch {
          if (generation === refreshGenerationRef.current) {
            commit({
              ...stateRef.current,
              isSearching: false,
              isSearchComplete: true,
            });
          }
        }
      });
    },
    [commit, enqueueScan, markdownRef, maybeReveal, refreshGenerationRef, stateRef],
  );

  const scheduleRefreshMatches = useCallback(
    (mountedDelayMs: number = MOUNTED_DEBOUNCE_MS, options: ScheduleRefreshOptions = {}) => {
      clearDebounce();

      if (options.reveal === true) {
        revealOnNextScanRef.current = true;
      }

      refreshGenerationRef.current += 1;
      const generation = refreshGenerationRef.current;

      const query = stateRef.current.query;
      if (!isFindQueryActionable(query)) {
        void enqueueScan(async () => {
          if (generation !== refreshGenerationRef.current) return;
          clearMatchesForEmptyQuery();
        });
        return;
      }

      // Keep previous matches until the new scan commits results so typing does
      // not clear decorations / steal the caret on the same frame as keystrokes.
      const startMounted = () => {
        mountedDebounceTimerRef.current = null;
        const planFull = shouldRunFullProgressiveScan(editWindowRef.current);
        commit({
          ...stateRef.current,
          isSearching: true,
          isSearchComplete: false,
          searchPhase: 'visible',
        });
        void runMountedScan(generation, planFull);
      };

      if (mountedDelayMs <= 0) {
        startMounted();
      } else {
        mountedDebounceTimerRef.current = setTimeout(startMounted, mountedDelayMs);
      }

      // Always arm the full timer; the callback no-ops when not multi-slice.
      fullDebounceTimerRef.current = setTimeout(() => {
        fullDebounceTimerRef.current = null;
        if (!shouldRunFullProgressiveScan(editWindowRef.current)) return;
        void runFullProgressiveScan(generation);
      }, FULL_DEBOUNCE_MS);
    },
    [
      clearDebounce,
      clearMatchesForEmptyQuery,
      commit,
      editWindowRef,
      enqueueScan,
      fullDebounceTimerRef,
      mountedDebounceTimerRef,
      refreshGenerationRef,
      revealOnNextScanRef,
      runFullProgressiveScan,
      runMountedScan,
      stateRef,
    ],
  );

  // Re-scan when the document body or editor mode changes while find is open.
  // Debounced + no reveal so typing / window shifts do not steal the caret.
  // Open itself is handled by `openFind` (immediate + reveal) — do not re-bind
  // `isOpen` here or a second schedule cancels that first scan.
  useEffect(() => {
    if (!state.isOpen) return;
    scheduleRefreshMatches(MOUNTED_DEBOUNCE_MS, { reveal: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markdownLength, mode]);

  // Cleanup debounce on unmount.
  useEffect(() => {
    return () => {
      clearDebounce();
      refreshGenerationRef.current += 1;
    };
  }, [clearDebounce, refreshGenerationRef]);

  return {
    clearDebounce,
    scheduleRefreshMatches,
  };
}
