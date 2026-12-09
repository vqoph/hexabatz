import { ConflictException, NotFoundException } from '@nestjs/common';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { DocumentCodexUseCases } from './document-codex.use-cases';
import type { DocumentFileStorePort } from '../ports/document-file-store.port';
import type { DocumentRepositoryPort } from '../ports/document.repository.port';
import { DocumentLockUseCases } from '../collaboration/document-lock.use-cases';
import type { DocumentCheckpointUseCases } from '../history/document-checkpoint.use-cases';
import type { DocumentEventsPublisher } from '../collaboration/document-events.publisher';
import type { Document } from '@/domain/entities/document.entity';

jest.mock('./rake-keyword-extractor', () => ({
  extractRakeKeywords: jest.fn((text: string, top = 40) => {
    const cleaned = text.toLowerCase();
    const terms: { term: string; score: number }[] = [];
    if (cleaned.includes('harbor')) terms.push({ term: 'harbor', score: 2 });
    if (cleaned.includes('captain')) terms.push({ term: 'captain', score: 1.5 });
    if (cleaned.includes('ledger')) terms.push({ term: 'ledger', score: 1.2 });
    return terms.slice(0, top);
  }),
}));

const documentId = 'doc-1';

function makeDocument(overrides: Partial<Document> = {}): Document {
  return {
    id: documentId,
    documentType: 'publication',
    revision: 1,
    title: 'Test',
    ...overrides,
  } as Document;
}

describe('DocumentCodexUseCases', () => {
  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  let useCases: DocumentCodexUseCases;
  let documentRepository: jest.Mocked<Pick<DocumentRepositoryPort, 'findById' | 'save'>>;
  let fileStore: jest.Mocked<
    Pick<
      DocumentFileStorePort,
      'readContent' | 'readNotes' | 'readBiblio' | 'readCodex' | 'writeCodex'
    >
  >;
  let checkpoints: { maybeCreate: jest.Mock };
  let events: { publishUpdated: jest.Mock };
  let locks: { ensureLockForWrite: jest.Mock; publishLockChanged: jest.Mock };

  beforeEach(() => {
    documentRepository = {
      findById: jest.fn().mockResolvedValue(makeDocument()),
      save: jest.fn().mockImplementation(async (doc: Document) => doc),
    };
    fileStore = {
      readContent: jest.fn().mockResolvedValue('Body'),
      readNotes: jest.fn().mockResolvedValue([]),
      readBiblio: jest.fn().mockResolvedValue([]),
      readCodex: jest.fn().mockResolvedValue({ cards: [], relations: [] }),
      writeCodex: jest.fn().mockResolvedValue(undefined),
    };
    checkpoints = { maybeCreate: jest.fn().mockResolvedValue(undefined) };
    events = { publishUpdated: jest.fn() };
    locks = {
      ensureLockForWrite: jest.fn().mockReturnValue(false),
      publishLockChanged: jest.fn(),
    };
    useCases = new DocumentCodexUseCases(
      documentRepository as unknown as DocumentRepositoryPort,
      fileStore as unknown as DocumentFileStorePort,
      locks as unknown as DocumentLockUseCases,
      checkpoints as unknown as DocumentCheckpointUseCases,
      events as unknown as DocumentEventsPublisher,
    );
  });

  it('getCodex returns codex from the file store', async () => {
    fileStore.readCodex.mockResolvedValue({
      cards: [{ id: 'c1', title: 'Lore', body: 'Lore', createdAt: 't', updatedAt: 't' }],
      relations: [],
    });
    const result = await useCases.getCodex(documentId);
    expect(result.cards).toHaveLength(1);
    expect(result.cards[0]?.body).toBe('Lore');
    expect(fileStore.readCodex).toHaveBeenCalledWith(documentId);
  });

  it('getCodex returns empty for plain documents', async () => {
    documentRepository.findById.mockResolvedValue(makeDocument({ documentType: 'plain' }));
    const result = await useCases.getCodex(documentId);
    expect(result).toEqual({ cards: [], relations: [] });
    expect(fileStore.readCodex).not.toHaveBeenCalled();
  });

  it('putCodex requires a valid document', async () => {
    documentRepository.findById.mockResolvedValue(null);
    await expect(
      useCases.putCodex(
        documentId,
        'user-1',
        { cards: [], relations: [] },
        { expectedRevision: 1 },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('putCodex throws 409 when If-Match revision is stale', async () => {
    documentRepository.findById.mockResolvedValue(makeDocument({ revision: 4 }));

    await expect(
      useCases.putCodex(
        documentId,
        'user-1',
        { cards: [], relations: [] },
        { expectedRevision: 3 },
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(fileStore.writeCodex).not.toHaveBeenCalled();
    expect(documentRepository.save).not.toHaveBeenCalled();
  });

  it('putCodex bumps revision, checkpoints, and writes only codex', async () => {
    const document = makeDocument({ revision: 2 });
    documentRepository.findById.mockResolvedValue(document);
    fileStore.readContent.mockResolvedValue('Manuscript');
    fileStore.readNotes.mockResolvedValue([]);
    fileStore.readCodex.mockResolvedValue({ cards: [], relations: [] });

    const nextCodex = {
      cards: [
        {
          id: 'c1',
          title: 'Card',
          body: 'Body',
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        },
      ],
      relations: [],
    };

    const result = await useCases.putCodex(documentId, 'user-1', nextCodex, {
      expectedRevision: 2,
      checkpointMode: 'manual',
    });

    expect(locks.ensureLockForWrite).toHaveBeenCalledWith(document, 'user-1', undefined);
    expect(document.revision).toBe(3);
    expect(documentRepository.save).toHaveBeenCalledWith(document);
    expect(checkpoints.maybeCreate).toHaveBeenCalledWith({
      documentId,
      revision: 3,
      userId: 'user-1',
      mode: 'manual',
      previous: {
        body: 'Manuscript',
        notes: [],
        biblio: [],
        codex: { cards: [], relations: [] },
      },
      next: {
        body: 'Manuscript',
        notes: [],
        biblio: [],
        codex: expect.objectContaining({
          cards: [expect.objectContaining({ id: 'c1', title: 'Card', body: 'Body' })],
          relations: [],
        }),
      },
    });
    expect(fileStore.writeCodex).toHaveBeenCalledWith(
      documentId,
      expect.objectContaining({
        cards: [expect.objectContaining({ id: 'c1' })],
        relations: [],
      }),
    );
    expect(events.publishUpdated).toHaveBeenCalledWith(document, 'user-1', undefined);
    expect(locks.publishLockChanged).not.toHaveBeenCalled();
    expect(result.document.revision).toBe(3);
    expect(result.codex.cards).toHaveLength(1);
  });

  it('putCodex publishes lock.changed when ensureLockForWrite takes a new lease', async () => {
    const document = makeDocument({ revision: 2 });
    documentRepository.findById.mockResolvedValue(document);
    locks.ensureLockForWrite.mockReturnValue(true);
    fileStore.readContent.mockResolvedValue('Manuscript');
    fileStore.readNotes.mockResolvedValue([]);
    fileStore.readCodex.mockResolvedValue({ cards: [], relations: [] });

    await useCases.putCodex(
      documentId,
      'user-1',
      {
        cards: [
          {
            id: 'c1',
            title: 'Card',
            body: 'Body',
            createdAt: '2024-01-01T00:00:00.000Z',
            updatedAt: '2024-01-01T00:00:00.000Z',
          },
        ],
        relations: [],
      },
      { expectedRevision: 2 },
    );

    expect(locks.publishLockChanged).toHaveBeenCalledWith(document, 'user-1', undefined);
  });

  it('putCodex includes actorClientId on event payloads', async () => {
    const document = makeDocument({ revision: 2 });
    documentRepository.findById.mockResolvedValue(document);
    locks.ensureLockForWrite.mockReturnValue(true);
    fileStore.readContent.mockResolvedValue('Manuscript');
    fileStore.readNotes.mockResolvedValue([]);
    fileStore.readCodex.mockResolvedValue({ cards: [], relations: [] });

    await useCases.putCodex(
      documentId,
      'user-1',
      {
        cards: [
          {
            id: 'c1',
            title: 'Card',
            body: 'Body',
            createdAt: '2024-01-01T00:00:00.000Z',
            updatedAt: '2024-01-01T00:00:00.000Z',
          },
        ],
        relations: [],
      },
      { expectedRevision: 2, actorClientId: 'ios-1' },
    );

    expect(locks.ensureLockForWrite).toHaveBeenCalledWith(document, 'user-1', 'ios-1');
    expect(events.publishUpdated).toHaveBeenCalledWith(document, 'user-1', 'ios-1');
    expect(locks.publishLockChanged).toHaveBeenCalledWith(document, 'user-1', 'ios-1');
  });

  it('suggestTags loads manuscript and codex from file store', async () => {
    fileStore.readContent.mockResolvedValue(
      'The harbor ledger records ships. Merchants trade silk at the harbor.',
    );
    fileStore.readNotes.mockResolvedValue([]);
    fileStore.readCodex.mockResolvedValue({
      cards: [
        {
          id: 'c1',
          title: 'Captain',
          body: 'The captain waits at the harbor.',
          tags: [],
          createdAt: 't',
          updatedAt: 't',
        },
      ],
      relations: [],
    });
    const result = await useCases.suggestTags(documentId, {
      cardId: 'c1',
      title: 'Captain',
      body: 'The captain waits at the harbor ledger.',
    });

    expect(fileStore.readContent).toHaveBeenCalledWith(documentId);
    expect(result.suggestions.length).toBeGreaterThan(0);
    expect(result.suggestions.every((s) => !/^-+$/.test(s.label))).toBe(true);
  });
});
