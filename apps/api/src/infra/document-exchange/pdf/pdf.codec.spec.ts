import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { publicationWithNotes, toExchange } from '@/app/document-exchange';
import { buildPdfDocumentHtml } from '../html';
import { resolveExportLayout } from '../export-layout';

jest.mock('./render-html-to-pdf', () => ({
  renderHtmlToPdf: jest.fn(),
}));

import { renderHtmlToPdf } from './render-html-to-pdf';
import { PdfDocumentCodec } from './pdf.codec';

describe('PdfDocumentCodec', () => {
  const mockRender = jest.mocked(renderHtmlToPdf);
  const codec = new PdfDocumentCodec();
  let doc: ReturnType<typeof toExchange>;

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
    doc = toExchange(publicationWithNotes);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockRender.mockResolvedValue(new Uint8Array(Buffer.from(`%PDF-1.4 mock${'x'.repeat(100)}`)));
  });

  it('is export-only pdf', () => {
    expect(codec.format).toBe('pdf');
    expect(codec.supportsImport).toBe(false);
    expect('import' in codec).toBe(false);
  });

  it('export builds HTML and delegates to renderHtmlToPdf', async () => {
    const bytes = await codec.export(doc);
    const layout = resolveExportLayout(doc.meta);
    const expectedHtml = buildPdfDocumentHtml(doc);

    expect(mockRender).toHaveBeenCalledTimes(1);
    expect(mockRender).toHaveBeenCalledWith(expectedHtml, {
      geometry: layout.geometry,
      layout,
    });
    expect(Buffer.from(bytes.subarray(0, 4)).toString('utf8')).toBe('%PDF');
  });

  it('feeds puppeteer HTML that includes chapter endnotes', () => {
    const html = buildPdfDocumentHtml(doc);
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('chapter-endnotes');
    expect(html).toContain('fnref-');
    expect(html).toContain('Harbor lamps');
    expect(html).not.toContain('class="footnotes"');
  });
});
