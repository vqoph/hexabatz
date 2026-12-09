import type { EditorView } from '@tiptap/pm/view';
import { expandChapterEndnotesForNote } from '@/lib/document-layout/chapter-endnotes-fold';
import { facingScrollTopForSourceY } from '@/lib/document-layout/page-spread-layout';
import {
  syncFacingPageMirrors,
  initialFacingVisibleIndices,
} from '@/lib/document-layout/facing-page-mirrors';

function readCanvasPxVar(canvas: HTMLElement, name: string): number {
  const raw = getComputedStyle(canvas).getPropertyValue(name);
  const value = Number.parseFloat(raw);
  return Number.isFinite(value) ? value : NaN;
}

function flashEndnoteElement(endnote: HTMLElement): void {
  endnote.classList.remove('document-chapter-endnote--flash');
  void endnote.offsetWidth;
  endnote.classList.add('document-chapter-endnote--flash');
}

function scrollFacingCanvasToEndnote(canvas: HTMLElement, endnote: HTMLElement): boolean {
  const pageHeight = readCanvasPxVar(canvas, '--page-height');
  const gap = readCanvasPxVar(canvas, '--page-gap');
  const pageWidth = readCanvasPxVar(canvas, '--page-width');
  if (!(pageHeight > 0) || !(pageWidth > 0) || !Number.isFinite(gap)) return false;

  const pagePitchPx = pageHeight + gap;
  const pageCount = Number.parseInt(canvas.getAttribute('data-page-count') ?? '1', 10);
  if (!(pageCount > 0)) return false;

  const rootRect = canvas.getBoundingClientRect();
  const noteRect = endnote.getBoundingClientRect();
  const sourceContentY = noteRect.top - rootRect.top + canvas.scrollTop;
  const next = facingScrollTopForSourceY({
    sourceContentY,
    pagePitchPx,
    pageCount,
    pageWidth,
    pageHeight,
    gap,
    offsetFromTop: Math.max(0, rootRect.height / 2 - noteRect.height / 2),
  });
  const maxScroll = Math.max(0, canvas.scrollHeight - canvas.clientHeight);
  canvas.scrollTo({ top: Math.min(maxScroll, next), behavior: 'smooth' });

  // Refresh mirrors so the visible clone shows the expanded/flashed row.
  const visible = initialFacingVisibleIndices(pageCount);
  const sheets = canvas.querySelectorAll(
    ':scope > .document-page-canvas__stack .document-page-sheet',
  );
  sheets.forEach((sheet, index) => {
    if (!(sheet instanceof HTMLElement) || index >= pageCount) return;
    const top = sheet.offsetTop;
    if (Math.abs(top - next) <= pagePitchPx * 1.5) visible.add(index);
  });
  syncFacingPageMirrors({
    canvas,
    pageCount,
    pagePitchPx,
    visibleIndices: visible,
    forceRefresh: true,
  });

  const noteId = endnote.getAttribute('data-chapter-endnote-id');
  if (noteId) {
    const mirrored = canvas.querySelector(
      `.document-page-sheet__mirror [data-chapter-endnote-id="${CSS.escape(noteId)}"]`,
    );
    if (mirrored instanceof HTMLElement) flashEndnoteElement(mirrored);
  }
  return true;
}

/** Scroll a chapter endnote row into view and flash highlight (citation → note). */
export function flashScrollToChapterEndnote(view: EditorView, noteId: string): boolean {
  if (!expandChapterEndnotesForNote(view, noteId)) return false;

  const endnote = view.dom.querySelector(`[data-chapter-endnote-id="${CSS.escape(noteId)}"]`);
  if (!(endnote instanceof HTMLElement)) return false;
  flashEndnoteElement(endnote);

  const canvas = view.dom.closest('.document-page-canvas');
  if (
    canvas instanceof HTMLElement &&
    canvas.getAttribute('data-view-mode') === 'pages' &&
    canvas.getAttribute('data-pages-layout') === 'facing'
  ) {
    return scrollFacingCanvasToEndnote(canvas, endnote);
  }

  endnote.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return true;
}
