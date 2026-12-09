import type { ConfigService } from '@nestjs/config';
import type { DocumentNoteRecord } from 'ts-shared';
import { DocumentCheckpointUseCases } from './document-checkpoint.use-cases';
import { CHECKPOINT_MIN_INTERVAL_MS } from './document-checkpoint-policy';
import { createCheckpointMeta } from './document-history.helpers';
import type { DocumentHistoryStorePort } from '../ports/document-history-store.port';
import type { DocumentContent } from '../types/document.types';

function makeNote(id: string): DocumentNoteRecord {
  return {
    id,
    body: 'note body',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
  };
}

describe('DocumentCheckpointUseCases', () => {
  const documentId = 'doc-1';
  const userId = 'user-1';
  const previous: DocumentContent = {
    body: 'old body',
    notes: [],
    biblio: [],
    codex: { cards: [], relations: [] },
  };
  const next: DocumentContent = { ...previous, body: 'new body' };
  const baseInput = { documentId, revision: 3, userId, mode: 'manual' as const, next, previous };

  let historyStore: { readIndex: jest.Mock; appendCheckpoint: jest.Mock };
  let configService: { get: jest.Mock };
  let useCases: DocumentCheckpointUseCases;

  beforeEach(() => {
    historyStore = {
      readIndex: jest.fn().mockResolvedValue({ schemaVersion: 1, checkpoints: [] }),
      appendCheckpoint: jest.fn().mockResolvedValue(undefined),
    };
    configService = { get: jest.fn().mockReturnValue(undefined) };
    useCases = new DocumentCheckpointUseCases(
      historyStore as unknown as DocumentHistoryStorePort,
      configService as unknown as ConfigService,
    );
  });

  it('skips when the mode is skip', async () => {
    await useCases.maybeCreate({ ...baseInput, mode: 'skip' });

    expect(historyStore.appendCheckpoint).not.toHaveBeenCalled();
  });

  it('skips when the content is unchanged', async () => {
    await useCases.maybeCreate({ ...baseInput, next: { ...previous } });

    expect(historyStore.appendCheckpoint).not.toHaveBeenCalled();
  });

  it.each([
    ['notes', { notes: [makeNote('n1')] }],
    ['biblio', { biblio: [{ id: 'b1', type: 'book', title: 'Book' }] }],
    ['codex', { codex: { cards: [], relations: [{ id: 'r1' }] } }],
  ])('creates a checkpoint when only the %s changed', async (_part, change) => {
    const changed = { ...previous, ...change } as DocumentContent;

    await useCases.maybeCreate({ ...baseInput, next: changed });

    expect(historyStore.appendCheckpoint).toHaveBeenCalledWith(
      documentId,
      expect.objectContaining({ revision: 3, kind: 'manual' }),
      expect.objectContaining({ body: previous.body, notes: changed.notes, codex: changed.codex }),
    );
  });

  it('chains the new checkpoint to the previous one and archives the next content', async () => {
    const last = createCheckpointMeta({
      revision: 2,
      kind: 'auto',
      contentHash: 'prev',
      byteLength: 1,
      createdAt: new Date(Date.now() - CHECKPOINT_MIN_INTERVAL_MS - 1_000).toISOString(),
    });
    historyStore.readIndex.mockResolvedValue({ schemaVersion: 1, checkpoints: [last] });
    const notes = [makeNote('n1')];

    await useCases.maybeCreate({ ...baseInput, next: { ...next, notes } });

    expect(historyStore.appendCheckpoint).toHaveBeenCalledWith(
      documentId,
      expect.objectContaining({
        revision: 3,
        kind: 'manual',
        createdByUserId: userId,
        parentCheckpointId: last.id,
      }),
      expect.objectContaining({ body: 'new body', notes, payloadEncoding: 'utf8-plain' }),
    );
  });

  it('uses kindOverride when provided', async () => {
    await useCases.maybeCreate({ ...baseInput, kindOverride: 'restore' });

    expect(historyStore.appendCheckpoint).toHaveBeenCalledWith(
      documentId,
      expect.objectContaining({ kind: 'restore' }),
      expect.any(Object),
    );
  });

  describe('auto mode interval', () => {
    const recent = createCheckpointMeta({
      revision: 2,
      kind: 'auto',
      contentHash: 'prev',
      byteLength: 1,
      createdAt: new Date(Date.now() - 1_000).toISOString(),
    });

    beforeEach(() => {
      historyStore.readIndex.mockResolvedValue({ schemaVersion: 1, checkpoints: [recent] });
    });

    it('skips while the last checkpoint is within the default interval', async () => {
      await useCases.maybeCreate({ ...baseInput, mode: 'auto' });

      expect(historyStore.appendCheckpoint).not.toHaveBeenCalled();
    });

    it('honors the interval from config', async () => {
      configService.get.mockReturnValue(500);

      await useCases.maybeCreate({ ...baseInput, mode: 'auto' });

      expect(configService.get).toHaveBeenCalledWith('document.checkpointMinIntervalMs');
      expect(historyStore.appendCheckpoint).toHaveBeenCalledTimes(1);
    });
  });
});
