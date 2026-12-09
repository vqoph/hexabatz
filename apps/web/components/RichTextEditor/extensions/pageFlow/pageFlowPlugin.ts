import type { Editor } from '@tiptap/core';
import { Plugin, type EditorState, type Transaction } from '@tiptap/pm/state';
import { DecorationSet, type EditorView } from '@tiptap/pm/view';
import {
  requireHexabatzCoreWasm,
  type MeasureMarkdownPageBoxesWasmResult,
  type TypographyLocale,
} from 'ts-shared';
import { loadFontAdvanceMetrics } from '@/lib/document-layout/font-advance-metrics';
import { measureDomEndnotesForPagination, measureDomPageFlow } from './pageFlowMeasure';
import { hasChapterEndnotes } from '@/lib/document-layout/chapter-endnotes-fold';
import { layoutScrollPageDividers } from './pageFlowDivider';
import {
  folioBaseBeforeMountedWindow,
  isEditWindowMountedSlice,
  paginateAssembledWithMountedDecorations,
} from './pageFlowMapPositions';
import {
  isStructuralDocRemount,
  pageFlowDebouncedAction,
  pageFlowRequestKindFromEvent,
  shouldHonorPageFlowRequest,
  shouldSkipIdlePaginateWhileFocused,
} from './pageFlowTypingPolicy';
import { recordPageFlowRecompute } from '../../helpers/editorPerfCounters';
import { withPreservedCanvasScroll } from '../../reader/viewportAnchor';
import {
  DOCUMENT_PAGE_FLOW_EVENT,
  DOCUMENT_PAGE_FLOW_REQUEST_EVENT,
  EMPTY_STATE,
  DEFAULT_STORAGE,
  pageFlowPluginKey,
  readContext,
  runBeforePageFlowNotify,
  type PageFlowContext,
  type PageFlowPluginState,
  type PageFlowStorage,
} from './pageFlowContext';
import { breaksEqual, buildDecorations } from './pageFlowDecorations';

/** Doc edits are batched: a keystroke should not re-measure the whole document. */
const DOC_CHANGE_DEBOUNCE_MS = 160;

/**
 * Frames to wait after a mode/geometry change so CSS vars have settled before
 * reading sheet pitch for spacers (avoids one-frame stale transitions).
 */
const LAYOUT_SETTLE_FRAMES = 2;

function notifyPageFlow(
  view: EditorView,
  canvas: HTMLElement,
  pageCount: number,
  apiPageCount: number | null,
): void {
  // Endnote sheet spacers must land before facing mirrors clone the source.
  runBeforePageFlowNotify(view);
  const next = String(Math.max(1, pageCount));
  canvas.setAttribute('data-page-count', next);
  if (apiPageCount !== null) {
    canvas.setAttribute('data-api-page-count', String(apiPageCount));
  } else {
    canvas.removeAttribute('data-api-page-count');
  }
  canvas.dispatchEvent(
    new CustomEvent(DOCUMENT_PAGE_FLOW_EVENT, {
      bubbles: true,
      detail: {
        pageCount: Number(next),
        apiPageCount: apiPageCount ?? undefined,
      },
    }),
  );
}

function applyPageFlowState(view: EditorView, next: PageFlowPluginState): void {
  const tr = view.state.tr.setMeta(pageFlowPluginKey, next);
  tr.setMeta('addToHistory', false);
  withPreservedCanvasScroll(view, () => {
    view.dispatch(tr);
  });
}

function readWireMarkdown(
  editor: { getMarkdown: () => string } | undefined,
  _locale: TypographyLocale,
): string {
  if (!editor || typeof editor.getMarkdown !== 'function') return '';
  try {
    return requireHexabatzCoreWasm().stripTypographyToWire(editor.getMarkdown());
  } catch {
    return '';
  }
}

function readMeasureMarkdown(
  extension: { getMarkdown: () => string } | undefined,
  locale: TypographyLocale,
  storage: PageFlowStorage,
): string {
  const provider = storage.assembledMarkdownProvider;
  if (provider) {
    try {
      return requireHexabatzCoreWasm().stripTypographyToWire(provider());
    } catch {
      return '';
    }
  }
  return readWireMarkdown(extension, locale);
}

export type PageFlowPluginHost = {
  getEditor: () => Editor | null | undefined;
};

/**
 * Page breaks come from hexabatz-core destination measure (markdown +
 * pageLayout + typography), not from the live editor column width.
 *
 * Chapter endnotes (TipTap decoration widgets) are folded in via DOM peel
 * ({@link measureDomEndnotesForPagination}) when present. Edit-window mode
 * may still under-count off-screen chapter endnotes for total pageCount.
 */
export function createPageFlowPlugins(host: PageFlowPluginHost): Plugin[] {
  let frame = 0;
  let debounce: ReturnType<typeof setTimeout> | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let attrObserver: MutationObserver | null = null;
  let destroyed = false;
  /** Bumps on every schedule so stale rAF / timeout callbacks no-op. */
  let scheduleGeneration = 0;
  /** Last geometry we cleared decorations for (mode / format settle). */
  let clearedEpoch = '';
  /**
   * Full-document measure cache. Edit-window remounts must not replace this
   * with a mounted-slice measure (~40 pages at epilogue on a 500p fixture).
   */
  let cachedAssembledMarkdown = '';
  let cachedAssembledMeasure: MeasureMarkdownPageBoxesWasmResult | null = null;
  let cachedAssembledPageCount = 1;

  const getStorage = (): PageFlowStorage =>
    (host.getEditor()?.storage.pageFlow as PageFlowStorage) ?? {
      ...DEFAULT_STORAGE,
    };

  const commitFlow = (
    view: EditorView,
    context: PageFlowContext,
    next: PageFlowPluginState,
  ): void => {
    applyPageFlowState(view, next);
    notifyPageFlow(view, context.canvas, next.pageCount, context.apiPageCount);
    if (context.viewMode !== 'pages') {
      layoutScrollPageDividers(view.dom);
    }
  };

  const recompute = (view: EditorView): void => {
    if (destroyed || view.isDestroyed) return;
    recordPageFlowRecompute();
    const current = pageFlowPluginKey.getState(view.state) ?? EMPTY_STATE;
    const storage = getStorage();
    const context = readContext(view, storage);

    if (!context) {
      if (current.breaks.length > 0 || current.layoutEpoch !== '') {
        applyPageFlowState(view, EMPTY_STATE);
      }
      return;
    }

    const modeChanged = current.viewMode !== '' && current.viewMode !== context.viewMode;

    // Scroll ↔ pages share measured breaks; swap widget chrome immediately
    // so Pages never keeps scroll dividers (or vice versa) while geometry
    // settles. Always remasure after a mode change — padding/scale lag one
    // frame and empty prior breaks must not stick as a single overflowing page.
    if (modeChanged) {
      if (current.breaks.length > 0) {
        commitFlow(view, context, {
          ...current,
          decorations: buildDecorations(view.state.doc, current.breaks, context, current.folioBase),
          viewMode: context.viewMode,
        });
      } else if (current.viewMode !== context.viewMode) {
        applyPageFlowState(view, {
          ...current,
          viewMode: context.viewMode,
        });
      }
      schedule(view, 0, LAYOUT_SETTLE_FRAMES);
      return;
    }

    // Geometry/scale change: keep current decorations until the settled
    // measure lands, so content does not jump to the top of page 1.
    if (
      current.layoutEpoch !== '' &&
      current.layoutEpoch !== context.layoutEpoch &&
      clearedEpoch !== context.layoutEpoch
    ) {
      clearedEpoch = context.layoutEpoch;
      schedule(view, 0, LAYOUT_SETTLE_FRAMES);
      return;
    }

    const mountedMarkdown = readWireMarkdown(host.getEditor() ?? undefined, context.locale);
    const assembledMarkdown = readMeasureMarkdown(
      host.getEditor() ?? undefined,
      context.locale,
      storage,
    );
    // Length signal, plus cache: if we already measured a longer assembled
    // body, a sudden shrink to the TipTap wire length is an edit-window shift
    // (provider missing / returning the chunk) — keep full pageCount.
    const windowed =
      isEditWindowMountedSlice(assembledMarkdown, mountedMarkdown) ||
      (cachedAssembledMeasure !== null &&
        cachedAssembledMarkdown.length > mountedMarkdown.length &&
        mountedMarkdown.length > 0 &&
        mountedMarkdown.length < cachedAssembledMarkdown.length * 0.85);

    let assembledMeasure: MeasureMarkdownPageBoxesWasmResult;
    const assembledSource = isEditWindowMountedSlice(assembledMarkdown, mountedMarkdown)
      ? assembledMarkdown
      : windowed && cachedAssembledMarkdown
        ? cachedAssembledMarkdown
        : assembledMarkdown.length > 0
          ? assembledMarkdown
          : mountedMarkdown;

    const measureMarkdown = (markdown: string) =>
      requireHexabatzCoreWasm().measureMarkdownPageBoxes(
        markdown,
        context.pageLayout,
        loadFontAdvanceMetrics(context.typographyId),
      );

    if (windowed && cachedAssembledMeasure && cachedAssembledMarkdown === assembledSource) {
      assembledMeasure = cachedAssembledMeasure;
    } else if (isEditWindowMountedSlice(assembledSource, mountedMarkdown) || !windowed) {
      assembledMeasure = measureMarkdown(assembledSource);
      if (assembledSource.length >= cachedAssembledMarkdown.length || !windowed) {
        cachedAssembledMarkdown = assembledSource;
        cachedAssembledMeasure = assembledMeasure;
        cachedAssembledPageCount = Math.max(
          1,
          requireHexabatzCoreWasm().paginateDocument({
            boxes: assembledMeasure.boxes,
            contentHeightPx: assembledMeasure.contentHeightPx,
            linesFor: assembledMeasure.linesFor,
          }).pageCount,
        );
      }
    } else if (cachedAssembledMeasure) {
      assembledMeasure = cachedAssembledMeasure;
    } else {
      assembledMeasure = measureMarkdown(mountedMarkdown);
    }

    const mountedMeasure = windowed ? measureMarkdown(mountedMarkdown) : assembledMeasure;

    let domMeasure: ReturnType<typeof measureDomEndnotesForPagination> = null;
    let domPaginationMeasure: ReturnType<typeof measureDomPageFlow> = null;
    if (context.viewMode === 'pages') {
      domPaginationMeasure = measureDomPageFlow(view);
      if (domPaginationMeasure === null) {
        schedule(view, 0, 1);
        return;
      }
    } else if (hasChapterEndnotes(view)) {
      domMeasure = measureDomEndnotesForPagination(view);
      if (domMeasure === null) {
        schedule(view, 0, 1);
        return;
      }
    }

    const result = paginateAssembledWithMountedDecorations({
      assembled: assembledMeasure,
      mountedDoc: view.state.doc,
      mountedMeasure,
      domMeasure,
      domPaginationMeasure,
      windowed,
    });

    const pageCount = windowed
      ? Math.max(result.pageCount, cachedAssembledPageCount, result.mountedPageCount)
      : result.pageCount;
    if (!windowed) {
      cachedAssembledMarkdown = assembledSource;
      cachedAssembledMeasure = assembledMeasure;
      cachedAssembledPageCount = pageCount;
    } else if (Math.max(result.pageCount, result.mountedPageCount) >= cachedAssembledPageCount) {
      cachedAssembledPageCount = Math.max(result.pageCount, result.mountedPageCount);
    }

    const folioBase = windowed
      ? folioBaseBeforeMountedWindow(assembledMeasure, assembledSource, mountedMarkdown)
      : 0;

    if (destroyed || view.isDestroyed) return;

    if (
      current.layoutEpoch === context.layoutEpoch &&
      current.viewMode === context.viewMode &&
      current.folioBase === folioBase &&
      breaksEqual(result.breaks, current.breaks) &&
      current.pageCount === pageCount
    ) {
      notifyPageFlow(view, context.canvas, pageCount, context.apiPageCount);
      return;
    }

    commitFlow(view, context, {
      decorations: buildDecorations(view.state.doc, result.breaks, context, folioBase),
      pageCount,
      breaks: result.breaks,
      folioBase,
      layoutEpoch: context.layoutEpoch,
      viewMode: context.viewMode,
    });
  };

  const schedule = (view: EditorView, delayMs = 0, settleFrames = 1): void => {
    if (destroyed || view.isDestroyed) return;
    if (debounce) clearTimeout(debounce);
    const generation = ++scheduleGeneration;
    const frames = Math.max(1, settleFrames);

    const runAfterDelay = (): void => {
      if (destroyed || view.isDestroyed || generation !== scheduleGeneration) {
        return;
      }
      if (frame) cancelAnimationFrame(frame);

      let remaining = frames;
      const tick = (): void => {
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (destroyed || view.isDestroyed || generation !== scheduleGeneration) {
            return;
          }
          remaining -= 1;
          if (remaining > 0) {
            tick();
            return;
          }
          try {
            recompute(view);
          } catch (error) {
            console.error('PageFlow recompute failed', error);
          }
        });
      };
      tick();
    };

    if (delayMs <= 0) {
      runAfterDelay();
      return;
    }
    debounce = setTimeout(() => {
      debounce = null;
      runAfterDelay();
    }, delayMs);
  };

  return [
    new Plugin<PageFlowPluginState>({
      key: pageFlowPluginKey,
      state: {
        init(): PageFlowPluginState {
          return EMPTY_STATE;
        },
        apply(
          tr: Transaction,
          value: PageFlowPluginState,
          _old: EditorState,
          next: EditorState,
        ): PageFlowPluginState {
          const meta = tr.getMeta(pageFlowPluginKey) as PageFlowPluginState | undefined;
          if (meta) return meta;
          if (!tr.docChanged) return value;
          return {
            ...value,
            decorations: value.decorations.map(tr.mapping, next.doc),
            breaks: value.breaks
              .map((item) => ({
                ...item,
                pos: tr.mapping.map(item.pos),
              }))
              .filter((item) => item.pos > 0 && item.pos < next.doc.content.size),
          };
        },
      },
      props: {
        decorations(state) {
          return pageFlowPluginKey.getState(state)?.decorations ?? DecorationSet.empty;
        },
      },
      view(editorView) {
        destroyed = false;
        let mountFrame = 0;
        let fontsToken = 0;
        let observedCanvas: HTMLElement | null = null;
        let isFocused = editorView.hasFocus();

        const onFocusIn = (): void => {
          isFocused = true;
        };
        const onFocusOut = (): void => {
          isFocused = false;
          schedule(editorView, 0, LAYOUT_SETTLE_FRAMES);
        };
        editorView.dom.addEventListener('focusin', onFocusIn);
        editorView.dom.addEventListener('focusout', onFocusOut);

        const requestRemeasure = (): void => {
          if (destroyed || editorView.isDestroyed) return;
          schedule(editorView, 0, LAYOUT_SETTLE_FRAMES);
        };

        const bindObservers = (): void => {
          if (destroyed || editorView.isDestroyed) return;
          resizeObserver?.disconnect();
          attrObserver?.disconnect();
          resizeObserver = null;
          attrObserver = null;

          const canvas = editorView.dom.closest('.document-page-canvas');
          const shell = editorView.dom.closest('.document-tiptap-shell');
          observedCanvas = canvas instanceof HTMLElement ? canvas : null;

          if (typeof ResizeObserver !== 'undefined') {
            // Canvas / shell resize = format/scale change; settle 2 frames so
            // CSS var updates are not used mid-paint for spacer pitch.
            resizeObserver = new ResizeObserver(() => {
              layoutScrollPageDividers(editorView.dom);
              if (shouldSkipIdlePaginateWhileFocused(isFocused)) return;
              schedule(editorView, 0, LAYOUT_SETTLE_FRAMES);
            });
            if (canvas) resizeObserver.observe(canvas);
            resizeObserver.observe(editorView.dom);
          }

          if (typeof MutationObserver === 'undefined') return;
          attrObserver = new MutationObserver((mutations) => {
            const modeChanged = mutations.some(
              (mutation) => mutation.attributeName === 'data-view-mode',
            );
            const geometryChanged = mutations.some((mutation) => {
              const name = mutation.attributeName;
              return (
                name === 'data-page-layout' ||
                name === 'data-page-preset' ||
                name === 'data-typography' ||
                name === 'style'
              );
            });
            if (modeChanged && !geometryChanged) {
              try {
                recompute(editorView);
              } catch (error) {
                console.error('PageFlow recompute failed', error);
              }
              return;
            }
            if (shouldSkipIdlePaginateWhileFocused(isFocused)) return;
            schedule(editorView, 0, geometryChanged ? LAYOUT_SETTLE_FRAMES : 1);
          });
          const attributeFilter = [
            'data-view-mode',
            'data-page-layout',
            'data-page-preset',
            'data-typography',
            'style',
          ];
          if (canvas) {
            attrObserver.observe(canvas, {
              attributes: true,
              attributeFilter,
            });
          }
          if (shell) {
            attrObserver.observe(shell, {
              attributes: true,
              attributeFilter,
            });
          }
        };

        const onFlowRequest = (event: Event): void => {
          if (destroyed || editorView.isDestroyed) return;
          const canvas = editorView.dom.closest('.document-page-canvas');
          // TipTap may leave the editor in a detached shell while source
          // mode is active — ignore until we are back under a live canvas.
          if (!(canvas instanceof HTMLElement)) return;
          // Accept canvas-targeted requests (DocumentPageCanvas) and
          // document-level nudges from setPageFlowDestination.
          const target = event.target;
          if (
            target instanceof Node &&
            target !== canvas &&
            target !== document &&
            target !== document.documentElement &&
            target !== document.body
          ) {
            return;
          }
          bindObservers();
          if (!shouldHonorPageFlowRequest(isFocused, pageFlowRequestKindFromEvent(event))) {
            return;
          }
          requestRemeasure();
        };

        bindObservers();
        schedule(editorView, 0, LAYOUT_SETTLE_FRAMES);
        // The canvas mounts one frame after the editor content.
        mountFrame = requestAnimationFrame(() => {
          mountFrame = 0;
          bindObservers();
          schedule(editorView, 0, LAYOUT_SETTLE_FRAMES);
        });
        const fontsGeneration = ++fontsToken;
        void document.fonts?.ready.then(() => {
          if (destroyed || fontsGeneration !== fontsToken) return;
          schedule(editorView, 0, LAYOUT_SETTLE_FRAMES);
        });

        // TipTap does not destroy the EditorView when EditorContent unmounts
        // (source mode) — it reparents the DOM. Listen on document so a new
        // canvas can ask us to rebind after visual mode remounts.
        document.addEventListener(DOCUMENT_PAGE_FLOW_REQUEST_EVENT, onFlowRequest);

        return {
          update(updatedView, prevState) {
            const canvas = updatedView.dom.closest('.document-page-canvas');
            if (canvas instanceof HTMLElement && canvas !== observedCanvas) {
              bindObservers();
              requestRemeasure();
            }
            if (updatedView.state.doc !== prevState.doc) {
              layoutScrollPageDividers(updatedView.dom);
              const remount = isStructuralDocRemount(
                prevState.doc.content.size,
                updatedView.state.doc.content.size,
              );
              if (
                pageFlowDebouncedAction(isFocused, remount ? 'remount' : 'typing') === 'remapOnly'
              ) {
                return;
              }
              schedule(
                updatedView,
                remount ? 0 : DOC_CHANGE_DEBOUNCE_MS,
                remount ? LAYOUT_SETTLE_FRAMES : 1,
              );
            }
          },
          destroy() {
            destroyed = true;
            editorView.dom.removeEventListener('focusin', onFocusIn);
            editorView.dom.removeEventListener('focusout', onFocusOut);
            scheduleGeneration += 1;
            fontsToken += 1;
            document.removeEventListener(DOCUMENT_PAGE_FLOW_REQUEST_EVENT, onFlowRequest);
            if (mountFrame) cancelAnimationFrame(mountFrame);
            if (frame) cancelAnimationFrame(frame);
            if (debounce) clearTimeout(debounce);
            resizeObserver?.disconnect();
            attrObserver?.disconnect();
            resizeObserver = null;
            attrObserver = null;
            observedCanvas = null;
          },
        };
      },
    }),
  ];
}
