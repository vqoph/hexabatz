/**
 * @vitest-environment happy-dom
 *
 * Unit tests for createSourceEditorHandle (CM6 adapter).
 */
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';
import { createSourceEditorHandle } from './sourceEditorHandle';

function mountHandle(doc: string) {
  const parent = document.createElement('div');
  document.body.appendChild(parent);
  const view = new EditorView({
    state: EditorState.create({ doc }),
    parent,
  });
  const handle = createSourceEditorHandle(view);
  return { handle, view, parent };
}

describe('createSourceEditorHandle', () => {
  let parent: HTMLDivElement | null = null;
  let view: EditorView | null = null;

  afterEach(() => {
    view?.destroy();
    parent?.remove();
    view = null;
    parent = null;
  });

  it('exposes value and selection without a DOM node identity', () => {
    const mounted = mountHandle('abcdef');
    parent = mounted.parent;
    view = mounted.view;
    const { handle } = mounted;

    expect(handle.value).toBe('abcdef');
    handle.setSelectionRange(2, 5);
    expect(handle.selectionStart).toBe(2);
    expect(handle.selectionEnd).toBe(5);
    // Focus check used by save path — not `document.activeElement === handle`.
    expect(typeof handle.view.hasFocus).toBe('boolean');
  });
});
