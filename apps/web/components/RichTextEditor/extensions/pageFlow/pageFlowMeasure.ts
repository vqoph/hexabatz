import type { EditorView } from '@tiptap/pm/view';
import type { PaginationBox, PaginationLine } from 'ts-shared';
import { CHAPTER_ENDNOTES_ATTR } from '@/lib/document-layout/chapter-endnotes-attrs';
import { measurePageBoxes } from './pageFlowMeasureBoxes';

/** Marks DOM created by page-flow decorations so measurement ignores it. */
export const PAGE_FLOW_ATTR = 'data-page-flow';

export { CHAPTER_ENDNOTES_ATTR };

/** Class of the offscreen mirror that lays the document out at the final format. */
export const PAGE_MEASURE_PROSE_CLASS = 'document-page-measure__prose';

export type PageFlowMeasurement = {
  boxes: PaginationBox[];
  linesFor: (index: number) => PaginationLine[];
};

/**
 * Mirrors the editor DOM into `prose` with page-flow decorations stripped, so
 * measurement never sees the spacers it is about to produce.
 */
export function syncMeasureContent(view: EditorView, prose: HTMLElement): void {
  const clone = view.dom.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(`[${PAGE_FLOW_ATTR}]`).forEach((el) => el.remove());
  prose.replaceChildren(...Array.from(clone.childNodes));
}

/** Transparent page-break gap; stripped from the measure clone. */
export function createPageFlowSpacer(
  heightPx: number,
  options?: {
    marginTopPx?: number;
    widthPx?: number;
    clear?: 'left' | 'none';
    float?: 'left' | 'none';
    className?: string;
  },
): HTMLElement {
  const el = document.createElement('span');
  el.className = ['document-page-flow-spacer', options?.className].filter(Boolean).join(' ');
  el.setAttribute(PAGE_FLOW_ATTR, '');
  el.setAttribute('aria-hidden', 'true');
  el.contentEditable = 'false';
  el.style.display = 'inline-block';
  el.style.width = options?.widthPx !== undefined ? `${Math.max(0, options.widthPx)}px` : '100%';
  el.style.height = `${Math.max(0, heightPx)}px`;
  el.style.verticalAlign = 'top';
  if (options?.marginTopPx !== undefined && options.marginTopPx !== 0) {
    el.style.marginTop = `${options.marginTopPx}px`;
  }
  if (options?.clear && options.clear !== 'none') {
    el.style.clear = options.clear;
  }
  if (options?.float && options.float !== 'none') {
    el.style.cssFloat = options.float;
  }
  return el;
}

/** Offscreen destination-format mirror used by {@link measurePageBoxes}. */
export function readMeasureProse(view: EditorView): HTMLElement | null {
  const canvas = view.dom.closest('.document-page-canvas');
  if (!(canvas instanceof HTMLElement)) return null;
  const prose = canvas.querySelector(`.${PAGE_MEASURE_PROSE_CLASS}`);
  return prose instanceof HTMLElement ? prose : null;
}

function expandChapterEndnotesInMeasureProse(prose: HTMLElement): void {
  prose.querySelectorAll<HTMLElement>(`[${CHAPTER_ENDNOTES_ATTR}]`).forEach((root) => {
    root.setAttribute('data-collapsed', 'false');
    const toggle = root.querySelector('.document-chapter-endnotes__toggle');
    if (toggle instanceof HTMLElement) {
      toggle.setAttribute('aria-expanded', 'true');
    }
  });
}

/**
 * Full DOM peel from the measure mirror: body blocks, line rects, and chapter
 * endnotes. Used in pages mode so break positions match painted layout (hyphens,
 * justify, ProseMirror trailing breaks) instead of WASM greedy wrap.
 */
export function measureDomPageFlow(view: EditorView): PageFlowMeasurement | null {
  const prose = readMeasureProse(view);
  if (!prose) return null;

  syncMeasureContent(view, prose);
  expandChapterEndnotesInMeasureProse(prose);
  return measurePageBoxes(view, prose);
}

/**
 * Peel chapter endnotes from the measure mirror and return splittable boxes.
 * Returns null when the mirror is missing or endnote widgets are not painted yet.
 */
export function measureDomEndnotesForPagination(view: EditorView): PageFlowMeasurement | null {
  const prose = readMeasureProse(view);
  if (!prose) return null;

  syncMeasureContent(view, prose);
  expandChapterEndnotesInMeasureProse(prose);

  if (!prose.querySelector(`[${CHAPTER_ENDNOTES_ATTR}]`)) {
    return null;
  }

  return measurePageBoxes(view, prose);
}

export { measureEndnoteLines, measurePageBoxes } from './pageFlowMeasureBoxes';
