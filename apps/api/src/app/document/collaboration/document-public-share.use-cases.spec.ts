import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentPublicShareUseCases } from './document-public-share.use-cases';
import { DocumentRepositoryPort } from '../ports/document.repository.port';
import { DocumentFileStorePort } from '../ports/document-file-store.port';
import type { Document } from '@/domain/entities/document.entity';

describe('DocumentPublicShareUseCases', () => {
  let useCases: DocumentPublicShareUseCases;
  let documentRepository: {
    findById: jest.Mock;
    findByPublicShareToken: jest.Mock;
    save: jest.Mock;
  };
  let fileStore: {
    readContent: jest.Mock;
    readNotes: jest.Mock;
    readBiblio: jest.Mock;
  };

  const documentId = 'doc-public-1';
  const baseDoc = {
    id: documentId,
    title: 'Shared',
    author: 'Ada',
    language: 'en',
    typography: 'literata',
    documentType: 'publication',
    pageLayout: { preset: 'pocket' },
    pageCount: 1,
    pageBreaks: null,
    publicShareToken: null as string | null,
    publicShareEnabled: false,
    updatedAt: new Date('2026-09-16T00:00:00.000Z'),
  };

  beforeEach(() => {
    documentRepository = {
      findById: jest.fn().mockResolvedValue({ ...baseDoc }),
      findByPublicShareToken: jest.fn(),
      save: jest.fn().mockImplementation(async (doc: Document) => doc),
    };
    fileStore = {
      readContent: jest.fn().mockResolvedValue('# Hello'),
      readNotes: jest.fn().mockResolvedValue([]),
      readBiblio: jest.fn().mockResolvedValue([]),
    };
    useCases = new DocumentPublicShareUseCases(
      documentRepository as unknown as DocumentRepositoryPort,
      fileStore as unknown as DocumentFileStorePort,
      {
        get: jest.fn().mockReturnValue('http://localhost:3000'),
      } as unknown as ConfigService,
    );
  });

  it('enable creates a token and returns a public URL', async () => {
    const status = await useCases.enable(documentId);

    expect(status.enabled).toBe(true);
    expect(status.token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(status.url).toBe(`http://localhost:3000/p/${status.token}`);
    expect(documentRepository.save).toHaveBeenCalled();
  });

  it('disable keeps the token but clears the URL', async () => {
    documentRepository.findById.mockResolvedValue({
      ...baseDoc,
      publicShareToken: 'tok-keep',
      publicShareEnabled: true,
    });

    const status = await useCases.disable(documentId);

    expect(status.enabled).toBe(false);
    expect(status.token).toBe('tok-keep');
    expect(status.url).toBeNull();
  });

  it('rotate issues a new token and enables sharing', async () => {
    documentRepository.findById.mockResolvedValue({
      ...baseDoc,
      publicShareToken: 'old-token',
      publicShareEnabled: true,
    });

    const status = await useCases.rotate(documentId);

    expect(status.enabled).toBe(true);
    expect(status.token).not.toBe('old-token');
    expect(status.url).toContain(status.token!);
  });

  it('readPublicByToken returns body when enabled', async () => {
    documentRepository.findByPublicShareToken.mockResolvedValue({
      ...baseDoc,
      publicShareToken: 'live-token',
      publicShareEnabled: true,
    });

    const payload = await useCases.readPublicByToken('live-token');

    expect(payload.title).toBe('Shared');
    expect(payload.body).toBe('# Hello');
    expect(fileStore.readContent).toHaveBeenCalledWith(documentId);
  });

  it('readPublicByToken returns the same 404 when disabled or unknown', async () => {
    documentRepository.findByPublicShareToken.mockResolvedValue({
      ...baseDoc,
      publicShareToken: 'dead-token',
      publicShareEnabled: false,
    });
    await expect(useCases.readPublicByToken('dead-token')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    documentRepository.findByPublicShareToken.mockResolvedValue(null);
    await expect(useCases.readPublicByToken('missing')).rejects.toBeInstanceOf(NotFoundException);
  });
});
