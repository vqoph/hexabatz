import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { Markdown } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';
import {
  draftsFromSelection,
  selectionHasMultipleListItems,
  titleFromCardBody,
} from './selection-to-postits';

function createEditor(markdown: string): Editor {
  return new Editor({
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        code: false,
        codeBlock: false,
        strike: false,
        horizontalRule: false,
        underline: false,
        dropcursor: false,
        gapcursor: false,
        trailingNode: false,
        link: false,
      }),
      Markdown,
    ],
    content: markdown,
    contentType: 'markdown',
  });
}

/** Select the full document content (excluding doc open/close). */
function selectAll(editor: Editor) {
  editor.commands.setTextSelection({ from: 1, to: editor.state.doc.content.size });
}

describe('titleFromCardBody', () => {
  it('uses the first non-empty line and strips list/markdown markers', () => {
    expect(titleFromCardBody('- **Hello** world\nmore')).toBe('Hello world');
    expect(titleFromCardBody('1. First')).toBe('First');
    expect(titleFromCardBody('   \n')).toBe('');
  });
});

describe('draftsFromSelection', () => {
  let editor: Editor;

  afterEach(() => {
    editor?.destroy();
  });

  it('returns a single draft for a paragraph selection', () => {
    editor = createEditor('Hello **world**');
    selectAll(editor);
    expect(selectionHasMultipleListItems(editor)).toBe(false);
    expect(draftsFromSelection(editor, 'single')).toEqual([{ title: '', body: 'Hello **world**' }]);
  });

  it('returns empty drafts for an empty selection', () => {
    editor = createEditor('Hello');
    editor.commands.setTextSelection(1);
    expect(draftsFromSelection(editor, 'single')).toEqual([]);
    expect(draftsFromSelection(editor, 'splitList')).toEqual([]);
  });

  it('keeps list markdown for a single-mode list selection', () => {
    editor = createEditor('- one\n- two\n- three');
    selectAll(editor);
    expect(selectionHasMultipleListItems(editor)).toBe(true);
    const drafts = draftsFromSelection(editor, 'single');
    expect(drafts).toHaveLength(1);
    expect(drafts[0]!.body).toContain('- one');
    expect(drafts[0]!.body).toContain('- two');
    expect(drafts[0]!.title).toBe('');
  });

  it('splits list items into one draft each', () => {
    editor = createEditor('- one\n- two\n- three');
    selectAll(editor);
    expect(draftsFromSelection(editor, 'splitList')).toEqual([
      { title: '', body: 'one' },
      { title: '', body: 'two' },
      { title: '', body: 'three' },
    ]);
  });

  it('does not split when fewer than two list items are selected', () => {
    editor = createEditor('- only');
    selectAll(editor);
    expect(selectionHasMultipleListItems(editor)).toBe(false);
    expect(draftsFromSelection(editor, 'splitList')).toEqual([]);
  });
});
