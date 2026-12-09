import type { PaginationBox, PaginationBreak, PaginationLine } from 'ts-shared';

/** Marks a peeled destination block for spacer injection after paginateDocument. */
export const PDF_BOX_POS_ATTR = 'data-pdf-box-pos';

/** Transparent page-break gap — mirrors pages-mode `document-page-flow-spacer`. */
export const PDF_PAGE_SPACER_CLASS = 'pdf-page-spacer';

/** Serializable peel result from Puppeteer `page.evaluate`. */
export type PdfDomMeasurement = {
  boxes: PaginationBox[];
  /** Parallel to `boxes`; empty when the block is not line-split. */
  lines: PaginationLine[][];
};

/**
 * Sheet start Y offsets after spacers are injected at every break.
 * Each page occupies a full content-height stripe; boundaries fall in spacer
 * whitespace (never mid-glyph).
 */
export function computeSpacedSheetStarts(pageCount: number, contentHeightPx: number): number[] {
  const starts: number[] = [];
  for (let index = 0; index < pageCount; index += 1) {
    starts.push(index * contentHeightPx);
  }
  return starts;
}

export type PdfLineBound = { top: number; bottom: number };

export type PdfSheetClipPlan = {
  starts: number[];
  clipHeights: number[];
};

/**
 * Per-sheet clip windows so no text line is bisected at a page bottom edge.
 * Sheet tops follow post-spacer {@link nominalStarts}; clip heights shrink only
 * at `start + contentHeight` so glyphs are not bisected (never chain starts).
 */
export function computeSheetClipPlan(args: {
  pageCount: number;
  contentHeightPx: number;
  lineBounds: readonly PdfLineBound[];
  /** Post-spacer DOM sheet tops; defaults to fixed `i * H` stride. */
  nominalStarts?: readonly number[];
}): PdfSheetClipPlan {
  const { pageCount, contentHeightPx, lineBounds, nominalStarts: nominalStartsInput } = args;
  if (pageCount < 1 || !(contentHeightPx > 0)) {
    return { starts: [], clipHeights: [] };
  }

  const nominalStarts =
    nominalStartsInput !== undefined && nominalStartsInput.length > 0
      ? nominalStartsInput
      : computeSpacedSheetStarts(pageCount, contentHeightPx);

  const starts: number[] = [];
  const clipHeights: number[] = [];

  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    // Sheet tops stay spacer-aligned; do not chain from shortened clips (that
    // leaves spacer whitespace visible as phantom lines on the next folio).
    const startY =
      nominalStarts[pageIndex] ??
      (pageIndex === 0 ? 0 : (nominalStarts[pageIndex - 1] ?? 0) + contentHeightPx);
    starts.push(startY);
    let clipHeight = contentHeightPx;
    const pageStart = starts[pageIndex]!;
    let boundary = pageStart + clipHeight;

    for (const line of lineBounds) {
      if (line.top < boundary - 0.5 && line.bottom > boundary + 0.5) {
        clipHeight = Math.min(clipHeight, Math.max(0, line.top - pageStart));
        boundary = pageStart + clipHeight;
      }
    }

    clipHeights.push(clipHeight);
  }

  return { starts, clipHeights };
}

/**
 * Page start Y offsets in continuous destination flow (no spacers).
 * Kept for tests / debugging of the raw paginator; paint uses spaced sheets.
 */
export function computeDestinationPageStarts(
  breaks: readonly PaginationBreak[],
  contentHeightPx: number,
): number[] {
  const starts = [0];
  let pageTop = 0;
  for (const pageBreak of breaks) {
    const nextTop = pageTop + contentHeightPx - pageBreak.trailingSpacePx;
    starts.push(Math.max(0, nextTop));
    pageTop = nextTop;
  }
  return starts;
}

/**
 * Absolute Y positions of every measured line top in continuous flow order.
 */
export function collectAbsoluteLineTopYs(measured: PdfDomMeasurement): number[] {
  const tops: number[] = [0];
  let cursor = 0;
  for (let index = 0; index < measured.boxes.length; index += 1) {
    const box = measured.boxes[index]!;
    const boxTop = cursor + box.spacingBeforePx;
    const boxLines = measured.lines[index] ?? [];
    if (boxLines.length === 0) {
      tops.push(boxTop);
    } else {
      for (const line of boxLines) {
        tops.push(boxTop + line.topPx);
      }
    }
    cursor = boxTop + box.heightPx;
  }
  return tops;
}

/**
 * Snap each page start onto a measured line top (largest top ≤ start).
 * Used by unit tests; paint path prefers spacers over clip snaps.
 */
export function snapDestinationPageStartsToLineTops(
  pageStarts: readonly number[],
  lineTops: readonly number[],
): number[] {
  if (lineTops.length === 0) return [...pageStarts];
  const sorted = [...lineTops].sort((a, b) => a - b);
  return pageStarts.map((start, index) => {
    if (index === 0 || start <= 0) return 0;
    let floor = sorted[0]!;
    for (const top of sorted) {
      if (top <= start + 0.01) floor = top;
      else break;
    }
    return Math.max(0, floor);
  });
}

/**
 * Visible type-area height per destination sheet (unspaced clip model).
 * Kept for unit tests of the previous clip math.
 */
export function computeDestinationClipHeights(
  pageStarts: readonly number[],
  pageCount: number,
  contentHeightPx: number,
): number[] {
  const heights: number[] = [];
  for (let index = 0; index < pageCount; index += 1) {
    const startY = pageStarts[index] ?? 0;
    if (index < pageCount - 1) {
      const nextStart = pageStarts[index + 1] ?? startY;
      const raw = Math.max(0, Math.min(contentHeightPx, nextStart - startY));
      heights.push(Math.max(0, Math.floor(raw + 1e-6)));
    } else {
      heights.push(contentHeightPx);
    }
  }
  return heights;
}

/**
 * Puppeteer in-page peel: boxes + lines for `#destination-flow`.
 * Mirrors pages-mode measure (hyphens / justify / endnotes), without ProseMirror.
 * Tags each box with {@link PDF_BOX_POS_ATTR} for spacer injection.
 */
export function peelDestinationFlowInPage(): PdfDomMeasurement {
  const root = document.getElementById('destination-flow');
  if (!root) {
    return { boxes: [], lines: [] };
  }

  const boxes: PaginationBox[] = [];
  const lines: PaginationLine[][] = [];
  let previousBottom = root.getBoundingClientRect().top;
  let pos = 0;

  const readLineHeightPx = (el: HTMLElement): number => {
    const style = getComputedStyle(el);
    const fontSize = Number.parseFloat(style.fontSize) || 16;
    const raw = style.lineHeight;
    if (raw === 'normal') return fontSize * 1.2;
    const asNumber = Number.parseFloat(raw);
    if (!Number.isFinite(asNumber) || asNumber <= 0) return fontSize * 1.2;
    return asNumber < 8 ? asNumber * fontSize : asNumber;
  };

  const groupLineRects = (rects: DOMRectList): Array<{ top: number; bottom: number }> => {
    const grouped: Array<{ top: number; bottom: number }> = [];
    for (const rect of Array.from(rects)) {
      if (rect.height <= 0) continue;
      const last = grouped[grouped.length - 1];
      if (last && rect.top < last.bottom - 1) {
        last.top = Math.min(last.top, rect.top);
        last.bottom = Math.max(last.bottom, rect.bottom);
        continue;
      }
      grouped.push({ top: rect.top, bottom: rect.bottom });
    }
    return grouped;
  };

  const fillMissingLineTops = (
    tops: number[],
    blockHeightPx: number,
    lineHeightPx: number,
  ): number[] => {
    if (!(lineHeightPx > 0) || !(blockHeightPx > 0) || tops.length === 0) return tops;
    const maxStep = lineHeightPx * 1.35;
    const filled = [...tops];
    let index = 0;
    while (index < filled.length) {
      const current = filled[index]!;
      const nextTop = filled[index + 1] ?? blockHeightPx;
      const gap = nextTop - current;
      if (gap <= maxStep) {
        index += 1;
        continue;
      }
      const inserted = current + lineHeightPx;
      if (inserted <= current + 0.5 || inserted >= nextTop - 0.5) {
        index += 1;
        continue;
      }
      filled.splice(index + 1, 0, inserted);
      index += 1;
    }
    return filled;
  };

  const measureSoftWrapLines = (
    el: HTMLElement,
    blockPos: number,
    blockTop: number,
    blockHeightPx: number,
    rootTop?: number,
  ): PaginationLine[] => {
    const text = el.textContent ?? '';
    if (text.trim().length === 0) return [];
    const range = document.createRange();
    range.selectNodeContents(el);
    const lineRects = groupLineRects(range.getClientRects());
    if (lineRects.length === 0) return [];
    const lineHeightPx = readLineHeightPx(el);
    const origin = rootTop ?? blockTop;
    const offsetInRoot = blockTop - origin;

    const localTops: number[] = [0];
    for (let index = 1; index < lineRects.length; index += 1) {
      const topPx = lineRects[index]!.top - blockTop;
      const last = localTops[localTops.length - 1]!;
      if (topPx <= last + 0.5) continue;
      localTops.push(topPx);
    }
    const filledLocal = fillMissingLineTops(localTops, blockHeightPx, lineHeightPx);

    return filledLocal.map((localTop, index) => {
      const nextLocal = filledLocal[index + 1];
      const topPx = offsetInRoot + localTop;
      const bottomPx =
        nextLocal !== undefined
          ? offsetInRoot + nextLocal
          : Math.max(offsetInRoot + blockHeightPx, topPx + lineHeightPx);
      return {
        pos: blockPos,
        topPx,
        bottomPx,
      };
    });
  };

  const measureBodyLines = (
    el: HTMLElement,
    blockPos: number,
    blockTop: number,
    blockHeightPx: number,
  ): PaginationLine[] => measureSoftWrapLines(el, blockPos, blockTop, blockHeightPx);

  const measureEndnoteLines = (
    el: HTMLElement,
    blockPos: number,
    heightPx: number,
  ): PaginationLine[] => {
    const rootTop = el.getBoundingClientRect().top;
    const notes = Array.from(
      el.querySelectorAll<HTMLElement>('.chapter-endnote, .document-chapter-endnote'),
    );
    const result: PaginationLine[] = [];
    const targets = notes.length > 0 ? notes : ([el] as HTMLElement[]);

    for (const target of targets) {
      const rect = target.getBoundingClientRect();
      const measured = measureSoftWrapLines(target, blockPos, rect.top, rect.height, rootTop);
      if (measured.length === 0) {
        const topPx = Math.max(0, rect.top - rootTop);
        const bottomPx = Math.max(topPx + 1, rect.bottom - rootTop);
        result.push({ pos: blockPos, topPx, bottomPx });
        continue;
      }
      result.push(...measured);
    }

    if (result.length === 0) {
      return [{ pos: blockPos, topPx: 0, bottomPx: Math.max(heightPx, 1) }];
    }
    result.sort((a, b) => a.topPx - b.topPx);
    return result;
  };

  const pushBox = (
    el: HTMLElement,
    opts: {
      splittable: boolean;
      keepWithNext?: boolean;
      occupyFullPage?: boolean;
      kind?: 'endnotes';
    },
  ): void => {
    const rect = el.getBoundingClientRect();
    const heightPx = rect.height;
    // Literal attr name: this fn is page.evaluate'd (no module exports in browser).
    el.setAttribute('data-pdf-box-pos', String(pos));
    boxes.push({
      pos,
      heightPx,
      spacingBeforePx: Math.max(0, rect.top - previousBottom),
      splittable: opts.splittable,
      keepWithNext: opts.keepWithNext ?? false,
      occupyFullPage: opts.occupyFullPage ?? false,
      ...(opts.kind ? { kind: opts.kind } : {}),
    });
    if (opts.kind === 'endnotes') {
      lines.push(measureEndnoteLines(el, pos, heightPx));
    } else if (opts.splittable) {
      lines.push(measureBodyLines(el, pos, rect.top, heightPx));
    } else {
      lines.push([]);
    }
    previousBottom = rect.bottom;
    pos += 1;
  };

  const chapters = Array.from(root.querySelectorAll(':scope > .chapter'));
  for (const chapter of chapters) {
    if (!(chapter instanceof HTMLElement)) continue;
    const titleSheet = chapter.querySelector(':scope > .chapter-title-sheet');
    if (titleSheet instanceof HTMLElement) {
      pushBox(titleSheet, {
        splittable: false,
        occupyFullPage: true,
        keepWithNext: false,
      });
    }
    const body = chapter.querySelector(':scope > .chapter-body');
    if (body instanceof HTMLElement) {
      for (const child of Array.from(body.children)) {
        if (!(child instanceof HTMLElement)) continue;
        const isHeading = /^H[1-6]$/.test(child.tagName);
        const hasText = (child.textContent ?? '').trim().length > 0;
        pushBox(child, {
          splittable: !isHeading && hasText,
          keepWithNext: isHeading,
        });
      }
    }
    const endnotes = chapter.querySelector(':scope > .chapter-endnotes');
    if (endnotes instanceof HTMLElement) {
      pushBox(endnotes, { splittable: true, kind: 'endnotes' });
    }
  }

  return { boxes, lines };
}

/** Serializable break payload for `page.evaluate` (structured clone). */
export type PdfSpacerBreak = {
  pos: number;
  trailingSpacePx: number;
  offsetInBoxPx?: number;
};

/**
 * Inject pages-mode spacers into `#destination-flow` at each paginateDocument break.
 *
 * Spacer height = `trailingSpacePx` so continuing content starts on the next
 * content-height stripe. Sheet clip windows are aligned from spacer bottoms
 * after injection (see {@link measureSheetStartsAfterSpacersInPage}).
 *
 * Fully self-contained for `page.evaluate` (no module exports / outer helpers).
 * Inserts last→first so earlier break anchors stay stable.
 */
export function injectDestinationPageSpacersInPage(args: { breaks: PdfSpacerBreak[] }): void {
  const { breaks } = args;
  const flow = document.getElementById('destination-flow');
  if (!flow || breaks.length === 0) return;

  const createSpacer = (heightPx: number): HTMLElement => {
    const el = document.createElement('span');
    el.className = 'pdf-page-spacer';
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('data-pdf-page-spacer', '');
    el.style.display = 'inline-block';
    el.style.width = '100%';
    el.style.height = `${Math.max(0, heightPx)}px`;
    el.style.verticalAlign = 'top';
    el.style.clear = 'both';
    return el;
  };

  const insertSpacerAtLineOffset = (
    el: HTMLElement,
    offsetInBoxPx: number,
    heightPx: number,
  ): void => {
    const spacer = createSpacer(heightPx);
    const boxTop = el.getBoundingClientRect().top;
    const boxHeight = el.getBoundingClientRect().height;

    if (offsetInBoxPx >= boxHeight - 0.5) {
      el.parentNode?.insertBefore(spacer, el.nextSibling);
      return;
    }
    if (offsetInBoxPx <= 0.5) {
      el.parentNode?.insertBefore(spacer, el);
      return;
    }

    const range = document.createRange();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      const text = node.textContent ?? '';
      for (let index = 0; index < text.length; index += 1) {
        range.setStart(node, index);
        range.setEnd(node, Math.min(index + 1, text.length));
        const rect = range.getBoundingClientRect();
        if (rect.height <= 0 || rect.width <= 0) continue;
        const localTop = rect.top - boxTop;
        if (localTop + 0.5 >= offsetInBoxPx) {
          range.setStart(node, index);
          range.collapse(true);
          range.insertNode(spacer);
          return;
        }
      }
      node = walker.nextNode();
    }
    el.parentNode?.insertBefore(spacer, el);
  };

  for (let index = breaks.length - 1; index >= 0; index -= 1) {
    const pageBreak = breaks[index]!;
    const heightPx = Math.max(0, pageBreak.trailingSpacePx);
    if (!(heightPx > 0)) continue;

    const el = flow.querySelector<HTMLElement>(`[data-pdf-box-pos="${pageBreak.pos}"]`);
    if (!el) continue;

    const offset = pageBreak.offsetInBoxPx;
    if (offset === undefined || offset <= 0.5) {
      // Block-start break (incl. dialogue at offset 0): spacer before the node
      // so ::before dash and text move together.
      el.parentNode?.insertBefore(createSpacer(heightPx), el);
      continue;
    }
    insertSpacerAtLineOffset(el, offset, heightPx);
  }
}

/**
 * Text line boxes in `#destination-flow` (root-relative Y), excluding spacers.
 * Fully self-contained for `page.evaluate` (no module exports).
 */
export function measureDestinationFlowLineBoundsInPage(): PdfLineBound[] {
  const flow = document.getElementById('destination-flow');
  if (!flow) return [];

  const rootTop = flow.getBoundingClientRect().top;
  const spacerSelector = '.pdf-page-spacer';
  const bounds: PdfLineBound[] = [];

  const groupLineRects = (rects: DOMRectList): Array<{ top: number; bottom: number }> => {
    const grouped: Array<{ top: number; bottom: number }> = [];
    for (const rect of Array.from(rects)) {
      if (rect.height <= 0) continue;
      const last = grouped[grouped.length - 1];
      if (last && rect.top < last.bottom - 1) {
        last.top = Math.min(last.top, rect.top);
        last.bottom = Math.max(last.bottom, rect.bottom);
        continue;
      }
      grouped.push({ top: rect.top, bottom: rect.bottom });
    }
    return grouped;
  };

  const pushLineRects = (range: Range): void => {
    for (const grouped of groupLineRects(range.getClientRects())) {
      bounds.push({
        top: grouped.top - rootTop,
        bottom: grouped.bottom - rootTop,
      });
    }
  };

  const measureElementLines = (el: HTMLElement): void => {
    if (el.matches(spacerSelector)) return;
    if ((el.textContent ?? '').trim().length === 0) return;

    if (!el.querySelector(spacerSelector)) {
      const range = document.createRange();
      range.selectNodeContents(el);
      pushLineRects(range);
      return;
    }

    // Inline page spacers must not count as text lines (avoids bogus clip shrink).
    const measureNode = (node: Node): void => {
      if (node instanceof HTMLElement) {
        if (node.matches(spacerSelector)) return;
        for (const child of Array.from(node.childNodes)) {
          measureNode(child);
        }
        return;
      }
      if (node instanceof Text && (node.textContent ?? '').trim().length > 0) {
        const range = document.createRange();
        range.selectNodeContents(node);
        pushLineRects(range);
      }
    };
    measureNode(el);
  };

  const chapters = Array.from(flow.querySelectorAll(':scope > .chapter'));
  for (const chapter of chapters) {
    if (!(chapter instanceof HTMLElement)) continue;
    const titleSheet = chapter.querySelector(':scope > .chapter-title-sheet');
    if (titleSheet instanceof HTMLElement) measureElementLines(titleSheet);
    const body = chapter.querySelector(':scope > .chapter-body');
    if (body instanceof HTMLElement) {
      for (const child of Array.from(body.children)) {
        if (child instanceof HTMLElement) measureElementLines(child);
      }
    }
    const endnotes = chapter.querySelector(':scope > .chapter-endnotes');
    if (endnotes instanceof HTMLElement) {
      const notes = Array.from(
        endnotes.querySelectorAll<HTMLElement>('.chapter-endnote, .document-chapter-endnote'),
      );
      const targets = notes.length > 0 ? notes : [endnotes];
      for (const target of targets) {
        if (!(target instanceof HTMLElement)) continue;
        measureElementLines(target);
      }
    }
  }

  bounds.sort((a, b) => a.top - b.top);

  const merged: PdfLineBound[] = [];
  for (const line of bounds) {
    const last = merged[merged.length - 1];
    if (last && line.top < last.bottom - 1) {
      last.top = Math.min(last.top, line.top);
      last.bottom = Math.max(last.bottom, line.bottom);
      continue;
    }
    merged.push({ ...line });
  }

  return merged;
}

/**
 * Sheet tops from post-spacer DOM: page `n > 0` starts at the bottom of spacer `n - 1`.
 * Fully self-contained for `page.evaluate` (no module exports).
 */
export function measureSheetStartsAfterSpacersInPage(args: {
  pageCount: number;
  contentHeightPx: number;
}): number[] {
  const { pageCount, contentHeightPx } = args;
  const flow = document.getElementById('destination-flow');
  if (!flow || pageCount < 1 || !(contentHeightPx > 0)) return [];

  const rootTop = flow.getBoundingClientRect().top;
  const spacers = Array.from(flow.querySelectorAll<HTMLElement>('.pdf-page-spacer')).sort(
    (left, right) => left.getBoundingClientRect().top - right.getBoundingClientRect().top,
  );

  const starts: number[] = [0];
  for (const spacer of spacers) {
    if (starts.length >= pageCount) break;
    starts.push(spacer.getBoundingClientRect().bottom - rootTop);
  }

  while (starts.length < pageCount) {
    const previous = starts[starts.length - 1] ?? 0;
    starts.push(previous + contentHeightPx);
  }

  return starts.slice(0, pageCount);
}

/**
 * Replace continuous `#destination-flow` with fixed-height folio sheets.
 *
 * Clip windows use measured {@link PdfSheetClipPlan} so boundaries never bisect
 * a text line. Folio is 1-based destination index (cover stays front matter).
 *
 * Fully self-contained for `page.evaluate` (no module exports).
 */
export function buildFixedDestinationSheetsInPage(args: {
  pageCount: number;
  contentHeightPx: number;
  sheetPlan: PdfSheetClipPlan;
}): void {
  const { pageCount, contentHeightPx, sheetPlan } = args;
  const flow = document.getElementById('destination-flow');
  if (!flow || pageCount < 1 || !(contentHeightPx > 0)) return;

  const flowHtml = flow.innerHTML;
  const wrapper = document.createElement('div');
  wrapper.className = 'pdf-destination-sheets';
  wrapper.setAttribute('data-destination-page-count', String(pageCount));

  for (let index = 0; index < pageCount; index += 1) {
    const startY = sheetPlan.starts[index] ?? index * contentHeightPx;
    const clipHeight = sheetPlan.clipHeights[index] ?? contentHeightPx;
    const folio = index + 1;
    const sheet = document.createElement('section');
    sheet.className = 'pdf-sheet';
    sheet.setAttribute('data-destination-page', String(index));
    sheet.setAttribute('data-folio', String(folio));
    sheet.innerHTML = `<div class="pdf-sheet__clip" style="height:${clipHeight}px"><div class="destination-page pdf-sheet__flow" style="margin-top:-${startY}px">${flowHtml}</div></div><span class="pdf-sheet__folio" aria-hidden="true">${folio}</span>`;
    wrapper.appendChild(sheet);
  }

  flow.replaceWith(wrapper);
}
