import { describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { createNoteBodyEditorExtensions } from './noteBodyEditorExtensions';

describe('note body TipTap markdown round-trip', () => {
  it('preserves bold, italic, and lists through getMarkdown', () => {
    const source = 'Hello **bold** and *italic*.\n\n- alpha\n- beta\n\n1. one\n2. two';
    const editor = new Editor({
      extensions: createNoteBodyEditorExtensions(),
      content: source,
      contentType: 'markdown',
    });

    const out = editor.getMarkdown();
    expect(out).toContain('**bold**');
    expect(out).toMatch(/(\*|_)italic\1/);
    expect(out).toMatch(/[-*] alpha/);
    expect(out).toMatch(/[-*] beta/);
    expect(out).toMatch(/\d+\.\s+one/);
    expect(out).toMatch(/\d+\.\s+two/);

    editor.destroy();
  });
});
