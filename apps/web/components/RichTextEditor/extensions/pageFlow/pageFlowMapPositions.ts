import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import {
  requireHexabatzCoreWasm,
  type MeasureMarkdownPageBoxesWasmResult,
  type PaginationBox,
  type PaginationBreak,
  type PaginationInput,
  type PaginationLine,
} from 'ts-shared';
import type { PageFlowMeasurement } from './pageFlowMeasure';

function paginateDocument(input: PaginationInput) {
  return requireHexabatzCoreWasm().paginateDocument(input);
}

type PmBlock = {
  pos: number;
  node: ProseMirrorNode;
};

/**
 * Collect leaf blocks that correspond to shared markdown measure boxes:
 * chapter markers and textblocks (including list-item paragraphs).
 */
export function collectPaginationPmBlocks(doc: ProseMirrorNode): PmBlock[] {
  const blocks: PmBlock[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === 'chapterMarker') {
      blocks.push({ pos, node });
      return false;
    }
    if (node.isTextblock) {
      blocks.push({ pos, node });
      return false;
    }
    return true;
  });
  return blocks;
}

/**
 * Remap shared measure positions (UTF-16 offsets into markdown) onto ProseMirror
 * positions so page-break widgets can be injected in the live editor.
 *
 * Heights / line geometry stay from the shared destination measure; only `pos`
 * is rewritten. Mid-paragraph line starts are distributed across the textblock
 * by line index (good enough for spacer/divider placement).
 *
 * Chapter endnotes are merged in via {@link mergeWasmMeasureWithDomEndnotes}
 * after this remap when DOM widgets are present.
 */
export function remapMarkdownMeasureToProseMirror(
  doc: ProseMirrorNode,
  measured: MeasureMarkdownPageBoxesWasmResult,
): {
  boxes: PaginationBox[];
  linesFor: (index: number) => readonly PaginationLine[];
} {
  const pmBlocks = collectPaginationPmBlocks(doc);
  const shared = measured.boxes;
  const count = Math.min(pmBlocks.length, shared.length);

  const boxes: PaginationBox[] = [];
  const linesByIndex: PaginationLine[][] = [];

  for (let index = 0; index < count; index += 1) {
    const sharedBox = shared[index]!;
    const pm = pmBlocks[index]!;
    boxes.push({
      ...sharedBox,
      pos: pm.pos,
    });

    const sharedLines = measured.linesFor(index);
    if (!pm.node.isTextblock || sharedLines.length === 0) {
      linesByIndex.push(
        sharedLines.map((line) => ({
          ...line,
          pos: pm.pos,
        })),
      );
      continue;
    }

    const textLen = pm.node.content.size;
    const blockMdSpan = Math.max(
      1,
      (shared[index + 1]?.pos ?? sharedBox.pos + textLen) - sharedBox.pos,
    );
    let previousPos = pm.pos;
    const remapped: PaginationLine[] = sharedLines.map((line) => {
      const mdOffset = Math.max(0, line.pos - sharedBox.pos);
      const pmOffset = Math.min(textLen, Math.round((mdOffset / blockMdSpan) * textLen));
      const nextPos = Math.max(previousPos, Math.min(pm.pos + textLen, pm.pos + 1 + pmOffset));
      previousPos = nextPos;
      return {
        ...line,
        pos: nextPos,
      };
    });
    linesByIndex.push(remapped);
  }

  return {
    boxes,
    linesFor: (index: number) => linesByIndex[index] ?? [],
  };
}

type RemappedMeasure = {
  boxes: PaginationBox[];
  linesFor: (index: number) => readonly PaginationLine[];
};

/**
 * Fold chapter endnotes boxes (DOM peel) into a WASM-remapped measure. Body
 * blocks keep destination heights/lines; split hosts and endnotes widgets use
 * DOM geometry so page breaks match painted layout.
 */
export function mergeWasmMeasureWithDomEndnotes(
  wasmRemapped: RemappedMeasure,
  domMeasure: PageFlowMeasurement,
): RemappedMeasure {
  const hasEndnotes = domMeasure.boxes.some((box) => box.kind === 'endnotes');
  if (!hasEndnotes) return wasmRemapped;

  const wasmByPos = new Map<number, { box: PaginationBox; index: number }>();
  wasmRemapped.boxes.forEach((box, index) => {
    wasmByPos.set(box.pos, { box, index });
  });

  const mergedBoxes: PaginationBox[] = [];
  const mergedLinesByIndex: PaginationLine[][] = [];
  const domBoxes = domMeasure.boxes;

  for (let domIndex = 0; domIndex < domBoxes.length; domIndex += 1) {
    const domBox = domBoxes[domIndex]!;

    if (domBox.kind === 'endnotes') {
      mergedBoxes.push(domBox);
      mergedLinesByIndex.push([...domMeasure.linesFor(domIndex)]);
      continue;
    }

    const nextDom = domBoxes[domIndex + 1];
    const hostSplit = nextDom?.kind === 'endnotes';
    const wasmEntry = wasmByPos.get(domBox.pos);

    if (!wasmEntry) {
      mergedBoxes.push(domBox);
      mergedLinesByIndex.push([...domMeasure.linesFor(domIndex)]);
      continue;
    }

    if (hostSplit) {
      mergedBoxes.push({
        ...wasmEntry.box,
        heightPx: domBox.heightPx,
        spacingBeforePx: domBox.spacingBeforePx,
      });
      mergedLinesByIndex.push([...domMeasure.linesFor(domIndex)]);
      continue;
    }

    mergedBoxes.push({
      ...wasmEntry.box,
      spacingBeforePx: domBox.spacingBeforePx,
    });
    mergedLinesByIndex.push([...wasmRemapped.linesFor(wasmEntry.index)]);
  }

  return {
    boxes: mergedBoxes,
    linesFor: (index: number) => mergedLinesByIndex[index] ?? [],
  };
}

function paginateRemappedMeasure(
  remapped: RemappedMeasure,
  contentHeightPx: number,
): ReturnType<typeof paginateDocument> {
  return paginateDocument({
    boxes: remapped.boxes,
    contentHeightPx,
    linesFor: remapped.linesFor,
  });
}

/**
 * Canvas page count comes from the assembled (full) destination measure.
 * Spacer/divider breaks come from a measure whose box list matches the mounted
 * ProseMirror doc — the edit-window slice when TipTap is windowed.
 *
 * Do not paginate index-truncated full-document boxes remapped onto a middle
 * window: that under-counts pages after every shift/chunk load.
 */
export function paginateAssembledWithMountedDecorations(args: {
  assembled: MeasureMarkdownPageBoxesWasmResult;
  mountedDoc: ProseMirrorNode;
  /** Measure aligned with `mountedDoc` (window markdown or full body). */
  mountedMeasure: MeasureMarkdownPageBoxesWasmResult;
  /** Pages that end before the mounted slice (scroll divider offset). */
  folioBase?: number;
  /** DOM peel for chapter endnotes widgets on the mounted doc (scroll mode). */
  domMeasure?: PageFlowMeasurement | null;
  /**
   * Full DOM peel for pages mode: pagination breaks follow painted layout instead
   * of WASM wrap (hyphenation / justify drift).
   */
  domPaginationMeasure?: PageFlowMeasurement | null;
  /** When false, pageCount follows assembled WASM; mountedPageCount still merges endnotes. */
  windowed?: boolean;
}): {
  pageCount: number;
  mountedPageCount: number;
  breaks: PaginationBreak[];
  folioBase: number;
} {
  const folioBase = Math.max(0, args.folioBase ?? 0);
  const windowed = args.windowed ?? false;

  const remapped = remapMarkdownMeasureToProseMirror(args.mountedDoc, args.mountedMeasure);
  const merged =
    args.domMeasure !== null && args.domMeasure !== undefined
      ? mergeWasmMeasureWithDomEndnotes(remapped, args.domMeasure)
      : remapped;

  const mountedPagination = args.domPaginationMeasure
    ? paginateRemappedMeasure(args.domPaginationMeasure, args.mountedMeasure.contentHeightPx)
    : paginateRemappedMeasure(merged, args.mountedMeasure.contentHeightPx);
  const mountedPageCount = Math.max(1, mountedPagination.pageCount);

  const paginationBoxes = args.domPaginationMeasure?.boxes ?? merged.boxes;

  let pageCount: number;
  if (
    ((args.domMeasure !== null && args.domMeasure !== undefined) ||
      (args.domPaginationMeasure !== null && args.domPaginationMeasure !== undefined)) &&
    !windowed
  ) {
    pageCount = mountedPageCount;
  } else {
    const assembledPagination = paginateDocument({
      boxes: args.assembled.boxes,
      contentHeightPx: args.assembled.contentHeightPx,
      linesFor: args.assembled.linesFor,
    });
    pageCount = Math.max(1, assembledPagination.pageCount);
  }

  if (paginationBoxes.length === 0 && args.mountedDoc.childCount > 0) {
    return { pageCount, mountedPageCount, breaks: [], folioBase };
  }

  return {
    pageCount,
    mountedPageCount,
    breaks: mountedPagination.breaks,
    folioBase,
  };
}

/**
 * How many full-document pages end before the mounted edit-window slice.
 * Folio labels are `folioBase + localBreakIndex + 1` so epilogue chunks do not
 * reset to 1…N.
 */
export function folioBaseBeforeMountedWindow(
  assembled: MeasureMarkdownPageBoxesWasmResult,
  assembledMarkdown: string,
  mountedMarkdown: string,
): number {
  if (!mountedMarkdown || assembledMarkdown.length <= mountedMarkdown.length) {
    return 0;
  }
  const start = assembledMarkdown.indexOf(mountedMarkdown);
  if (start <= 0) return 0;

  const { breaks } = paginateDocument({
    boxes: assembled.boxes,
    contentHeightPx: assembled.contentHeightPx,
    linesFor: assembled.linesFor,
  });
  return breaks.filter((pageBreak) => pageBreak.pos < start).length;
}

/**
 * True when TipTap is showing an edit-window slice of a longer assembled body.
 * Length comparison is the reliable signal — box counts can coincidentally match
 * after index-truncation bugs.
 */
export function isEditWindowMountedSlice(
  assembledMarkdown: string,
  mountedMarkdown: string,
): boolean {
  return (
    assembledMarkdown.length > 0 &&
    mountedMarkdown.length > 0 &&
    assembledMarkdown.length > mountedMarkdown.length
  );
}
