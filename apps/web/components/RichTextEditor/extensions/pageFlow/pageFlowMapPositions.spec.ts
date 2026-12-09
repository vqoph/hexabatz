import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import type { MeasureMarkdownPageBoxesWasmResult } from 'ts-shared';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { ChapterMarker } from '../ChapterMarker';
import type { PageFlowMeasurement } from './pageFlowMeasure';
import {
  collectPaginationPmBlocks,
  folioBaseBeforeMountedWindow,
  isEditWindowMountedSlice,
  mergeWasmMeasureWithDomEndnotes,
  paginateAssembledWithMountedDecorations,
  remapMarkdownMeasureToProseMirror,
} from './pageFlowMapPositions';

function paragraphLines(pos: number, lineCount: number, lineHeight: number) {
  return Array.from({ length: lineCount }, (_, index) => ({
    pos: pos + 1 + index,
    topPx: index * lineHeight,
    bottomPx: (index + 1) * lineHeight,
  }));
}

function endnoteLines(pos: number, lineCount: number, lineHeight: number) {
  return Array.from({ length: lineCount }, (_, index) => ({
    pos,
    topPx: index * lineHeight,
    bottomPx: (index + 1) * lineHeight,
  }));
}

function fixedMeasure(
  boxes: MeasureMarkdownPageBoxesWasmResult['boxes'],
  contentHeightPx: number,
  linesFor: MeasureMarkdownPageBoxesWasmResult['linesFor'],
): MeasureMarkdownPageBoxesWasmResult {
  return {
    boxes,
    lines: boxes.map((_, index) => [...linesFor(index)]),
    linesFor,
    contentWidthPx: 600,
    contentHeightPx,
    bodySizePx: 16,
    typographyId: 'test',
  };
}

function mapPositionsEditor(content: string): Editor {
  return new Editor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      ChapterMarker,
      Markdown,
    ],
    content,
    contentType: 'markdown',
  });
}

describe('mergeWasmMeasureWithDomEndnotes', () => {
  it('returns WASM remapped measure unchanged when DOM has no endnotes boxes', () => {
    const wasmRemapped = {
      boxes: [
        {
          pos: 1,
          heightPx: 120,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
        },
      ],
      linesFor: () => paragraphLines(1, 6, 20),
    };
    const domMeasure: PageFlowMeasurement = {
      boxes: [
        {
          pos: 1,
          heightPx: 118,
          spacingBeforePx: 4,
          splittable: true,
          keepWithNext: false,
        },
      ],
      linesFor: () => paragraphLines(1, 6, 20),
    };

    const merged = mergeWasmMeasureWithDomEndnotes(wasmRemapped, domMeasure);
    expect(merged).toBe(wasmRemapped);
  });

  it('peels host blocks and appends endnotes boxes from DOM measure', () => {
    const wasmRemapped = {
      boxes: [
        {
          pos: 10,
          heightPx: 480,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
        },
      ],
      linesFor: () => paragraphLines(10, 24, 20),
    };
    const domMeasure: PageFlowMeasurement = {
      boxes: [
        {
          pos: 10,
          heightPx: 200,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
        },
        {
          pos: 55,
          heightPx: 400,
          spacingBeforePx: 8,
          splittable: true,
          keepWithNext: false,
          kind: 'endnotes',
        },
      ],
      linesFor: (index: number) =>
        index === 0 ? paragraphLines(10, 10, 20) : endnoteLines(55, 20, 20),
    };

    const merged = mergeWasmMeasureWithDomEndnotes(wasmRemapped, domMeasure);
    expect(merged.boxes).toHaveLength(2);
    expect(merged.boxes[0]!.heightPx).toBe(200);
    expect(merged.boxes[1]!.kind).toBe('endnotes');
    expect(merged.boxes[1]!.heightPx).toBe(400);
    expect(merged.linesFor(1)).toEqual(endnoteLines(55, 20, 20));
  });
});

describe('remapMarkdownMeasureToProseMirror', () => {
  let editor: Editor | undefined;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  afterEach(() => {
    editor?.destroy();
    editor = undefined;
  });

  it('remaps shared markdown boxes onto ProseMirror textblock positions', () => {
    const markdown =
      '# Title\n\nFirst paragraph with enough words to wrap a little.\n\nSecond paragraph follows.';
    editor = mapPositionsEditor(markdown);

    const pmBlocks = collectPaginationPmBlocks(editor.state.doc);
    expect(pmBlocks.length).toBeGreaterThanOrEqual(2);

    const measured = fixedMeasure(
      pmBlocks.map((_, index) => ({
        pos: index * 40,
        heightPx: 80 + index * 10,
        spacingBeforePx: 0,
        splittable: true,
        keepWithNext: false,
      })),
      400,
      (index) => paragraphLines(index * 40, 4, 20),
    );

    const remapped = remapMarkdownMeasureToProseMirror(editor.state.doc, measured);
    expect(remapped.boxes.length).toBe(Math.min(pmBlocks.length, measured.boxes.length));
    remapped.boxes.forEach((box, index) => {
      expect(box.pos).toBe(pmBlocks[index]!.pos);
      expect(box.heightPx).toBe(measured.boxes[index]!.heightPx);
    });
  });
});

describe('paginateAssembledWithMountedDecorations', () => {
  let editor: Editor | undefined;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  afterEach(() => {
    editor?.destroy();
    editor = undefined;
  });

  it('uses merged pageCount for full document when domMeasure is provided', () => {
    const markdown = '<!-- section: chapter title="One" -->\n\nBody with a note [1](note:n1).\n\n';
    editor = mapPositionsEditor(markdown);
    const pmBlocks = collectPaginationPmBlocks(editor.state.doc);

    const assembled = fixedMeasure(
      pmBlocks.map((block, index) => ({
        pos: index * 20,
        heightPx: 120,
        spacingBeforePx: 0,
        splittable: true,
        keepWithNext: false,
      })),
      300,
      (index) => paragraphLines(index * 20, 6, 20),
    );

    const host = remappedHost(editor, assembled);
    const domMeasure: PageFlowMeasurement = {
      boxes: [
        ...host.boxes.slice(0, -1),
        { ...host.boxes.at(-1)!, heightPx: 60 },
        {
          pos: host.boxes.at(-1)!.pos + 30,
          heightPx: 2400,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
          kind: 'endnotes',
        },
      ],
      linesFor: (index: number) => {
        if (index < host.boxes.length - 1) return [...host.linesFor(index)];
        if (index === host.boxes.length - 1) {
          return paragraphLines(host.boxes.at(-1)!.pos, 3, 20);
        }
        return endnoteLines(host.boxes.at(-1)!.pos + 30, 120, 20);
      },
    };

    const wasmOnly = paginateAssembledWithMountedDecorations({
      assembled,
      mountedDoc: editor.state.doc,
      mountedMeasure: assembled,
    });
    const withEndnotes = paginateAssembledWithMountedDecorations({
      assembled,
      mountedDoc: editor.state.doc,
      mountedMeasure: assembled,
      domMeasure,
      windowed: false,
    });

    expect(withEndnotes.pageCount).toBeGreaterThan(wasmOnly.pageCount);
    expect(withEndnotes.mountedPageCount).toBe(withEndnotes.pageCount);
  });

  it('keeps assembled pageCount in edit-window mode with domMeasure', () => {
    const windowMarkdown = '<!-- section: chapter title="Two" -->\n\nWindow body.\n\n';
    editor = mapPositionsEditor(windowMarkdown);
    const mountedBlocks = collectPaginationPmBlocks(editor.state.doc);

    const assembled = fixedMeasure(
      [
        {
          pos: 0,
          heightPx: 900,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
        },
        {
          pos: 100,
          heightPx: 900,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
        },
        {
          pos: 200,
          heightPx: 900,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
        },
      ],
      300,
      (index) => paragraphLines(index * 100, 45, 20),
    );

    const mountedMeasure = fixedMeasure(
      mountedBlocks.map((block, index) => ({
        pos: index * 20,
        heightPx: 200,
        spacingBeforePx: 0,
        splittable: true,
        keepWithNext: false,
      })),
      300,
      (index) => paragraphLines(index * 20, 10, 20),
    );

    const remapped = remapMarkdownMeasureToProseMirror(editor.state.doc, mountedMeasure);
    const host = remapped.boxes.at(-1)!;
    const domMeasure: PageFlowMeasurement = {
      boxes: [
        ...remapped.boxes.slice(0, -1),
        { ...host, heightPx: host.heightPx * 0.7 },
        {
          pos: host.pos + 10,
          heightPx: 1800,
          spacingBeforePx: 0,
          splittable: true,
          keepWithNext: false,
          kind: 'endnotes',
        },
      ],
      linesFor: (index: number) => {
        if (index < remapped.boxes.length - 1) return [...remapped.linesFor(index)];
        if (index === remapped.boxes.length - 1) return paragraphLines(host.pos, 6, 20);
        return endnoteLines(host.pos + 10, 90, 20);
      },
    };

    const result = paginateAssembledWithMountedDecorations({
      assembled,
      mountedDoc: editor.state.doc,
      mountedMeasure,
      domMeasure,
      windowed: true,
    });

    const assembledOnly = paginateAssembledWithMountedDecorations({
      assembled,
      mountedDoc: editor.state.doc,
      mountedMeasure,
      windowed: true,
    });

    expect(result.pageCount).toBe(assembledOnly.pageCount);
    expect(result.mountedPageCount).toBeGreaterThan(assembledOnly.mountedPageCount);
  });

  it('keeps assembled pageCount when TipTap mounts an edit-window slice', () => {
    const fullMarkdown = [
      '<!-- section: chapter title="One" -->\n\nOne.\n\n',
      '<!-- section: chapter title="Two" -->\n\nTwo.\n\n',
      '<!-- section: chapter title="Three" -->\n\nThree.\n\n',
    ].join('');
    const windowMarkdown = [
      '<!-- section: chapter title="Two" -->\n\nTwo.\n\n',
      '<!-- section: chapter title="Three" -->\n\nThree.\n\n',
    ].join('');

    expect(isEditWindowMountedSlice(fullMarkdown, windowMarkdown)).toBe(true);

    editor = mapPositionsEditor(windowMarkdown);
    const mountedBlocks = collectPaginationPmBlocks(editor.state.doc);

    const assembled = fixedMeasure(
      [
        { pos: 0, heightPx: 800, spacingBeforePx: 0, splittable: true, keepWithNext: false },
        { pos: 50, heightPx: 800, spacingBeforePx: 0, splittable: true, keepWithNext: false },
        { pos: 100, heightPx: 800, spacingBeforePx: 0, splittable: true, keepWithNext: false },
        { pos: 150, heightPx: 800, spacingBeforePx: 0, splittable: true, keepWithNext: false },
      ],
      300,
      (index) => paragraphLines(index * 50, 40, 20),
    );

    const mountedMeasure = fixedMeasure(
      mountedBlocks.map((_, index) => ({
        pos: index * 25,
        heightPx: 400,
        spacingBeforePx: 0,
        splittable: true,
        keepWithNext: false,
      })),
      300,
      (index) => paragraphLines(index * 25, 20, 20),
    );

    const fixed = paginateAssembledWithMountedDecorations({
      assembled,
      mountedDoc: editor.state.doc,
      mountedMeasure,
      windowed: true,
    });
    const mountedOnly = paginateAssembledWithMountedDecorations({
      assembled: mountedMeasure,
      mountedDoc: editor.state.doc,
      mountedMeasure,
      windowed: false,
    });

    expect(fixed.pageCount).toBeGreaterThan(mountedOnly.pageCount);
    expect(fixed.breaks.length).toBeGreaterThan(0);
    for (const pageBreak of fixed.breaks) {
      expect(pageBreak.pos).toBeGreaterThanOrEqual(0);
      expect(pageBreak.pos).toBeLessThan(editor.state.doc.content.size);
    }
  });

  it('computes folioBase for an end-of-doc edit window from assembled boxes', () => {
    const prefix = 'X'.repeat(200);
    const assembledMarkdown = `${prefix}TAIL`;
    const mountedMarkdown = 'TAIL';
    expect(isEditWindowMountedSlice(assembledMarkdown, mountedMarkdown)).toBe(true);

    const assembled = fixedMeasure(
      [
        { pos: 0, heightPx: 400, spacingBeforePx: 0, splittable: true, keepWithNext: false },
        { pos: 40, heightPx: 400, spacingBeforePx: 0, splittable: true, keepWithNext: false },
        { pos: 200, heightPx: 100, spacingBeforePx: 0, splittable: true, keepWithNext: false },
      ],
      200,
      (index) => paragraphLines([0, 40, 200][index]!, 20, 20),
    );

    const folioBase = folioBaseBeforeMountedWindow(assembled, assembledMarkdown, mountedMarkdown);
    expect(folioBase).toBeGreaterThan(0);
  });

  it('uses domPaginationMeasure for breaks when WASM wrap drifts from painted lines', () => {
    const markdown = 'Paragraph one.\n\nParagraph two.\n\nParagraph three.\n\n';
    editor = mapPositionsEditor(markdown);
    const pmBlocks = collectPaginationPmBlocks(editor.state.doc);

    const measured = fixedMeasure(
      pmBlocks.map((_, index) => ({
        pos: index * 30,
        heightPx: 200,
        spacingBeforePx: 0,
        splittable: true,
        keepWithNext: false,
      })),
      280,
      (index) => paragraphLines(index * 30, 10, 20),
    );
    const remapped = remapMarkdownMeasureToProseMirror(editor.state.doc, measured);
    const lineHeight = 20;
    const domPaginationMeasure = {
      boxes: remapped.boxes.map((box) => ({
        ...box,
        heightPx: box.heightPx + lineHeight * 4,
      })),
      linesFor: (index: number) => {
        const lines = [...remapped.linesFor(index)];
        const last = lines[lines.length - 1];
        if (!last) return lines;
        for (let i = 0; i < 4; i += 1) {
          lines.push({
            pos: last.pos,
            topPx: last.bottomPx + i * lineHeight,
            bottomPx: last.bottomPx + (i + 1) * lineHeight,
          });
        }
        return lines;
      },
    };

    const wasmOnly = paginateAssembledWithMountedDecorations({
      assembled: measured,
      mountedDoc: editor.state.doc,
      mountedMeasure: measured,
      windowed: false,
    });
    const withDom = paginateAssembledWithMountedDecorations({
      assembled: measured,
      mountedDoc: editor.state.doc,
      mountedMeasure: measured,
      domPaginationMeasure,
      windowed: false,
    });

    expect(withDom.breaks.length).toBeGreaterThan(wasmOnly.breaks.length);
    expect(withDom.pageCount).toBeGreaterThan(wasmOnly.pageCount);
  });
});

function remappedHost(editor: Editor, measured: MeasureMarkdownPageBoxesWasmResult) {
  return remapMarkdownMeasureToProseMirror(editor.state.doc, measured);
}
