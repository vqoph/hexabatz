/**
 * @vitest-environment happy-dom
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Editor } from '@tiptap/react';
import type { DocumentFindMatch } from 'ts-shared';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';

const calls: string[] = [];

vi.mock('../editWindow/pageFlowSettle', () => ({
  pageFlowSettle: vi.fn(async () => {
    calls.push('settle');
  }),
}));
vi.mock('../reader/viewportAnchor', () => ({
  scrollPosToViewportOffset: vi.fn(() => {
    calls.push('scroll');
  }),
}));

import { scrollPosToViewportOffset } from '../reader/viewportAnchor';
import { buildVisualHighlightMeta, scrollToFindMatch } from './documentFindHighlight';

function fakeEditor(): Editor {
  const run = vi.fn();
  const chain = { setTextSelection: vi.fn(() => ({ run })) };
  return {
    chain: () => chain,
    state: {
      doc: {
        content: { size: 100 },
        textContent: 'x'.repeat(100),
        descendants: (fn: (node: { isText: boolean; text?: string }, pos: number) => boolean) => {
          fn({ isText: true, text: 'x'.repeat(100) }, 0);
        },
      },
    },
    view: {
      state: { doc: { content: { size: 100 } } },
      coordsAtPos: () => ({ top: 120, bottom: 140, left: 0, right: 0 }),
      dom: {},
    },
  } as unknown as Editor;
}

function scrollRoot(viewMode: 'pages' | 'scroll'): HTMLElement {
  const element = document.createElement('div');
  element.setAttribute('data-view-mode', viewMode);
  return element;
}

const match: DocumentFindMatch = { segments: [{ location: 10, length: 4 }] };
const meta = {
  matches: [match],
  activeIndex: 0,
  mountedStart: 0,
  mountedLength: 100,
  fullUtf16Length: 100,
};

describe('scrollToFindMatch', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('sets selection and scrolls without focusing the editor', async () => {
    const focus = vi.fn().mockReturnThis();
    const setTextSelection = vi.fn().mockReturnThis();
    const run = vi.fn();
    const chain = vi.fn(() => ({ focus, setTextSelection, run }));

    const editor = {
      chain,
      state: {
        doc: {
          content: { size: 100 },
          textContent: 'x'.repeat(100),
          descendants: (fn: (node: { isText: boolean; text?: string }, pos: number) => boolean) => {
            fn({ isText: true, text: 'x'.repeat(100) }, 0);
          },
        },
      },
      view: {
        state: { doc: { content: { size: 100 } } },
        coordsAtPos: () => ({ top: 120, bottom: 140, left: 0, right: 0 }),
        dom: {},
      },
    } as never;

    scrollToFindMatch(editor, scrollRoot('scroll'), meta, match);

    expect(chain).toHaveBeenCalled();
    expect(setTextSelection).toHaveBeenCalled();
    expect(run).toHaveBeenCalled();
    expect(focus).not.toHaveBeenCalled();

    await Promise.resolve();
    expect(scrollPosToViewportOffset).toHaveBeenCalled();
  });

  it('pages mode: settle, scroll once, settle again, then onPositioned', async () => {
    const onPositioned = vi.fn(() => calls.push('positioned'));

    scrollToFindMatch(fakeEditor(), scrollRoot('pages'), meta, match, { onPositioned });
    await vi.waitFor(() => expect(onPositioned).toHaveBeenCalled());

    expect(calls).toEqual(['settle', 'scroll', 'settle', 'positioned']);
  });

  it('scroll mode: scrolls immediately without waiting for page-flow', async () => {
    const onPositioned = vi.fn(() => calls.push('positioned'));

    scrollToFindMatch(fakeEditor(), scrollRoot('scroll'), meta, match, { onPositioned });
    await vi.waitFor(() => expect(onPositioned).toHaveBeenCalled());

    expect(calls).toEqual(['scroll', 'positioned']);
  });
});

describe('buildVisualHighlightMeta', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('maps markdown-absolute active match onto TipTap textContent offsets', () => {
    const tipTapText = 'hello needle world';
    const absoluteMatches: DocumentFindMatch[] = [{ segments: [{ location: 10_000, length: 6 }] }];
    const editor = {
      state: {
        doc: {
          textContent: tipTapText,
          content: { size: tipTapText.length },
          descendants: (fn: (node: { isText: boolean; text?: string }, pos: number) => boolean) => {
            fn({ isText: true, text: tipTapText }, 0);
          },
        },
      },
    } as never;

    const visual = buildVisualHighlightMeta({
      editor,
      editWindow: {
        mountedAbsoluteRange: { location: 10_000, length: tipTapText.length },
      } as never,
      absoluteMatches,
      activeIndex: 0,
      query: 'needle',
      caseSensitive: false,
      fullMarkdownUtf16Length: 50_000,
    });

    expect(visual.mountedStart).toBe(0);
    expect(visual.matches.length).toBeGreaterThan(0);
    expect(visual.matches[0].segments[0].location).toBe(tipTapText.indexOf('needle'));
  });
});
