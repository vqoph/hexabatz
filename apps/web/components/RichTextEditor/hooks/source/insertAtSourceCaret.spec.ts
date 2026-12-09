/**
 * @vitest-environment happy-dom
 */
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';
import { createSourceEditorHandle } from './sourceEditorHandle';
import { insertAtSourceCaret } from './insertAtSourceCaret';

describe('insertAtSourceCaret', () => {
  let view: EditorView | null = null;

  afterEach(() => {
    view?.destroy();
    view = null;
  });

  it('inserts at the caret in the middle of the document', () => {
    view = new EditorView({ doc: 'abcdef', parent: document.body });
    const handle = createSourceEditorHandle(view);
    handle.setSelectionRange(3, 3);
    insertAtSourceCaret(handle, 'X');
    expect(handle.value).toBe('abcXdef');
    expect(handle.selectionEnd).toBe(4);
  });

  it('inserts after a non-empty selection without removing selected text', () => {
    view = new EditorView({ doc: 'abcdef', parent: document.body });
    const handle = createSourceEditorHandle(view);
    handle.setSelectionRange(1, 3);
    insertAtSourceCaret(handle, 'X');
    expect(handle.value).toBe('abcXdef');
  });
});
