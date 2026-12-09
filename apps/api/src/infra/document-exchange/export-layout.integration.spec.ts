import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { toExchange } from '@/app/document-exchange';
import { publicationWithNotes } from '@/app/document-exchange/__fixtures__/publication-with-notes';
import { resolveExportLayout } from './export-layout';
import { readZip } from './office-zip';
import {
  PandocDocumentCodec,
  mmToCmAttr,
  mmToTwips,
  patchDocxReference,
  patchOdtReference,
  ptToHalfPoints,
  resolvePandocBinary,
} from './pandoc';
import { loadPandocDefaultReference } from './pandoc/reference-doc';

const hasPandoc = (() => {
  try {
    resolvePandocBinary();
    return true;
  } catch {
    return false;
  }
})();

(hasPandoc ? describe : describe.skip)('pandoc reference-doc OOXML / ODF patches', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  it('patchDocxReference writes pgSz/pgMar + Literata rFonts/theme', async () => {
    const layout = resolveExportLayout({
      typography: 'literata',
      pageLayout: { preset: 'pocket' },
    });
    const base = await loadPandocDefaultReference('docx');
    const patched = patchDocxReference(base, layout);
    const files = readZip(patched);

    const documentXml = new TextDecoder().decode(files.get('word/document.xml')!);
    const stylesXml = new TextDecoder().decode(files.get('word/styles.xml')!);
    const themeXml = new TextDecoder().decode(files.get('word/theme/theme1.xml')!);
    const fontTableXml = new TextDecoder().decode(files.get('word/fontTable.xml')!);

    const w = mmToTwips(110);
    const h = mmToTwips(180);
    const top = mmToTwips(16);
    const left = mmToTwips(14);
    const sz = ptToHalfPoints(9);

    expect(documentXml).toMatch(new RegExp(`<w:pgSz\\b[^>]*\\bw:w="${w}"`));
    expect(documentXml).toMatch(new RegExp(`<w:pgSz\\b[^>]*\\bw:h="${h}"`));
    expect(documentXml).toMatch(new RegExp(`<w:pgMar\\b[^>]*\\bw:top="${top}"`));
    expect(documentXml).toMatch(new RegExp(`<w:pgMar\\b[^>]*\\bw:left="${left}"`));

    expect(stylesXml).toMatch(
      /<w:style[^>]*\bw:styleId="Normal"[^>]*>[\s\S]*?<w:rFonts\b[^>]*\bw:ascii="Literata"/,
    );
    expect(stylesXml).toMatch(new RegExp(`<w:sz\\b[^>]*\\bw:val="${sz}"`));
    expect(themeXml).toMatch(/<a:minorFont>\s*<a:latin typeface="Literata"/);
    // Primary stays Literata; Times New Roman is the OOXML alt when missing.
    expect(fontTableXml).toMatch(
      /<w:font\b[^>]*\bw:name="Literata"[^>]*>[\s\S]*?<w:altName\b[^>]*\bw:val="Times New Roman"/,
    );
    // Named in styles/theme only — OFL TTF is not embedded in the package.
    expect([...files.keys()].some((n) => n.includes('font') && n.endsWith('.ttf'))).toBe(false);
  });

  it('patchOdtReference writes page-layout + default paragraph font', async () => {
    const layout = resolveExportLayout({
      typography: 'inter',
      pageLayout: { preset: 'a4' },
    });
    const base = await loadPandocDefaultReference('odt');
    const patched = patchOdtReference(base, layout);
    const stylesXml = new TextDecoder().decode(readZip(patched).get('styles.xml')!);

    expect(stylesXml).toContain(`fo:page-width="${mmToCmAttr(210)}"`);
    expect(stylesXml).toContain(`fo:page-height="${mmToCmAttr(297)}"`);
    expect(stylesXml).toContain(`fo:margin-top="${mmToCmAttr(18)}"`);
    expect(stylesXml).toContain(`fo:margin-left="${mmToCmAttr(16)}"`);
    expect(stylesXml).toMatch(/style:font-name="Inter"/);
    expect(stylesXml).toContain('fo:font-size="11pt"');
    expect(stylesXml).toMatch(/<style:font-face\b[^>]*\bstyle:name="Inter"/);
  });

  it('patchOdtReference lists Times New Roman fallback for Literata', async () => {
    const layout = resolveExportLayout({
      typography: 'literata',
      pageLayout: { preset: 'pocket' },
    });
    const base = await loadPandocDefaultReference('odt');
    const stylesXml = new TextDecoder().decode(
      readZip(patchOdtReference(base, layout)).get('styles.xml')!,
    );
    expect(stylesXml).toMatch(
      /<style:font-face\b[^>]*\bstyle:name="Literata"[^>]*\bsvg:font-family="Literata, 'Times New Roman', serif"/,
    );
  });

  it('real DOCX export embeds expected pgSz/pgMar and ascii font after pandoc', async () => {
    const doc = toExchange({
      ...publicationWithNotes,
      typography: 'literata',
      pageLayout: { preset: 'pocket' },
    });
    const bytes = await new PandocDocumentCodec('docx').export(doc);
    const files = readZip(bytes);
    const documentXml = new TextDecoder().decode(files.get('word/document.xml')!);
    const stylesXml = new TextDecoder().decode(files.get('word/styles.xml')!);
    const themeXml = new TextDecoder().decode(files.get('word/theme/theme1.xml')!);
    const fontTableXml = new TextDecoder().decode(files.get('word/fontTable.xml')!);

    const w = mmToTwips(110);
    const h = mmToTwips(180);
    expect(documentXml).toMatch(new RegExp(`<w:pgSz\\b[^>]*\\bw:w="${w}"`));
    expect(documentXml).toMatch(new RegExp(`<w:pgSz\\b[^>]*\\bw:h="${h}"`));
    expect(documentXml).toMatch(/<w:pgMar\b/);
    expect(stylesXml).toMatch(/\bw:ascii="Literata"/);
    expect(themeXml).toMatch(/typeface="Literata"/);
    expect(fontTableXml).toMatch(
      /<w:font\b[^>]*\bw:name="Literata"[^>]*>[\s\S]*?<w:altName\b[^>]*\bw:val="Times New Roman"/,
    );
  });
});
