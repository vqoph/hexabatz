import { randomUUID } from 'crypto';
import { Document } from '@/domain/entities/document.entity';
import { DocumentMember } from '@/domain/entities/document-member.entity';
import { FixtureRegistry } from '@/domain/entities/fixture-registry.entity';
import { User } from '@/domain/entities/user.entity';
import { TestFixturesService } from './test-fixtures.service';

describe('TestFixturesService.reset', () => {
  function setup() {
    const em = {
      find: jest.fn(),
      findOne: jest.fn(),
      persistAndFlush: jest.fn(async (entity: { id?: string }) => {
        entity.id ??= randomUUID();
      }),
      flush: jest.fn(),
      nativeDelete: jest.fn().mockResolvedValue(1),
    };
    const hasher = {
      hash: jest.fn(async (password: string) => `hashed:${password}`),
      compare: jest.fn(),
    };
    const fileStore = {
      relativePathFor: jest.fn((id: string) => `documents/${id}`),
      write: jest.fn(),
      writeNotes: jest.fn(),
      writeBiblio: jest.fn(),
      delete: jest.fn(),
      wipeAll: jest.fn(),
    };
    const documentRepository = {
      refreshSearchVector: jest.fn(),
    };
    const service = new TestFixturesService(
      em as never,
      hasher as never,
      fileStore as never,
      documentRepository as never,
    );
    return { service, em, fileStore, documentRepository };
  }

  it('does not wipe the whole document store', async () => {
    const { service, em, fileStore } = setup();
    em.find.mockResolvedValue([]);
    await service.reset();
    expect(fileStore.wipeAll).not.toHaveBeenCalled();
  });

  it('deletes only registered fixture documents and users', async () => {
    const { service, em, fileStore } = setup();
    const documentId = randomUUID();
    const userId = randomUUID();
    em.find.mockImplementation(async (entity: unknown) => {
      if (entity === FixtureRegistry) {
        return [
          { entityType: 'document', entityId: documentId },
          { entityType: 'user', entityId: userId },
        ];
      }
      if (entity === User) {
        return [{ id: userId, isSuperAdmin: false }];
      }
      return [];
    });

    await service.reset();

    expect(fileStore.delete).toHaveBeenCalledWith(documentId);
    expect(fileStore.wipeAll).not.toHaveBeenCalled();
    expect(em.nativeDelete).toHaveBeenCalledWith(Document, {
      id: { $in: [documentId] },
    });
    expect(em.nativeDelete).toHaveBeenCalledWith(User, {
      id: { $in: [userId] },
    });
    expect(em.nativeDelete).toHaveBeenCalledWith(FixtureRegistry, {});
  });

  it('never deletes a registered super-admin user', async () => {
    const { service, em, fileStore } = setup();
    const adminId = randomUUID();
    em.find.mockImplementation(async (entity: unknown) => {
      if (entity === FixtureRegistry) {
        return [{ entityType: 'user', entityId: adminId }];
      }
      if (entity === User) {
        return [{ id: adminId, isSuperAdmin: true }];
      }
      return [];
    });

    await service.reset();

    expect(fileStore.delete).not.toHaveBeenCalled();
    expect(em.nativeDelete).not.toHaveBeenCalledWith(
      User,
      expect.objectContaining({ id: { $in: [adminId] } }),
    );
  });
});

describe('TestFixturesService.load', () => {
  function setup() {
    const em = {
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn().mockResolvedValue(null),
      persistAndFlush: jest.fn(async (entity: { id?: string }) => {
        entity.id ??= randomUUID();
      }),
      flush: jest.fn(),
      nativeDelete: jest.fn().mockResolvedValue(1),
    };
    const hasher = {
      hash: jest.fn(async (password: string) => `hashed:${password}`),
      compare: jest.fn(),
    };
    const fileStore = {
      relativePathFor: jest.fn((id: string) => `documents/${id}`),
      write: jest.fn(),
      writeNotes: jest.fn(),
      writeBiblio: jest.fn(),
      delete: jest.fn(),
      wipeAll: jest.fn(),
    };
    const documentRepository = {
      refreshSearchVector: jest.fn(),
    };
    const service = new TestFixturesService(
      em as never,
      hasher as never,
      fileStore as never,
      documentRepository as never,
    );
    return { service, em, fileStore, documentRepository };
  }

  it('writes production notes.json records with the markdown body', async () => {
    const { service, fileStore, documentRepository } = setup();
    const notes = [
      {
        id: 'note-a',
        body: 'Marginalia about the harbor.',
        createdAt: '2026-01-15T10:00:00.000Z',
        updatedAt: '2026-01-15T10:00:00.000Z',
      },
    ];
    const body = 'See [1](note:note-a) in the quay fog.';

    const result = await service.load({
      reset: false,
      users: [
        {
          email: 'writer@hexabatz.com',
          password: 'password123',
          name: 'Writer',
        },
      ],
      documents: [
        {
          userEmail: 'writer@hexabatz.com',
          title: 'Annotated Quay',
          body,
          notes,
        },
      ],
    });

    expect(result.documents).toHaveLength(1);
    expect(fileStore.write).toHaveBeenCalledWith(result.documents[0]?.id, body, expect.any(Object));
    expect(fileStore.writeNotes).toHaveBeenCalledWith(result.documents[0]?.id, notes);
    expect(fileStore.writeBiblio).toHaveBeenCalledWith(result.documents[0]?.id, []);
    expect(documentRepository.refreshSearchVector).toHaveBeenCalledWith(
      result.documents[0]?.id,
      'Marginalia about the harbor.',
    );
  });

  it('writes a CSL-JSON biblio sidecar when provided', async () => {
    const { service, fileStore } = setup();
    const biblio = [{ id: 'smith2020', type: 'book', title: 'Margins' }];
    const result = await service.load({
      reset: false,
      users: [{ email: 'writer@hexabatz.com', password: 'password123' }],
      documents: [
        {
          userEmail: 'writer@hexabatz.com',
          title: 'Cited Doc',
          body: 'See [@smith2020].',
          biblio,
        },
      ],
    });

    expect(fileStore.writeBiblio).toHaveBeenCalledWith(result.documents[0]?.id, biblio);
  });

  it('writes an empty notes sidecar when the document omits notes', async () => {
    const { service, fileStore } = setup();
    const result = await service.load({
      reset: false,
      users: [{ email: 'writer@hexabatz.com', password: 'password123' }],
      documents: [
        {
          userEmail: 'writer@hexabatz.com',
          title: 'Plain Doc',
          body: 'Hello.',
        },
      ],
    });

    expect(fileStore.writeNotes).toHaveBeenCalledWith(result.documents[0]?.id, []);
    expect(fileStore.writeBiblio).toHaveBeenCalledWith(result.documents[0]?.id, []);
  });

  it('updates an existing document when the same id is reused', async () => {
    const { service, em, fileStore } = setup();
    const existingId = '11111111-1111-4111-8111-111111111111';
    const existing = Object.assign(new Document(), {
      id: existingId,
      revision: 3,
      title: 'Old title',
      path: `documents/${existingId}`,
      typography: 'literata',
      pageLayout: { preset: 'pocket' },
    });
    em.findOne.mockImplementation(async (entity: unknown, where?: { id?: string }) => {
      if (entity === Document && where?.id === existingId) {
        return existing;
      }
      if (entity === DocumentMember) {
        return { role: 'owner' };
      }
      return null;
    });

    const result = await service.load({
      reset: false,
      users: [{ email: 'writer@hexabatz.com', password: 'password123' }],
      documents: [
        {
          id: existingId,
          userEmail: 'writer@hexabatz.com',
          title: 'Updated title',
          body: 'New body.',
        },
      ],
    });

    expect(result.documents[0]?.id).toBe(existingId);
    expect(existing.title).toBe('Updated title');
    expect(existing.revision).toBe(4);
    expect(fileStore.write).toHaveBeenCalledWith(existingId, 'New body.', expect.any(Object));
    expect(fileStore.writeNotes).toHaveBeenCalledWith(existingId, []);
    expect(em.flush).toHaveBeenCalled();
  });
});
