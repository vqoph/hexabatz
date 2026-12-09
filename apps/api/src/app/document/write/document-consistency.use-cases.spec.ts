import { DEFAULT_DOCUMENT_PAGE_LAYOUT, type DocumentNoteRecord } from 'ts-shared';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import type { Document } from '@/domain/entities/document.entity';
import { DocumentConsistencyUseCases } from './document-consistency.use-cases';
import type { DocumentRepositoryPort } from '../ports/document.repository.port';
import type { DocumentFileStorePort } from '../ports/document-file-store.port';

describe('DocumentConsistencyUseCases', () => {
  const documentId = 'doc-1';
  const body = '# Title\n\nHello world.\n';
  const typography = 'literata' as const;
  const pageLayout = { ...DEFAULT_DOCUMENT_PAGE_LAYOUT };

  let documentRepository: { save: jest.Mock };
  let fileStore: {
    readMeta: jest.Mock;
    write: jest.Mock;
    writeNotes: jest.Mock;
    writeCodex: jest.Mock;
  };
  let useCases: DocumentConsistencyUseCases;

  function makeDocument(overrides: Partial<Document> = {}): Document {
    return {
      id: documentId,
      title: 'Title',
      typography,
      pageLayout,
      editorAddons: { math: false },
      documentType: 'publication',
      revision: 1,
      author: 'Author',
      language: 'en',
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      ...overrides,
    } as Document;
  }

  function makeNote(id: string): DocumentNoteRecord {
    return {
      id,
      body: 'note body',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    };
  }

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  beforeEach(() => {
    documentRepository = { save: jest.fn().mockImplementation(async (doc: Document) => doc) };
    fileStore = {
      readMeta: jest.fn().mockResolvedValue(null),
      write: jest.fn().mockResolvedValue(undefined),
      writeNotes: jest.fn().mockResolvedValue(undefined),
      writeCodex: jest.fn().mockResolvedValue(undefined),
    };
    useCases = new DocumentConsistencyUseCases(
      documentRepository as unknown as DocumentRepositoryPort,
      fileStore as unknown as DocumentFileStorePort,
    );
  });

  describe('ensureMetaSynced', () => {
    it('no-ops when DB and on-disk meta already match', async () => {
      const document = makeDocument();
      fileStore.readMeta.mockResolvedValue({
        typography: document.typography,
        documentType: document.documentType,
        pageLayout: document.pageLayout,
        editorAddons: { math: false },
        updatedAt: '2024-01-01T00:00:00.000Z',
      });

      await useCases.ensureMetaSynced(documentId, document, body);

      expect(documentRepository.save).not.toHaveBeenCalled();
      expect(fileStore.write).not.toHaveBeenCalled();
    });

    it('normalizes invalid DB values, saves the row and rewrites meta', async () => {
      const document = makeDocument({
        typography: 'not-a-real-font' as Document['typography'],
        pageLayout: { preset: 'nope' } as unknown as Document['pageLayout'],
      });
      fileStore.readMeta.mockResolvedValue({
        typography: 'inter',
        documentType: 'plain',
        pageLayout: { preset: 'a4' },
        author: 'meta-author',
        language: 'fr',
        clientId: 'client-1',
        updatedAt: '2023-01-01T00:00:00.000Z',
      });

      await useCases.ensureMetaSynced(documentId, document, body);

      expect(document.typography).toBe('literata');
      expect(document.pageLayout).toEqual(expect.objectContaining({ preset: 'pocket' }));
      expect(documentRepository.save).toHaveBeenCalledWith(document);
      expect(fileStore.write).toHaveBeenCalledWith(
        documentId,
        body,
        expect.objectContaining({
          id: documentId,
          title: 'Title',
          revision: 1,
          documentType: 'publication',
          typography: 'literata',
          pageLayout: expect.objectContaining({ preset: 'pocket' }),
          editorAddons: { math: false },
          author: 'Author',
          language: 'en',
          clientId: 'client-1',
        }),
      );
    });

    it('fills the missing editorAddons on the row', async () => {
      const document = makeDocument({ editorAddons: undefined });

      await useCases.ensureMetaSynced(documentId, document, body);

      expect(document.editorAddons).toEqual({ math: false });
      expect(documentRepository.save).toHaveBeenCalledWith(document);
    });

    it('rewrites meta without saving the row when only the disk lags', async () => {
      const document = makeDocument();
      fileStore.readMeta.mockResolvedValue({
        typography: 'inter',
        documentType: document.documentType,
        pageLayout: { preset: 'a4' },
        editorAddons: { math: false },
        updatedAt: '2023-06-01T00:00:00.000Z',
      });

      await useCases.ensureMetaSynced(documentId, document, body);

      expect(documentRepository.save).not.toHaveBeenCalled();
      expect(fileStore.write).toHaveBeenCalledWith(
        documentId,
        body,
        expect.objectContaining({ typography: 'literata', pageLayout: document.pageLayout }),
      );
    });

    it('falls back to the on-disk author and language when the row has none', async () => {
      const document = makeDocument({ author: undefined, language: undefined });
      fileStore.readMeta.mockResolvedValue({
        typography: 'inter',
        documentType: 'publication',
        author: 'meta-author',
        language: 'fr',
        updatedAt: '2023-01-01T00:00:00.000Z',
      });

      await useCases.ensureMetaSynced(documentId, document, body);

      expect(fileStore.write).toHaveBeenCalledWith(
        documentId,
        body,
        expect.objectContaining({ author: 'meta-author', language: 'fr' }),
      );
    });
  });

  describe('pruneContentForDocumentType', () => {
    const cited = makeNote('cited');
    const notCited = makeNote('not-cited');
    const card = {
      id: 'c1',
      title: 'Card',
      body: 'Lore',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    };
    const content = {
      body: 'See [n](note:cited).',
      notes: [cited, notCited],
      biblio: [],
      codex: { cards: [card], relations: [] },
    };

    it('persists nothing when the type already allows the stored content', async () => {
      const result = await useCases.pruneContentForDocumentType(
        makeDocument({ documentType: 'publication' }),
        { ...content, notes: [cited] },
      );

      expect(result.notes).toEqual([cited]);
      expect(result.codex).toBe(content.codex);
      expect(fileStore.writeNotes).not.toHaveBeenCalled();
      expect(fileStore.writeCodex).not.toHaveBeenCalled();
    });

    it('drops notes that are not cited and the codex for a poem', async () => {
      const result = await useCases.pruneContentForDocumentType(
        makeDocument({ documentType: 'poem' }),
        content,
      );

      expect(result.notes).toEqual([cited]);
      expect(result.codex).toEqual({ cards: [], relations: [] });
      expect(fileStore.writeNotes).toHaveBeenCalledWith(documentId, [cited]);
      expect(fileStore.writeCodex).toHaveBeenCalledWith(documentId, { cards: [], relations: [] });
    });

    it('drops every note for a plain document and leaves body + biblio untouched', async () => {
      const result = await useCases.pruneContentForDocumentType(
        makeDocument({ documentType: 'plain' }),
        content,
      );

      expect(result).toEqual({ ...content, notes: [], codex: { cards: [], relations: [] } });
      expect(fileStore.writeNotes).toHaveBeenCalledWith(documentId, []);
    });
  });
});
