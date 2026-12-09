/**
 * @vitest-environment happy-dom
 *
 * Unit tests for sourceScroll helpers (line offset + outline scroll).
 */
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSourceEditorHandle } from './sourceEditorHandle';
import { offsetAtHardLineStart, scrollSourceHandleToLine } from './sourceScroll';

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

describe('offsetAtHardLineStart', () => {
  it('maps 1-based hard lines to UTF-16 offsets', () => {
    const text = 'a\nb\nc';
    expect(offsetAtHardLineStart(text, 1)).toBe(0);
    expect(offsetAtHardLineStart(text, 2)).toBe(2);
    expect(offsetAtHardLineStart(text, 3)).toBe(4);
    expect(offsetAtHardLineStart(text, 99)).toBe(text.length);
  });
});

describe('scrollSourceHandleToLine', () => {
  let parent: HTMLDivElement | null = null;
  let view: EditorView | null = null;

  afterEach(() => {
    view?.destroy();
    parent?.remove();
    view = null;
    parent = null;
  });

  it('focuses, places caret, and scrolls via handle', () => {
    const lines = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join('\n');
    const mounted = mountHandle(lines);
    parent = mounted.parent;
    view = mounted.view;
    const { handle } = mounted;

    // Spy + stub: happy-dom can nest a selectionchange flush inside CM focus/dispatch.
    const focusSpy = vi.spyOn(handle, 'focus').mockImplementation(() => undefined);
    const setSelSpy = vi.spyOn(handle, 'setSelectionRange').mockImplementation(() => undefined);
    const scrollSpy = vi.spyOn(handle, 'scrollToIndex').mockImplementation(() => undefined);

    // "line 1\n" .. "line 9\n" take 7 chars each; "line 10".."line 19" take 8 each.
    const expected = 9 * 7 + 10 * 8;
    expect(handle.value.slice(expected, expected + 7)).toBe('line 20');
    scrollSourceHandleToLine(handle, 20);

    expect(focusSpy).toHaveBeenCalledOnce();
    expect(setSelSpy).toHaveBeenCalledWith(expected, expected);
    expect(scrollSpy).toHaveBeenCalledWith(expected, { block: 'start' });
  });
});
