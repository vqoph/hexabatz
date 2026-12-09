import { beforeAll, describe, expect, it } from 'vitest';
import type { WasmDocumentEditWindowHandle } from 'ts-shared';
import { ensureHexabatzCoreWasmNode } from '@/lib/__tests__/load-core-wasm-node';
import { spliceLocalMarkdown } from './editWindowSplice';

function mockHandle(args: {
  fullContent: string;
  mountedMarkdown?: string;
  location?: number;
}): WasmDocumentEditWindowHandle {
  const mountedMarkdown = args.mountedMarkdown ?? args.fullContent;
  const state = {
    fullContent: args.fullContent,
    mountedMarkdown,
    mountedAbsoluteRange: {
      location: args.location ?? 0,
      length: mountedMarkdown.length,
    },
  };

  return {
    get fullContent() {
      return state.fullContent;
    },
    get mountedMarkdown() {
      return state.mountedMarkdown;
    },
    get mountedAbsoluteRange() {
      return state.mountedAbsoluteRange;
    },
    splice(local: string) {
      state.fullContent = `${state.fullContent.slice(0, state.mountedAbsoluteRange.location)}${local}${state.fullContent.slice(state.mountedAbsoluteRange.location + state.mountedAbsoluteRange.length)}`;
      state.mountedMarkdown = local;
      state.mountedAbsoluteRange = {
        location: state.mountedAbsoluteRange.location,
        length: local.length,
      };
    },
    replaceFullContent(full: string, location: number) {
      state.fullContent = full;
      state.mountedAbsoluteRange = {
        location,
        length: state.mountedMarkdown.length,
      };
    },
  } as WasmDocumentEditWindowHandle;
}

describe('spliceLocalMarkdown', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('returns unchanged when local matches editor baseline', () => {
    const win = mockHandle({
      fullContent: 'aaa\nbbb\nccc',
      mountedMarkdown: 'bbb',
      location: 4,
    });

    const result = spliceLocalMarkdown({
      win,
      localMarkdown: 'bbb',
      editorBaseline: 'bbb',
    });

    expect(result).toEqual({ kind: 'unchanged' });
    expect(win.fullContent).toBe('aaa\nbbb\nccc');
  });

  it('applies splice when local differs from baseline', () => {
    const win = mockHandle({
      fullContent: 'aaa\nbbb\nccc',
      mountedMarkdown: 'bbb',
      location: 4,
    });

    const result = spliceLocalMarkdown({
      win,
      localMarkdown: 'BBB',
      editorBaseline: 'bbb',
    });

    expect(result).toEqual({
      kind: 'applied',
      fullContent: 'aaa\nBBB\nccc',
      localMarkdown: 'BBB',
    });
  });

  it('rejects splice that shrinks assembled body sharply', () => {
    const mounted = 'a'.repeat(80);
    const win = mockHandle({
      fullContent: `${mounted}${'b'.repeat(20)}`,
      mountedMarkdown: mounted,
      location: 0,
    });

    const result = spliceLocalMarkdown({
      win,
      localMarkdown: 'c'.repeat(45),
      editorBaseline: mounted,
    });

    expect(result).toEqual({ kind: 'rejected' });
    expect(win.fullContent).toBe(`${mounted}${'b'.repeat(20)}`);
  });
});
