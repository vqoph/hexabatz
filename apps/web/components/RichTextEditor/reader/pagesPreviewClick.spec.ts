/**
 * @vitest-environment happy-dom
 */
import { describe, expect, it } from 'vitest';
import type { EditorView } from '@tiptap/pm/view';
import { DOCUMENT_INTERACTIVE_ATTR } from '../helpers/documentInteractive';
import { isPagesPreviewInteractiveTarget, resolvePagesPreviewClick } from './pagesPreviewClick';

describe('isPagesPreviewInteractiveTarget', () => {
  it('ignores note links and endnote chrome', () => {
    const note = document.createElement('a');
    note.setAttribute(DOCUMENT_INTERACTIVE_ATTR, '');
    expect(isPagesPreviewInteractiveTarget(note)).toBe(true);

    const endnote = document.createElement('button');
    endnote.setAttribute(DOCUMENT_INTERACTIVE_ATTR, '');
    expect(isPagesPreviewInteractiveTarget(endnote)).toBe(true);

    const plain = document.createElement('p');
    plain.textContent = 'hello';
    expect(isPagesPreviewInteractiveTarget(plain)).toBe(false);
  });
});

describe('resolvePagesPreviewClick', () => {
  it('returns null outside pages mode', () => {
    const canvas = document.createElement('div');
    canvas.className = 'document-page-canvas';
    canvas.setAttribute('data-view-mode', 'scroll');
    const view = {
      posAtCoords: () => ({ pos: 10 }),
      coordsAtPos: () => ({ top: 120 }),
      state: { doc: { content: { size: 100 } } },
    } as unknown as EditorView;

    expect(resolvePagesPreviewClick(view, canvas, 40, 80)).toBeNull();
  });

  it('uses TipTap hit-testing in single pages mode', () => {
    const canvas = document.createElement('div');
    canvas.className = 'document-page-canvas';
    canvas.setAttribute('data-view-mode', 'pages');
    canvas.setAttribute('data-pages-layout', 'single');
    Object.defineProperty(canvas, 'getBoundingClientRect', {
      value: () => ({ top: 100, left: 0, right: 400, bottom: 700, width: 400, height: 600 }),
    });

    const view = {
      posAtCoords: ({ left, top }: { left: number; top: number }) =>
        left === 50 && top === 200 ? { pos: 42 } : null,
      coordsAtPos: (pos: number) => (pos === 42 ? { top: 180 } : { top: 0 }),
      state: { doc: { content: { size: 100 } } },
    } as unknown as EditorView;

    expect(resolvePagesPreviewClick(view, canvas, 50, 200)).toEqual({
      pos: 42,
      offsetFromTop: 80,
    });
  });

  it('maps facing sheet geometry onto the hidden source', () => {
    const canvas = document.createElement('div');
    canvas.className = 'document-page-canvas';
    canvas.setAttribute('data-view-mode', 'pages');
    canvas.setAttribute('data-pages-layout', 'facing');

    const stack = document.createElement('div');
    stack.className = 'document-page-canvas__stack';
    const sheet = document.createElement('div');
    sheet.className = 'document-page-sheet';
    sheet.dataset.pageIndex = '2';
    Object.defineProperty(sheet, 'getBoundingClientRect', {
      value: () => ({ top: 200, left: 10, right: 210, bottom: 500, width: 200, height: 300 }),
    });
    stack.append(sheet);

    const source = document.createElement('div');
    source.className = 'document-tiptap-shell';
    source.setAttribute('data-facing-source', 'true');
    Object.defineProperty(source, 'getBoundingClientRect', {
      value: () => ({ top: 0, left: 0, right: 200, bottom: 2000, width: 200, height: 2000 }),
    });

    canvas.append(stack, source);
    Object.defineProperty(canvas, 'getBoundingClientRect', {
      value: () => ({ top: 0, left: 0, right: 400, bottom: 600, width: 400, height: 600 }),
    });

    const originalGetComputedStyle = globalThis.getComputedStyle;
    globalThis.getComputedStyle = (() => ({
      getPropertyValue: (name: string) => {
        if (name === '--page-height') return '300';
        if (name === '--page-gap') return '24';
        return '';
      },
    })) as unknown as typeof getComputedStyle;

    try {
      const view = {
        posAtCoords: ({ top }: { left: number; top: number }) => {
          // pageIndex 2 * 324 + yInPage(50) = 698
          return Math.abs(top - 698) < 1 ? { pos: 99 } : null;
        },
        coordsAtPos: (pos: number) => (pos === 99 ? { top: 250 } : { top: 0 }),
        state: { doc: { content: { size: 200 } } },
      } as unknown as EditorView;

      expect(resolvePagesPreviewClick(view, canvas, 100, 250)).toEqual({
        pos: 99,
        offsetFromTop: 250,
      });
    } finally {
      globalThis.getComputedStyle = originalGetComputedStyle;
    }
  });
});
