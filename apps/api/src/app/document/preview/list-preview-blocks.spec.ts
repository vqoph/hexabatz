import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { requireHexabatzCoreWasm } from 'ts-shared';

import { buildListPreviewBlocks } from './list-preview-blocks';

describe('buildListPreviewBlocks', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('returns empty blocks for empty or whitespace-only body', () => {
    expect(buildListPreviewBlocks(0, '').blocks).toEqual([]);
    expect(buildListPreviewBlocks(10, '   \n\n  ').blocks).toEqual([]);
  });

  it('parses heading and bold', () => {
    const md = '# Opening\n\nThe fog rolled in **before dawn**.\n';
    const preview = buildListPreviewBlocks(requireHexabatzCoreWasm().utf16Len(md), md);
    expect(preview.blocks).toHaveLength(2);
    expect(preview.blocks[0]).toEqual({
      kind: 'heading',
      level: 1,
      spans: [{ text: 'Opening' }],
    });
    const paragraph = preview.blocks[1];
    expect(paragraph?.kind).toBe('paragraph');
    expect(paragraph?.spans).toEqual([
      { text: 'The fog rolled in ' },
      { text: 'before dawn', bold: true },
      { text: '.' },
    ]);
  });

  it('clips at pagination boundary', () => {
    const page1 = '# Page one\n\nFirst paragraph.\n\n';
    const page2 = '## Page two\n\nSecond paragraph.\n';
    const md = `${page1}${page2}`;
    const breakPos = requireHexabatzCoreWasm().utf16Len(page1);
    const preview = buildListPreviewBlocks(breakPos, md);
    expect(preview.blocks).toHaveLength(2);
    expect(preview.blocks[0]?.kind).toBe('heading');
    expect(preview.blocks[0]).toMatchObject({ level: 1 });
    expect(preview.blocks[1]?.kind).toBe('paragraph');
    expect(preview.blocks.some((b) => b.kind === 'heading' && b.level === 2)).toBe(false);
  });

  it('clips differently for different break positions', () => {
    const md = '# Title\n\nAlpha beta gamma delta.\n\n## Later\n\nMore text.\n';
    const early = requireHexabatzCoreWasm().utf16Len('# Title\n\n');
    const late = requireHexabatzCoreWasm().utf16Len('# Title\n\nAlpha beta gamma delta.\n\n');
    expect(buildListPreviewBlocks(early, md).blocks).toHaveLength(1);
    expect(buildListPreviewBlocks(late, md).blocks).toHaveLength(2);
  });

  it('parses chapter marker on first page', () => {
    const md = '<!-- section: chapter title="Departure" -->\n\nBody text.\n';
    const preview = buildListPreviewBlocks(requireHexabatzCoreWasm().utf16Len(md), md);
    expect(preview.blocks[0]).toEqual({
      kind: 'chapterMarker',
      spans: [{ text: 'Departure' }],
    });
  });

  it('parses list item and blockquote', () => {
    const md = '- First item\n\n> A quote\n';
    const preview = buildListPreviewBlocks(requireHexabatzCoreWasm().utf16Len(md), md);
    expect(preview.blocks).toHaveLength(2);
    expect(preview.blocks[0]).toMatchObject({ kind: 'listItem', ordered: false });
    expect(preview.blocks[1]?.kind).toBe('blockquote');
  });

  it('preserves single newlines across newline styles', () => {
    const cases: Array<[string, string[]]> = [
      [
        'Premiere ligne\nDeuxieme ligne\n\nTroisieme stance\n',
        ['Premiere ligne\nDeuxieme ligne', 'Troisieme stance'],
      ],
      [
        'Line one\nLine two\nLine three\nLine four\n',
        ['Line one\nLine two\nLine three\nLine four'],
      ],
      ['Alpha\r\nBeta\r\n\r\nGamma\r', ['Alpha\nBeta', 'Gamma']],
    ];
    for (const [md, expectedParagraphs] of cases) {
      const preview = buildListPreviewBlocks(requireHexabatzCoreWasm().utf16Len(md), md);
      expect(preview.blocks).toHaveLength(expectedParagraphs.length);
      for (const [i, expected] of expectedParagraphs.entries()) {
        const block = preview.blocks[i];
        expect(block?.kind).toBe('paragraph');
        const text = (block?.spans ?? []).map((s) => s.text).join('');
        expect(text).toBe(expected);
      }
    }
  });

  it('keeps dialogue marker when rendering as blockquote', () => {
    const md = '— Who goes there?\n';
    const preview = buildListPreviewBlocks(requireHexabatzCoreWasm().utf16Len(md), md);
    expect(preview.blocks).toHaveLength(1);
    expect(preview.blocks[0]?.kind).toBe('blockquote');
    const text = (preview.blocks[0]?.spans ?? []).map((s) => s.text).join('');
    expect(text).toContain('Who goes there?');
    expect(text.startsWith('\u{2014}') || text.startsWith('—')).toBe(true);
  });
});
