import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { S3DocumentFileStore } from './s3-document-file-store';

function createConfigService(overrides: Partial<Record<string, string>> = {}): ConfigService {
  const values: Record<string, string> = {
    'storage.s3.endpoint': 'http://localhost:9000',
    'storage.s3.accessKey': 'test-key',
    'storage.s3.secretKey': 'test-secret',
    'storage.s3.bucket': 'hexabatz',
    'storage.s3.documentPrefix': 'documents/',
    ...overrides,
  };
  return {
    get: (key: string) => values[key],
  } as ConfigService;
}

describe('S3DocumentFileStore', () => {
  const documentId = 'doc-abc-123';

  function createStore(send: jest.Mock) {
    const client = { send } as unknown as S3Client;
    return new S3DocumentFileStore(createConfigService(), client);
  }

  it('writes content and meta under documents/{id}/head/', async () => {
    const send = jest.fn().mockResolvedValue({});
    const store = createStore(send);

    await store.write(documentId, '# Hi', {
      id: documentId,
      title: 'Hi',
      revision: 1,
      updatedAt: '2026-01-01T00:00:00.000Z',
      documentType: 'publication',
    });

    expect(send).toHaveBeenCalledTimes(2);
    const keys = send.mock.calls.map((call) => (call[0] as PutObjectCommand).input.Key);
    expect(keys).toEqual([
      `documents/${documentId}/head/content.md`,
      `documents/${documentId}/head/meta.json`,
    ]);
  });

  it('reads content and returns empty string when missing', async () => {
    const send = jest
      .fn()
      .mockRejectedValueOnce({ name: 'NoSuchKey' })
      .mockResolvedValueOnce({
        Body: {
          transformToString: async () => '# Body',
        },
      });
    const store = createStore(send);

    await expect(store.readContent(documentId)).resolves.toBe('');
    await expect(store.readContent(documentId)).resolves.toBe('# Body');
    expect(send.mock.calls[1][0]).toBeInstanceOf(GetObjectCommand);
  });

  it('writes and reads notes.json', async () => {
    const notes = [
      {
        id: 'n1',
        body: 'note',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    const send = jest
      .fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        Body: {
          transformToString: async () => JSON.stringify({ notes }),
        },
      });
    const store = createStore(send);

    await store.writeNotes(documentId, notes);
    await expect(store.readNotes(documentId)).resolves.toEqual(notes);
    expect(send.mock.calls[0][0]).toBeInstanceOf(PutObjectCommand);
    expect(send.mock.calls[0][0].input.Key).toBe(`documents/${documentId}/head/notes.json`);
  });

  it('writes and reads biblio.json as a bare CSL-JSON array', async () => {
    const biblio = [
      {
        id: 'smith2020',
        type: 'article-journal',
        title: 'Drafts and Revision',
        author: [{ family: 'Smith', given: 'Alex' }],
      },
    ];
    const send = jest
      .fn()
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        Body: {
          transformToString: async () => JSON.stringify(biblio),
        },
      })
      .mockRejectedValueOnce({ name: 'NoSuchKey' });
    const store = createStore(send);

    await store.writeBiblio(documentId, biblio);
    await expect(store.readBiblio(documentId)).resolves.toEqual(biblio);
    await expect(store.readBiblio(documentId)).resolves.toEqual([]);
    expect(send.mock.calls[0][0]).toBeInstanceOf(PutObjectCommand);
    expect(send.mock.calls[0][0].input.Key).toBe(`documents/${documentId}/head/biblio.json`);
    expect(send.mock.calls[0][0].input.Body.toString('utf8')).toBe(JSON.stringify(biblio, null, 2));
  });

  it('delete lists and removes only head/ objects', async () => {
    const send = jest
      .fn()
      .mockResolvedValueOnce({
        Contents: [
          { Key: `documents/${documentId}/head/content.md` },
          { Key: `documents/${documentId}/head/meta.json` },
        ],
        IsTruncated: false,
      })
      .mockResolvedValue({});
    const store = createStore(send);

    await store.delete(documentId);

    expect(send.mock.calls[0][0]).toBeInstanceOf(ListObjectsV2Command);
    expect(send.mock.calls[0][0].input.Prefix).toBe(`documents/${documentId}/head/`);
    const deleteKeys = send.mock.calls
      .slice(1)
      .map((call) => (call[0] as DeleteObjectCommand).input.Key);
    expect(deleteKeys).toEqual([
      `documents/${documentId}/head/content.md`,
      `documents/${documentId}/head/meta.json`,
    ]);
  });

  it('headExists uses HeadObject', async () => {
    const send = jest.fn().mockResolvedValueOnce({}).mockRejectedValueOnce({ Code: 'NotFound' });
    const store = createStore(send);
    await expect(store.headExists(documentId, 'content.md')).resolves.toBe(true);
    await expect(store.headExists(documentId, 'notes.json')).resolves.toBe(false);
    expect(send.mock.calls[0][0]).toBeInstanceOf(HeadObjectCommand);
  });
});
