import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { S3DocumentHistoryStore } from './s3-document-history-store';
import { DocumentCheckpointRepositoryPort } from '@/app/document/ports/document-checkpoint.repository.port';
import {
  buildPlainEnvelope,
  createCheckpointMeta,
  hashEnvelope,
} from '@/app/document/history/document-history.helpers';

function createConfigService(): ConfigService {
  const values: Record<string, string> = {
    'storage.s3.endpoint': 'http://localhost:9000',
    'storage.s3.accessKey': 'test-key',
    'storage.s3.secretKey': 'test-secret',
    'storage.s3.bucket': 'hexabatz',
    'storage.s3.documentPrefix': 'documents/',
  };
  return {
    get: (key: string) => values[key],
  } as ConfigService;
}

describe('S3DocumentHistoryStore', () => {
  const documentId = 'doc-hist-s3';
  let checkpoints: {
    listByDocumentId: jest.Mock;
    findByRevision: jest.Mock;
    upsert: jest.Mock;
    replaceAll: jest.Mock;
    deleteAll: jest.Mock;
    countByDocumentId: jest.Mock;
  };

  beforeEach(() => {
    checkpoints = {
      listByDocumentId: jest.fn().mockResolvedValue([]),
      findByRevision: jest.fn().mockResolvedValue(null),
      upsert: jest.fn().mockImplementation(async (_id, meta) => meta),
      replaceAll: jest.fn().mockResolvedValue(undefined),
      deleteAll: jest.fn().mockResolvedValue(undefined),
      countByDocumentId: jest.fn().mockResolvedValue(0),
    };
  });

  function createStore(send: jest.Mock) {
    return new S3DocumentHistoryStore(
      createConfigService(),
      checkpoints as unknown as DocumentCheckpointRepositoryPort,
      { send } as unknown as S3Client,
    );
  }

  it('putEnvelope writes content-addressed object and dedups via HeadObject', async () => {
    const envelope = buildPlainEnvelope('# Hello', [], { cards: [], relations: [] });
    const hash = hashEnvelope(envelope);
    const key = `documents/${documentId}/history/objects/${hash.slice(0, 2)}/${hash}`;

    const send = jest
      .fn()
      .mockRejectedValueOnce({ name: 'NoSuchKey' })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({});
    const store = createStore(send);

    const first = await store.putEnvelope(documentId, envelope);
    expect(first.contentHash).toBe(hash);
    expect(send.mock.calls[1][0]).toBeInstanceOf(PutObjectCommand);
    expect(send.mock.calls[1][0].input.Key).toBe(key);

    const second = await store.putEnvelope(documentId, envelope);
    expect(second.contentHash).toBe(hash);
    expect(send.mock.calls[2][0]).toBeInstanceOf(HeadObjectCommand);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('appendCheckpoint puts envelope then upserts Postgres meta', async () => {
    const envelope = buildPlainEnvelope('v2', [], { cards: [], relations: [] });
    const hash = hashEnvelope(envelope);
    const send = jest.fn().mockRejectedValueOnce({ name: 'NoSuchKey' }).mockResolvedValueOnce({});
    const store = createStore(send);
    const meta = createCheckpointMeta({
      revision: 2,
      kind: 'manual',
      contentHash: '',
      byteLength: 0,
    });

    const saved = await store.appendCheckpoint(documentId, meta, envelope);
    expect(saved.contentHash).toBe(hash);
    expect(checkpoints.upsert).toHaveBeenCalledWith(
      documentId,
      expect.objectContaining({ revision: 2, contentHash: hash }),
    );
  });

  it('readIndex loads checkpoints from Postgres', async () => {
    checkpoints.listByDocumentId.mockResolvedValue([
      createCheckpointMeta({
        revision: 1,
        kind: 'auto',
        contentHash: 'abc',
        byteLength: 10,
      }),
    ]);
    const store = createStore(jest.fn());
    const index = await store.readIndex(documentId);
    expect(index.checkpoints).toHaveLength(1);
  });

  it('readEnvelope parses object body', async () => {
    const envelope = buildPlainEnvelope('body', [], { cards: [], relations: [] });
    const hash = hashEnvelope(envelope);
    const send = jest.fn().mockResolvedValue({
      Body: {
        transformToString: async () => JSON.stringify(envelope),
      },
    });
    const store = createStore(send);
    await expect(store.readEnvelope(documentId, hash)).resolves.toEqual(envelope);
    expect(send.mock.calls[0][0]).toBeInstanceOf(GetObjectCommand);
  });

  it('deleteAll clears DB rows and S3 history prefix', async () => {
    const send = jest
      .fn()
      .mockResolvedValueOnce({
        Contents: [
          {
            Key: `documents/${documentId}/history/objects/aa/aaaa`,
          },
        ],
        IsTruncated: false,
      })
      .mockResolvedValueOnce({});
    const store = createStore(send);

    await store.deleteAll(documentId);

    expect(checkpoints.deleteAll).toHaveBeenCalledWith(documentId);
    expect(send.mock.calls[0][0]).toBeInstanceOf(ListObjectsV2Command);
    expect(send.mock.calls[0][0].input.Prefix).toBe(`documents/${documentId}/history/`);
    expect(send.mock.calls[1][0]).toBeInstanceOf(DeleteObjectCommand);
  });
});
