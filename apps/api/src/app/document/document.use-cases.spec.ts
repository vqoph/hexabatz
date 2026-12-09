import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import type { Document } from '@/domain/entities/document.entity';
import { DocumentUseCases } from './document.use-cases';
import type { DocumentEventsPublisher } from './collaboration/document-events.publisher';
import type { DocumentLockUseCases } from './collaboration/document-lock.use-cases';
import type { DocumentCheckpointUseCases } from './history/document-checkpoint.use-cases';
import type { DocumentPaginationUseCases } from './pagination/document-pagination.use-cases';
import type { DocumentRepositoryPort } from './ports/document.repository.port';
import type { DocumentFileStorePort } from './ports/document-file-store.port';
import type { DocumentHistoryStorePort } from './ports/document-history-store.port';
import type { ThumbnailStorePort } from './ports/thumbnail-store.port';
import type { DocumentConsistencyUseCases } from './write/document-consistency.use-cases';
import type { DocumentCreationUseCases } from './write/document-creation.use-cases';

describe('DocumentUseCases', () => {
  const documentId = 'doc-1';
  const userId = 'user-1';
  const body = '# Title\n\nFirst paragraph.\n';
  const emptyCodex = { cards: [], relations: [] };
  const breaks = [{ pos: 4, trailingSpacePx: 0 }];

  let documentRepository: {
    findById: jest.Mock;
    findAccessibleByUserId: jest.Mock;
    findAccessibleUpdatedSince: jest.Mock;
    searchAccessibleByUserId: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
    touchLastOpen: jest.Mock;
    delete: jest.Mock;
    refreshSearchVector: jest.Mock;
  };
  let fileStore: {
    readContent: jest.Mock;
    readNotes: jest.Mock;
    readBiblio: jest.Mock;
    readCodex: jest.Mock;
    write: jest.Mock;
    writeNotes: jest.Mock;
    writeBiblio: jest.Mock;
    writeCodex: jest.Mock;
    delete: jest.Mock;
  };
  let historyStore: { deleteAll: jest.Mock };
  let thumbnailStore: { delete: jest.Mock };
  let locks: { ensureLockForWrite: jest.Mock; publishLockChanged: jest.Mock };
  let pagination: { repaginate: jest.Mock; maybeRegenerateListThumbnail: jest.Mock };
  let creation: { createOwned: jest.Mock };
  let consistency: { ensureMetaSynced: jest.Mock; pruneContentForDocumentType: jest.Mock };
  let checkpoints: { maybeCreate: jest.Mock };
  let events: { publishUpdated: jest.Mock; publishDeleted: jest.Mock };
  let useCases: DocumentUseCases;

  function makeDocument(overrides: Partial<Document> = {}): Document {
    return {
      id: documentId,
      title: 'Title',
      typography: 'literata',
      pageLayout: { preset: 'pocket' },
      editorAddons: { math: false },
      documentType: 'publication',
      revision: 1,
      updatedAt: new Date('2024-01-01T00:00:00.000Z'),
      ...overrides,
    } as Document;
  }

  function makeNote(id: string) {
    return {
      id,
      body: 'note',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    };
  }

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  beforeEach(() => {
    documentRepository = {
      findById: jest.fn(),
      findAccessibleByUserId: jest.fn().mockResolvedValue([]),
      findAccessibleUpdatedSince: jest.fn().mockResolvedValue([]),
      searchAccessibleByUserId: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockImplementation(async (doc: Document) => doc),
      update: jest.fn().mockImplementation(async (doc: Document, data) => Object.assign(doc, data)),
      touchLastOpen: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
      refreshSearchVector: jest.fn().mockResolvedValue(undefined),
    };
    fileStore = {
      readContent: jest.fn().mockResolvedValue(body),
      readNotes: jest.fn().mockResolvedValue([]),
      readBiblio: jest.fn().mockResolvedValue([]),
      readCodex: jest.fn().mockResolvedValue(emptyCodex),
      write: jest.fn().mockResolvedValue(undefined),
      writeNotes: jest.fn().mockResolvedValue(undefined),
      writeBiblio: jest.fn().mockResolvedValue(undefined),
      writeCodex: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    historyStore = { deleteAll: jest.fn().mockResolvedValue(undefined) };
    thumbnailStore = { delete: jest.fn().mockResolvedValue(undefined) };
    locks = {
      ensureLockForWrite: jest.fn().mockReturnValue(false),
      publishLockChanged: jest.fn(),
    };
    pagination = {
      repaginate: jest.fn().mockReturnValue({ pageCount: 2, breaks }),
      maybeRegenerateListThumbnail: jest.fn().mockResolvedValue(undefined),
    };
    creation = { createOwned: jest.fn().mockResolvedValue({ created: true }) };
    consistency = {
      ensureMetaSynced: jest.fn().mockResolvedValue(undefined),
      pruneContentForDocumentType: jest.fn(),
    };
    checkpoints = { maybeCreate: jest.fn().mockResolvedValue(undefined) };
    events = { publishUpdated: jest.fn(), publishDeleted: jest.fn() };

    useCases = new DocumentUseCases(
      documentRepository as unknown as DocumentRepositoryPort,
      fileStore as unknown as DocumentFileStorePort,
      historyStore as unknown as DocumentHistoryStorePort,
      thumbnailStore as unknown as ThumbnailStorePort,
      locks as unknown as DocumentLockUseCases,
      pagination as unknown as DocumentPaginationUseCases,
      creation as unknown as DocumentCreationUseCases,
      consistency as unknown as DocumentConsistencyUseCases,
      checkpoints as unknown as DocumentCheckpointUseCases,
      events as unknown as DocumentEventsPublisher,
    );
  });

  describe('create', () => {
    it('delegates to creation with defaults for the omitted content', async () => {
      const result = await useCases.create(userId, { title: 'Fresh' });

      expect(result).toEqual({ created: true });
      expect(creation.createOwned).toHaveBeenCalledWith(userId, {
        title: 'Fresh',
        body: '',
        notes: [],
        biblio: [],
      });
    });

    it('sanitizes the layout and addons that were sent', async () => {
      await useCases.create(userId, {
        title: 'Fresh',
        pageLayout: { preset: 'a4' },
        editorAddons: { math: true },
      });

      expect(creation.createOwned).toHaveBeenCalledWith(
        userId,
        expect.objectContaining({
          pageLayout: expect.objectContaining({ preset: 'a4' }),
          editorAddons: { math: true },
        }),
      );
    });

    it('rejects notes on plain documents before creating anything', async () => {
      await expect(
        useCases.create(userId, {
          title: 'Plain',
          body: 'No notes allowed',
          documentType: 'plain',
          notes: [makeNote('n1')],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(creation.createOwned).not.toHaveBeenCalled();
    });
  });

  describe('duplicate', () => {
    it('forks the source content under a "(copy)" title with normalized fields', async () => {
      const notes = [makeNote('n1')];
      documentRepository.findById.mockResolvedValue(
        makeDocument({ title: 'Original', author: 'Author', language: 'fr', documentType: 'poem' }),
      );
      fileStore.readContent.mockResolvedValue('source body');
      fileStore.readNotes.mockResolvedValue(notes);

      await useCases.duplicate(userId, documentId);

      expect(creation.createOwned).toHaveBeenCalledWith(userId, {
        title: 'Original (copy)',
        author: 'Author',
        language: 'fr',
        documentType: 'poem',
        typography: 'literata',
        pageLayout: expect.objectContaining({ preset: 'pocket' }),
        editorAddons: { math: false },
        body: 'source body',
        notes,
        biblio: [],
        codex: emptyCodex,
      });
    });

    it('throws when the source is missing', async () => {
      documentRepository.findById.mockResolvedValue(null);

      await expect(useCases.duplicate(userId, 'missing')).rejects.toBeInstanceOf(NotFoundException);
      expect(creation.createOwned).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it.each([
      ['<script>alert(1)</script>', '<script>alert(1)</script>'],
      ["' OR 1=1--", "' OR 1=1--"],
      ['  <script>alert(1)</script>  ', '<script>alert(1)</script>'],
    ])('routes injection-like q %j to parameterized FTS search', async (q, expectedQuery) => {
      await useCases.findAll(userId, q);

      expect(documentRepository.searchAccessibleByUserId).toHaveBeenCalledWith(
        userId,
        expectedQuery,
      );
      expect(documentRepository.findAccessibleByUserId).not.toHaveBeenCalled();
      expect(documentRepository.findAccessibleUpdatedSince).not.toHaveBeenCalled();
    });

    it('ignores a blank q and pulls incrementally when since is given', async () => {
      const since = new Date('2024-06-01T00:00:00.000Z');

      await useCases.findAll(userId, '   ', since);

      expect(documentRepository.searchAccessibleByUserId).not.toHaveBeenCalled();
      expect(documentRepository.findAccessibleUpdatedSince).toHaveBeenCalledWith(userId, since);
    });

    it('lists every accessible document by default', async () => {
      await useCases.findAll(userId);

      expect(documentRepository.findAccessibleByUserId).toHaveBeenCalledWith(userId);
    });
  });

  describe('findOne', () => {
    it('touches lastOpen without saving the entity (preserves updatedAt)', async () => {
      const updatedAt = new Date('2024-06-15T12:00:00.000Z');
      documentRepository.findById.mockResolvedValue(makeDocument({ updatedAt }));

      const before = Date.now();
      const result = await useCases.findOne(documentId);
      const after = Date.now();

      const [touchedId, touchedAt] = documentRepository.touchLastOpen.mock.calls[0] as [
        string,
        Date,
      ];
      expect(touchedId).toBe(documentId);
      expect(touchedAt.getTime()).toBeGreaterThanOrEqual(before);
      expect(touchedAt.getTime()).toBeLessThanOrEqual(after);
      // Opening must not flush the entity (onUpdate would bump updatedAt).
      expect(documentRepository.save).not.toHaveBeenCalled();
      expect(result.document.lastOpen).toEqual(touchedAt);
      expect(result.document.updatedAt).toEqual(updatedAt);
    });

    it('returns the document with its stored content and syncs meta', async () => {
      const document = makeDocument();
      documentRepository.findById.mockResolvedValue(document);

      const result = await useCases.findOne(documentId);

      expect(result).toEqual({
        document,
        body,
        notes: [],
        biblio: [],
        codex: emptyCodex,
      });
      expect(consistency.ensureMetaSynced).toHaveBeenCalledWith(documentId, document, body);
    });

    it('throws when the document is missing', async () => {
      documentRepository.findById.mockResolvedValue(null);

      await expect(useCases.findOne(documentId)).rejects.toBeInstanceOf(NotFoundException);
      expect(documentRepository.touchLastOpen).not.toHaveBeenCalled();
    });
  });

  describe('readRaw', () => {
    it('returns the body without bumping lastOpen', async () => {
      const document = makeDocument();
      documentRepository.findById.mockResolvedValue(document);

      await expect(useCases.readRaw(documentId)).resolves.toEqual({ document, body });
      expect(consistency.ensureMetaSynced).toHaveBeenCalledWith(documentId, document, body);
      expect(documentRepository.touchLastOpen).not.toHaveBeenCalled();
    });
  });

  describe('put', () => {
    const input = { body: `${body}\nEdit.`, expectedRevision: 1, userId };

    it('throws 409 when the If-Match revision is stale and writes nothing', async () => {
      documentRepository.findById.mockResolvedValue(makeDocument({ revision: 4 }));

      await expect(
        useCases.put(documentId, { ...input, expectedRevision: 3 }),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(documentRepository.save).not.toHaveBeenCalled();
      expect(checkpoints.maybeCreate).not.toHaveBeenCalled();
      expect(fileStore.write).not.toHaveBeenCalled();
    });

    it('checks the lease with the actor before anything else', async () => {
      const document = makeDocument();
      documentRepository.findById.mockResolvedValue(document);

      await useCases.put(documentId, { ...input, actorClientId: 'tab-a' });

      expect(locks.ensureLockForWrite).toHaveBeenCalledWith(document, userId, 'tab-a');
    });

    it('applies the sent fields, bumps the revision and stores the repagination', async () => {
      const document = makeDocument();
      documentRepository.findById.mockResolvedValue(document);

      await useCases.put(documentId, {
        ...input,
        title: 'Renamed',
        pageLayout: { preset: 'a4' },
      });

      expect(document).toEqual(
        expect.objectContaining({
          title: 'Renamed',
          typography: 'literata',
          pageLayout: expect.objectContaining({ preset: 'a4' }),
          revision: 2,
          bodyExcerpt: '# Title First paragraph. Edit.',
        }),
      );
      expect(pagination.repaginate).toHaveBeenCalledWith(document, input.body);
      expect(documentRepository.save).toHaveBeenCalledWith(document);
    });

    it('hands previous and next content to the checkpoint policy', async () => {
      const document = makeDocument();
      documentRepository.findById.mockResolvedValue(document);
      const citedBody = 'See [n](note:n1).';
      const previousNotes = [makeNote('n1')];
      fileStore.readContent.mockResolvedValue(citedBody);
      fileStore.readNotes.mockResolvedValue(previousNotes);

      await useCases.put(
        documentId,
        { ...input, body: `${citedBody}\nEdit.`, checkpointMode: 'manual' },
        { checkpointKindOverride: 'restore' },
      );

      expect(checkpoints.maybeCreate).toHaveBeenCalledWith({
        documentId,
        revision: 2,
        userId,
        mode: 'manual',
        kindOverride: 'restore',
        previous: { body: citedBody, notes: previousNotes, biblio: [], codex: emptyCodex },
        next: {
          body: `${citedBody}\nEdit.`,
          notes: previousNotes,
          biblio: [],
          codex: emptyCodex,
        },
      });
    });

    it('defaults to the auto checkpoint mode', async () => {
      documentRepository.findById.mockResolvedValue(makeDocument());

      await useCases.put(documentId, input);

      expect(checkpoints.maybeCreate).toHaveBeenCalledWith(
        expect.objectContaining({ mode: 'auto', kindOverride: undefined }),
      );
    });

    it('persists the head with the client id and only the side files that were sent', async () => {
      const document = makeDocument();
      documentRepository.findById.mockResolvedValue(document);
      const notes = [makeNote('n1')];

      await useCases.put(documentId, {
        ...input,
        body: 'See [n](note:n1).',
        notes,
        clientId: 'client-1',
      });

      expect(fileStore.write).toHaveBeenCalledWith(
        documentId,
        'See [n](note:n1).',
        expect.objectContaining({ id: documentId, revision: 2, clientId: 'client-1' }),
      );
      expect(fileStore.writeNotes).toHaveBeenCalledWith(documentId, notes);
      expect(fileStore.writeBiblio).not.toHaveBeenCalled();
      expect(fileStore.writeCodex).not.toHaveBeenCalled();
    });

    it('validates notes against the document type being applied', async () => {
      documentRepository.findById.mockResolvedValue(makeDocument({ documentType: 'publication' }));
      fileStore.readNotes.mockResolvedValue([makeNote('n1')]);

      await expect(
        useCases.put(documentId, { ...input, documentType: 'plain' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(documentRepository.save).not.toHaveBeenCalled();
    });

    it('indexes notes and regenerates the thumbnail with the new breaks', async () => {
      const document = makeDocument();
      documentRepository.findById.mockResolvedValue(document);

      await useCases.put(documentId, {
        ...input,
        body: 'See [n](note:n1).',
        notes: [{ ...makeNote('n1'), body: '  alpha  beta ' }],
      });

      expect(documentRepository.refreshSearchVector).toHaveBeenCalledWith(documentId, 'alpha beta');
      expect(pagination.maybeRegenerateListThumbnail).toHaveBeenCalledWith(
        document,
        'See [n](note:n1).',
        breaks,
      );
    });

    it('publishes updated, and lock.changed only when the lease holder changed', async () => {
      const document = makeDocument();
      documentRepository.findById.mockResolvedValue(document);

      await useCases.put(documentId, { ...input, actorClientId: 'tab-a' });
      expect(events.publishUpdated).toHaveBeenCalledWith(document, userId, 'tab-a');
      expect(locks.publishLockChanged).not.toHaveBeenCalled();

      locks.ensureLockForWrite.mockReturnValue(true);
      await useCases.put(documentId, { ...input, expectedRevision: 2, actorClientId: 'tab-a' });
      expect(locks.publishLockChanged).toHaveBeenCalledWith(document, userId, 'tab-a');
    });
  });

  describe('patch', () => {
    it('repaginates, saves and regenerates thumbnails when typography changes', async () => {
      documentRepository.findById.mockResolvedValue(makeDocument());

      const updated = await useCases.patch(documentId, { typography: 'source-serif-4' });

      expect(pagination.repaginate).toHaveBeenCalledWith(updated, body);
      expect(documentRepository.save).toHaveBeenCalledWith(updated);
      expect(pagination.maybeRegenerateListThumbnail).toHaveBeenCalledWith(updated, body, breaks);
      expect(fileStore.write).toHaveBeenCalledWith(
        documentId,
        body,
        expect.objectContaining({ typography: 'source-serif-4' }),
      );
    });

    it('does not repaginate when only the title changes, but reindexes search', async () => {
      documentRepository.findById.mockResolvedValue(makeDocument());

      await useCases.patch(documentId, { title: 'Renamed' });

      expect(pagination.repaginate).not.toHaveBeenCalled();
      expect(documentRepository.save).not.toHaveBeenCalled();
      expect(pagination.maybeRegenerateListThumbnail).not.toHaveBeenCalled();
      expect(documentRepository.refreshSearchVector).toHaveBeenCalledWith(documentId, '');
    });

    it('passes only the document fields to the repository, never the actor', async () => {
      documentRepository.findById.mockResolvedValue(makeDocument());

      await useCases.patch(documentId, {
        title: 'Renamed',
        pageLayout: { preset: 'a4' },
        userId,
        actorClientId: 'tab-a',
      });

      const [, data] = documentRepository.update.mock.calls[0] as [Document, object];
      expect(data).toEqual({
        title: 'Renamed',
        pageLayout: expect.objectContaining({ preset: 'a4' }),
      });
    });

    it('prunes stored content and reindexes with the pruned notes when the type changes', async () => {
      const document = makeDocument({ documentType: 'publication' });
      documentRepository.findById.mockResolvedValue(document);
      consistency.pruneContentForDocumentType.mockResolvedValue({
        body,
        notes: [],
        biblio: [],
        codex: emptyCodex,
      });
      fileStore.readNotes.mockResolvedValue([makeNote('n1')]);

      const updated = await useCases.patch(documentId, { documentType: 'plain' });

      expect(consistency.pruneContentForDocumentType).toHaveBeenCalledWith(updated, {
        body,
        notes: [makeNote('n1')],
        biblio: [],
        codex: emptyCodex,
      });
      expect(documentRepository.refreshSearchVector).toHaveBeenCalledWith(documentId, '');
    });

    it('does not prune when the type is unchanged', async () => {
      documentRepository.findById.mockResolvedValue(makeDocument({ documentType: 'poem' }));

      await useCases.patch(documentId, { documentType: 'poem' });

      expect(consistency.pruneContentForDocumentType).not.toHaveBeenCalled();
    });

    it('publishes updated with the actor and returns the updated row', async () => {
      documentRepository.findById.mockResolvedValue(makeDocument());

      const updated = await useCases.patch(documentId, {
        title: 'Renamed',
        userId,
        actorClientId: 'tab-a',
      });

      expect(updated.title).toBe('Renamed');
      expect(events.publishUpdated).toHaveBeenCalledWith(updated, userId, 'tab-a');
    });

    it('throws when the document is missing', async () => {
      documentRepository.findById.mockResolvedValue(null);

      await expect(useCases.patch(documentId, { title: 'x' })).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(documentRepository.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('removes thumbnails, history, files, then the DB row, then publishes', async () => {
      documentRepository.findById.mockResolvedValue(makeDocument());

      await useCases.remove(documentId);

      expect(thumbnailStore.delete).toHaveBeenCalledWith(documentId);
      expect(historyStore.deleteAll).toHaveBeenCalledWith(documentId);
      expect(fileStore.delete).toHaveBeenCalledWith(documentId);
      expect(documentRepository.delete).toHaveBeenCalledWith(documentId);
      expect(events.publishDeleted).toHaveBeenCalledWith(documentId);
    });

    it('throws when the document is missing and deletes nothing', async () => {
      documentRepository.findById.mockResolvedValue(null);

      await expect(useCases.remove(documentId)).rejects.toBeInstanceOf(NotFoundException);
      expect(thumbnailStore.delete).not.toHaveBeenCalled();
      expect(events.publishDeleted).not.toHaveBeenCalled();
    });
  });
});
