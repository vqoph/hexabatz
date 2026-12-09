import { describe, expect, it } from 'vitest';
import { createRef, type RefObject } from 'react';
import { getDocumentFindSelectionText } from './documentFindSelection';
import type { SourceEditorHandle } from '../hooks/source/sourceEditorHandle';

function mockHandle(partial: {
  selectionStart: number;
  selectionEnd: number;
  value: string;
}): SourceEditorHandle {
  return partial as SourceEditorHandle;
}

describe('getDocumentFindSelectionText', () => {
  it('returns null for empty source selection', () => {
    const sourceEditorRef = {
      current: mockHandle({
        selectionStart: 3,
        selectionEnd: 3,
        value: 'hello world',
      }),
    } as RefObject<SourceEditorHandle | null>;
    expect(
      getDocumentFindSelectionText({
        mode: 'source',
        editor: null,
        sourceEditorRef,
      }),
    ).toBeNull();
  });

  it('returns selected source text', () => {
    const sourceEditorRef = {
      current: mockHandle({
        selectionStart: 0,
        selectionEnd: 5,
        value: 'hello world',
      }),
    } as RefObject<SourceEditorHandle | null>;
    expect(
      getDocumentFindSelectionText({
        mode: 'source',
        editor: null,
        sourceEditorRef,
      }),
    ).toBe('hello');
  });

  it('returns null when source handle is missing', () => {
    expect(
      getDocumentFindSelectionText({
        mode: 'source',
        editor: null,
        sourceEditorRef: createRef(),
      }),
    ).toBeNull();
  });

  it('returns TipTap selection text in visual mode', () => {
    const editor = {
      state: {
        selection: { from: 0, to: 5, empty: false },
        doc: {
          textBetween: (from: number, to: number) => 'hello world'.slice(from, to),
        },
      },
    };
    expect(
      getDocumentFindSelectionText({
        mode: 'visual',
        editor: editor as never,
        sourceEditorRef: createRef(),
      }),
    ).toBe('hello');
  });

  it('returns null for empty TipTap selection', () => {
    const editor = {
      state: {
        selection: { from: 3, to: 3, empty: true },
        doc: { textBetween: () => '' },
      },
    };
    expect(
      getDocumentFindSelectionText({
        mode: 'visual',
        editor: editor as never,
        sourceEditorRef: createRef(),
      }),
    ).toBeNull();
  });
});
