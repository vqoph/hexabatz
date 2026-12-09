import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { createDocumentEditorExtensions } from '../helpers/documentEditorExtensions';
import { findPosForMarkdownLine, OUTLINE_SCROLL_OFFSET_FROM_TOP } from './scrollToOutlineLine';

describe('findPosForMarkdownLine', () => {
  let editor: Editor | undefined;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  afterEach(() => {
    editor?.destroy();
    editor = undefined;
  });

  it('resolves chapter marker and heading lines in mounted markdown', () => {
    const markdown =
      '<!-- section: chapter title="One" -->\n\n# First\n\nBody.\n\n<!-- section: chapter title="Two" -->\n\n## Second';

    editor = new Editor({
      extensions: createDocumentEditorExtensions(),
      content: markdown,
      contentType: 'markdown',
    });

    const wire = editor.getMarkdown();
    const chapterOne = findPosForMarkdownLine(editor, wire, 1);
    const headingFirst = findPosForMarkdownLine(editor, wire, 3);
    const chapterTwo = findPosForMarkdownLine(
      editor,
      wire,
      wire.split(/\r?\n/).findIndex((l) => l.includes('title="Two"')) + 1,
    );
    const headingSecond = findPosForMarkdownLine(
      editor,
      wire,
      wire.split(/\r?\n/).findIndex((l) => l.startsWith('## ')) + 1,
    );

    expect(chapterOne).not.toBeNull();
    expect(headingFirst).not.toBeNull();
    expect(chapterTwo).not.toBeNull();
    expect(headingSecond).not.toBeNull();

    const chapterOneNode = editor.state.doc.nodeAt(chapterOne!);
    expect(chapterOneNode?.type.name).toBe('chapterMarker');

    const headingFirstNode = editor.state.doc.nodeAt(headingFirst!);
    expect(headingFirstNode?.type.name).toBe('heading');
  });

  it('resolves deep (H4+) headings and keeps later heading indexes aligned', () => {
    editor = new Editor({
      extensions: createDocumentEditorExtensions(),
      content: '# A\n\n#### Deep\n\n## B',
      contentType: 'markdown',
    });

    const wire = editor.getMarkdown();
    const lines = wire.split(/\r?\n/);
    const textAt = (prefix: string): string | undefined => {
      const pos = findPosForMarkdownLine(
        editor!,
        wire,
        lines.findIndex((l) => l.startsWith(prefix)) + 1,
      );
      return pos === null ? undefined : editor!.state.doc.nodeAt(pos)?.textContent;
    };

    expect(textAt('#### ')).toBe('Deep');
    expect(textAt('## ')).toBe('B');
  });

  it('returns null for non-outline lines', () => {
    editor = new Editor({
      extensions: createDocumentEditorExtensions(),
      content: 'Plain paragraph only.',
      contentType: 'markdown',
    });
    expect(findPosForMarkdownLine(editor, editor.getMarkdown(), 1)).toBeNull();
  });
});

describe('outline scroll constants', () => {
  it('keeps a small top inset for chapter navigation', () => {
    expect(OUTLINE_SCROLL_OFFSET_FROM_TOP).toBeGreaterThan(0);
    expect(OUTLINE_SCROLL_OFFSET_FROM_TOP).toBeLessThan(32);
  });
});
