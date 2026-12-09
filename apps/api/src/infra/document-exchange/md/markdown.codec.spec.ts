import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { toExchange } from '@/app/document-exchange/markdown/mt-markdown';
import { publicationWithNotes } from '@/app/document-exchange/__fixtures__/publication-with-notes';
import { MarkdownDocumentCodec } from './markdown.codec';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

describe('MarkdownDocumentCodec', () => {
  const codec = new MarkdownDocumentCodec();

  it('reports md + supportsImport', () => {
    expect(codec.format).toBe('md');
    expect(codec.supportsImport).toBe(true);
  });

  it('round-trips footnotes markdown (cited notes)', async () => {
    const original = toExchange(publicationWithNotes);
    const bytes = await codec.export(original);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('[^1]');
    expect(text).toMatch(/\[\^1\]:/);

    const imported = await codec.import(bytes);
    expect(imported.chapters.length).toBe(original.chapters.length);
    expect(imported.notes.length).toBe(2);
    // Import remaps note ids
    expect(imported.notes.map((n) => n.id)).not.toEqual(original.notes.map((n) => n.id));
  });
});
