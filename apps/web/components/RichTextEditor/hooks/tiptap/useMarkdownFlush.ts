import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { Editor } from '@tiptap/react';
import { useLatestRef } from '@/hooks/useLatestRef';
import { shouldRejectAssembledBodyShrink } from '../../editWindow/editWindowPersistPolicy';

export const MARKDOWN_DEBOUNCE_MS = 400;

type UseMarkdownFlushOptions = {
  /** Current store markdown (full document). */
  markdown: string;
  onMarkdownChange: (markdown: string) => void;
};

type UseMarkdownFlushResult = {
  /** Last markdown known by the store; also advanced synchronously on flush. */
  markdownRef: RefObject<string>;
  onMarkdownChangeRef: RefObject<(markdown: string) => void>;
  /** Writes `next` to the store unless it equals the store value or shrinks it sharply. */
  flushMarkdownToStore: (next: string) => void;
  /** Cancels pending timers and writes any pending visual / source markdown now. */
  flushPendingMarkdown: () => void;
  /** Debounced store write of already-assembled markdown (edit-window / source mode). */
  scheduleMarkdownFlush: (next: string) => void;
  /** Marks the visual editor dirty and debounces its serialization (TipTap onUpdate). */
  scheduleVisualSerialize: (editor: Editor) => void;
  /**
   * Consumes the pending visual-serialize request. Returns the editor to
   * serialize, or null when nothing is pending.
   */
  takePendingVisualEditor: () => Editor | null;
  /** Installed by the owner: serializes the pending visual editor and flushes. */
  drainVisualSerializeRef: RefObject<() => void>;
};

/**
 * Debounced, shrink-guarded writes from the editor to the document store.
 * Owns the timers and "pending" refs so the TipTap hook only wires events.
 */
export function useMarkdownFlush({
  markdown,
  onMarkdownChange,
}: UseMarkdownFlushOptions): UseMarkdownFlushResult {
  const markdownRef = useLatestRef(markdown);
  const onMarkdownChangeRef = useLatestRef(onMarkdownChange);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingMarkdownRef = useRef<string | null>(null);
  const pendingVisualSerializeRef = useRef(false);
  const editorForSerializeRef = useRef<Editor | null>(null);
  const drainVisualSerializeRef = useRef<() => void>(() => undefined);

  const flushMarkdownToStore = useCallback(
    (next: string) => {
      if (next === markdownRef.current) return;
      // Scroll / edit-window bugs must not lock in a truncated body via autosave.
      if (
        shouldRejectAssembledBodyShrink({
          previousFull: markdownRef.current,
          nextFull: next,
        })
      ) {
        if (process.env.NODE_ENV === 'development') {
          console.warn('[edit-window] refused store flush: assembled body shrank sharply', {
            previousLength: markdownRef.current.length,
            nextLength: next.length,
          });
        }
        return;
      }
      markdownRef.current = next;
      onMarkdownChangeRef.current(next);
    },
    [markdownRef, onMarkdownChangeRef],
  );

  const flushPendingMarkdown = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    drainVisualSerializeRef.current();
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (pendingMarkdownRef.current !== null) {
      flushMarkdownToStore(pendingMarkdownRef.current);
      pendingMarkdownRef.current = null;
    }
  }, [flushMarkdownToStore]);

  const scheduleMarkdownFlush = useCallback(
    (next: string) => {
      pendingMarkdownRef.current = next;
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        if (pendingMarkdownRef.current !== null) {
          flushMarkdownToStore(pendingMarkdownRef.current);
          pendingMarkdownRef.current = null;
        }
      }, MARKDOWN_DEBOUNCE_MS);
    },
    [flushMarkdownToStore],
  );

  const scheduleVisualSerialize = useCallback((editor: Editor) => {
    editorForSerializeRef.current = editor;
    pendingVisualSerializeRef.current = true;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      drainVisualSerializeRef.current();
    }, MARKDOWN_DEBOUNCE_MS);
  }, []);

  const takePendingVisualEditor = useCallback((): Editor | null => {
    if (!pendingVisualSerializeRef.current) return null;
    pendingVisualSerializeRef.current = false;
    return editorForSerializeRef.current;
  }, []);

  useEffect(
    () => () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    },
    [],
  );

  return {
    markdownRef,
    onMarkdownChangeRef,
    flushMarkdownToStore,
    flushPendingMarkdown,
    scheduleMarkdownFlush,
    scheduleVisualSerialize,
    takePendingVisualEditor,
    drainVisualSerializeRef,
  };
}
