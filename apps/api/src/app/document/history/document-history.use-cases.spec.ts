import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DocumentHistoryUseCases } from './document-history.use-cases';
import { DocumentRepositoryPort } from '../ports/document.repository.port';
import { DocumentHistoryStorePort } from '../ports/document-history-store.port';
import { DocumentFileStorePort } from '../ports/document-file-store.port';
import { DocumentUseCases } from '../document.use-cases';
import { createCheckpointMeta } from './document-history.helpers';
import type { DocumentCheckpointMeta } from '../types/document-history.types';
import type { Document } from '@/domain/entities/document.entity';
import type { CodexFile } from 'ts-shared';

describe('DocumentHistoryUseCases', () => {
  let useCases: DocumentHistoryUseCases;
  let documentRepository: { findById: jest.Mock };
  let historyStore: {
    readIndex: jest.Mock;
    findCheckpointByRevision: jest.Mock;
    readEnvelope: jest.Mock;
    appendCheckpoint: jest.Mock;
  };
  let fileStore: {
    readContent: jest.Mock;
    readNotes: jest.Mock;
    readBiblio: jest.Mock;
    readCodex: jest.Mock;
  };
  let documents: { put: jest.Mock };

  const documentId = 'doc-history-1';
  const userId = 'user-1';
  const document = {
    id: documentId,
    revision: 5,
  } as Document;

  const checkpoint: DocumentCheckpointMeta = createCheckpointMeta({
    revision: 3,
    kind: 'manual',
    contentHash: 'hash-3',
    byteLength: 12,
    createdByUserId: userId,
  });

  const sampleCodex: CodexFile = {
    cards: [
      {
        id: 'c1',
        title: 'Card',
        body: 'Lore',
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    ],
    relations: [],
  };

  beforeEach(() => {
    documentRepository = {
      findById: jest.fn().mockResolvedValue(document),
    };
    historyStore = {
      readIndex: jest.fn().mockResolvedValue({
        schemaVersion: 1,
        checkpoints: [],
      }),
      findCheckpointByRevision: jest.fn(),
      readEnvelope: jest.fn(),
      appendCheckpoint: jest.fn().mockResolvedValue(undefined),
    };
    fileStore = {
      readContent: jest.fn().mockResolvedValue('live body'),
      readNotes: jest.fn().mockResolvedValue([]),
      readBiblio: jest.fn().mockResolvedValue([]),
      readCodex: jest.fn().mockResolvedValue({ cards: [], relations: [] }),
    };
    documents = {
      put: jest.fn().mockResolvedValue({
        document,
        body: 'restored',
        notes: [],
        biblio: [],
        codex: { cards: [], relations: [] },
      }),
    };
    useCases = new DocumentHistoryUseCases(
      documentRepository as unknown as DocumentRepositoryPort,
      historyStore as unknown as DocumentHistoryStorePort,
      fileStore as unknown as DocumentFileStorePort,
      documents as unknown as DocumentUseCases,
    );
  });

  it('list returns checkpoints sorted by revision desc', async () => {
    const older = createCheckpointMeta({
      revision: 1,
      kind: 'auto',
      contentHash: 'a',
      byteLength: 1,
    });
    const newer = createCheckpointMeta({
      revision: 4,
      kind: 'manual',
      contentHash: 'b',
      byteLength: 1,
    });
    historyStore.readIndex.mockResolvedValue({
      schemaVersion: 1,
      checkpoints: [older, newer],
    });

    const result = await useCases.list(documentId);

    expect(result.checkpoints.map((c) => c.revision)).toEqual([4, 1]);
  });

  it('list throws when document is missing', async () => {
    documentRepository.findById.mockResolvedValue(null);
    await expect(useCases.list(documentId)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('getSnapshot returns envelope payload including optional codex', async () => {
    historyStore.findCheckpointByRevision.mockResolvedValue(checkpoint);
    historyStore.readEnvelope.mockResolvedValue({
      schemaVersion: 1,
      payloadEncoding: 'utf8-plain',
      body: 'snap body',
      notes: [{ id: 'n1', body: 'note' }],
      codex: sampleCodex,
    });

    const snapshot = await useCases.getSnapshot(documentId, 3);

    expect(snapshot.checkpoint).toBe(checkpoint);
    expect(snapshot.body).toBe('snap body');
    expect(snapshot.notes).toEqual([{ id: 'n1', body: 'note' }]);
    expect(snapshot.codex).toEqual(sampleCodex);
  });

  it('getSnapshot omits codex when legacy envelope lacks it', async () => {
    historyStore.findCheckpointByRevision.mockResolvedValue(checkpoint);
    historyStore.readEnvelope.mockResolvedValue({
      schemaVersion: 1,
      payloadEncoding: 'utf8-plain',
      body: 'snap body',
      notes: [],
    });

    const snapshot = await useCases.getSnapshot(documentId, 3);

    expect(snapshot.codex).toBeUndefined();
  });

  it('getSnapshot throws when checkpoint or envelope is missing', async () => {
    historyStore.findCheckpointByRevision.mockResolvedValue(null);
    await expect(useCases.getSnapshot(documentId, 9)).rejects.toBeInstanceOf(NotFoundException);

    historyStore.findCheckpointByRevision.mockResolvedValue(checkpoint);
    historyStore.readEnvelope.mockResolvedValue(null);
    await expect(useCases.getSnapshot(documentId, 3)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('ensureSafetyCheckpoint skips when revision already archived', async () => {
    historyStore.readIndex.mockResolvedValue({
      schemaVersion: 1,
      checkpoints: [checkpoint],
    });

    await useCases.ensureSafetyCheckpoint({
      documentId,
      revision: checkpoint.revision,
      userId,
    });

    expect(historyStore.appendCheckpoint).not.toHaveBeenCalled();
  });

  it('ensureSafetyCheckpoint archives live content including head codex', async () => {
    historyStore.readIndex.mockResolvedValue({
      schemaVersion: 1,
      checkpoints: [checkpoint],
    });
    fileStore.readCodex.mockResolvedValue(sampleCodex);

    await useCases.ensureSafetyCheckpoint({
      documentId,
      revision: 5,
      userId,
    });

    expect(historyStore.appendCheckpoint).toHaveBeenCalledWith(
      documentId,
      expect.objectContaining({
        revision: 5,
        kind: 'restore',
        createdByUserId: userId,
        parentCheckpointId: checkpoint.id,
      }),
      expect.objectContaining({
        body: 'live body',
        notes: [],
        codex: sampleCodex,
        payloadEncoding: 'utf8-plain',
      }),
    );
  });

  it('restore puts snapshot with codex when envelope includes it', async () => {
    historyStore.findCheckpointByRevision.mockResolvedValue(checkpoint);
    historyStore.readEnvelope.mockResolvedValue({
      schemaVersion: 1,
      payloadEncoding: 'utf8-plain',
      body: 'old body',
      notes: [],
      codex: sampleCodex,
    });
    historyStore.readIndex.mockResolvedValue({
      schemaVersion: 1,
      checkpoints: [checkpoint],
    });

    await useCases.restore(documentId, 3, {
      expectedRevision: 5,
      userId,
    });

    expect(documents.put).toHaveBeenCalledWith(
      documentId,
      {
        body: 'old body',
        notes: [],
        codex: sampleCodex,
        expectedRevision: 5,
        userId,
        checkpointMode: 'manual',
      },
      { checkpointKindOverride: 'restore' },
    );
  });

  it('restore omits codex from put when legacy envelope lacks it', async () => {
    historyStore.findCheckpointByRevision.mockResolvedValue(checkpoint);
    historyStore.readEnvelope.mockResolvedValue({
      schemaVersion: 1,
      payloadEncoding: 'utf8-plain',
      body: 'old body',
      notes: [],
    });
    historyStore.readIndex.mockResolvedValue({
      schemaVersion: 1,
      checkpoints: [checkpoint],
    });

    await useCases.restore(documentId, 3, {
      expectedRevision: 5,
      userId,
    });

    expect(documents.put).toHaveBeenCalledWith(
      documentId,
      {
        body: 'old body',
        notes: [],
        expectedRevision: 5,
        userId,
        checkpointMode: 'manual',
      },
      { checkpointKindOverride: 'restore' },
    );
  });

  it('restore rejects non-plain payloads', async () => {
    historyStore.findCheckpointByRevision.mockResolvedValue(checkpoint);
    historyStore.readEnvelope.mockResolvedValue({
      schemaVersion: 1,
      payloadEncoding: 'encrypted' as 'utf8-plain',
      body: 'x',
      notes: [],
    });

    await expect(
      useCases.restore(documentId, 3, { expectedRevision: 5, userId }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(documents.put).not.toHaveBeenCalled();
  });
});
