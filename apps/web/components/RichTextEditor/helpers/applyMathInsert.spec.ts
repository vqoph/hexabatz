import { describe, expect, it, vi } from 'vitest';
import type { Editor } from '@tiptap/react';
import { applyMathInsert } from './applyMathInsert';

type ChainCalls = {
  focus: ReturnType<typeof vi.fn>;
  updateMathInline: ReturnType<typeof vi.fn>;
  insertMathInline: ReturnType<typeof vi.fn>;
  updateMathBlock: ReturnType<typeof vi.fn>;
  insertMathBlock: ReturnType<typeof vi.fn>;
  deleteSelection: ReturnType<typeof vi.fn>;
  run: ReturnType<typeof vi.fn>;
};

function createEditor(active: 'none' | 'mathInline' | 'mathBlock'): {
  editor: Editor;
  chain: ChainCalls;
} {
  const chain: ChainCalls = {
    focus: vi.fn(),
    updateMathInline: vi.fn(),
    insertMathInline: vi.fn(),
    updateMathBlock: vi.fn(),
    insertMathBlock: vi.fn(),
    deleteSelection: vi.fn(),
    run: vi.fn(() => true),
  };

  for (const key of Object.keys(chain) as (keyof ChainCalls)[]) {
    if (key === 'run') continue;
    chain[key].mockReturnValue(chain);
  }

  const editor = {
    isActive: (name: string) => name === active,
    chain: () => chain,
  } as unknown as Editor;

  return { editor, chain };
}

describe('applyMathInsert', () => {
  it('inserts inline math when nothing is selected', () => {
    const { editor, chain } = createEditor('none');
    applyMathInsert(editor, 'x^2', 'inline');
    expect(chain.insertMathInline).toHaveBeenCalledWith('x^2');
    expect(chain.updateMathInline).not.toHaveBeenCalled();
    expect(chain.deleteSelection).not.toHaveBeenCalled();
  });

  it('updates inline math when caret is in mathInline', () => {
    const { editor, chain } = createEditor('mathInline');
    applyMathInsert(editor, 'y', 'inline');
    expect(chain.updateMathInline).toHaveBeenCalledWith('y');
    expect(chain.insertMathInline).not.toHaveBeenCalled();
  });

  it('converts block math to inline by delete + insert', () => {
    const { editor, chain } = createEditor('mathBlock');
    applyMathInsert(editor, 'z', 'inline');
    expect(chain.deleteSelection).toHaveBeenCalled();
    expect(chain.insertMathInline).toHaveBeenCalledWith('z');
    expect(chain.updateMathInline).not.toHaveBeenCalled();
  });

  it('inserts block math when nothing is selected', () => {
    const { editor, chain } = createEditor('none');
    applyMathInsert(editor, 'E=mc^2', 'display');
    expect(chain.insertMathBlock).toHaveBeenCalledWith('E=mc^2');
    expect(chain.updateMathBlock).not.toHaveBeenCalled();
  });

  it('updates block math when caret is in mathBlock', () => {
    const { editor, chain } = createEditor('mathBlock');
    applyMathInsert(editor, 'a', 'display');
    expect(chain.updateMathBlock).toHaveBeenCalledWith('a');
    expect(chain.insertMathBlock).not.toHaveBeenCalled();
  });

  it('converts inline math to block by delete + insert', () => {
    const { editor, chain } = createEditor('mathInline');
    applyMathInsert(editor, 'b', 'display');
    expect(chain.deleteSelection).toHaveBeenCalled();
    expect(chain.insertMathBlock).toHaveBeenCalledWith('b');
    expect(chain.updateMathBlock).not.toHaveBeenCalled();
  });
});
