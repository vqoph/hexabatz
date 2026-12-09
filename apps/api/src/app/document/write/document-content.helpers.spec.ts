import { readDocumentContent, writeProvidedContentParts } from './document-content.helpers';
import type { DocumentFileStorePort } from '../ports/document-file-store.port';

describe('document-content.helpers', () => {
  const documentId = 'doc-1';
  const notes = [
    {
      id: 'n1',
      body: 'note',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    },
  ];
  const biblio = [{ id: 'b1', type: 'book', title: 'Book' }];
  const codex = { cards: [], relations: [] };

  const fileStore = {
    readContent: jest.fn(),
    readNotes: jest.fn(),
    readBiblio: jest.fn(),
    readCodex: jest.fn(),
    writeNotes: jest.fn(),
    writeBiblio: jest.fn(),
    writeCodex: jest.fn(),
  };
  const store = fileStore as unknown as DocumentFileStorePort;

  beforeEach(() => {
    jest.resetAllMocks();
  });

  describe('readDocumentContent', () => {
    it('bundles body, notes, biblio and codex of the document', async () => {
      fileStore.readContent.mockResolvedValue('# Title');
      fileStore.readNotes.mockResolvedValue(notes);
      fileStore.readBiblio.mockResolvedValue(biblio);
      fileStore.readCodex.mockResolvedValue(codex);

      await expect(readDocumentContent(store, documentId)).resolves.toEqual({
        body: '# Title',
        notes,
        biblio,
        codex,
      });
      expect(fileStore.readContent).toHaveBeenCalledWith(documentId);
      expect(fileStore.readNotes).toHaveBeenCalledWith(documentId);
      expect(fileStore.readBiblio).toHaveBeenCalledWith(documentId);
      expect(fileStore.readCodex).toHaveBeenCalledWith(documentId);
    });

    it('rejects when one of the reads fails', async () => {
      fileStore.readContent.mockResolvedValue('');
      fileStore.readNotes.mockRejectedValue(new Error('notes missing'));
      fileStore.readBiblio.mockResolvedValue([]);
      fileStore.readCodex.mockResolvedValue(codex);

      await expect(readDocumentContent(store, documentId)).rejects.toThrow('notes missing');
    });
  });

  describe('writeProvidedContentParts', () => {
    it('writes only the parts that are defined', async () => {
      await writeProvidedContentParts(store, documentId, { notes, codex });

      expect(fileStore.writeNotes).toHaveBeenCalledWith(documentId, notes);
      expect(fileStore.writeCodex).toHaveBeenCalledWith(documentId, codex);
      expect(fileStore.writeBiblio).not.toHaveBeenCalled();
    });

    it('writes nothing when no part is provided', async () => {
      await writeProvidedContentParts(store, documentId, {});

      expect(fileStore.writeNotes).not.toHaveBeenCalled();
      expect(fileStore.writeBiblio).not.toHaveBeenCalled();
      expect(fileStore.writeCodex).not.toHaveBeenCalled();
    });

    it('writes an empty array (an explicit clear is not "undefined")', async () => {
      await writeProvidedContentParts(store, documentId, { notes: [], biblio: [] });

      expect(fileStore.writeNotes).toHaveBeenCalledWith(documentId, []);
      expect(fileStore.writeBiblio).toHaveBeenCalledWith(documentId, []);
    });
  });
});
