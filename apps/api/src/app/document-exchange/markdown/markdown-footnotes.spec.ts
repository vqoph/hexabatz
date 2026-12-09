import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { publicationWithNotes } from '../__fixtures__/publication-with-notes';
import { fromFootnotesMarkdown, toFootnotesMarkdown } from './markdown-footnotes';
import { toExchange } from './mt-markdown';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

describe('toFootnotesMarkdown', () => {
  it('keeps chapter markers and emits GFM footnotes in citation order', () => {
    const md = toFootnotesMarkdown(toExchange(publicationWithNotes));

    expect(md).toContain('<!-- section: chapter title="Departure" -->');
    expect(md).toContain('<!-- section: chapter title="The Letter" -->');
    expect(md).toContain('[^1]');
    expect(md).toContain('[^2]');
    expect(md).toContain('[^1]: Harbor lamps were counted as municipal property after 1887.');
    expect(md).toContain('[^2]: Clara stood while reading — vigilance, not haste.');
  });

  it('formats multi-line footnote bodies with indented continuations', () => {
    const md = toFootnotesMarkdown({
      meta: {},
      chapters: [{ title: null, markdown: 'See [1](note:n1).' }],
      notes: [{ id: 'n1', body: 'Line one\nLine two' }],
    });

    expect(md).toContain('[^1]: Line one\n    Line two');
  });
});

describe('fromFootnotesMarkdown', () => {
  it('remaps GFM labels to fresh note ids', () => {
    const footnotesMd = toFootnotesMarkdown(toExchange(publicationWithNotes));
    let nextId = 0;
    const { document, idRemap } = fromFootnotesMarkdown(footnotesMd, {
      createNoteId: () => `imported-note-${++nextId}`,
      now: () => '2026-09-23T00:00:00.000Z',
    });

    expect(idRemap.get('1')).toBe('imported-note-1');
    expect(idRemap.get('2')).toBe('imported-note-2');
    expect(document.notes).toHaveLength(2);
    expect(document.notes.map((n) => n.id)).toEqual(['imported-note-1', 'imported-note-2']);
  });

  it('rewrites citations to note: links and preserves chapter markers', () => {
    const footnotesMd = toFootnotesMarkdown(toExchange(publicationWithNotes));
    let nextId = 0;
    const { document } = fromFootnotesMarkdown(footnotesMd, {
      createNoteId: () => `imported-note-${++nextId}`,
      now: () => '2026-09-23T00:00:00.000Z',
    });

    expect(document.chapters).toHaveLength(2);
    expect(document.chapters[0]?.title).toBe('Departure');
    expect(document.chapters[0]?.markdown).toContain('[1](note:imported-note-1)');
    expect(document.chapters[1]?.markdown).toContain('[2](note:imported-note-2)');
  });

  it('preserves cited note bodies under remapped ids', () => {
    const footnotesMd = toFootnotesMarkdown(toExchange(publicationWithNotes));
    let nextId = 0;
    const { document } = fromFootnotesMarkdown(footnotesMd, {
      createNoteId: () => `imported-note-${++nextId}`,
      now: () => '2026-09-23T00:00:00.000Z',
    });

    const byId = new Map(document.notes.map((n) => [n.id, n]));
    expect(byId.get('imported-note-1')?.body).toBe(
      'Harbor lamps were counted as municipal property after 1887.',
    );
    expect(byId.get('imported-note-2')?.body).toBe(
      'Clara stood while reading — vigilance, not haste.',
    );
  });

  it('ignores footnote definitions that are never cited', () => {
    const { document, idRemap } = fromFootnotesMarkdown(
      'Prose without citation.\n\n[^alone]: Unused definition\n',
      {
        createNoteId: () => 'unused-note',
        now: () => '2026-09-23T00:00:00.000Z',
      },
    );

    expect(idRemap.size).toBe(0);
    expect(document.notes).toEqual([]);
  });
});
