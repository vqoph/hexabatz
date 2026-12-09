import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { toExchange } from '@/app/document-exchange';
import { publicationWithNotes } from '@/app/document-exchange/__fixtures__/publication-with-notes';
import {
  buildPdfDocumentCss,
  buildEpubDocumentCss,
  loadDestinationPageCss,
  mmToCssPx,
  ptToCssPx,
  resolveExportLayout,
  resolvePdfPaintGeometry,
} from './export-layout';
import { buildPdfDocumentHtml } from './html';
import { PandocDocumentCodec, type PandocConvertOptions } from './pandoc';
import { buildPdfOptions } from './pdf/render-html-to-pdf';

const fakeReferenceDoc = async () => ({
  path: '/tmp/mt-fake-reference.docx',
  cleanup: async () => undefined,
});

describe('document export layout + typography', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('resolves a4 + inter into A4 geometry and Inter font signals', () => {
    const layout = resolveExportLayout({
      typography: 'inter',
      pageLayout: { preset: 'a4' },
    });

    expect(layout.geometry.widthMm).toBe(210);
    expect(layout.geometry.heightMm).toBe(297);
    expect(layout.geometry.marginTopMm).toBe(18);
    expect(layout.geometry.marginLeftMm).toBe(16);
    expect(layout.pageTypography.bodySizePt).toBe(11);
    expect(layout.fontFamilyName).toBe('Inter');
    expect(layout.fontFamilyCss).toContain('Inter');
  });

  it('resolves pocket defaults to 110×180mm and Literata', () => {
    const layout = resolveExportLayout({});
    expect(layout.geometry.widthMm).toBe(110);
    expect(layout.geometry.heightMm).toBe(180);
    expect(layout.pageTypography.bodySizePt).toBe(9);
    expect(layout.fontFamilyName).toBe('Literata');
    expect(layout.fontAltName).toBe('Times New Roman');
  });

  it('paint geometry matches web scale-1 rounded CSS px', () => {
    const { geometry, pageTypography } = resolveExportLayout({
      pageLayout: { preset: 'pocket' },
    });
    const paint = resolvePdfPaintGeometry(geometry);
    expect(paint.widthPx).toBe(mmToCssPx(110));
    expect(paint.heightPx).toBe(mmToCssPx(180));
    expect(paint.marginLeftPx).toBe(mmToCssPx(geometry.marginLeftMm));
    expect(paint.contentWidthPx).toBe(
      Math.round((paint.widthPx - paint.marginLeftPx - paint.marginRightPx) * 100) / 100,
    );
    expect(ptToCssPx(pageTypography.bodySizePt)).toBe(ptToCssPx(9));
  });

  it('maps OFL serifs to Times New Roman alt; sans has no DOCX altName', () => {
    expect(resolveExportLayout({ typography: 'source-serif-4' }).fontAltName).toBe(
      'Times New Roman',
    );
    expect(resolveExportLayout({ typography: 'libre-baskerville' }).fontAltName).toBe(
      'Times New Roman',
    );
    expect(resolveExportLayout({ typography: 'inter' }).fontAltName).toBeUndefined();
  });

  it('PDF HTML uses Fontsource faces + scale-1 px margins/font-size', () => {
    const doc = toExchange({
      ...publicationWithNotes,
      typography: 'source-serif-4',
      pageLayout: { preset: 'a4' },
    });
    const html = buildPdfDocumentHtml(doc);

    expect(html).toContain('size: 210mm 297mm');
    // Fixed sheets own margins via padding; @page margin is 0.
    expect(html).toMatch(/@page\s*\{[^}]*margin:\s*0/);
    expect(html).toContain('--page-margin-top:');
    expect(html).toContain('--page-body-size:');
    expect(html).toContain('Source Serif 4');
    // Data URLs — file:// is blocked under Puppeteer setContent (about:blank).
    expect(html).toContain('data:font/woff2;base64,');
    expect(html).toContain("format('woff2')");
    expect(html).not.toContain('file://');
    expect(html).toContain('font-display: block');
    expect(html).not.toContain('font-display: swap');
    expect(html).toMatch(/--page-body-size:\s*[\d.]+px/);
    expect(html).not.toContain('font-size: 11pt');
    expect(html).toMatch(/--document-body-font:\s*'Source Serif 4'/);
    expect(html).toContain('font-synthesis: none');
    expect(html).toContain('id="destination-flow"');
    expect(html).toContain('class="destination-page"');
    expect(html).toContain('.pdf-sheet__folio');
  });

  it('PDF CSS builder embeds Fontsource faces for jetbrains-mono', () => {
    const layout = resolveExportLayout({
      typography: 'jetbrains-mono',
      pageLayout: { preset: 'pocket' },
    });
    const css = buildPdfDocumentCss(layout);
    expect(css).toContain('size: 110mm 180mm');
    expect(css).toMatch(/@page\s*\{[^}]*margin:\s*0/);
    expect(css).toContain('JetBrains Mono');
    expect(css).toContain('data:font/woff2;base64,');
    expect(css).not.toContain('file://');
    expect(css).toContain('--page-body-size:');
    expect(css).toContain('.cover {');
    expect(css).toContain('.chapter-title-sheet {');
    expect(css).toContain('.chapter-endnotes');
    expect(css).toContain('.pdf-sheet {');
    expect(css).toContain('.pdf-sheet__folio');
    expect(css).not.toContain('.toc {');
    expect(css).toMatch(/min-height:\s*[\d.]+px/);
    expect(css).toContain('text-indent: 1.5em');
    expect(css).toContain('p.document-dialogue::before');
  });

  it('shared destination CSS paints dialogue hanging via ::before', () => {
    const shared = loadDestinationPageCss();
    expect(shared).toContain('p.document-dialogue');
    expect(shared).toContain('::before');
    expect(shared).toContain('\\2014\\00a0');
    expect(shared).toContain('text-indent: -1.35em');
    expect(shared).toContain('padding-left: 1.35em');
    expect(shared).toContain('p:not(.document-dialogue)');
    expect(shared).toMatch(/p:not\(\.document-dialogue\)\s*\{[^}]*text-indent:\s*1\.5em/s);
    expect(shared).toContain('.chapter-endnotes .chapter-endnote__body p');
    expect(shared).toMatch(
      /\.chapter-endnotes \.chapter-endnote__body p[\s\S]*?text-align:\s*left/,
    );
    const css = buildPdfDocumentCss(resolveExportLayout({}));
    expect(css).toContain(shared.trim().slice(0, 40));
    expect(css).toContain('p.document-dialogue');
    expect(css).toContain('text-indent: -1.35em');
  });

  it('buildPdfOptions passes resolved width/height and outline flags to Puppeteer', () => {
    const { geometry } = resolveExportLayout({ pageLayout: { preset: 'a4' } });
    const options = buildPdfOptions(geometry);
    expect(options.width).toBe('210mm');
    expect(options.height).toBe('297mm');
    expect(options.preferCSSPageSize).toBe(true);
    expect(options.outline).toBe(true);
    expect(options.tagged).toBe(true);
  });

  it('pandoc DOCX export passes --reference-doc (not LaTeX -V geometry)', async () => {
    const doc = toExchange({
      ...publicationWithNotes,
      typography: 'inter',
      pageLayout: { preset: 'a4' },
    });
    const calls: PandocConvertOptions[] = [];
    const codec = new PandocDocumentCodec('docx', {
      createReferenceDoc: fakeReferenceDoc,
      runPandoc: async (options) => {
        calls.push(options);
        return new Uint8Array([0x50, 0x4b]);
      },
    });

    await codec.export(doc);

    expect(calls).toHaveLength(1);
    const args = calls[0]!.extraArgs ?? [];
    expect(args).toEqual(
      expect.arrayContaining(['--reference-doc', '/tmp/mt-fake-reference.docx']),
    );
    expect(args.join(' ')).not.toMatch(/-V\s+geometry/);
    expect(args.join(' ')).not.toMatch(/-V\s+mainfont=/);
    expect(args.join(' ')).not.toMatch(/-V\s+papersize=/);
  });

  it('pandoc ODT export passes --reference-doc', async () => {
    const doc = toExchange({
      ...publicationWithNotes,
      typography: 'libre-baskerville',
      pageLayout: { preset: 'pocket' },
    });
    const calls: PandocConvertOptions[] = [];
    const codec = new PandocDocumentCodec('odt', {
      createReferenceDoc: async () => ({
        path: '/tmp/mt-fake-reference.odt',
        cleanup: async () => undefined,
      }),
      runPandoc: async (options) => {
        calls.push(options);
        return new Uint8Array([0x50, 0x4b]);
      },
    });

    await codec.export(doc);

    const args = calls[0]!.extraArgs ?? [];
    expect(args).toEqual(expect.arrayContaining(['--reference-doc', '/tmp/mt-fake-reference.odt']));
  });

  it('buildEpubDocumentCss produces reflowable book styling without forced colors', () => {
    const layout = resolveExportLayout({
      typography: 'source-serif-4',
    });
    const css = buildEpubDocumentCss(layout);

    expect(css).toContain('padding: 0 1.5em;');
    expect(css).toContain(
      `font-family: 'Source Serif 4', Georgia, 'Times New Roman', Times, serif;`,
    );
    expect(css).toContain('text-indent: 1.4em;');
    expect(css).toContain('text-align: justify;');
    expect(css).toContain('hyphens: auto;');
    expect(css).toContain('h1 + p');
    expect(css).toContain('.titlepage');
    expect(css).toContain('a.footnote-ref');
    expect(css).not.toMatch(/body\s*\{[^}]*color:/);
    expect(css).not.toMatch(/body\s*\{[^}]*background-color:/);
  });

  it('pandoc EPUB export passes --css with custom stylesheet', async () => {
    const doc = toExchange({
      ...publicationWithNotes,
      typography: 'literata',
    });
    const calls: PandocConvertOptions[] = [];
    const codec = new PandocDocumentCodec('epub', {
      createEpubStylesheet: async () => ({
        path: '/tmp/mt-fake-epub.css',
        cleanup: async () => undefined,
      }),
      runPandoc: async (options) => {
        calls.push(options);
        return new Uint8Array([0x50, 0x4b]);
      },
    });

    await codec.export(doc);

    expect(calls).toHaveLength(1);
    const args = calls[0]!.extraArgs ?? [];
    expect(args).toEqual(expect.arrayContaining(['--css', '/tmp/mt-fake-epub.css']));
    expect(args).toEqual(expect.arrayContaining(['--metadata', `title=${doc.meta.title}`]));
  });
});
