/**
 * @vitest-environment happy-dom
 *
 * `keyboardShortcut` builds a DOM KeyboardEvent and runs it through the real keymap.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { Dialogue } from './Dialogue';

function dialogueExtensions() {
  // Match document editor StarterKit: trailingNode off so Enter/split behavior
  // is not masked by an automatic empty trailing paragraph.
  return [
    StarterKit.configure({
      trailingNode: false,
      gapcursor: false,
    }),
    Dialogue,
    Markdown,
  ];
}

describe('schema default block', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('lists block textblock registration order', () => {
    const editor = new Editor({
      extensions: dialogueExtensions(),
      content: 'Hello',
      contentType: 'markdown',
    });

    const docType = editor.schema.nodes.doc;
    const match = docType.contentMatch;
    const textblocks: string[] = [];
    for (let i = 0; i < match.edgeCount; i += 1) {
      const { type } = match.edge(i);
      if (type.isTextblock) textblocks.push(type.name);
    }

    expect(textblocks).toContain('paragraph');
    expect(textblocks).toContain('dialogue');
    // First default split-at-end block should be paragraph, not dialogue.
    expect(textblocks[0]).toBe('paragraph');

    editor.destroy();
  });
});

describe('dialogue Enter key', () => {
  let editor: Editor | undefined;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  afterEach(() => {
    editor?.destroy();
    editor = undefined;
  });

  function blockTypes() {
    return (editor!.getJSON().content ?? []).map((node) => node.type);
  }

  it('Enter at end of normal paragraph creates another paragraph', () => {
    editor = new Editor({
      extensions: dialogueExtensions(),
      content: 'Hello world',
      contentType: 'markdown',
    });

    expect(blockTypes()).toEqual(['paragraph']);

    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    expect(editor.commands.keyboardShortcut('Enter')).toBe(true);

    expect(blockTypes()).toEqual(['paragraph', 'paragraph']);
  });

  it('Enter on non-empty dialogue continues as dialogue', () => {
    editor = new Editor({
      extensions: dialogueExtensions(),
      content: '— Hello',
      contentType: 'markdown',
    });

    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    expect(editor.commands.keyboardShortcut('Enter')).toBe(true);

    expect(blockTypes()).toEqual(['dialogue', 'dialogue']);
    expect(editor.getMarkdown()).toMatch(/\n—\s*$/);
  });

  it('Enter on empty dialogue exits to paragraph', () => {
    editor = new Editor({
      extensions: dialogueExtensions(),
      content: '— ',
      contentType: 'markdown',
    });

    editor.commands.setTextSelection(editor.state.doc.content.size);
    expect(editor.commands.keyboardShortcut('Enter')).toBe(true);

    expect(blockTypes()).toEqual(['paragraph']);
  });
});
