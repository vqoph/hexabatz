import { DIALOGUE_MARK } from 'ts-shared';
import { isDialogueParagraph, renderMarkdownBlocks, stripDialogueMarker } from './markdown-to-html';
import { buildPdfDocumentHtml } from './exchange-html';
import { publicationWithNotes, toExchange } from '@/app/document-exchange';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';

describe('dialogue markup', () => {
  const emptyPlan = {
    numberById: new Map<string, number>(),
    renderNoteRef: () => '',
  };

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('detects — and --- dialogue lines', () => {
    expect(isDialogueParagraph(`${DIALOGUE_MARK} Hello`)).toBe(true);
    expect(isDialogueParagraph('--- Hello')).toBe(true);
    expect(isDialogueParagraph('- list item')).toBe(false);
    expect(isDialogueParagraph('---- not dialogue')).toBe(false);
  });

  it('emits p.document-dialogue without a literal em dash in text', () => {
    const html = renderMarkdownBlocks(`${DIALOGUE_MARK} She waited.`, emptyPlan);
    expect(html).toContain('class="document-dialogue"');
    expect(html).toContain('data-testid="document-dialogue"');
    expect(html).toContain('She waited.');
    expect(html).not.toContain(`${DIALOGUE_MARK} She`);
    expect(html).not.toContain('>—');
    expect(stripDialogueMarker(`${DIALOGUE_MARK} She waited.`)).toBe('She waited.');
  });

  it('emits one dialogue paragraph per line when blank lines are missing', () => {
    const html = renderMarkdownBlocks(
      [`${DIALOGUE_MARK} First.`, `${DIALOGUE_MARK} Second.`].join('\n'),
      emptyPlan,
    );
    expect(html.match(/class="document-dialogue"/g)).toHaveLength(2);
    expect(html).toContain('First.');
    expect(html).toContain('Second.');
    expect(html).not.toMatch(/document-dialogue"[^>]*>\s*—/);
  });

  it('splits prose+dialogue hard-breaks and mid-paragraph merged turns', () => {
    const mixed = renderMarkdownBlocks(
      `Prose end.\n${DIALOGUE_MARK} Alone on next hard line.`,
      emptyPlan,
    );
    expect(mixed).toContain('<p>Prose end.</p>');
    expect(mixed.match(/class="document-dialogue"/g)).toHaveLength(1);
    expect(mixed).toContain('Alone on next hard line.');

    const merged = renderMarkdownBlocks(
      `lunettes noires. ${DIALOGUE_MARK} Stop ! ${DIALOGUE_MARK} Surtout pas !`,
      emptyPlan,
    );
    expect(merged).toContain('<p>lunettes noires.</p>');
    expect(merged.match(/class="document-dialogue"/g)).toHaveLength(2);
    expect(merged).toContain('Stop !');
    expect(merged).toContain('Surtout pas !');
    expect(merged).not.toMatch(/lunettes noires\.\s*—/);
  });

  it('PDF HTML for dialogue chapters uses document-dialogue class', () => {
    const doc = toExchange({
      ...publicationWithNotes,
      body: [
        '<!-- section: chapter title="Talk" -->',
        '',
        `${DIALOGUE_MARK} Good evening.`,
        '',
        'The quay was quiet.',
        '',
      ].join('\n'),
      notes: [],
    });
    const html = buildPdfDocumentHtml(doc);
    expect(html).toContain('class="document-dialogue"');
    expect(html).toContain('Good evening.');
    expect(html).not.toMatch(/<p class="document-dialogue"[^>]*>\s*—/);
  });
});
