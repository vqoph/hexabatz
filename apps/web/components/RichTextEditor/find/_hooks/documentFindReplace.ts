import { useCallback, type RefObject } from 'react';
import type { Editor } from '@tiptap/react';
import type { WasmDocumentEditWindowHandle } from 'ts-shared';
import {
  canApplyDocumentFindReplace,
  replaceFindMatchAt,
  replaceAllFindMatches,
  fullDocumentScanSource,
  type DocumentFindState,
} from '../documentFindCore';
import { centerSegmentOffset, remountEditorContent } from '../../editWindow/editWindowWasmSync';
import type { ScheduleRefreshOptions } from './documentFindScan';

export interface DocumentFindReplaceDeps {
  stateRef: React.RefObject<DocumentFindState>;
  markdownRef: React.RefObject<string>;
  editor: Editor | null;
  mode: 'visual' | 'source';
  editWindowRef: RefObject<WasmDocumentEditWindowHandle | null>;
  setMarkdownAction: (next: string) => void;
  isReadOnly: boolean;
  scheduleRefreshMatches: (debounceMs?: number, options?: ScheduleRefreshOptions) => void;
}

/**
 * Provides replacement logic for the find feature.
 *
 * Replace is gated on `isSearchComplete` — never during mounted-only or
 * progressive scan. Once complete, replacements always apply against the
 * full document markdown (matches are absolute / full-scope).
 */
export function useReplacementLogic(deps: DocumentFindReplaceDeps) {
  const {
    stateRef,
    markdownRef,
    editor,
    mode,
    editWindowRef,
    setMarkdownAction,
    isReadOnly,
    scheduleRefreshMatches,
  } = deps;

  const applyFullDocumentMarkdown = useCallback(
    (nextFull: string) => {
      const win = editWindowRef.current;
      if (win) {
        win.replaceFullContent(nextFull, centerSegmentOffset(win));
        setMarkdownAction(win.fullContent);
        if (mode === 'visual' && editor) {
          remountEditorContent({ editor, mounted: win.mountedMarkdown });
        }
        return;
      }
      setMarkdownAction(nextFull);
    },
    [editWindowRef, editor, mode, setMarkdownAction],
  );

  const replaceCurrent = useCallback(() => {
    const current = stateRef.current;
    if (!canApplyDocumentFindReplace(current, { isReadOnly })) {
      return;
    }
    const source = fullDocumentScanSource(markdownRef.current);
    const next = replaceFindMatchAt(
      source.markdown,
      current.activeIndex,
      current.query,
      current.replacement,
      current.caseSensitive,
    );
    applyFullDocumentMarkdown(next);
    // After removing the active match, the next occurrence shifts into the same
    // index — rescan with reveal so navigation lands on that successor.
    scheduleRefreshMatches(0, { reveal: true });
  }, [applyFullDocumentMarkdown, isReadOnly, markdownRef, scheduleRefreshMatches, stateRef]);

  const replaceAll = useCallback(() => {
    const current = stateRef.current;
    if (!canApplyDocumentFindReplace(current, { isReadOnly })) {
      return;
    }
    const source = fullDocumentScanSource(markdownRef.current);
    const next = replaceAllFindMatches(
      source.markdown,
      current.query,
      current.replacement,
      current.caseSensitive,
    );
    applyFullDocumentMarkdown(next);
    scheduleRefreshMatches(0, { reveal: false });
  }, [applyFullDocumentMarkdown, isReadOnly, markdownRef, scheduleRefreshMatches, stateRef]);

  return {
    replaceCurrent,
    replaceAll,
  };
}
