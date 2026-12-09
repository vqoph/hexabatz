import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { toExchange } from '@/app/document-exchange';
import { publicationWithNotes } from '@/app/document-exchange/__fixtures__/publication-with-notes';
import { PandocDocumentCodec, resolvePandocBinary, PANDOC_MARKDOWN_FORMAT } from './index';
import type { TempReferenceDoc } from './reference-doc';
import { readZip } from '../office-zip';
import type { DocumentBibliography } from 'ts-shared';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const hasPandoc = (() => {
  try {
    resolvePandocBinary();
    return true;
  } catch {
    return false;
  }
})();

/** Footnote tests skip layout `--reference-doc` (geometry work is separate). */
const skipReferenceDoc = async (): Promise<TempReferenceDoc> => ({
  path: '',
  cleanup: async () => undefined,
});

const FIXTURES_CORPUS = join(
  __dirname,
  '../../../../../../packages/fixtures/corpus/editor-roundtrip',
);

function loadFixtureBiblio(): DocumentBibliography {
  return JSON.parse(
    readFileSync(join(FIXTURES_CORPUS, 'pandoc-citations.biblio.json'), 'utf8'),
  ) as DocumentBibliography;
}

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

(hasPandoc ? describe : describe.skip)('PandocDocumentCodec (integration)', () => {
  it('round-trips docx with footnotes', async () => {
    const codec = new PandocDocumentCodec('docx', {
      createReferenceDoc: skipReferenceDoc,
    });
    const original = toExchange(publicationWithNotes);
    const bytes = await codec.export(original);
    expect(bytes.byteLength).toBeGreaterThan(100);

    const imported = await codec.import(bytes);
    expect(imported.notes.length).toBeGreaterThanOrEqual(2);
    expect(imported.chapters.some((c) => c.title === 'Departure')).toBe(true);
  });

  it('emits Word-native footnotes.xml + footnoteReference (pandoc-native ids)', async () => {
    const codec = new PandocDocumentCodec('docx', {
      createReferenceDoc: skipReferenceDoc,
    });
    const bytes = await codec.export(toExchange(publicationWithNotes));
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);

    // unzip via Node to assert OOXML (same checks Word / Google Docs use)
    const { inflateRawSync } = await import('zlib');
    const buf = Buffer.from(bytes);
    let eocd = -1;
    for (let i = buf.length - 22; i >= 0; i -= 1) {
      if (buf.readUInt32LE(i) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    expect(eocd).toBeGreaterThan(0);
    const entryCount = buf.readUInt16LE(eocd + 10);
    let offset = buf.readUInt32LE(eocd + 16);
    const files = new Map<string, Buffer>();
    for (let n = 0; n < entryCount; n += 1) {
      const method = buf.readUInt16LE(offset + 10);
      const compSize = buf.readUInt32LE(offset + 20);
      const nameLen = buf.readUInt16LE(offset + 28);
      const extraLen = buf.readUInt16LE(offset + 30);
      const commentLen = buf.readUInt16LE(offset + 32);
      const localOffset = buf.readUInt32LE(offset + 42);
      const name = buf.subarray(offset + 46, offset + 46 + nameLen).toString('utf8');
      const localNameLen = buf.readUInt16LE(localOffset + 26);
      const localExtraLen = buf.readUInt16LE(localOffset + 28);
      const dataStart = localOffset + 30 + localNameLen + localExtraLen;
      const compressed = buf.subarray(dataStart, dataStart + compSize);
      const data = method === 0 ? Buffer.from(compressed) : inflateRawSync(compressed);
      if (!name.endsWith('/')) files.set(name, data);
      offset += 46 + nameLen + extraLen + commentLen;
    }

    expect(files.has('word/footnotes.xml')).toBe(true);
    const documentXml = files.get('word/document.xml')!.toString('utf8');
    const footnotesXml = files.get('word/footnotes.xml')!.toString('utf8');

    const refs = [...documentXml.matchAll(/<w:footnoteReference\b[^>]*\bw:id="(\d+)"/g)].map(
      (m) => m[1]!,
    );
    expect(refs.length).toBeGreaterThanOrEqual(2);
    // Each body reference must match a content footnote (ids may be 9,10,…).
    for (const id of refs) {
      expect(footnotesXml).toMatch(
        new RegExp(`<w:footnote(?![^>]*\\bw:type=)[^>]*\\bw:id="${id}"`),
      );
    }

    expect(footnotesXml).toContain('Harbor lamps were counted as municipal property after 1887.');
    expect(footnotesXml).toContain('Clara stood while reading');
    expect(footnotesXml).toContain('<w:footnoteRef');

    // No body "Notes" chapter — cited notes live only in footnotes.xml
    expect(documentXml).not.toMatch(/<w:t[^>]*>Notes<\/w:t>/);
  });

  it('exports docx with citeproc resolving [@cite] when biblio present', async () => {
    const bibliography = loadFixtureBiblio();
    const doc = {
      ...toExchange(publicationWithNotes),
      chapters: [
        {
          title: 'Cites',
          markdown: 'Smith argued early drafts matter [@smith2020].\n',
        },
      ],
      notes: [],
      bibliography,
    };
    const codec = new PandocDocumentCodec('docx', {
      createReferenceDoc: skipReferenceDoc,
    });
    const bytes = await codec.export(doc);
    expect(bytes.byteLength).toBeGreaterThan(100);

    // Round-trip through pandoc markdown writer to inspect resolved cites
    const { runPandoc } = await import('./pandoc-runner');
    const mdBytes = await runPandoc({
      from: 'docx',
      to: PANDOC_MARKDOWN_FORMAT,
      input: bytes,
    });
    const md = new TextDecoder().decode(mdBytes);
    expect(md).not.toContain('[@smith2020]');
    expect(md.toLowerCase()).toMatch(/smith/);
  });

  it('exports epub with standard stylesheet but rejects import', async () => {
    const codec = new PandocDocumentCodec('epub');
    expect(codec.supportsImport).toBe(false);
    const bytes = await codec.export(toExchange(publicationWithNotes));
    expect(bytes.byteLength).toBeGreaterThan(100);
    // EPUB ZIP starts with PK
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);

    const files = readZip(bytes);
    const css = new TextDecoder().decode(files.get('EPUB/styles/stylesheet1.css')!);
    expect(css).toContain('padding: 0 1.5em;');
    expect(css).toContain('text-indent: 1.4em;');
    expect(css).toContain('Literata');

    await expect(codec.import(bytes)).rejects.toThrow(/not supported/i);
  });

  it('exports odt and rtf', async () => {
    for (const format of ['odt', 'rtf'] as const) {
      const codec = new PandocDocumentCodec(format, {
        createReferenceDoc: skipReferenceDoc,
      });
      const bytes = await codec.export(toExchange(publicationWithNotes));
      expect(bytes.byteLength).toBeGreaterThan(50);
    }
  });
});
