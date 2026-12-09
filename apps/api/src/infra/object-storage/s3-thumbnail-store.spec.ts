import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { S3ThumbnailStore } from './s3-thumbnail-store';

function createConfigService(overrides: Partial<Record<string, string>> = {}): ConfigService {
  const values: Record<string, string> = {
    'storage.s3.endpoint': 'http://localhost:9000',
    'storage.s3.accessKey': 'test-key',
    'storage.s3.secretKey': 'test-secret',
    'storage.s3.bucket': 'hexabatz',
    'storage.s3.thumbnailPrefix': 'thumbnails/',
    ...overrides,
  };
  return {
    get: (key: string) => values[key],
  } as ConfigService;
}

describe('S3ThumbnailStore', () => {
  const documentId = 'doc-abc-123';
  const lightKey = `thumbnails/${documentId}/light.png`;
  const darkKey = `thumbnails/${documentId}/dark.png`;

  function createStore(send: jest.Mock) {
    const client = { send } as unknown as S3Client;
    return new S3ThumbnailStore(createConfigService(), client);
  }

  describe('keyFor', () => {
    it('builds keys under thumbnails/{id}/{variant}.png', () => {
      const store = createStore(jest.fn());
      expect(store.keyFor(documentId, 'light')).toBe(lightKey);
      expect(store.keyFor(documentId, 'dark')).toBe(darkKey);
    });

    it('respects a custom thumbnail prefix from config', () => {
      const store = new S3ThumbnailStore(
        createConfigService({
          'storage.s3.thumbnailPrefix': 'previews/',
        }),
        { send: jest.fn() } as unknown as S3Client,
      );
      expect(store.keyFor(documentId, 'light')).toBe(`previews/${documentId}/light.png`);
    });
  });

  describe('put', () => {
    it('uploads PNG bytes with image/png content type', async () => {
      const send = jest.fn().mockResolvedValue({});
      const store = createStore(send);
      const buffer = Buffer.from('png-bytes');

      await store.put(documentId, 'light', buffer);

      expect(send).toHaveBeenCalledTimes(1);
      const command = send.mock.calls[0][0];
      expect(command).toBeInstanceOf(PutObjectCommand);
      expect(command.input).toEqual({
        Bucket: 'hexabatz',
        Key: lightKey,
        Body: buffer,
        ContentType: 'image/png',
      });
    });
  });

  describe('get', () => {
    it('returns object bytes when present', async () => {
      const payload = Buffer.from('thumbnail-png');
      const send = jest.fn().mockResolvedValue({
        Body: {
          transformToByteArray: async () => Uint8Array.from(payload),
        },
      });
      const store = createStore(send);

      const result = await store.get(documentId, 'dark');

      expect(result).toEqual(payload);
      const command = send.mock.calls[0][0];
      expect(command).toBeInstanceOf(GetObjectCommand);
      expect(command.input).toEqual({
        Bucket: 'hexabatz',
        Key: darkKey,
      });
    });

    it('returns null when the object is missing', async () => {
      const send = jest.fn().mockRejectedValue({ name: 'NoSuchKey' });
      const store = createStore(send);

      await expect(store.get(documentId, 'light')).resolves.toBeNull();
    });

    it('returns null when Body is empty', async () => {
      const send = jest.fn().mockResolvedValue({ Body: undefined });
      const store = createStore(send);

      await expect(store.get(documentId, 'light')).resolves.toBeNull();
    });

    it('rethrows unexpected errors', async () => {
      const send = jest.fn().mockRejectedValue(new Error('network down'));
      const store = createStore(send);

      await expect(store.get(documentId, 'light')).rejects.toThrow('network down');
    });
  });

  describe('exists', () => {
    it('returns true when HeadObject succeeds', async () => {
      const send = jest.fn().mockResolvedValue({});
      const store = createStore(send);

      await expect(store.exists(documentId, 'light')).resolves.toBe(true);
      const command = send.mock.calls[0][0];
      expect(command).toBeInstanceOf(HeadObjectCommand);
      expect(command.input.Key).toBe(lightKey);
    });

    it('returns false when the object is missing', async () => {
      const send = jest.fn().mockRejectedValue({ Code: 'NotFound' });
      const store = createStore(send);

      await expect(store.exists(documentId, 'dark')).resolves.toBe(false);
    });

    it('rethrows unexpected errors', async () => {
      const send = jest.fn().mockRejectedValue(new Error('access denied'));
      const store = createStore(send);

      await expect(store.exists(documentId, 'light')).rejects.toThrow('access denied');
    });
  });

  describe('delete', () => {
    it('deletes both light and dark keys', async () => {
      const send = jest.fn().mockResolvedValue({});
      const store = createStore(send);

      await store.delete(documentId);

      expect(send).toHaveBeenCalledTimes(2);
      const keys = send.mock.calls.map((call) => (call[0] as DeleteObjectCommand).input.Key);
      expect(keys).toEqual(expect.arrayContaining([lightKey, darkKey]));
      for (const call of send.mock.calls) {
        expect(call[0]).toBeInstanceOf(DeleteObjectCommand);
        expect(call[0].input.Bucket).toBe('hexabatz');
      }
    });

    it('ignores missing objects when deleting', async () => {
      const send = jest.fn().mockRejectedValueOnce({ name: 'NoSuchKey' }).mockResolvedValueOnce({});
      const store = createStore(send);

      await expect(store.delete(documentId)).resolves.toBeUndefined();
    });

    it('rethrows unexpected delete errors', async () => {
      const send = jest.fn().mockRejectedValue(new Error('delete failed'));
      const store = createStore(send);

      await expect(store.delete(documentId)).rejects.toThrow('delete failed');
    });
  });
});
