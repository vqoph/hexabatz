import { BadRequestException, UnsupportedMediaTypeException } from '@nestjs/common';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { Document } from '@/domain/entities/document.entity';
import { DocumentUseCases } from '@/app/document/document.use-cases';
import type { ExchangeFormat } from './ports/document-codec.port';
import { toExchange } from './markdown/mt-markdown';
import { publicationWithNotes } from './__fixtures__/publication-with-notes';
import { DocumentExchangeUseCases } from './document-exchange.use-cases';
import { MarkdownDocumentCodec } from '@/infra/document-exchange/md';

beforeAll(async () => {
  await ensureHexabatzCoreWasmNode();
});

function makeDocument(overrides: Partial<Document> = {}): Document {
  const document = new Document();
  document.id = 'doc-1';
  document.title = 'Harbor Notes';
  document.path = 'documents/doc-1';
  document.revision = 1;
  document.language = 'en';
  document.documentType = 'publication';
  Object.assign(document, overrides);
  return document;
}

describe('DocumentExchangeUseCases.export', () => {
  let documentUseCases: jest.Mocked<Pick<DocumentUseCases, 'findOne' | 'create'>>;
  let useCases: DocumentExchangeUseCases;
  let mdCodec: MarkdownDocumentCodec;

  beforeEach(() => {
    documentUseCases = {
      findOne: jest.fn(),
      create: jest.fn(),
    };
    mdCodec = new MarkdownDocumentCodec();
    useCases = new DocumentExchangeUseCases(documentUseCases as unknown as DocumentUseCases, [
      mdCodec,
      {
        format: 'pdf',
        supportsImport: false,
        export: jest.fn().mockResolvedValue(new Uint8Array([0x25, 0x50, 0x44, 0x46])),
      },
    ]);
  });

  it('exports markdown via the md codec with sanitized filename', async () => {
    const document = makeDocument();
    documentUseCases.findOne.mockResolvedValue({
      document,
      body: publicationWithNotes.body,
      notes: publicationWithNotes.notes.map((n) => ({
        id: n.id,
        body: n.body,
        createdAt: n.createdAt!,
        updatedAt: n.updatedAt!,
      })),
      biblio: [],
      codex: { cards: [], relations: [] },
    });

    const result = await useCases.export('doc-1', 'md');

    expect(result.format).toBe('md');
    expect(result.filename).toBe('Harbor-Notes.md');
    expect(result.mimeType).toContain('markdown');
    const text = new TextDecoder().decode(result.bytes);
    expect(text).toContain('[^1]');
    expect(text).toContain('section: chapter');
  });

  it('passes document typography + pageLayout into the codec IR', async () => {
    const document = makeDocument({
      typography: 'inter',
      pageLayout: { preset: 'a4' },
    });
    documentUseCases.findOne.mockResolvedValue({
      document,
      body: publicationWithNotes.body,
      notes: [],
      biblio: [],
      codex: { cards: [], relations: [] },
    });
    const pdfExport = jest.fn().mockResolvedValue(new Uint8Array([0x25, 0x50, 0x44, 0x46]));
    const local = new DocumentExchangeUseCases(documentUseCases as unknown as DocumentUseCases, [
      mdCodec,
      { format: 'pdf', supportsImport: false, export: pdfExport },
    ]);

    await local.export('doc-1', 'pdf');

    expect(pdfExport).toHaveBeenCalledWith(
      expect.objectContaining({
        meta: expect.objectContaining({
          typography: 'inter',
          pageLayout: { preset: 'a4' },
        }),
      }),
    );
  });

  it('rejects when no codec is registered for the format', async () => {
    const local = new DocumentExchangeUseCases(documentUseCases as unknown as DocumentUseCases, [
      mdCodec,
    ]);
    documentUseCases.findOne.mockResolvedValue({
      document: makeDocument(),
      body: '',
      notes: [],
      biblio: [],
      codex: { cards: [], relations: [] },
    });

    await expect(local.export('doc-1', 'docx')).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('DocumentExchangeUseCases.import', () => {
  let documentUseCases: jest.Mocked<Pick<DocumentUseCases, 'findOne' | 'create'>>;
  let useCases: DocumentExchangeUseCases;
  let mdCodec: MarkdownDocumentCodec;

  beforeEach(() => {
    documentUseCases = {
      findOne: jest.fn(),
      create: jest.fn(),
    };
    mdCodec = new MarkdownDocumentCodec();
    useCases = new DocumentExchangeUseCases(documentUseCases as unknown as DocumentUseCases, [
      mdCodec,
      {
        format: 'pdf',
        supportsImport: false,
        export: jest.fn().mockResolvedValue(new Uint8Array([1])),
      },
      {
        format: 'epub',
        supportsImport: false,
        export: jest.fn().mockResolvedValue(new Uint8Array([1])),
      },
      {
        format: 'docx',
        supportsImport: true,
        export: jest.fn().mockResolvedValue(new Uint8Array([1, 2, 3])),
        import: jest.fn().mockResolvedValue(toExchange(publicationWithNotes)),
      },
    ]);
  });

  it('imports markdown and creates a document', async () => {
    const exported = await mdCodec.export(toExchange(publicationWithNotes));
    const created = makeDocument({ id: 'new-doc', title: 'Harbor Notes' });
    documentUseCases.create.mockResolvedValue({
      document: created,
      body: publicationWithNotes.body,
      notes: [],
      biblio: [],
      codex: { cards: [], relations: [] },
    });

    const result = await useCases.import({
      userId: 'user-1',
      format: 'md',
      bytes: exported,
    });

    expect(documentUseCases.create).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        title: 'Imported document',
        body: expect.stringContaining('section: chapter'),
        notes: expect.arrayContaining([
          expect.objectContaining({ body: expect.stringContaining('Harbor lamps') }),
        ]),
      }),
    );
    expect(result.document.id).toBe('new-doc');
  });

  it('rejects pdf and epub import with 415', async () => {
    await expect(
      useCases.import({
        userId: 'user-1',
        format: 'pdf',
        bytes: new Uint8Array([1]),
      }),
    ).rejects.toBeInstanceOf(UnsupportedMediaTypeException);

    await expect(
      useCases.import({
        userId: 'user-1',
        format: 'epub',
        bytes: new Uint8Array([1]),
      }),
    ).rejects.toBeInstanceOf(UnsupportedMediaTypeException);
  });

  it('honors an explicit title override', async () => {
    const exported = await mdCodec.export(toExchange(publicationWithNotes));
    documentUseCases.create.mockResolvedValue({
      document: makeDocument({ title: 'Custom' }),
      body: '',
      notes: [],
      biblio: [],
      codex: { cards: [], relations: [] },
    });

    await useCases.import({
      userId: 'user-1',
      format: 'md',
      bytes: exported,
      title: 'Custom',
    });

    expect(documentUseCases.create).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ title: 'Custom' }),
    );
  });

  it('applies typography + pageLayout from IR meta when present', async () => {
    const exchange = toExchange({
      ...publicationWithNotes,
      typography: 'source-sans-3',
      pageLayout: { preset: 'a4' },
    });
    const docxImport = jest.fn().mockResolvedValue(exchange);
    const local = new DocumentExchangeUseCases(documentUseCases as unknown as DocumentUseCases, [
      mdCodec,
      {
        format: 'docx',
        supportsImport: true,
        export: jest.fn(),
        import: docxImport,
      },
    ]);
    documentUseCases.create.mockResolvedValue({
      document: makeDocument(),
      body: '',
      notes: [],
      biblio: [],
      codex: { cards: [], relations: [] },
    });

    await local.import({
      userId: 'user-1',
      format: 'docx',
      bytes: new Uint8Array([1]),
    });

    expect(documentUseCases.create).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({
        typography: 'source-sans-3',
        pageLayout: { preset: 'a4' },
      }),
    );
  });
});

describe('DocumentExchangeUseCases.parseExportFormat', () => {
  const useCases = new DocumentExchangeUseCases({} as DocumentUseCases, []);

  it.each(['docx', 'odt', 'rtf', 'md', 'pdf', 'epub'] as ExchangeFormat[])(
    'accepts %s',
    (format) => {
      expect(useCases.parseExportFormat(format)).toBe(format);
    },
  );

  it('rejects missing and unknown formats', () => {
    expect(() => useCases.parseExportFormat(undefined)).toThrow(BadRequestException);
    expect(() => useCases.parseExportFormat('xyz')).toThrow(BadRequestException);
  });
});

describe('DocumentExchangeUseCases.parseImportFormat', () => {
  const useCases = new DocumentExchangeUseCases({} as DocumentUseCases, []);

  it.each(['docx', 'odt', 'rtf', 'md'] as ExchangeFormat[])('accepts %s', (format) => {
    expect(useCases.parseImportFormat(format)).toBe(format);
  });

  it('rejects pdf and epub with 415', () => {
    expect(() => useCases.parseImportFormat('pdf')).toThrow(UnsupportedMediaTypeException);
    expect(() => useCases.parseImportFormat('epub')).toThrow(UnsupportedMediaTypeException);
  });

  it('rejects missing and unknown formats', () => {
    expect(() => useCases.parseImportFormat(undefined)).toThrow(BadRequestException);
    expect(() => useCases.parseImportFormat('xyz')).toThrow(BadRequestException);
  });
});
