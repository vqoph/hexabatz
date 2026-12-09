import type { Editor } from '@tiptap/react';
import type { EditorView } from '@tiptap/pm/view';
import type { WasmDocumentEditWindowHandle } from 'ts-shared';
import { facingScrollTopForSourceY } from '@/lib/document-layout/page-spread-layout';

/**
 * A document position together with where it sat in the scrollport, so pages ↔
 * scroll can reflow then put the same text back on screen.
 */
export type ViewportAnchor = {
  pos: number;
  /** Distance from the scroll root's visible top to the anchor's coords. */
  offsetFromTop: number;
};

export function alignedScrollTop(
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number,
  currentOffsetFromTop: number,
  targetOffsetFromTop: number,
): number {
  const maxScroll = Math.max(0, scrollHeight - clientHeight);
  const next = scrollTop + (currentOffsetFromTop - targetOffsetFromTop);
  if (next < 0) return 0;
  if (next > maxScroll) return maxScroll;
  return next;
}

function coordsForPos(view: EditorView, pos: number): { top: number } | null {
  const size = view.state.doc.content.size;
  const clamped = Math.max(0, Math.min(pos, size));
  try {
    return view.coordsAtPos(clamped);
  } catch {
    return null;
  }
}

function anchorFromPos(view: EditorView, rootRect: DOMRect, pos: number): ViewportAnchor | null {
  const coords = coordsForPos(view, pos);
  if (!coords) return null;
  return { pos, offsetFromTop: coords.top - rootRect.top };
}

/**
 * Prefer the caret when it is on screen (editing); otherwise the first text
 * near the top of the scrollport (reading).
 */
export function captureViewportAnchor(
  view: EditorView,
  scrollRoot: HTMLElement,
): ViewportAnchor | null {
  const rootRect = scrollRoot.getBoundingClientRect();
  if (rootRect.height <= 0) return null;

  const selectionPos = view.state.selection.head;
  const selectionAnchor = anchorFromPos(view, rootRect, selectionPos);
  if (
    selectionAnchor &&
    selectionAnchor.offsetFromTop >= 0 &&
    selectionAnchor.offsetFromTop <= rootRect.height
  ) {
    return selectionAnchor;
  }

  const probeY = rootRect.top + Math.min(64, Math.max(8, rootRect.height * 0.18));
  const inset = Math.min(48, Math.max(12, rootRect.width * 0.08));
  const probeX = rootRect.left + Math.min(Math.max(inset, rootRect.width / 2), rootRect.width - 8);
  const hit = view.posAtCoords({ left: probeX, top: probeY });
  if (hit) {
    const fromHit = anchorFromPos(view, rootRect, hit.pos);
    if (fromHit) return fromHit;
  }

  return selectionAnchor;
}

/**
 * Keep the canvas scrollport still across a decoration-only dispatch.
 * Replacing widgets can briefly collapse height and clamp scrollTop to 0.
 */
export function withPreservedCanvasScroll(view: EditorView, run: () => void): void {
  const canvas = view.dom.closest('.document-page-canvas');
  const scrollTop =
    canvas !== null && typeof (canvas as HTMLElement).scrollTop === 'number'
      ? (canvas as HTMLElement).scrollTop
      : null;
  run();
  if (canvas !== null && scrollTop !== null) {
    (canvas as HTMLElement).scrollTop = scrollTop;
  }
}

export function restoreViewportAnchor(
  view: EditorView,
  scrollRoot: HTMLElement,
  anchor: ViewportAnchor,
): void {
  scrollPosToViewportOffset(view, scrollRoot, anchor.pos, anchor.offsetFromTop, 'instant');
}

function isFacingPagesCanvas(scrollRoot: HTMLElement): boolean {
  return (
    scrollRoot.classList.contains('document-page-canvas') &&
    scrollRoot.getAttribute('data-view-mode') === 'pages' &&
    scrollRoot.getAttribute('data-pages-layout') === 'facing'
  );
}

function readCanvasPxVar(canvas: HTMLElement, name: string): number {
  const raw = getComputedStyle(canvas).getPropertyValue(name);
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) ? value : NaN;
}

/**
 * Facing preview paints clipped mirrors on a spread stack. TipTap coords live in
 * the hidden single-column source — remap before scrolling the canvas.
 */
function facingScrollTopForPos(
  view: EditorView,
  scrollRoot: HTMLElement,
  pos: number,
  offsetFromTop: number,
): number | null {
  const coords = coordsForPos(view, pos);
  if (!coords) return null;

  const pageHeight = readCanvasPxVar(scrollRoot, '--page-height');
  const gap = readCanvasPxVar(scrollRoot, '--page-gap');
  const pageWidth = readCanvasPxVar(scrollRoot, '--page-width');
  if (!(pageHeight > 0) || !(pageWidth > 0) || !Number.isFinite(gap)) return null;

  const pagePitchPx = pageHeight + gap;
  const pageCount = Number.parseInt(scrollRoot.getAttribute('data-page-count') ?? '1', 10);
  if (!(pageCount > 0)) return null;

  const rootRect = scrollRoot.getBoundingClientRect();
  const sourceContentY = coords.top - rootRect.top + scrollRoot.scrollTop;
  const next = facingScrollTopForSourceY({
    sourceContentY,
    pagePitchPx,
    pageCount,
    pageWidth,
    pageHeight,
    gap,
    offsetFromTop,
  });
  const maxScroll = Math.max(0, scrollRoot.scrollHeight - scrollRoot.clientHeight);
  return Math.min(maxScroll, next);
}

/** Scroll so `pos` sits `offsetFromTop` px below the scrollport top. */
export function scrollPosToViewportOffset(
  view: EditorView,
  scrollRoot: HTMLElement,
  pos: number,
  offsetFromTop: number,
  behavior: ScrollBehavior = 'instant',
): void {
  const coords = coordsForPos(view, pos);
  if (!coords) return;

  let next: number;
  if (isFacingPagesCanvas(scrollRoot)) {
    const facingNext = facingScrollTopForPos(view, scrollRoot, pos, offsetFromTop);
    if (facingNext === null) return;
    next = facingNext;
  } else {
    const rootRect = scrollRoot.getBoundingClientRect();
    next = alignedScrollTop(
      scrollRoot.scrollTop,
      scrollRoot.scrollHeight,
      scrollRoot.clientHeight,
      coords.top - rootRect.top,
      offsetFromTop,
    );
  }

  if (Math.abs(next - scrollRoot.scrollTop) < 1) return;
  if (behavior === 'smooth') {
    scrollRoot.scrollTo({ top: next, behavior: 'smooth' });
  } else {
    scrollRoot.scrollTop = next;
  }
}

/** Absolute UTF-16 offset + scrollport offset preserved across edit-window shifts. */
export type EdgeShiftScrollAnchor = {
  absoluteOffset: number;
  offsetFromTop: number;
};

function estimateLocalUtf16Offset(
  editor: Editor,
  mountedUtf16Length: number,
  anchor: ViewportAnchor,
): number {
  const docSize = Math.max(1, editor.state.doc.content.size);
  const ratio = Math.min(1, Math.max(0, anchor.pos / docSize));
  return Math.round(ratio * mountedUtf16Length);
}

function posForLocalUtf16Estimate(
  editor: Editor,
  mountedUtf16Length: number,
  localUtf16: number,
): number {
  const docSize = Math.max(1, editor.state.doc.content.size);
  const ratio =
    mountedUtf16Length > 0 ? Math.min(1, Math.max(0, localUtf16 / mountedUtf16Length)) : 0;
  return Math.round(ratio * docSize);
}

export function captureEdgeShiftScrollAnchor(
  editor: Editor,
  scrollRoot: HTMLElement,
  win: WasmDocumentEditWindowHandle,
  mountedUtf16Length: number,
): EdgeShiftScrollAnchor | null {
  const anchor = captureViewportAnchor(editor.view, scrollRoot);
  if (!anchor) return null;
  const localUtf16 = estimateLocalUtf16Offset(editor, mountedUtf16Length, anchor);
  return {
    absoluteOffset: win.absoluteOffset(localUtf16),
    offsetFromTop: anchor.offsetFromTop,
  };
}

export function restoreEdgeShiftScrollAnchor(
  editor: Editor,
  scrollRoot: HTMLElement,
  win: WasmDocumentEditWindowHandle,
  captured: EdgeShiftScrollAnchor,
  edge: 'previous' | 'next',
): void {
  let local = win.localOffset(captured.absoluteOffset);
  if (local === undefined) {
    const len = win.mountedAbsoluteRange.length;
    local = edge === 'next' ? Math.floor(len / 3) : Math.floor((len * 2) / 3);
  }
  const targetPos = posForLocalUtf16Estimate(editor, win.mountedAbsoluteRange.length, local);
  restoreViewportAnchor(editor.view, scrollRoot, {
    pos: targetPos,
    offsetFromTop: captured.offsetFromTop,
  });
}
