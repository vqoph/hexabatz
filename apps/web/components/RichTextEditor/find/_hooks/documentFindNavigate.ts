import { useCallback, type RefObject } from 'react';
import type { Editor } from '@tiptap/react';
import type { DocumentFindMatch, WasmDocumentEditWindowHandle } from 'ts-shared';
import { firstSegment, type DocumentFindState } from '../documentFindCore';
import {
  buildVisualHighlightMeta,
  scrollToFindMatch,
  setDocumentFindHighlights,
} from '../documentFindHighlight';
import { refreshSourceFindDecorations } from './documentFindSync';
import type { FocusGlobalLineResult } from '../../editWindow/types';
import type { SourceEditorHandle } from '../../hooks/source/sourceEditorHandle';

export interface DocumentFindNavigateDeps {
  commit: (next: DocumentFindState) => void;
  stateRef: React.RefObject<DocumentFindState>;
  markdownRef: React.RefObject<string>;
  editor: Editor | null;
  mode: 'visual' | 'source';
  scrollRootRef: RefObject<HTMLElement | null>;
  sourceEditorRef: RefObject<SourceEditorHandle | null>;
  editWindowRef: RefObject<WasmDocumentEditWindowHandle | null>;
  focusAbsoluteOffsetAction: (offset: number) => FocusGlobalLineResult;
  /** Paint navigate loader before an edit-window remount (incompressible wait). */
  showNavigateLoader?: () => void;
  completeNavigateLoader?: () => void;
}

function willShiftEditWindow(
  win: WasmDocumentEditWindowHandle | null,
  absoluteOffset: number,
): boolean {
  if (!win) return false;
  return win.localOffset(absoluteOffset) === undefined;
}

/**
 * Run `work` after the navigate overlay has painted (double rAF), matching
 * outline `scrollToLine`. If no loader is needed, run synchronously.
 */
function runAfterNavigatePaint(
  needsLoader: boolean,
  showNavigateLoader: (() => void) | undefined,
  work: () => void,
): void {
  if (!needsLoader || !showNavigateLoader) {
    work();
    return;
  }
  showNavigateLoader();
  requestAnimationFrame(() => {
    requestAnimationFrame(work);
  });
}

/**
 * Provides navigation logic for moving between search matches.
 */
export function useNavigationLogic(deps: DocumentFindNavigateDeps) {
  const {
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
  } = deps;

  const revealActiveMatch = useCallback(
    (matches: DocumentFindMatch[], activeIndex: number) => {
      const match = matches[activeIndex];
      if (!match) return;
      const segment = firstSegment(match);
      if (!segment) return;

      const needsShift = willShiftEditWindow(editWindowRef.current, segment.location);

      const finishSourceReveal = () => {
        const handle = sourceEditorRef.current;
        if (handle) {
          const win = editWindowRef.current;
          const doc = handle.view.state.doc;
          const localStart = win?.localOffset(segment.location) ?? segment.location;
          const localEnd =
            win?.localOffset(segment.location + segment.length) ?? localStart + segment.length;
          const start = Math.max(0, Math.min(localStart, doc.length));
          const end = Math.max(0, Math.min(localEnd, doc.length));
          handle.setSelectionRange(start, end);
          handle.scrollToIndex(start, { block: 'center' });
          // Window shift can leave stale marks mapped onto the old slice — repaint.
          const current = stateRef.current;
          refreshSourceFindDecorations({
            handle,
            state: {
              query: current.query,
              matches: current.matches,
              activeIndex: current.activeIndex,
              isSearching: current.isSearching,
            },
            localLength: doc.length,
            absoluteOffsetBase: win?.mountedAbsoluteRange.location ?? 0,
          });
        }
        if (needsShift) {
          completeNavigateLoader?.();
        }
      };

      runAfterNavigatePaint(needsShift, showNavigateLoader, () => {
        // Absolute offset alone is enough — do not also focusGlobalLine
        // (that rescans the full document for a line number).
        focusAbsoluteOffsetAction(segment.location);

        if (mode === 'visual' && editor && scrollRootRef.current) {
          const scrollRoot = scrollRootRef.current;
          const current = stateRef.current;
          // Remount is sync for WASM; TipTap + PageFlow need settle frames before
          // coordsAtPos is trustworthy (same race as outline scrollToLine).
          // Highlights must use TipTap textContent offsets (PR #19), not markdown UTF-16.
          requestAnimationFrame(() => {
            const visual = buildVisualHighlightMeta({
              editor,
              editWindow: editWindowRef.current,
              absoluteMatches: matches,
              activeIndex,
              query: current.query,
              caseSensitive: current.caseSensitive,
              fullMarkdownUtf16Length: markdownRef.current.length,
            });
            setDocumentFindHighlights(editor, visual);
            const tipTapMatch = visual.matches[visual.activeIndex];
            if (tipTapMatch) {
              scrollToFindMatch(editor, scrollRoot, visual, tipTapMatch, {
                // Instant while the navigate loader is up — smooth fights PageFlow
                // re-measure the same way outline navigation does.
                scrollBehavior: needsShift ? 'instant' : 'smooth',
                onPositioned: needsShift ? () => completeNavigateLoader?.() : undefined,
              });
            } else if (needsShift) {
              completeNavigateLoader?.();
            }
          });
          return;
        }

        if (mode === 'source') {
          // Wait for SourceEditor / edit-window remount to commit the shifted slice.
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              finishSourceReveal();
            });
          });
        } else if (needsShift) {
          completeNavigateLoader?.();
        }
      });
    },
    [
      completeNavigateLoader,
      editor,
      editWindowRef,
      focusAbsoluteOffsetAction,
      mode,
      scrollRootRef,
      showNavigateLoader,
      sourceEditorRef,
      markdownRef,
      stateRef,
    ],
  );

  const goToNext = useCallback(() => {
    const current = stateRef.current;
    // Navigate is allowed as soon as matches accumulate (including during full progressive).
    if (current.matches.length === 0) return;
    const activeIndex = (current.activeIndex + 1) % current.matches.length;
    commit({ ...current, activeIndex });
    revealActiveMatch(current.matches, activeIndex);
  }, [commit, revealActiveMatch, stateRef]);

  const goToPrevious = useCallback(() => {
    const current = stateRef.current;
    if (current.matches.length === 0) return;
    const activeIndex = (current.activeIndex - 1 + current.matches.length) % current.matches.length;
    commit({ ...current, activeIndex });
    revealActiveMatch(current.matches, activeIndex);
  }, [commit, revealActiveMatch, stateRef]);

  return {
    revealActiveMatch,
    goToNext,
    goToPrevious,
  };
}
