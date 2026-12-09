import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import {
  publicationWithNotes,
  publicationWithNotesIds,
} from '../__fixtures__/publication-with-notes';
import { fromExchange, toExchange } from './mt-markdown';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

describe('toExchange', () => {
  it('copies meta fields onto the IR', () => {
    const ir = toExchange({
      ...publicationWithNotes,
      author: 'Clara Vale',
      typography: 'inter',
      pageLayout: { preset: 'a4' },
    });

    expect(ir.meta).toEqual({
      title: publicationWithNotes.title,
      author: 'Clara Vale',
      language: publicationWithNotes.language,
      typography: 'inter',
      pageLayout: { preset: 'a4' },
    });
  });

  it('splits chapters on markers and omits an empty preamble', () => {
    const ir = toExchange(publicationWithNotes);

    expect(ir.chapters).toHaveLength(2);
    expect(ir.chapters[0]).toEqual({
      title: 'Departure',
      markdown:
        'The quay was quiet before dawn [1](note:11111111-1111-4111-8111-111111111111).\n\nFog gathered along the mole.',
    });
    expect(ir.chapters[1]).toEqual({
      title: 'The Letter',
      markdown:
        'She unfolded the page twice [2](note:22222222-2222-4222-8222-222222222222).\n\nNo reply came with the morning packet.',
    });
  });

  it('clones notes', () => {
    const ir = toExchange(publicationWithNotes);
    expect(ir.notes.map((n) => n.id)).toEqual([
      publicationWithNotesIds.citedHarbor,
      publicationWithNotesIds.citedClara,
    ]);
  });

  it('treats content before the first marker as a preamble chapter', () => {
    const ir = toExchange({
      body: 'Preamble line.\n\n<!-- section: chapter title="One" -->\n\nBody.\n',
      notes: [],
    });

    expect(ir.chapters).toEqual([
      { title: null, markdown: 'Preamble line.' },
      { title: 'One', markdown: 'Body.' },
    ]);
  });
});

describe('fromExchange', () => {
  it('round-trips publication-with-notes body, notes, and meta', () => {
    const back = fromExchange(toExchange(publicationWithNotes));

    expect(back.title).toBe(publicationWithNotes.title);
    expect(back.language).toBe(publicationWithNotes.language);
    expect(back.body).toBe(publicationWithNotes.body);
    expect(back.notes).toEqual(publicationWithNotes.notes);
  });

  it('fills missing note timestamps with the epoch placeholder', () => {
    const back = fromExchange({
      meta: {},
      chapters: [{ title: null, markdown: 'Hello.' }],
      notes: [{ id: 'n1', body: 'Note body' }],
    });

    expect(back.notes[0]).toEqual({
      id: 'n1',
      body: 'Note body',
      createdAt: '1970-01-01T00:00:00.000Z',
      updatedAt: '1970-01-01T00:00:00.000Z',
    });
  });

  it('re-emits canonical chapter markers', () => {
    const back = fromExchange({
      meta: {},
      chapters: [
        { title: 'Alpha', markdown: 'First.' },
        { title: 'Beta', markdown: 'Second.' },
      ],
      notes: [],
    });

    expect(back.body).toBe(
      [
        '<!-- section: chapter title="Alpha" -->',
        '',
        'First.',
        '',
        '<!-- section: chapter title="Beta" -->',
        '',
        'Second.',
        '',
      ].join('\n'),
    );
  });
});
