import { useCallback, useEffect, useRef, useState } from 'react';
import { requireHexabatzCoreWasm, type WasmDocumentEditWindowHandle } from 'ts-shared';
import { useHexabatzCoreReady } from '@/providers/CoreWasmProvider';
import { recordEditWindowShift } from '../helpers/editorPerfCounters';
import { shouldRejectAssembledBodyShrink } from './editWindowPersistPolicy';
import { spliceLocalMarkdown } from './editWindowSplice';
import { applyNoteLinkLabels, isNoteLabelOnlyChange } from './noteLinkLabelPatch';
import {
  centerSegmentOffsetFromContent,
  remountEditorContent,
  shouldUseEditWindow,
  syncWindowFromFull,
  wireFromEditor,
} from './editWindowWasmSync';
import {
  useEditWindowEdgeScroll,
  type EditWindowEdgeScrollCallbacks,
} from './useEditWindowEdgeScroll';
import { useEditWindowLoader } from './useEditWindowLoader';
import type {
  FocusGlobalLineResult,
  UseDocumentEditWindowOptions,
  UseDocumentEditWindowResult,
} from './types';

export type {
  EditWindowLoader,
  FocusGlobalLineResult,
  UseDocumentEditWindowOptions,
  UseDocumentEditWindowResult,
} from './types';

export function useDocumentEditWindow({
  fullMarkdown,
  onFullMarkdownChange,
  editor,
  isVisualMode,
  editable = true,
  edgeScrollEnabled,
  scrollContainerRef,
}: UseDocumentEditWindowOptions): UseDocumentEditWindowResult {
  const windowRef = useRef<WasmDocumentEditWindowHandle | null>(null);
  const lastEditAtRef = useRef<number>(0);
  const edgeScrollCallbacksRef = useRef<EditWindowEdgeScrollCallbacks>({
    executeShift: () => false,
    finishLoader: () => {},
    showEdgeLoader: () => {},
  });
  const [mountToken, setMountToken] = useState(0);
  const coreReady = useHexabatzCoreReady();
  const [mountedSlice, setMountedSlice] = useState(fullMarkdown);
  /** Mirrors windowRef.mountedAbsoluteRange.location for render-safe consumers. */
  const [mountedAbsoluteBase, setMountedAbsoluteBase] = useState(0);
  const mountedMarkdownRef = useRef(fullMarkdown);
  const editorBaselineRef = useRef(fullMarkdown);
  const lastPublishedFullRef = useRef(fullMarkdown);
  const wasVisualModeRef = useRef(isVisualMode);

  const {
    loader,
    loaderEpoch,
    showNavigateLoader,
    completeNavigateLoader,
    finishLoader,
    showEdgeLoader,
  } = useEditWindowLoader({ scrollContainerRef });

  const isWindowMode = coreReady && shouldUseEditWindow(fullMarkdown.length);

  const publishFullMarkdown = useCallback(
    (nextFull: string) => {
      if (
        shouldRejectAssembledBodyShrink({
          previousFull: lastPublishedFullRef.current,
          nextFull,
        })
      ) {
        if (process.env.NODE_ENV === 'development') {
          console.warn('[edit-window] refused publish: assembled body shrank sharply', {
            previousLength: lastPublishedFullRef.current.length,
            nextLength: nextFull.length,
          });
        }
        return false;
      }
      lastPublishedFullRef.current = nextFull;
      onFullMarkdownChange(nextFull);
      return true;
    },
    [onFullMarkdownChange],
  );

  const applySyncResult = useCallback(
    (result: ReturnType<typeof syncWindowFromFull>, nextMarkdown: string) => {
      windowRef.current = result.handle;
      mountedMarkdownRef.current = result.mountedMarkdown;
      if (!result.handle) {
        editorBaselineRef.current = nextMarkdown;
        lastPublishedFullRef.current = nextMarkdown;
        setMountedSlice(nextMarkdown);
        setMountedAbsoluteBase(0);
        return;
      }
      lastPublishedFullRef.current = nextMarkdown;
      setMountedSlice(result.mountedMarkdown);
      setMountedAbsoluteBase(result.handle.mountedAbsoluteRange.location);
      if (result.remounted) {
        setMountToken((value) => value + 1);
      }
    },
    [],
  );

  const syncFromFull = useCallback(
    (nextMarkdown: string, preferredOffset?: number) => {
      const result = syncWindowFromFull({
        nextMarkdown,
        currentHandle: windowRef.current,
        preferredOffset,
      });
      applySyncResult(result, nextMarkdown);
    },
    [applySyncResult],
  );

  useEffect(() => {
    if (!coreReady) return;
    if (!isWindowMode) {
      windowRef.current = null;
      mountedMarkdownRef.current = fullMarkdown;
      editorBaselineRef.current = fullMarkdown;
      lastPublishedFullRef.current = fullMarkdown;
      return;
    }
    if (windowRef.current?.fullContent === fullMarkdown) {
      lastPublishedFullRef.current = fullMarkdown;
      // replaceFullContent / external full updates can change the mounted slice
      // without changing fullContent identity checks above — keep React in sync.
      const mounted = windowRef.current.mountedMarkdown;
      const absoluteBase = windowRef.current.mountedAbsoluteRange.location;
      if (mounted !== mountedMarkdownRef.current) {
        mountedMarkdownRef.current = mounted;
        editorBaselineRef.current = mounted;
        setMountedSlice(mounted);
      }
      setMountedAbsoluteBase((prev) => (prev === absoluteBase ? prev : absoluteBase));
      return;
    }
    // Without a WASM window, splice/publish no-op silently — edits never reach
    // the assembled body. Still create it when focused on first entry.
    // Read-only peers must accept remote full-body updates even if TipTap
    // retained focus after setEditable(false).
    // A note renumber (createNote / deleteNote) must reach the window whether or not
    // TipTap still has focus (the note panel / toolbar click moves it asynchronously):
    // the label patch keeps caret and scroll, and skipping would leave the window stale.
    const currentWindow = windowRef.current;
    if (
      currentWindow !== null &&
      editable &&
      editor?.view?.hasFocus() &&
      !isNoteLabelOnlyChange(currentWindow.fullContent, fullMarkdown)
    ) {
      return;
    }
    syncFromFull(fullMarkdown);
  }, [fullMarkdown, isWindowMode, syncFromFull, editor, coreReady, editable]);

  const remountEditor = useCallback(
    (mounted: string) => {
      const absoluteBase = windowRef.current?.mountedAbsoluteRange.location ?? 0;
      if (editor && isVisualMode) {
        const baseline = remountEditorContent({ editor, mounted });
        mountedMarkdownRef.current = mounted;
        editorBaselineRef.current = baseline;
        setMountedSlice(baseline);
        setMountedAbsoluteBase(absoluteBase);
        return;
      }
      // Source (or TipTap hidden): update mounted slice for SourceEditor only.
      mountedMarkdownRef.current = mounted;
      editorBaselineRef.current = mounted;
      setMountedSlice(mounted);
      setMountedAbsoluteBase(absoluteBase);
    },
    [editor, isVisualMode],
  );

  /**
   * A renumbered note body (createNote / deleteNote) only changes link labels.
   * Patch them in place: a full TipTap setContent resets caret and scroll.
   */
  const patchNoteLabelsInPlace = useCallback(
    (mounted: string): boolean => {
      if (!editor) return false;
      if (!isNoteLabelOnlyChange(editorBaselineRef.current, mounted)) return false;
      if (!applyNoteLinkLabels(editor, mounted)) return false;
      let baseline = mounted;
      try {
        baseline = wireFromEditor(editor);
      } catch {
        baseline = mounted;
      }
      mountedMarkdownRef.current = mounted;
      editorBaselineRef.current = baseline;
      setMountedSlice(baseline);
      return true;
    },
    [editor],
  );

  useEffect(() => {
    if (!editor || !isVisualMode || !isWindowMode) {
      wasVisualModeRef.current = isVisualMode;
      return;
    }
    const mounted = windowRef.current?.mountedMarkdown;
    if (!mounted) {
      wasVisualModeRef.current = isVisualMode;
      return;
    }
    const enteredVisual = !wasVisualModeRef.current;
    wasVisualModeRef.current = isVisualMode;
    // After source edits TipTap is stale even when baseline refs match the window.
    if (
      !enteredVisual &&
      mounted === mountedMarkdownRef.current &&
      mounted === editorBaselineRef.current
    ) {
      return;
    }
    // TipTap setContent may flushSync; never call it synchronously from this
    // effect (source→visual / mountToken). Edge-scroll still remounts sync via
    // executeShift → remountEditor outside React's render path.
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (!enteredVisual && patchNoteLabelsInPlace(mounted)) return;
      remountEditor(mounted);
    });
    return () => {
      cancelled = true;
    };
  }, [editor, isVisualMode, isWindowMode, mountToken, patchNoteLabelsInPlace, remountEditor]);

  const trySpliceLocalMarkdown = useCallback(
    (localMarkdown: string) => {
      if (!windowRef.current && isWindowMode) {
        syncFromFull(fullMarkdown);
      }
      const win = windowRef.current;
      if (!win) return { kind: 'unchanged' as const };

      const result = spliceLocalMarkdown({
        win,
        localMarkdown,
        editorBaseline: editorBaselineRef.current,
      });
      if (result.kind === 'applied') {
        editorBaselineRef.current = result.localMarkdown;
        mountedMarkdownRef.current = win.mountedMarkdown;
        setMountedSlice(result.localMarkdown);
        setMountedAbsoluteBase(win.mountedAbsoluteRange.location);
      }
      return result;
    },
    [fullMarkdown, isWindowMode, syncFromFull],
  );

  const handleEditorMarkdownChange = useCallback(
    (localMarkdown: string) => {
      if (!isWindowMode) {
        lastEditAtRef.current = Date.now();
        void publishFullMarkdown(localMarkdown);
        return;
      }

      const previousFull = windowRef.current?.fullContent;
      const previousCenterIndex = windowRef.current?.centerIndex;
      const previousBaseline = editorBaselineRef.current;

      const result = trySpliceLocalMarkdown(localMarkdown);
      if (result.kind === 'unchanged') return;

      const win = windowRef.current;
      if (!win || previousFull === undefined || previousCenterIndex === undefined) return;

      lastEditAtRef.current = Date.now();
      if (result.kind !== 'applied') return;
      if (publishFullMarkdown(result.fullContent)) return;

      win.replaceFullContent(
        previousFull,
        centerSegmentOffsetFromContent(previousFull, previousCenterIndex),
      );
      editorBaselineRef.current = previousBaseline;
      mountedMarkdownRef.current = win.mountedMarkdown;
      setMountedSlice(previousBaseline);
      setMountedAbsoluteBase(win.mountedAbsoluteRange.location);
    },
    [isWindowMode, publishFullMarkdown, trySpliceLocalMarkdown],
  );

  const assembleLocalMarkdown = useCallback(
    (localMarkdown: string): string => {
      if (!isWindowMode) return localMarkdown;

      const result = trySpliceLocalMarkdown(localMarkdown);
      const win = windowRef.current;
      if (!win) return lastPublishedFullRef.current || fullMarkdown;

      if (result.kind === 'applied') {
        lastPublishedFullRef.current = result.fullContent;
        editorBaselineRef.current = result.localMarkdown;
        mountedMarkdownRef.current = result.localMarkdown;
        return result.fullContent;
      }
      return win.fullContent;
    },
    [isWindowMode, fullMarkdown, trySpliceLocalMarkdown],
  );

  const executeShift = useCallback(
    (delta: -1 | 1): boolean => {
      const win = windowRef.current;
      if (!win) return false;
      if (delta < 0 && !win.canShiftBackward) return false;
      if (delta > 0 && !win.canShiftForward) return false;
      if (!win.shift(delta)) return false;
      recordEditWindowShift();
      // Sync TipTap remount only — do not also bump mountToken (that queues a
      // second setContent via the visual effect and races outline/edge settle).
      remountEditor(win.mountedMarkdown);
      return true;
    },
    [remountEditor],
  );

  const shiftWindow = useCallback(
    (delta: -1 | 1): boolean => {
      const isFocused = editor?.view?.hasFocus() ?? false;
      const quiet = requireHexabatzCoreWasm().canShiftEditWindow(
        isFocused,
        lastEditAtRef.current > 0 ? Date.now() - lastEditAtRef.current : null,
      );
      if (!quiet) return false;
      if (!executeShift(delta)) return false;
      finishLoader(null);
      return true;
    },
    [editor, executeShift, finishLoader],
  );

  useEffect(() => {
    edgeScrollCallbacksRef.current = {
      executeShift,
      finishLoader,
      showEdgeLoader,
    };
  }, [executeShift, finishLoader, showEdgeLoader]);

  useEditWindowEdgeScroll({
    windowRef,
    lastEditAtRef,
    editor,
    isWindowMode,
    edgeScrollEnabled,
    mode: isVisualMode ? 'visual' : 'source',
    scrollContainerRef,
    callbacksRef: edgeScrollCallbacksRef,
  });

  const focusGlobalLine = useCallback(
    (globalLine: number): FocusGlobalLineResult => {
      if (!isWindowMode || !windowRef.current) {
        return { localLine: globalLine, navigated: false };
      }
      const win = windowRef.current;
      const before = win.mountedMarkdown;
      const mayRemount = win.localLine(globalLine) === undefined;
      win.focusGlobalLine(globalLine);
      const local = win.localLine(globalLine);
      const remounted = win.mountedMarkdown !== before;
      if (remounted) {
        recordEditWindowShift();
        // Apply the new slice once. Bumping mountToken would microtask a second
        // setContent when wire baseline ≠ mounted markdown — that late remount is
        // what snaps page-flow ~seconds after outline scroll already ran.
        remountEditor(win.mountedMarkdown);
      }
      return {
        localLine: local ?? null,
        navigated: mayRemount || remounted,
      };
    },
    [isWindowMode, remountEditor],
  );

  const focusAbsoluteOffset = useCallback(
    (absoluteOffset: number): FocusGlobalLineResult => {
      if (!isWindowMode || !windowRef.current) {
        return { localLine: null, navigated: false };
      }
      const win = windowRef.current;
      const before = win.mountedMarkdown;
      const mayRemount = win.localOffset(absoluteOffset) === undefined;
      win.focusAbsoluteOffset(absoluteOffset);
      const remounted = win.mountedMarkdown !== before;
      if (remounted) {
        recordEditWindowShift();
        remountEditor(win.mountedMarkdown);
      }
      return {
        localLine: null,
        navigated: mayRemount || remounted,
      };
    },
    [isWindowMode, remountEditor],
  );

  const editorMarkdown = isWindowMode ? mountedSlice : fullMarkdown;

  return {
    isWindowMode,
    editorMarkdown,
    mountedAbsoluteBase: isWindowMode ? mountedAbsoluteBase : 0,
    assembledMarkdown: fullMarkdown,
    handleEditorMarkdownChange,
    assembleLocalMarkdown,
    focusGlobalLine,
    focusAbsoluteOffset,
    shiftWindow,
    windowRef,
    loader,
    loaderEpoch,
    showNavigateLoader,
    completeNavigateLoader,
  };
}
