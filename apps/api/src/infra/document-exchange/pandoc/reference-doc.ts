import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import type { ResolvedExportLayout } from '../export-layout';
import { readZip, writeZip } from '../office-zip';
import { resolvePandocBinary } from './pandoc-runner';

/** OOXML twips: 1 inch = 1440 twips; 1 mm = 1440/25.4. */
export function mmToTwips(mm: number): number {
  return Math.round((mm * 1440) / 25.4);
}

/** OOXML font size is in half-points. */
export function ptToHalfPoints(pt: number): number {
  return Math.round(pt * 2);
}

/** ODF lengths as centimeters with 4 decimal places. */
export function mmToCmAttr(mm: number): string {
  return `${(mm / 10).toFixed(4)}cm`;
}

const defaultRefCache = new Map<'docx' | 'odt', Uint8Array>();

/**
 * Load pandoc's built-in `reference.docx` / `reference.odt` (cached).
 *
 * Page size, margins, and fonts for DOCX/ODT come from this package via
 * `--reference-doc` — not from LaTeX `-V geometry` / `mainfont` / `papersize`.
 *
 * Must write to a real file: `pandoc -o -` emits 0 bytes for these binaries.
 */
export async function loadPandocDefaultReference(format: 'docx' | 'odt'): Promise<Uint8Array> {
  const cached = defaultRefCache.get(format);
  if (cached) return cached;

  const binary = resolvePandocBinary();
  const dataFile = format === 'docx' ? 'reference.docx' : 'reference.odt';
  const dir = await mkdtemp(join(tmpdir(), 'mt-pandoc-default-ref-'));
  const outPath = join(dir, dataFile);

  try {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(binary, ['-o', outPath, '--print-default-data-file', dataFile], {
        stdio: ['ignore', 'ignore', 'pipe'],
      });
      const stderr: Buffer[] = [];
      child.stderr.on('data', (c: Buffer) => stderr.push(c));
      child.on('error', reject);
      child.on('close', (code) => {
        if (code !== 0) {
          reject(
            new Error(
              `pandoc --print-default-data-file ${dataFile} failed (exit ${code}): ${Buffer.concat(stderr).toString('utf8')}`,
            ),
          );
          return;
        }
        resolve();
      });
    });

    const bytes = new Uint8Array(await readFile(outPath));
    if (bytes.byteLength < 100) {
      throw new Error(`pandoc wrote empty/short ${dataFile} (${bytes.byteLength} bytes)`);
    }
    defaultRefCache.set(format, bytes);
    return bytes;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Patch pandoc's default DOCX reference with page geometry + body font. */
export function patchDocxReference(bytes: Uint8Array, layout: ResolvedExportLayout): Uint8Array {
  const {
    geometry: { widthMm, heightMm, marginTopMm, marginRightMm, marginBottomMm, marginLeftMm },
    pageTypography: { bodySizePt },
    fontFamilyName,
    fontAltName,
  } = layout;

  const w = mmToTwips(widthMm);
  const h = mmToTwips(heightMm);
  const top = mmToTwips(marginTopMm);
  const right = mmToTwips(marginRightMm);
  const bottom = mmToTwips(marginBottomMm);
  const left = mmToTwips(marginLeftMm);
  const sz = String(ptToHalfPoints(bodySizePt));
  const font = escapeXmlAttr(fontFamilyName);

  const entries = readZip(bytes);

  const documentXml = entries.get('word/document.xml');
  if (documentXml) {
    let xml = new TextDecoder().decode(documentXml);
    const pageProps = `<w:pgSz w:w="${w}" w:h="${h}"/><w:pgMar w:top="${top}" w:right="${right}" w:bottom="${bottom}" w:left="${left}" w:header="0" w:footer="0" w:gutter="0"/>`;
    if (/<w:pgSz\b/.test(xml)) {
      xml = xml.replace(/<w:pgSz\b[^/]*\/>/, `<w:pgSz w:w="${w}" w:h="${h}"/>`);
      xml = xml.replace(
        /<w:pgMar\b[^/]*\/>/,
        `<w:pgMar w:top="${top}" w:right="${right}" w:bottom="${bottom}" w:left="${left}" w:header="0" w:footer="0" w:gutter="0"/>`,
      );
    } else if (/<w:sectPr[\s>]/.test(xml)) {
      xml = xml.replace(/<w:sectPr([^>]*)>/, `<w:sectPr$1>${pageProps}`);
    }
    entries.set('word/document.xml', new TextEncoder().encode(xml));
  }

  const stylesXml = entries.get('word/styles.xml');
  if (stylesXml) {
    let xml = new TextDecoder().decode(stylesXml);
    const rFonts = `<w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}" w:eastAsia="${font}"/>`;
    const sizeTags = `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`;

    // docDefaults drive Body Text / First Paragraph via theme inheritance.
    xml = xml.replace(
      /<w:rPrDefault>\s*<w:rPr>[\s\S]*?<\/w:rPr>\s*<\/w:rPrDefault>/,
      `<w:rPrDefault><w:rPr>${rFonts}${sizeTags}<w:lang w:val="en-US" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>`,
    );

    xml = xml.replace(
      /<w:style([^>]*\bw:styleId="Normal"[^>]*)>[\s\S]*?<\/w:style>/,
      `<w:style$1><w:name w:val="Normal"/><w:qFormat/><w:rPr>${rFonts}${sizeTags}</w:rPr></w:style>`,
    );

    entries.set('word/styles.xml', new TextEncoder().encode(xml));
  }

  const themeXml = entries.get('word/theme/theme1.xml');
  if (themeXml) {
    let xml = new TextDecoder().decode(themeXml);
    // Theme latin faces are named only — OFL TTFs are not embedded; Word/Google
    // substitute if the family is missing, but known Google Fonts names often map.
    xml = xml.replace(/(<a:minorFont>\s*<a:latin typeface=")[^"]*(")/, `$1${font}$2`);
    entries.set('word/theme/theme1.xml', new TextEncoder().encode(xml));
  }

  // OOXML has no CSS-like font stack on rFonts — `w:altName` is the documented
  // substitute when the primary face is missing (and not embedded).
  if (fontAltName) {
    const fontTableXml = entries.get('word/fontTable.xml');
    if (fontTableXml) {
      const xml = ensureDocxFontAltName(
        new TextDecoder().decode(fontTableXml),
        fontFamilyName,
        fontAltName,
      );
      entries.set('word/fontTable.xml', new TextEncoder().encode(xml));
    }
  }

  return writeZip(entries);
}

/** Patch pandoc's default ODT reference with page geometry + body font. */
export function patchOdtReference(bytes: Uint8Array, layout: ResolvedExportLayout): Uint8Array {
  const {
    geometry: { widthMm, heightMm, marginTopMm, marginRightMm, marginBottomMm, marginLeftMm },
    pageTypography: { bodySizePt },
    fontFamilyName,
    fontAltName,
  } = layout;

  const font = escapeXmlAttr(fontFamilyName);
  // ODF svg:font-family accepts a CSS-like list; quote multi-word names.
  const svgFontFamily = escapeXmlAttr(
    fontAltName
      ? `${quoteCssFontFamily(fontFamilyName)}, ${quoteCssFontFamily(fontAltName)}, serif`
      : quoteCssFontFamily(fontFamilyName),
  );
  const size = `${bodySizePt}pt`;
  const entries = readZip(bytes);
  const stylesXml = entries.get('styles.xml');
  if (!stylesXml) return bytes;

  let xml = new TextDecoder().decode(stylesXml);

  // Register the face so style:font-name resolves (with optional fallback list).
  const fontFaceRe = new RegExp(
    `<style:font-face\\b[^>]*\\bstyle:name="${escapeRegExp(fontFamilyName)}"[^/]*/>`,
  );
  const fontFaceTag = `<style:font-face style:name="${font}" svg:font-family="${svgFontFamily}" style:font-family-generic="roman" style:font-pitch="variable"/>`;
  if (fontFaceRe.test(xml)) {
    xml = xml.replace(fontFaceRe, fontFaceTag);
  } else {
    xml = xml.replace(/<\/office:font-face-decls>/, `${fontFaceTag}\n  </office:font-face-decls>`);
  }

  xml = xml.replace(/<style:page-layout-properties\b[^>]*>/, (tag) => {
    const attrs: Record<string, string> = {
      'fo:page-width': mmToCmAttr(widthMm),
      'fo:page-height': mmToCmAttr(heightMm),
      'fo:margin-top': mmToCmAttr(marginTopMm),
      'fo:margin-right': mmToCmAttr(marginRightMm),
      'fo:margin-bottom': mmToCmAttr(marginBottomMm),
      'fo:margin-left': mmToCmAttr(marginLeftMm),
    };
    let next = tag;
    for (const [name, value] of Object.entries(attrs)) {
      if (new RegExp(`${name}="[^"]*"`).test(next)) {
        next = next.replace(new RegExp(`${name}="[^"]*"`), `${name}="${value}"`);
      } else {
        next = next.replace(/>$/, ` ${name}="${value}">`);
      }
    }
    return next;
  });

  // Default paragraph style carries the body face/size for Text body / First paragraph.
  xml = xml.replace(
    /<style:default-style style:family="paragraph">[\s\S]*?<\/style:default-style>/,
    (block) => {
      let next = block;
      if (/style:font-name="/.test(next)) {
        next = next.replace(/style:font-name="[^"]*"/, `style:font-name="${font}"`);
      } else {
        next = next.replace(
          /<style:text-properties\b/,
          `<style:text-properties style:font-name="${font}"`,
        );
      }
      if (/fo:font-size="/.test(next)) {
        next = next.replace(/fo:font-size="[^"]*"/, `fo:font-size="${size}"`);
      } else {
        next = next.replace(
          /<style:text-properties\b/,
          `<style:text-properties fo:font-size="${size}"`,
        );
      }
      return next;
    },
  );

  entries.set('styles.xml', new TextEncoder().encode(xml));
  return writeZip(entries, {
    firstEntry: 'mimetype',
    storeUncompressed: ['mimetype'],
  });
}

export type TempReferenceDoc = {
  path: string;
  cleanup: () => Promise<void>;
};

/**
 * Build a temp `--reference-doc` for DOCX or ODT with Hexabatz page layout
 * and typography applied to the pandoc default package.
 */
export async function createLayoutReferenceDoc(
  format: 'docx' | 'odt',
  layout: ResolvedExportLayout,
): Promise<TempReferenceDoc> {
  const base = await loadPandocDefaultReference(format);
  const patched =
    format === 'docx' ? patchDocxReference(base, layout) : patchOdtReference(base, layout);

  const dir = await mkdtemp(join(tmpdir(), 'mt-pandoc-ref-'));
  const path = join(dir, `reference.${format}`);
  await writeFile(path, patched);

  return {
    path,
    cleanup: async () => {
      await rm(dir, { recursive: true, force: true });
    },
  };
}

/** @internal test helper — clear cached default reference bytes. */
export function clearPandocDefaultReferenceCache(): void {
  defaultRefCache.clear();
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Quote a CSS/ODF font family name when it contains spaces. */
function quoteCssFontFamily(name: string): string {
  return /\s/.test(name) ? `'${name}'` : name;
}

/**
 * Ensure `word/fontTable.xml` lists `fontName` with `w:altName` for substitution
 * when the face is not installed (OFL fonts are named in styles but not embedded).
 */
function ensureDocxFontAltName(xml: string, fontName: string, altName: string): string {
  const nameAttr = escapeXmlAttr(fontName);
  const altAttr = escapeXmlAttr(altName);
  const fontBlockRe = new RegExp(
    `<w:font\\b[^>]*\\bw:name="${escapeRegExp(fontName)}"[^>]*(?:/>|>[\\s\\S]*?</w:font>)`,
  );
  const entry = [
    `<w:font w:name="${nameAttr}">`,
    `    <w:altName w:val="${altAttr}"/>`,
    `    <w:family w:val="roman"/>`,
    `    <w:pitch w:val="variable"/>`,
    `  </w:font>`,
  ].join('\n');

  if (fontBlockRe.test(xml)) {
    return xml.replace(fontBlockRe, (block) => {
      if (/<w:altName\b/.test(block)) {
        return block.replace(/<w:altName\b[^/]*\/>/, `<w:altName w:val="${altAttr}"/>`);
      }
      if (/\/>\s*$/.test(block.trim())) {
        return entry;
      }
      return block.replace(/(<w:font[^>]*>)/, `$1\n    <w:altName w:val="${altAttr}"/>`);
    });
  }

  return xml.replace(/<\/w:fonts>\s*$/, `  ${entry}\n</w:fonts>\n`);
}
