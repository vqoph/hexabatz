import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { toExchange, toFootnotesMarkdown } from '@/app/document-exchange';
import { publicationWithNotes } from '@/app/document-exchange/__fixtures__/publication-with-notes';
import {
  PandocDocumentCodec,
  createPandocCodecs,
  chapterMarkersToAtxH1,
  atxH1ToChapterMarkers,
  resolvePandocBinary,
  PandocNotAvailableError,
  PANDOC_MARKDOWN_FORMAT,
  VISIBLE_NOTES_APPENDIX_HEADING,
  type PandocConvertOptions,
} from './index';
import type { TempReferenceDoc } from './reference-doc';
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

describe('PandocDocumentCodec helpers', () => {
  it('maps chapter markers to ATX H1 and back', () => {
    const withMarkers = [
      '<!-- section: chapter title="Departure" -->',
      '',
      'Hello',
      '',
      '<!-- section: chapter title="Arrival" -->',
      '',
      'World',
    ].join('\n');

    const withH1 = chapterMarkersToAtxH1(withMarkers);
    expect(withH1).toContain('# Departure');
    expect(withH1).toContain('# Arrival');
    expect(withH1).not.toContain('section: chapter');

    const restored = atxH1ToChapterMarkers(withH1);
    expect(restored).toContain('<!-- section: chapter title="Departure" -->');
    expect(restored).toContain('<!-- section: chapter title="Arrival" -->');
  });
});

describe('resolvePandocBinary', () => {
  it('finds pandoc on PATH or throws PandocNotAvailableError', () => {
    if (hasPandoc) {
      expect(resolvePandocBinary()).toMatch(/pandoc/);
    } else {
      expect(() => resolvePandocBinary()).toThrow(PandocNotAvailableError);
    }
  });
});

describe('PandocDocumentCodec format routing (mocked)', () => {
  it.each([
    ['docx', true],
    ['odt', true],
    ['rtf', true],
    ['epub', false],
  ] as const)('%s declares format and import=%s', (format, supportsImport) => {
    const codec = new PandocDocumentCodec(format);
    expect(codec.format).toBe(format);
    expect(codec.supportsImport).toBe(supportsImport);
  });

  it('createPandocCodecs registers all four formats', () => {
    expect(createPandocCodecs().map((c) => c.format)).toEqual(['docx', 'odt', 'rtf', 'epub']);
  });

  it('export routes IR → footnotes md → pandoc with math+citations reader', async () => {
    const doc = toExchange(publicationWithNotes);
    const calls: PandocConvertOptions[] = [];
    const runPandoc = async (options: PandocConvertOptions) => {
      calls.push(options);
      return new Uint8Array([0x50, 0x4b]);
    };
    const createReferenceDoc = async (format: 'docx' | 'odt') => ({
      path: `/tmp/mt-fake-reference.${format}`,
      cleanup: async () => undefined,
    });

    for (const format of ['docx', 'odt', 'rtf', 'epub'] as const) {
      calls.length = 0;
      const codec = new PandocDocumentCodec(format, { runPandoc, createReferenceDoc });
      await codec.export(doc);
      expect(calls).toHaveLength(1);
      expect(calls[0]!.from).toBe(PANDOC_MARKDOWN_FORMAT);
      expect(calls[0]!.from).toContain('tex_math_dollars');
      expect(calls[0]!.from).toContain('citations');
      expect(calls[0]!.from).toContain('footnotes');
      expect(calls[0]!.to).toBe(format);
      const markdown = new TextDecoder().decode(calls[0]!.input);
      expect(markdown).toContain('# Departure');
      expect(markdown).toContain('[^1]');
      expect(markdown).toContain('[^1]: Harbor lamps');
      // No Word Online duplicate appendix for notes already emitted as footnotes
      expect(markdown).not.toContain(VISIBLE_NOTES_APPENDIX_HEADING);
      expect(markdown).not.toContain('section: chapter');
      // No citeproc without bibliography sidecar
      expect(calls[0]!.extraArgs ?? []).not.toContain('--citeproc');
    }
  });

  it('export passes math wire through unchanged (no local math parser)', async () => {
    const base = toExchange(publicationWithNotes);
    const doc = {
      ...base,
      chapters: [
        {
          title: 'Math',
          markdown: 'Inline $E = mc^2$ and display:\n\n$$\n\\int_0^1 x^2\n$$\n',
        },
      ],
      notes: [],
    };
    const calls: PandocConvertOptions[] = [];
    const codec = new PandocDocumentCodec('docx', {
      runPandoc: async (options) => {
        calls.push(options);
        return new Uint8Array([0x50, 0x4b]);
      },
      createReferenceDoc: skipReferenceDoc,
    });
    await codec.export(doc);
    const markdown = new TextDecoder().decode(calls[0]!.input);
    expect(markdown).toContain('$E = mc^2$');
    expect(markdown).toContain('$$');
    expect(calls[0]!.from).toContain('tex_math_dollars');
  });

  it('export wires --citeproc + bibliography sidecar when biblio present', async () => {
    const base = toExchange(publicationWithNotes);
    const bibliography = loadFixtureBiblio();
    const doc = {
      ...base,
      chapters: [
        {
          title: 'Cites',
          markdown: 'See Smith [@smith2020, p. 42] and Jones [@jones2019].\n',
        },
      ],
      notes: [],
      bibliography,
    };
    const calls: PandocConvertOptions[] = [];
    let wroteItems: unknown;
    const codec = new PandocDocumentCodec('docx', {
      runPandoc: async (options) => {
        calls.push(options);
        return new Uint8Array([0x50, 0x4b]);
      },
      createReferenceDoc: skipReferenceDoc,
      createBibliographySidecar: async (items) => {
        wroteItems = items;
        return {
          path: '/tmp/mt-fake-bibliography.json',
          cleanup: async () => undefined,
        };
      },
    });
    await codec.export(doc);
    expect(wroteItems).toEqual(bibliography);
    expect(calls[0]!.extraArgs).toEqual(
      expect.arrayContaining(['--citeproc', '--bibliography', '/tmp/mt-fake-bibliography.json']),
    );
    const markdown = new TextDecoder().decode(calls[0]!.input);
    expect(markdown).toContain('[@smith2020, p. 42]');
    expect(markdown).toContain('[@jones2019]');
  });

  it('import routes bytes → pandoc -f <format> -t math+citations md → IR', async () => {
    const doc = toExchange(publicationWithNotes);
    const footnotesMd = chapterMarkersToAtxH1(toFootnotesMarkdown(doc));
    const runPandoc = async (options: PandocConvertOptions) => {
      expect(options.from).toBe('docx');
      expect(options.to).toBe(PANDOC_MARKDOWN_FORMAT);
      return new TextEncoder().encode(footnotesMd);
    };

    const codec = new PandocDocumentCodec('docx', {
      runPandoc,
      createNoteId: (() => {
        let n = 0;
        return () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
      })(),
      now: () => '2026-03-15T12:00:00.000Z',
    });

    const imported = await codec.import(new Uint8Array([1, 2, 3]));
    expect(imported.chapters.some((c) => c.title === 'Departure')).toBe(true);
    expect(imported.notes.map((n) => n.body)).toEqual(
      expect.arrayContaining(['Harbor lamps were counted as municipal property after 1887.']),
    );
  });

  it('epub import throws without calling pandoc', async () => {
    const runPandoc = jest.fn(async () => new Uint8Array());
    const codec = new PandocDocumentCodec('epub', { runPandoc });
    await expect(codec.import(new Uint8Array([1]))).rejects.toThrow(/not supported/i);
    expect(runPandoc).not.toHaveBeenCalled();
  });
});
