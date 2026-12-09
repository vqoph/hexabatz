import type { PaginationLine } from 'ts-shared';
import { CHAPTER_ENDNOTES_ATTR, PAGE_FLOW_ATTR } from './pageFlowMeasure';

type InlineSegment = {
  node: Text;
  /** Offset of the segment inside the concatenated text of the block. */
  textStart: number;
  /** Offset of the segment inside the block's document content. */
  docStart: number;
};

type BlockInline = {
  segments: InlineSegment[];
  textLength: number;
};

type LineRect = { top: number; bottom: number };

export function collectInline(el: HTMLElement): BlockInline {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode(node: Node): number {
      if (node.nodeType === Node.TEXT_NODE) return NodeFilter.FILTER_ACCEPT;
      const element = node as HTMLElement;
      if (element.hasAttribute(PAGE_FLOW_ATTR) || element.hasAttribute(CHAPTER_ENDNOTES_ATTR))
        return NodeFilter.FILTER_REJECT;
      if (element.tagName === 'BR') {
        // ProseMirror's trailing break has no document position of its own.
        return element.classList.contains('ProseMirror-trailingBreak')
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      }
      return NodeFilter.FILTER_SKIP;
    },
  });

  const segments: InlineSegment[] = [];
  let textLength = 0;
  let docLength = 0;

  let current = walker.nextNode();
  while (current) {
    if (current.nodeType === Node.TEXT_NODE) {
      const text = current as Text;
      if (text.length > 0) {
        segments.push({
          node: text,
          textStart: textLength,
          docStart: docLength,
        });
        textLength += text.length;
        docLength += text.length;
      }
    } else {
      // Hard break: one document position, no text.
      docLength += 1;
    }
    current = walker.nextNode();
  }

  return { segments, textLength };
}

export function segmentAtTextIndex(
  segments: readonly InlineSegment[],
  textIndex: number,
): InlineSegment | null {
  let lo = 0;
  let hi = segments.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const segment = segments[mid]!;
    if (textIndex < segment.textStart) hi = mid - 1;
    else if (textIndex >= segment.textStart + segment.node.length) lo = mid + 1;
    else return segment;
  }
  return null;
}

export function charRect(
  range: Range,
  segments: readonly InlineSegment[],
  textIndex: number,
): DOMRect | null {
  const segment = segmentAtTextIndex(segments, textIndex);
  if (!segment) return null;
  const offset = textIndex - segment.textStart;
  range.setStart(segment.node, offset);
  range.setEnd(segment.node, offset + 1);
  const rect = range.getBoundingClientRect();
  return rect.height > 0 ? rect : null;
}

/** First character rendered at or below `targetTop`, i.e. the start of that line. */
export function firstTextIndexAtOrBelow(
  range: Range,
  inline: BlockInline,
  targetTop: number,
): number | null {
  let lo = 0;
  let hi = inline.textLength - 1;
  let found: number | null = null;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const rect = charRect(range, inline.segments, mid);
    if (!rect) {
      lo = mid + 1;
      continue;
    }
    if (rect.top >= targetTop - 1) {
      found = mid;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return found;
}

/** Client rects of a block merged into one entry per rendered line. */
export function groupLineRects(rects: DOMRectList): LineRect[] {
  const lines: LineRect[] = [];
  for (const rect of Array.from(rects)) {
    if (rect.height <= 0) continue;
    const last = lines[lines.length - 1];
    if (last && rect.top < last.bottom - 1) {
      last.top = Math.min(last.top, rect.top);
      last.bottom = Math.max(last.bottom, rect.bottom);
      continue;
    }
    lines.push({ top: rect.top, bottom: rect.bottom });
  }
  return lines;
}

/** Used as a floor so glyph-hugging rects cannot under-claim a CSS line box. */
export function readLineHeightPx(el: HTMLElement): number {
  const style = getComputedStyle(el);
  const fontSize = Number.parseFloat(style.fontSize) || 16;
  const raw = style.lineHeight;
  if (raw === 'normal') return fontSize * 1.2;
  const asNumber = Number.parseFloat(raw);
  if (!Number.isFinite(asNumber) || asNumber <= 0) return fontSize * 1.2;
  // unitless multipliers resolve as font-size * factor in used value… except
  // getComputedStyle usually returns px. Treat values < 8 as a multiplier.
  return asNumber < 8 ? asNumber * fontSize : asNumber;
}

export function measureLines(
  el: HTMLElement,
  blockPos: number,
  blockTop: number,
  blockHeightPx: number,
): PaginationLine[] {
  const inline = collectInline(el);
  if (inline.textLength === 0) return [];

  const range = document.createRange();
  range.selectNodeContents(el);
  const lineRects = groupLineRects(range.getClientRects());
  if (lineRects.length === 0) return [];

  const lineHeightPx = readLineHeightPx(el);

  // First line uses the position *before* the textblock. A widget at content
  // start (blockPos + 1) sits after CSS `::before` (dialogue dash) and orphans it
  // on the previous sheet — see resolvePageFlowWidgetPos.
  const starts: Array<{ pos: number; topPx: number }> = [{ pos: blockPos, topPx: 0 }];

  for (let index = 1; index < lineRects.length; index += 1) {
    const lineRect = lineRects[index]!;
    const textIndex = firstTextIndexAtOrBelow(range, inline, lineRect.top);
    if (textIndex === null) continue;
    const segment = segmentAtTextIndex(inline.segments, textIndex);
    if (!segment) continue;
    const topPx = lineRect.top - blockTop;
    const last = starts[starts.length - 1]!;
    // Skip duplicate tops from fragmented client rects.
    if (topPx <= last.topPx + 0.5) continue;
    starts.push({
      pos: blockPos + 1 + segment.docStart + (textIndex - segment.textStart),
      topPx,
    });
  }

  // Recover lines that getClientRects missed (clipped measure roots, etc.).
  // Without this, the last start absorbs the rest of the block as one giant
  // line and splitAcrossPages cannot place further breaks → text spills into
  // the sheet gap.
  fillMissingLineStarts(starts, range, inline, blockPos, blockTop, blockHeightPx, lineHeightPx);

  // Contiguous CSS line boxes: next line top (or block bottom) is this line's
  // bottom so a page cannot take one painted line too many.
  return starts.map((start, index) => {
    const nextTop = starts[index + 1]?.topPx;
    const bottomPx =
      nextTop !== undefined ? nextTop : Math.max(blockHeightPx, start.topPx + lineHeightPx);
    return {
      pos: start.pos,
      topPx: start.topPx,
      bottomPx,
    };
  });
}

/**
 * Insert line starts every ~line-height where the rect pass left a tall gap.
 */
export function fillMissingLineStarts(
  starts: Array<{ pos: number; topPx: number }>,
  range: Range,
  inline: BlockInline,
  blockPos: number,
  blockTop: number,
  blockHeightPx: number,
  lineHeightPx: number,
): void {
  if (!(lineHeightPx > 0) || !(blockHeightPx > 0)) return;
  const maxStep = lineHeightPx * 1.35;
  let index = 0;
  while (index < starts.length) {
    const current = starts[index]!;
    const nextTop = starts[index + 1]?.topPx ?? blockHeightPx;
    const gap = nextTop - current.topPx;
    if (gap <= maxStep) {
      index += 1;
      continue;
    }
    const targetTop = blockTop + current.topPx + lineHeightPx;
    const textIndex = firstTextIndexAtOrBelow(range, inline, targetTop);
    if (textIndex === null) {
      index += 1;
      continue;
    }
    const segment = segmentAtTextIndex(inline.segments, textIndex);
    if (!segment) {
      index += 1;
      continue;
    }
    const rect = charRect(range, inline.segments, textIndex);
    const topPx = rect
      ? Math.max(current.topPx + lineHeightPx * 0.5, rect.top - blockTop)
      : current.topPx + lineHeightPx;
    if (topPx <= current.topPx + 0.5 || topPx >= nextTop - 0.5) {
      index += 1;
      continue;
    }
    starts.splice(index + 1, 0, {
      pos: blockPos + 1 + segment.docStart + (textIndex - segment.textStart),
      topPx,
    });
    index += 1;
  }
}
