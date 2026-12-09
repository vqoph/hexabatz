import { describe, expect, it } from 'vitest';
import {
  alignedScrollTop,
  scrollPosToViewportOffset,
  withPreservedCanvasScroll,
} from './viewportAnchor';
import type { EditorView } from '@tiptap/pm/view';

describe('alignedScrollTop', () => {
  it('scrolls down when the anchor sits too low after reflow', () => {
    expect(alignedScrollTop(400, 2000, 600, 120, 80)).toBe(440);
  });

  it('scrolls up when the anchor sits too high after reflow', () => {
    expect(alignedScrollTop(400, 2000, 600, 40, 80)).toBe(360);
  });

  it('clamps to the start of the document', () => {
    expect(alignedScrollTop(10, 2000, 600, 40, 80)).toBe(0);
  });

  it('clamps to the last visible range', () => {
    expect(alignedScrollTop(1300, 2000, 600, 200, 40)).toBe(1400);
  });

  it('does not scroll past the end of a short document', () => {
    expect(alignedScrollTop(0, 500, 600, 100, 0)).toBe(0);
  });
});

describe('scrollPosToViewportOffset', () => {
  it('sets scrollTop so the target sits at the requested offset', () => {
    const scrollRoot = {
      scrollTop: 400,
      scrollHeight: 2000,
      clientHeight: 600,
      scrollTo: () => {},
      getBoundingClientRect: () => ({ top: 100, height: 600 }),
      classList: { contains: () => false },
      getAttribute: () => null,
    } as unknown as HTMLElement;

    const view = {
      state: { doc: { content: { size: 100 } } },
      coordsAtPos: () => ({ top: 220 }),
    } as unknown as EditorView;

    scrollPosToViewportOffset(view, scrollRoot, 10, 8, 'instant');
    expect(scrollRoot.scrollTop).toBe(512);
  });

  it('remaps single-column coords onto the facing spread stack', () => {
    const pitch = 324; // PAGE_H(300) + GAP(24)
    const scrollRoot = {
      scrollTop: 0,
      scrollHeight: 5000,
      clientHeight: 600,
      classList: { contains: (name: string) => name === 'document-page-canvas' },
      getAttribute: (name: string) => {
        if (name === 'data-view-mode') return 'pages';
        if (name === 'data-pages-layout') return 'facing';
        if (name === 'data-page-count') return '5';
        return null;
      },
      getBoundingClientRect: () => ({ top: 0, height: 600 }),
      scrollTo: () => {},
    } as unknown as HTMLElement;

    const originalGetComputedStyle = globalThis.getComputedStyle;
    globalThis.getComputedStyle = (() => ({
      getPropertyValue: (name: string) => {
        if (name === '--page-height') return '300';
        if (name === '--page-gap') return '24';
        if (name === '--page-width') return '200';
        return '';
      },
    })) as unknown as typeof getComputedStyle;

    try {
      const view = {
        state: { doc: { content: { size: 100 } } },
        // Folio 5 starts at 4 * pitch in the hidden single-column source.
        coordsAtPos: () => ({ top: 4 * pitch }),
      } as unknown as EditorView;

      scrollPosToViewportOffset(view, scrollRoot, 10, 0, 'instant');
      expect(scrollRoot.scrollTop).toBe(2 * pitch);
      expect(scrollRoot.scrollTop).not.toBe(4 * pitch);
    } finally {
      globalThis.getComputedStyle = originalGetComputedStyle;
    }
  });
});

describe('withPreservedCanvasScroll', () => {
  it('restores canvas scrollTop after a decoration dispatch that clamped it to 0', () => {
    const canvas = {
      className: 'document-page-canvas',
      scrollTop: 840,
    };
    const view = {
      dom: {
        closest: (selector: string) => (selector === '.document-page-canvas' ? canvas : null),
      },
    } as unknown as EditorView;

    withPreservedCanvasScroll(view, () => {
      canvas.scrollTop = 0;
    });

    expect(canvas.scrollTop).toBe(840);
  });
});
