import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DEFAULT_DOCUMENT_PAGE_LAYOUT, type DocumentNoteRecord } from 'ts-shared';
import { UserRole } from '@/domain/enums/user-role';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import type { Document } from '@/domain/entities/document.entity';
import type { User } from '@/domain/entities/user.entity';
import type { UserRepositoryPort } from '@/app/user/ports/user.repository.port';
import { DocumentCreationUseCases } from './document-creation.use-cases';
import type { DocumentEventsPublisher } from '../collaboration/document-events.publisher';
import type { DocumentPaginationUseCases } from '../pagination/document-pagination.use-cases';
import type { DocumentRepositoryPort } from '../ports/document.repository.port';
import type { DocumentMemberRepositoryPort } from '../ports/document-member.repository.port';
import type { DocumentFileStorePort } from '../ports/document-file-store.port';

describe('DocumentCreationUseCases', () => {
  const userId = 'user-1';
  const body = '# Title\n\nHello world.\n';
  const pageLayout = { ...DEFAULT_DOCUMENT_PAGE_LAYOUT };
  const typography = 'literata' as const;

  let documentRepository: { create: jest.Mock; refreshSearchVector: jest.Mock };
  let documentMemberRepository: { create: jest.Mock };
  let fileStore: {
    relativePathFor: jest.Mock;
    write: jest.Mock;
    writeNotes: jest.Mock;
    writeBiblio: jest.Mock;
    writeCodex: jest.Mock;
  };
  let userRepository: { findById: jest.Mock };
  let pagination: { recomputePagination: jest.Mock; maybeRegenerateListThumbnail: jest.Mock };
  let events: { publishCreated: jest.Mock };
  let useCases: DocumentCreationUseCases;

  function makeNote(id: string, noteBody: string): DocumentNoteRecord {
    return {
      id,
      body: noteBody,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    };
  }

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  beforeEach(() => {
    documentRepository = {
      create: jest.fn().mockImplementation(
        async (_owner: User, data: { id: string; title: string }) =>
          ({
            id: data.id,
            title: data.title,
            revision: 1,
            documentType: 'publication',
            typography,
            pageLayout,
            updatedAt: new Date('2024-01-01T00:00:00.000Z'),
          }) as Document,
      ),
      refreshSearchVector: jest.fn().mockResolvedValue(undefined),
    };
    documentMemberRepository = { create: jest.fn().mockResolvedValue(undefined) };
    fileStore = {
      relativePathFor: jest.fn().mockImplementation((id: string) => `documents/${id}`),
      write: jest.fn().mockResolvedValue(undefined),
      writeNotes: jest.fn().mockResolvedValue(undefined),
      writeBiblio: jest.fn().mockResolvedValue(undefined),
      writeCodex: jest.fn().mockResolvedValue(undefined),
    };
    userRepository = { findById: jest.fn().mockResolvedValue({ id: userId } as User) };
    pagination = {
      recomputePagination: jest.fn().mockReturnValue({ pageCount: 2, breaks: [{ pos: 5 }] }),
      maybeRegenerateListThumbnail: jest.fn().mockResolvedValue(undefined),
    };
    events = { publishCreated: jest.fn() };

    useCases = new DocumentCreationUseCases(
      documentRepository as unknown as DocumentRepositoryPort,
      documentMemberRepository as unknown as DocumentMemberRepositoryPort,
      fileStore as unknown as DocumentFileStorePort,
      userRepository as unknown as UserRepositoryPort,
      pagination as unknown as DocumentPaginationUseCases,
      events as unknown as DocumentEventsPublisher,
    );
  });

  it('creates the registry row from normalized fields and fresh pagination', async () => {
    await useCases.createOwned(userId, {
      title: 'Title',
      author: 'Author',
      language: 'en',
      typography,
      documentType: 'publication',
      pageLayout,
      body,
      notes: [],
    });

    expect(userRepository.findById).toHaveBeenCalledWith(userId);
    expect(pagination.recomputePagination).toHaveBeenCalledWith(
      body,
      expect.objectContaining({ preset: 'pocket' }),
      typography,
    );
    expect(documentRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ id: userId }),
      expect.objectContaining({
        id: expect.any(String),
        title: 'Title',
        path: expect.stringMatching(/^documents\//),
        author: 'Author',
        language: 'en',
        typography,
        documentType: 'publication',
        editorAddons: { math: false },
        pageCount: 2,
        pageBreaks: [{ pos: 5 }],
        bodyExcerpt: '# Title Hello world.',
        revision: 1,
      }),
    );
  });

  it('defaults to a publication with the default typography', async () => {
    await useCases.createOwned(userId, { title: 'Title', body, notes: [] });

    expect(documentRepository.create).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ documentType: 'publication', typography }),
    );
  });

  it('writes body + meta, notes, biblio and codex files for the new id', async () => {
    const notes = [makeNote('n1', 'alpha')];

    const result = await useCases.createOwned(userId, { title: 'Title', body, notes });
    const { id } = result.document;

    expect(fileStore.write).toHaveBeenCalledWith(
      id,
      body,
      expect.objectContaining({ id, title: 'Title', revision: 1, documentType: 'publication' }),
    );
    expect(fileStore.writeNotes).toHaveBeenCalledWith(id, notes);
    expect(fileStore.writeBiblio).toHaveBeenCalledWith(id, []);
    expect(fileStore.writeCodex).toHaveBeenCalledWith(id, { cards: [], relations: [] });
  });

  it('adds the creator as owner, indexes notes, regenerates the thumbnail and publishes', async () => {
    const result = await useCases.createOwned(userId, {
      title: 'Title',
      body,
      notes: [makeNote('n1', '  alpha  beta  ')],
    });
    const { document } = result;

    expect(documentMemberRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({ role: UserRole.OWNER, user: { id: userId }, document }),
    );
    expect(documentRepository.refreshSearchVector).toHaveBeenCalledWith(document.id, 'alpha beta');
    expect(pagination.maybeRegenerateListThumbnail).toHaveBeenCalledWith(document, body, [
      { pos: 5 },
    ]);
    expect(events.publishCreated).toHaveBeenCalledWith(document, userId);
  });

  it('returns the document with the exact stored content', async () => {
    const notes = [makeNote('n1', 'alpha')];

    const result = await useCases.createOwned(userId, { title: 'Title', body, notes });

    expect(result).toEqual({
      document: expect.objectContaining({ title: 'Title' }),
      body,
      notes,
      biblio: [],
      codex: { cards: [], relations: [] },
    });
  });

  it('throws when the user does not exist and persists nothing', async () => {
    userRepository.findById.mockResolvedValue(null);

    await expect(
      useCases.createOwned(userId, { title: 'Title', body, notes: [] }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(documentRepository.create).not.toHaveBeenCalled();
  });

  it('rejects a codex the document type cannot hold before persisting anything', async () => {
    const card = {
      id: 'c1',
      title: 'Card',
      body: 'Lore',
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    };

    await expect(
      useCases.createOwned(userId, {
        title: 'Plain',
        body,
        notes: [],
        documentType: 'plain',
        codex: { cards: [card], relations: [] },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(documentRepository.create).not.toHaveBeenCalled();
    expect(fileStore.write).not.toHaveBeenCalled();
  });
});
