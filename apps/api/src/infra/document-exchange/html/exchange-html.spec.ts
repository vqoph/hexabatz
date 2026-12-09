import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { publicationWithNotes, publicationWithNotesIds, toExchange } from '@/app/document-exchange';
import { buildPdfDocumentHtml, planNoteCitations, renderMarkdownBlocks } from './';

describe('document-exchange html helpers', () => {
  let doc: ReturnType<typeof toExchange>;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
    doc = toExchange(publicationWithNotes);
  });

  it('plans cited notes per chapter with local numbering', () => {
    const plan = planNoteCitations(doc);
    expect([...plan.numberById.keys()]).toEqual([
      publicationWithNotesIds.citedHarbor,
      publicationWithNotesIds.citedClara,
    ]);
    // Each chapter has one note → both display as 1 (pages-mode local numbers).
    expect(plan.numberById.get(publicationWithNotesIds.citedHarbor)).toBe(1);
    expect(plan.numberById.get(publicationWithNotesIds.citedClara)).toBe(1);
    expect(plan.cited).toHaveLength(2);
    expect(plan.footnotes).toEqual(plan.cited);
    expect(plan.byChapter).toEqual([
      { chapterIndex: 0, notes: [plan.cited[0]] },
      { chapterIndex: 1, notes: [plan.cited[1]] },
    ]);
  });

  it('renders note refs and emphasis in markdown blocks', () => {
    const plan = planNoteCitations(doc);
    const html = renderMarkdownBlocks(
      'Hello **world** [1](note:11111111-1111-4111-8111-111111111111).',
      {
        numberById: plan.numberById,
        renderNoteRef: (_id, n) => `<sup>${n}</sup>`,
      },
    );
    expect(html).toContain('<strong>world</strong>');
    expect(html).toContain('<sup>1</sup>');
  });

  it('builds PDF HTML with cover, chapter sheets, and endnotes (no Contents page)', () => {
    const html = buildPdfDocumentHtml(doc);
    expect(html).toContain('class="cover"');
    expect(html).toContain('class="cover-title"');
    expect(html).toContain('Publication with notes');
    expect(html).toContain('id="destination-flow"');
    expect(html).toContain('class="destination-page"');
    expect(html).not.toContain('class="toc"');
    expect(html).not.toContain('Contents');
    expect(html).toContain('id="chapter-0"');
    expect(html).toContain('id="chapter-1"');
    expect(html).toContain('class="chapter-title-sheet"');
    expect(html).toContain('class="chapter-title"');
    expect(html).toContain('Departure');
    expect(html).toContain('The Letter');
    expect(html).toContain('class="chapter-body"');
    expect(html).toContain('class="chapter-endnotes"');
    expect(html).toContain(`id="fn-${publicationWithNotesIds.citedHarbor}"`);
    expect(html).toContain(`id="fn-${publicationWithNotesIds.citedClara}"`);
    expect(html).toContain(`href="#fnref-${publicationWithNotesIds.citedHarbor}"`);
    expect(html).toContain(`href="#fn-${publicationWithNotesIds.citedHarbor}"`);
    expect(html).toContain(`id="fnref-${publicationWithNotesIds.citedHarbor}"`);
    expect(html).toContain('Harbor lamps');
    expect(html).not.toContain('class="footnotes"');
    // Endnotes sit inside chapter sections, not after all chapters.
    const firstEndnotes = html.indexOf('class="chapter-endnotes"');
    const secondChapter = html.indexOf('data-chapter-index="1"');
    expect(firstEndnotes).toBeGreaterThan(-1);
    expect(firstEndnotes).toBeLessThan(secondChapter);
    // Cover is front matter before destination folio flow.
    expect(html.indexOf('class="cover"')).toBeLessThan(html.indexOf('id="destination-flow"'));
  });

  it('anchors nested ATX headings for PDF bookmarks', () => {
    const withHeadings = toExchange({
      ...publicationWithNotes,
      body: [
        '<!-- section: chapter title="Departure" -->',
        '',
        '## Harbor',
        '',
        'The quay was quiet.',
        '',
        '<!-- section: chapter title="The Letter" -->',
        '',
        '### Postscript',
        '',
        'No reply came.',
        '',
      ].join('\n'),
      notes: [],
    });
    const html = buildPdfDocumentHtml(withHeadings);
    expect(html).toContain('id="heading-0"');
    expect(html).toContain('id="heading-1"');
    expect(html).toContain('>Harbor</h2>');
    expect(html).toContain('>Postscript</h3>');
  });

  it('renders note-body markdown (emphasis and lists) in chapter endnotes', () => {
    const withMarkdownNotes = toExchange({
      ...publicationWithNotes,
      notes: publicationWithNotes.notes.map((note) =>
        note.id === publicationWithNotesIds.citedHarbor
          ? {
              ...note,
              body: 'Harbor lamps were **counted**.\n\n- municipal\n- property',
            }
          : note,
      ),
    });
    const html = buildPdfDocumentHtml(withMarkdownNotes);
    expect(html).toContain('<strong>counted</strong>');
    expect(html).toContain('<ul>');
    expect(html).toContain('<li>municipal</li>');
    expect(html).toContain('class="chapter-endnote__body"');
  });

  it('includes author on the cover when meta.author is set', () => {
    const withAuthor = toExchange({ ...publicationWithNotes, author: 'Clara Vale' });
    const html = buildPdfDocumentHtml(withAuthor);
    expect(html).toContain('class="cover-author"');
    expect(html).toContain('Clara Vale');
    expect(html).toContain('class="cover-rule"');
  });

  it('omits cover author and rule markup when meta.author is absent', () => {
    const html = buildPdfDocumentHtml(doc);
    expect(html).not.toContain('class="cover-author"');
    expect(html).not.toContain('class="cover-rule"');
  });

  it('sets html lang via resolveTypographyLocaleId', () => {
    expect(buildPdfDocumentHtml(toExchange({ ...publicationWithNotes, language: 'fr' }))).toContain(
      '<html lang="fr">',
    );
    expect(buildPdfDocumentHtml(toExchange({ ...publicationWithNotes, language: 'en' }))).toContain(
      '<html lang="en">',
    );
    // Unknown / missing language falls back through the shared locale resolver.
    expect(buildPdfDocumentHtml(toExchange({ ...publicationWithNotes, language: 'de' }))).toMatch(
      /<html lang="(en|fr)">/,
    );
  });
});
