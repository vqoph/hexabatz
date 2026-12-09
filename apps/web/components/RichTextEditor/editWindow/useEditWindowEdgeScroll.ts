import { useCallback, useEffect, useRef } from 'react';
import type { Editor } from '@tiptap/react';
import { requireHexabatzCoreWasm, type WasmDocumentEditWindowHandle } from 'ts-shared';
import { SCROLL_SETTLE_MS, subscribeScrollSettled } from '@/lib/dom/scroll-settle';
import { EDGE_TRIGGER_PX, TYPING_QUIET_PERIOD_MS } from './editWindowChrome';
import {
  captureEdgeShiftScrollAnchor,
  restoreEdgeShiftScrollAnchor,
  type EdgeShiftScrollAnchor,
} from '../reader/viewportAnchor';
import { waitForPageFlowSettle } from './pageFlowSettle';
import type { EditWindowLoader } from './types';

export type EditWindowEdgeScrollCallbacks = {
  executeShift: (delta: -1 | 1) => boolean;
  finishLoader: (next: EditWindowLoader) => void;
  showEdgeLoader: (edge: 'previous' | 'next') => void;
};

export function useEditWindowEdgeScroll(args: {
  windowRef: React.RefObject<WasmDocumentEditWindowHandle | null>;
  lastEditAtRef: React.RefObject<number>;
  editor: Editor | null;
  isWindowMode: boolean;
  /** When true, attach edge listeners (visual or source). Not TipTap remount. */
  edgeScrollEnabled: boolean;
  /** Rebind listeners when the active canvas DOM node swaps (visual ↔ source). */
  mode: 'visual' | 'source';
  scrollContainerRef: React.RefObject<HTMLElement | null>;
  callbacksRef: React.RefObject<EditWindowEdgeScrollCallbacks>;
}) {
  const {
    windowRef,
    lastEditAtRef,
    editor,
    isWindowMode,
    edgeScrollEnabled,
    mode,
    scrollContainerRef,
    callbacksRef,
  } = args;

  const edgeLoadingRef = useRef<'previous' | 'next' | null>(null);
  const pendingEdgeShiftRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null);
  const performEdgeShiftRef = useRef<(edge: 'previous' | 'next') => void>(() => {});

  const clearPendingEdgeShift = useCallback(() => {
    if (pendingEdgeShiftRef.current) {
      clearTimeout(pendingEdgeShiftRef.current);
      pendingEdgeShiftRef.current = null;
    }
  }, []);

  const scheduleScrollRestore = useCallback(
    (captured: EdgeShiftScrollAnchor, edge: 'previous' | 'next') => {
      const container = scrollContainerRef.current;
      const win = windowRef.current;
      if (!editor || !container || !win) return;

      const restore = () => {
        const currentWin = windowRef.current;
        if (!currentWin) return;
        restoreEdgeShiftScrollAnchor(editor, container, currentWin, captured, edge);
      };

      restore();
      waitForPageFlowSettle({
        container,
        onSettled: restore,
        onFrame: restore,
        onPageFlow: restore,
        repeatUntilTimeout: true,
      });
    },
    [editor, scrollContainerRef, windowRef],
  );

  const performEdgeShift = useCallback(
    (edge: 'previous' | 'next') => {
      const { executeShift, finishLoader, showEdgeLoader } = callbacksRef.current;
      const win = windowRef.current;
      if (!win) {
        finishLoader(null);
        edgeLoadingRef.current = null;
        return;
      }
      const delta = edge === 'previous' ? -1 : 1;
      if (delta < 0 && !win.canShiftBackward) return;
      if (delta > 0 && !win.canShiftForward) return;

      if (!edgeLoadingRef.current) {
        edgeLoadingRef.current = edge;
        showEdgeLoader(edge);
      }

      const isFocused = editor?.view?.hasFocus() ?? false;
      const quiet = requireHexabatzCoreWasm().canShiftEditWindow(
        isFocused,
        lastEditAtRef.current > 0 ? Date.now() - lastEditAtRef.current : null,
      );
      if (!quiet) {
        clearPendingEdgeShift();
        pendingEdgeShiftRef.current = globalThis.setTimeout(() => {
          pendingEdgeShiftRef.current = null;
          performEdgeShiftRef.current(edge);
        }, TYPING_QUIET_PERIOD_MS);
        return;
      }

      clearPendingEdgeShift();
      const container = scrollContainerRef.current;
      const mountedUtf16Length = requireHexabatzCoreWasm().utf16Len(win.mountedMarkdown);
      const captured =
        editor && container
          ? captureEdgeShiftScrollAnchor(editor, container, win, mountedUtf16Length)
          : null;

      requestAnimationFrame(() => {
        if (!executeShift(delta)) {
          finishLoader(null);
          edgeLoadingRef.current = null;
          return;
        }
        if (captured) {
          scheduleScrollRestore(captured, edge);
        }
        finishLoader(null);
        edgeLoadingRef.current = null;
      });
    },
    [
      callbacksRef,
      clearPendingEdgeShift,
      editor,
      lastEditAtRef,
      scheduleScrollRestore,
      scrollContainerRef,
      windowRef,
    ],
  );

  useEffect(() => {
    performEdgeShiftRef.current = performEdgeShift;
  }, [performEdgeShift]);

  useEffect(() => {
    if (!isWindowMode || !edgeScrollEnabled) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const tryEdgeLoad = (edge: 'previous' | 'next') => {
      if (edgeLoadingRef.current) return;
      performEdgeShiftRef.current(edge);
    };

    const checkEdge = () => {
      const win = windowRef.current;
      if (!win) return;
      const { scrollTop, scrollHeight, clientHeight } = container;
      const nearTop = scrollTop <= EDGE_TRIGGER_PX;
      const nearBottom = scrollHeight - clientHeight - scrollTop <= EDGE_TRIGGER_PX;
      if (nearTop) {
        tryEdgeLoad('previous');
        return;
      }
      if (nearBottom) {
        tryEdgeLoad('next');
      }
    };

    const onWheel = (event: WheelEvent) => {
      const maxScroll = container.scrollHeight - container.clientHeight;
      if (event.deltaY < 0 && container.scrollTop <= EDGE_TRIGGER_PX) {
        checkEdge();
        return;
      }
      if (event.deltaY > 0 && maxScroll - container.scrollTop <= EDGE_TRIGGER_PX) {
        checkEdge();
      }
    };

    const unsubscribeScroll = subscribeScrollSettled(container, checkEdge, SCROLL_SETTLE_MS);
    container.addEventListener('wheel', onWheel, { passive: true });
    const initialCheck = requestAnimationFrame(checkEdge);

    return () => {
      unsubscribeScroll();
      container.removeEventListener('wheel', onWheel);
      cancelAnimationFrame(initialCheck);
      clearPendingEdgeShift();
    };
  }, [clearPendingEdgeShift, edgeScrollEnabled, isWindowMode, mode, scrollContainerRef, windowRef]);

  return { performEdgeShift };
}
