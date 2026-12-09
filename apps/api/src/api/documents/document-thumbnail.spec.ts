import { NotFoundException } from '@nestjs/common';
import type { Response } from 'express';
import { Document } from '@/domain/entities/document.entity';
import { DEFAULT_DOCUMENT_PAGE_LAYOUT } from 'ts-shared';
import { DocumentsController } from './documents.controller';
import { DocumentUseCases } from '@/app/document/document.use-cases';
import { AuthUseCases } from '@/app/auth/auth.use-cases';
import { DocumentRepositoryPort } from '@/app/document/ports/document.repository.port';
import { ThumbnailStorePort } from '@/app/document/ports/thumbnail-store.port';
import {
  documentListThumbnailFields,
  documentListThumbnailPath,
  hasDocumentListThumbnail,
} from './document-thumbnail';

function makeDocument(overrides: Partial<Document> = {}): Document {
  const document = new Document();
  document.id = 'doc-1';
  document.title = 'Hello';
  document.path = 'documents/doc-1';
  document.revision = 1;
  document.language = 'en';
  document.typography = 'literata';
  document.pageLayout = { ...DEFAULT_DOCUMENT_PAGE_LAYOUT };
  document.pageCount = 1;
  document.createdAt = new Date('2026-01-01T00:00:00.000Z');
  document.updatedAt = new Date('2026-01-01T00:00:00.000Z');
  Object.assign(document, overrides);
  return document;
}

function makeResponse(): Response & {
  statusCode?: number;
  headers: Record<string, string>;
  body?: Buffer;
} {
  const res = {
    statusCode: undefined as number | undefined,
    headers: {} as Record<string, string>,
    body: undefined as Buffer | undefined,
    setHeader(name: string, value: string) {
      this.headers[name.toLowerCase()] = value;
      return this;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    send(payload: Buffer) {
      this.body = payload;
      return this;
    },
  };
  return res as Response & typeof res;
}

describe('document-thumbnail helpers', () => {
  it('builds relative proxy URLs when both keys exist', () => {
    const document = makeDocument({
      listThumbnailLightKey: 'thumbnails/doc-1/light.png',
      listThumbnailDarkKey: 'thumbnails/doc-1/dark.png',
    });

    expect(hasDocumentListThumbnail(document)).toBe(true);
    expect(documentListThumbnailPath(document.id, 'light')).toBe(
      '/api/documents/doc-1/thumbnail/light',
    );
    expect(documentListThumbnailFields(document)).toEqual({
      hasListThumbnail: true,
      listThumbnailLightUrl: '/api/documents/doc-1/thumbnail/light',
      listThumbnailDarkUrl: '/api/documents/doc-1/thumbnail/dark',
    });
  });

  it('returns null URLs when either key is missing', () => {
    const document = makeDocument({
      listThumbnailLightKey: 'thumbnails/doc-1/light.png',
    });

    expect(documentListThumbnailFields(document)).toEqual({
      hasListThumbnail: false,
      listThumbnailLightUrl: null,
      listThumbnailDarkUrl: null,
    });
  });
});

describe('DocumentsController thumbnails', () => {
  let controller: DocumentsController;
  let documentUseCases: jest.Mocked<Pick<DocumentUseCases, 'findOne'>>;
  let documentRepository: jest.Mocked<Pick<DocumentRepositoryPort, 'findById'>>;
  let thumbnailStore: jest.Mocked<Pick<ThumbnailStorePort, 'get'>>;

  beforeEach(() => {
    documentUseCases = {
      findOne: jest.fn(),
    };
    documentRepository = {
      findById: jest.fn(),
    };
    thumbnailStore = {
      get: jest.fn(),
    };
    controller = new DocumentsController(
      documentUseCases as unknown as DocumentUseCases,
      {} as import('@/app/document/pagination/document-pagination.use-cases').DocumentPaginationUseCases,
      {} as AuthUseCases,
      documentRepository as unknown as DocumentRepositoryPort,
      thumbnailStore as unknown as ThumbnailStorePort,
    );
  });

  it('maps thumbnail URLs in document responses', async () => {
    const document = makeDocument({
      listThumbnailLightKey: 'thumbnails/doc-1/light.png',
      listThumbnailDarkKey: 'thumbnails/doc-1/dark.png',
    });
    documentUseCases.findOne.mockResolvedValue({
      document,
      body: '# Hello',
      notes: [],
      biblio: [],
      codex: { cards: [], relations: [] },
    });

    const found = await controller.findOne('doc-1', makeResponse());
    expect(found).toMatchObject({
      hasListThumbnail: true,
      listThumbnailLightUrl: '/api/documents/doc-1/thumbnail/light',
      listThumbnailDarkUrl: '/api/documents/doc-1/thumbnail/dark',
    });
    expect(found).not.toHaveProperty('listPreview');
  });

  it('streams light thumbnail PNG with cache and ETag headers', async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    documentRepository.findById.mockResolvedValue(
      makeDocument({
        listThumbnailLightKey: 'thumbnails/doc-1/light.png',
        listThumbnailDarkKey: 'thumbnails/doc-1/dark.png',
        listPreviewInputHash: 'hash-1',
      }),
    );
    thumbnailStore.get.mockResolvedValue(png);
    const res = makeResponse();

    await controller.thumbnailLight('doc-1', res);

    expect(thumbnailStore.get).toHaveBeenCalledWith('doc-1', 'light');
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cache-control']).toBe('private, no-cache');
    expect(res.headers.etag).toBe('"hash-1"');
    expect(res.body).toEqual(png);
  });

  it('streams dark thumbnail PNG from the thumbnail store', async () => {
    const png = Buffer.from('dark-png');
    documentRepository.findById.mockResolvedValue(
      makeDocument({
        listThumbnailLightKey: 'thumbnails/doc-1/light.png',
        listThumbnailDarkKey: 'thumbnails/doc-1/dark.png',
      }),
    );
    thumbnailStore.get.mockResolvedValue(png);
    const res = makeResponse();

    await controller.thumbnailDark('doc-1', res);

    expect(thumbnailStore.get).toHaveBeenCalledWith('doc-1', 'dark');
    expect(res.body).toEqual(png);
  });

  it('returns 404 when the document or thumbnail is missing', async () => {
    documentRepository.findById.mockResolvedValue(null);
    await expect(controller.thumbnailLight('missing', makeResponse())).rejects.toBeInstanceOf(
      NotFoundException,
    );

    documentRepository.findById.mockResolvedValue(makeDocument());
    await expect(controller.thumbnailLight('doc-1', makeResponse())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(thumbnailStore.get).not.toHaveBeenCalled();

    documentRepository.findById.mockResolvedValue(
      makeDocument({
        listThumbnailLightKey: 'thumbnails/doc-1/light.png',
      }),
    );
    thumbnailStore.get.mockResolvedValue(null);
    await expect(controller.thumbnailLight('doc-1', makeResponse())).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
