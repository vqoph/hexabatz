import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import type { EditorView } from '@tiptap/pm/view';
import type { PaginationBox, PaginationLine } from 'ts-shared';
import { CHAPTER_ENDNOTES_ATTR, PAGE_FLOW_ATTR, type PageFlowMeasurement } from './pageFlowMeasure';
import { measureLines } from './pageFlowMeasureLines';

/** Paragraphs flow across pages; headings and atoms stay whole. */
function isSplittable(node: ProseMirrorNode): boolean {
  return node.isTextblock && node.type.name !== 'heading' && node.content.size > 0;
}

function isKeepWithNext(node: ProseMirrorNode): boolean {
  return node.type.name === 'heading';
}

function isOccupyFullPage(node: ProseMirrorNode): boolean {
  return node.type.name === 'chapterMarker';
}

/**
 * Soft-wrap line boxes inside an endnotes widget.
 *
 * Prefer real getClientRects (via measureLines) over geometric lineHeight
 * banding: 0.75em notes + paragraph margins drift, and mid-glyph page clips
 * duplicate the sliced line on the next sheet.
 */
export function measureEndnoteLines(
  el: HTMLElement,
  pos: number,
  heightPx: number,
): PaginationLine[] {
  const rootTop = el.getBoundingClientRect().top;
  const notes = Array.from(el.querySelectorAll<HTMLElement>('.document-chapter-endnote'));
  const targets = notes.length > 0 ? notes : [el];
  const lines: PaginationLine[] = [];

  for (const target of targets) {
    const rect = target.getBoundingClientRect();
    const local = measureLines(target, pos, rect.top, rect.height);
    if (local.length === 0) {
      const topPx = Math.max(0, rect.top - rootTop);
      lines.push({
        pos,
        topPx,
        bottomPx: Math.max(topPx + 1, rect.bottom - rootTop),
      });
      continue;
    }
    const offset = rect.top - rootTop;
    for (const line of local) {
      lines.push({
        pos,
        topPx: offset + line.topPx,
        bottomPx: offset + line.bottomPx,
      });
    }
  }

  if (lines.length === 0) {
    return [{ pos, topPx: 0, bottomPx: Math.max(heightPx, 1) }];
  }
  lines.sort((a, b) => a.topPx - b.topPx);
  return lines;
}
/**
 * Block boxes of the mirrored layout, aligned with the document's top-level
 * nodes. Chapter endnotes are top-level ProseMirror siblings and paginate as
 * their own splittable boxes (matched via data-endnotes-pos).
 */
export function measurePageBoxes(view: EditorView, prose: HTMLElement): PageFlowMeasurement | null {
  const doc = view.state.doc;
  const elements = Array.from(prose.children).filter(
    (el): el is HTMLElement => el instanceof HTMLElement && !el.hasAttribute(PAGE_FLOW_ATTR),
  );
  if (elements.length === 0 || doc.childCount === 0) return null;

  const proseStyle = getComputedStyle(prose);
  const contentTop =
    prose.getBoundingClientRect().top + (Number.parseFloat(proseStyle.paddingTop) || 0);

  const boxes: PaginationBox[] = [];
  const boxElements: HTMLElement[] = [];
  const tops: number[] = [];
  const positions: number[] = [];

  let previousBottom = contentTop;
  let pos = 0;
  let docIndex = 0;

  const pushBox = (el: HTMLElement, box: PaginationBox, top: number, bottom: number): void => {
    boxes.push(box);
    boxElements.push(el);
    tops.push(top);
    positions.push(box.pos);
    previousBottom = bottom;
  };

  const endnotesWidgetPos = (el: HTMLElement, fallback: number): number => {
    const raw = el.getAttribute('data-endnotes-pos');
    if (raw !== null && raw !== '') {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) return Math.max(0, parsed);
    }
    return fallback;
  };

  const pushEndnotes = (el: HTMLElement, widgetPos: number): void => {
    const rect = el.getBoundingClientRect();
    pushBox(
      el,
      {
        pos: widgetPos,
        heightPx: rect.height,
        spacingBeforePx: Math.max(0, rect.top - previousBottom),
        splittable: true,
        keepWithNext: false,
        kind: 'endnotes',
      },
      rect.top,
      rect.bottom,
    );
  };

  for (const el of elements) {
    if (el.hasAttribute(CHAPTER_ENDNOTES_ATTR)) {
      pushEndnotes(el, endnotesWidgetPos(el, Math.max(0, pos)));
      continue;
    }
    if (docIndex >= doc.childCount) break;
    const node = doc.child(docIndex);
    const rect = el.getBoundingClientRect();

    pushBox(
      el,
      {
        pos,
        heightPx: rect.height,
        spacingBeforePx: Math.max(0, rect.top - previousBottom),
        splittable: isSplittable(node),
        keepWithNext: isKeepWithNext(node),
        occupyFullPage: isOccupyFullPage(node),
      },
      rect.top,
      rect.bottom,
    );
    pos += node.nodeSize;
    docIndex += 1;
  }

  if (boxes.length === 0) return null;

  const lineCache = new Map<number, PaginationLine[]>();

  return {
    boxes,
    linesFor: (index: number): PaginationLine[] => {
      const cached = lineCache.get(index);
      if (cached) return cached;
      const el = boxElements[index];
      const box = boxes[index];
      const blockPos = positions[index];
      const blockTop = tops[index];
      if (!el || !box || blockPos === undefined || blockTop === undefined) {
        return [];
      }
      const lines =
        box.kind === 'endnotes'
          ? measureEndnoteLines(el, box.pos, box.heightPx)
          : measureLines(el, blockPos, blockTop, box.heightPx);
      lineCache.set(index, lines);
      return lines;
    },
  };
}
