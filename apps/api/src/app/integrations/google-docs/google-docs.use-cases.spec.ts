import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ensureHexabatzCoreWasmNode } from '@/infra/core-wasm/load-core-wasm-node';
import { GoogleDocsUseCases } from './google-docs.use-cases';
import { GoogleSyncDirection } from '@/domain/enums/google-sync-direction';
import { UserRole } from '@/domain/enums/user-role';

describe('GoogleDocsUseCases authZ', () => {
  const userId = 'user-1';
  const documentId = 'doc-1';

  let useCases: GoogleDocsUseCases;
  let documentUseCases: {
    findRegistryById: jest.Mock;
    readRaw: jest.Mock;
    findOne: jest.Mock;
    put: jest.Mock;
    create: jest.Mock;
  };
  let documentMemberRepository: {
    findByDocumentAndUser: jest.Mock;
  };
  let googleDocs: {
    getMetadata: jest.Mock;
    listDocuments: jest.Mock;
    exportDocument: jest.Mock;
    updateDocumentContent: jest.Mock;
    createDocument: jest.Mock;
  };
  let linkRepository: {
    findByUserAndGoogleFileId: jest.Mock;
    findByDocumentId: jest.Mock;
    findByUserId: jest.Mock;
    findByGoogleFileId: jest.Mock;
    save: jest.Mock;
    create: jest.Mock;
    deleteByUserId: jest.Mock;
    deleteByDocumentIdAndUserId: jest.Mock;
  };
  let documentLocks: {
    acquireLock: jest.Mock;
    releaseLock: jest.Mock;
  };

  beforeEach(() => {
    documentUseCases = {
      findRegistryById: jest.fn(),
      readRaw: jest.fn(),
      findOne: jest.fn(),
      put: jest.fn(),
      create: jest.fn(),
    };
    documentMemberRepository = {
      findByDocumentAndUser: jest.fn().mockResolvedValue(null),
    };
    googleDocs = {
      getMetadata: jest.fn().mockResolvedValue({
        modifiedTime: new Date('2026-01-02T00:00:00.000Z'),
      }),
      listDocuments: jest.fn(),
      exportDocument: jest.fn(),
      updateDocumentContent: jest.fn(),
      createDocument: jest.fn(),
    };
    linkRepository = {
      findByUserAndGoogleFileId: jest.fn().mockResolvedValue(null),
      findByDocumentId: jest.fn().mockResolvedValue(null),
      findByUserId: jest.fn(),
      findByGoogleFileId: jest.fn().mockResolvedValue(null),
      save: jest.fn(),
      create: jest.fn(),
      deleteByUserId: jest.fn(),
      deleteByDocumentIdAndUserId: jest.fn(),
    };
    documentLocks = {
      acquireLock: jest.fn(),
      releaseLock: jest.fn(),
    };

    useCases = new GoogleDocsUseCases(
      {
        getDecryptedGoogleRefreshToken: jest.fn().mockResolvedValue('refresh-token'),
        getGoogleLinkStatus: jest.fn(),
        unlinkGoogle: jest.fn(),
        invalidateGoogleRefreshToken: jest.fn(),
      } as never,
      documentUseCases as never,
      documentLocks as never,
      {
        findById: jest.fn().mockResolvedValue({ id: userId }),
      } as never,
      documentMemberRepository as never,
      googleDocs as never,
      linkRepository as never,
    );
  });

  it('rejects NEWEST sync before reading document metadata when not a member', async () => {
    await expect(
      useCases.sync(userId, [
        {
          googleFileId: 'g-1',
          direction: GoogleSyncDirection.NEWEST,
          documentId,
        },
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(documentUseCases.findRegistryById).not.toHaveBeenCalled();
    expect(documentUseCases.readRaw).not.toHaveBeenCalled();
  });

  it('compares NEWEST using registry timestamps after edit check', async () => {
    documentMemberRepository.findByDocumentAndUser.mockResolvedValue({
      role: UserRole.OWNER,
    });
    documentUseCases.findRegistryById.mockResolvedValue({
      id: documentId,
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    googleDocs.exportDocument.mockResolvedValue({
      name: 'From Google',
      document: {
        meta: { title: 'From Google' },
        chapters: [{ title: null, markdown: '# g' }],
        notes: [],
      },
    });
    documentUseCases.readRaw.mockResolvedValue({
      document: { id: documentId, revision: 1, title: 'App' },
      body: '# app',
    });
    documentUseCases.put.mockResolvedValue({
      document: { id: documentId },
      body: '# g',
      notes: [],
      biblio: [],
      codex: { cards: [], relations: [] },
    });
    linkRepository.create.mockResolvedValue({});

    const results = await useCases.sync(userId, [
      {
        googleFileId: 'g-1',
        direction: GoogleSyncDirection.NEWEST,
        documentId,
      },
    ]);

    expect(documentUseCases.findRegistryById).toHaveBeenCalledWith(documentId);
    expect(results[0]?.action).toBe('imported');
  });

  it('does not call findRegistryById for missing documents after ACL fail', async () => {
    documentMemberRepository.findByDocumentAndUser.mockResolvedValue(null);

    await expect(
      useCases.sync(userId, [
        {
          googleFileId: 'g-1',
          direction: GoogleSyncDirection.APP_TO_GOOGLE,
          documentId,
        },
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(documentUseCases.readRaw).not.toHaveBeenCalled();
  });

  describe('unlinkDocument', () => {
    it('rejects viewers', async () => {
      linkRepository.findByDocumentId.mockResolvedValue({
        user: { id: userId },
        googleFileId: 'g-1',
      });
      documentMemberRepository.findByDocumentAndUser.mockResolvedValue({
        role: UserRole.VIEWER,
      });

      await expect(useCases.unlinkDocument(userId, documentId)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(linkRepository.deleteByDocumentIdAndUserId).not.toHaveBeenCalled();
    });

    it('deletes link for editors', async () => {
      linkRepository.findByDocumentId.mockResolvedValue({
        user: { id: userId },
        googleFileId: 'g-1',
      });
      documentMemberRepository.findByDocumentAndUser.mockResolvedValue({
        role: UserRole.EDITOR,
      });

      await useCases.unlinkDocument(userId, documentId);

      expect(linkRepository.deleteByDocumentIdAndUserId).toHaveBeenCalledWith(documentId, userId);
    });

    it('throws when no link exists', async () => {
      linkRepository.findByDocumentId.mockResolvedValue(null);

      await expect(useCases.unlinkDocument(userId, documentId)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});

describe('GoogleDocsUseCases page layout sync', () => {
  const userId = 'user-1';
  const documentId = 'doc-1';

  beforeAll(async () => {
    await ensureHexabatzCoreWasmNode();
  });

  let useCases: GoogleDocsUseCases;
  let documentUseCases: {
    findOne: jest.Mock;
    findRegistryById: jest.Mock;
  };
  let googleDocs: {
    getMetadata: jest.Mock;
    updateDocumentContent: jest.Mock;
    createDocument: jest.Mock;
  };
  let documentMemberRepository: { findByDocumentAndUser: jest.Mock };
  let linkRepository: {
    findByUserAndGoogleFileId: jest.Mock;
    findByDocumentId: jest.Mock;
    findByGoogleFileId: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };

  beforeEach(() => {
    documentUseCases = {
      findOne: jest.fn(),
      findRegistryById: jest.fn(),
    };
    googleDocs = {
      getMetadata: jest.fn().mockResolvedValue({ modifiedTime: new Date() }),
      updateDocumentContent: jest.fn(),
      createDocument: jest.fn(),
    };
    documentMemberRepository = {
      findByDocumentAndUser: jest.fn().mockResolvedValue({ role: UserRole.OWNER }),
    };
    linkRepository = {
      findByUserAndGoogleFileId: jest.fn().mockResolvedValue(null),
      findByDocumentId: jest.fn().mockResolvedValue(null),
      findByGoogleFileId: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
      save: jest.fn(),
    };

    useCases = new GoogleDocsUseCases(
      {
        getDecryptedGoogleRefreshToken: jest.fn().mockResolvedValue('refresh-token'),
      } as never,
      documentUseCases as never,
      { acquireLock: jest.fn(), releaseLock: jest.fn() } as never,
      { findById: jest.fn().mockResolvedValue({ id: userId }) } as never,
      documentMemberRepository as never,
      googleDocs as never,
      linkRepository as never,
    );
  });

  it('includes typography and pageLayout in exchange on app_to_google export', async () => {
    documentUseCases.findOne.mockResolvedValue({
      document: {
        id: documentId,
        title: 'My doc',
        language: 'fr',
        typography: 'source-serif-4',
        pageLayout: { preset: 'a4', bodySizePt: 11 },
        documentType: 'plain',
      },
      body: '# hello',
      notes: [],
      biblio: [],
      codex: { cards: [], relations: [] },
    });
    googleDocs.getMetadata.mockResolvedValue({ modifiedTime: new Date() });

    await useCases.sync(userId, [
      {
        googleFileId: 'g-1',
        direction: GoogleSyncDirection.APP_TO_GOOGLE,
        documentId,
      },
    ]);

    expect(googleDocs.updateDocumentContent).toHaveBeenCalledWith(
      'refresh-token',
      'g-1',
      expect.objectContaining({
        meta: expect.objectContaining({
          typography: 'source-serif-4',
          pageLayout: { preset: 'a4', bodySizePt: 11 },
          documentType: 'plain',
          language: 'fr',
        }),
      }),
    );
  });
});
