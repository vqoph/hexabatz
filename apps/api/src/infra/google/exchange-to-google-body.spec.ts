import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { publicationWithNotes, publicationWithNotesIds, toExchange } from '@/app/document-exchange';
import { buildGoogleBodyFromExchange, FOOTNOTE_MARKER } from './exchange-to-google-body';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

describe('buildGoogleBodyFromExchange', () => {
  it('emits H1 titles and footnote markers for citations', () => {
    const ir = toExchange(publicationWithNotes);
    const built = buildGoogleBodyFromExchange(ir);

    expect(built.headings).toEqual([
      { start: 0, end: 'Departure'.length },
      expect.objectContaining({ end: expect.any(Number) }),
    ]);
    expect(built.text).toContain('Departure\n');
    expect(built.text).toContain('The Letter\n');
    expect(built.text).toContain(FOOTNOTE_MARKER(publicationWithNotesIds.citedHarbor));
    expect(built.text).toContain(FOOTNOTE_MARKER(publicationWithNotesIds.citedClara));
    expect(built.text).not.toContain('](note:');

    expect(built.footnotes.map((f) => f.noteId)).toEqual([
      publicationWithNotesIds.citedHarbor,
      publicationWithNotesIds.citedClara,
    ]);
    expect(built.footnotes[0]?.body).toContain('Harbor lamps');
  });
});
