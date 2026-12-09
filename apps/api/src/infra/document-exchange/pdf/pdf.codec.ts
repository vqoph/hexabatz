import type { ExchangeDocument } from '@/app/document-exchange';
import { DocumentCodecPort } from '@/app/document-exchange';
import { resolveExportLayout } from '../export-layout';
import { buildPdfDocumentHtml } from '../html';
import { renderHtmlToPdf } from './render-html-to-pdf';

/**
 * Export-only PDF codec: IR → destination HTML → measure → paginateDocument →
 * fixed sheets → Puppeteer `page.pdf()`.
 *
 * Page size / margins / body font follow `doc.meta.pageLayout` + `typography`.
 * Cover is front matter; destination folio count comes from `paginateDocument`.
 */
export class PdfDocumentCodec extends DocumentCodecPort {
  readonly format = 'pdf' as const;
  readonly supportsImport = false;

  async export(doc: ExchangeDocument): Promise<Uint8Array> {
    const layout = resolveExportLayout(doc.meta);
    const html = buildPdfDocumentHtml(doc);
    return renderHtmlToPdf(html, { geometry: layout.geometry, layout });
  }
}
