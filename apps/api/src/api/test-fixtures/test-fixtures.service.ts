import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { EntityManager } from '@mikro-orm/postgresql';
import { PasswordHasherPort } from '@/app/common/ports/password-hasher.port';
import { DocumentFileStorePort } from '@/app/document/ports/document-file-store.port';
import { DocumentRepositoryPort } from '@/app/document/ports/document.repository.port';
import { User } from '@/domain/entities/user.entity';
import { Document } from '@/domain/entities/document.entity';
import { DocumentMember } from '@/domain/entities/document-member.entity';
import { FixtureRegistry, type FixtureEntityType } from '@/domain/entities/fixture-registry.entity';
import { UserRole } from '@/domain/enums/user-role';
import {
  DEFAULT_DOCUMENT_PAGE_LAYOUT,
  normalizeBibliography,
  type DocumentBibliography,
  type DocumentNoteRecord,
  type LoadFixturesResult,
} from 'ts-shared';
import { LoadFixturesDto } from './dto/load-fixtures.dto';

@Injectable()
export class TestFixturesService {
  constructor(
    private readonly em: EntityManager,
    private readonly hasher: PasswordHasherPort,
    private readonly fileStore: DocumentFileStorePort,
    private readonly documentRepository: DocumentRepositoryPort,
  ) {}

  /**
   * Delete only rows created via this service (see fixture_registry).
   * Real local data — including the seeded super admin — is left alone.
   */
  async reset(): Promise<void> {
    const registered = await this.em.find(FixtureRegistry, {});
    const documentIds = registered
      .filter((row) => row.entityType === 'document')
      .map((row) => row.entityId);
    const registeredUserIds = registered
      .filter((row) => row.entityType === 'user')
      .map((row) => row.entityId);

    for (const documentId of documentIds) {
      await this.fileStore.delete(documentId);
    }

    if (documentIds.length > 0) {
      await this.em.nativeDelete(Document, { id: { $in: documentIds } });
    }

    if (registeredUserIds.length > 0) {
      const users = await this.em.find(User, {
        id: { $in: registeredUserIds },
      });
      const deletableUserIds = users
        .filter((user) => user.isSuperAdmin !== true)
        .map((user) => user.id);
      if (deletableUserIds.length > 0) {
        await this.em.nativeDelete(User, { id: { $in: deletableUserIds } });
      }
    }

    await this.em.nativeDelete(FixtureRegistry, {});
  }

  async load(dto: LoadFixturesDto): Promise<LoadFixturesResult> {
    if (dto.reset !== false) {
      await this.reset();
    }

    const usersByEmail = new Map<string, User>();
    const result: LoadFixturesResult = {
      users: [],
      documents: [],
    };

    for (const userDto of dto.users ?? []) {
      const user = await this.upsertFixtureUser(userDto, usersByEmail);
      result.users.push({ id: user.id, email: user.email });
    }

    for (const documentDto of dto.documents ?? []) {
      const owner = await this.resolveUser(documentDto.userEmail, usersByEmail);
      const document = await this.upsertFixtureDocument(documentDto, owner);
      result.documents.push({
        id: document.id,
        title: document.title,
        userEmail: owner.email,
      });
    }

    for (const memberDto of dto.members ?? []) {
      const document = await this.em.findOne(Document, {
        id: memberDto.documentId,
      });
      if (!document) {
        throw new NotFoundException(`Document not found: ${memberDto.documentId}`);
      }
      const user = await this.resolveUser(memberDto.userEmail, usersByEmail);
      const existing = await this.em.findOne(DocumentMember, {
        document,
        user,
      });
      if (existing) {
        existing.role = (memberDto.role as UserRole | undefined) ?? existing.role;
        await this.em.flush();
        continue;
      }
      const member = new DocumentMember();
      member.document = document;
      member.user = user;
      member.role = (memberDto.role as UserRole | undefined) ?? UserRole.VIEWER;
      await this.em.persistAndFlush(member);
    }

    return result;
  }

  private async upsertFixtureDocument(
    documentDto: {
      id?: string;
      title: string;
      author?: string;
      language?: string;
      body?: string;
      notes?: DocumentNoteRecord[];
      biblio?: DocumentBibliography;
      revision?: number;
    },
    owner: User,
  ): Promise<Document> {
    const documentId = documentDto.id ?? randomUUID();
    let document = await this.em.findOne(Document, { id: documentId });
    const isNew = document === null;
    if (!document) {
      document = new Document();
      document.id = documentId;
      document.typography = 'literata';
      document.pageLayout = { ...DEFAULT_DOCUMENT_PAGE_LAYOUT };
      document.path = this.fileStore.relativePathFor(documentId);
    }

    document.owner = owner;
    document.title = documentDto.title;
    document.author = documentDto.author;
    document.language = documentDto.language ?? 'en';
    document.revision = documentDto.revision ?? (isNew ? 1 : document.revision + 1);
    const body = documentDto.body ?? '';
    const notes: DocumentNoteRecord[] = documentDto.notes ?? [];
    const biblio = normalizeBibliography(documentDto.biblio ?? []);
    document.bodyExcerpt = body.replace(/\s+/g, ' ').trim().slice(0, 2000);

    if (isNew) {
      await this.em.persistAndFlush(document);
    } else {
      await this.em.flush();
    }

    const updatedAt = document.updatedAt?.toISOString() ?? new Date().toISOString();
    await this.fileStore.write(document.id, body, {
      id: document.id,
      title: document.title,
      revision: document.revision,
      updatedAt,
      documentType: document.documentType,
      author: document.author,
      language: document.language,
      typography: document.typography,
      pageLayout: document.pageLayout,
    });
    await this.fileStore.writeNotes(document.id, notes);
    await this.fileStore.writeBiblio(document.id, biblio);

    await this.documentRepository.refreshSearchVector(document.id, this.notesSearchText(notes));

    const existingMember = await this.em.findOne(DocumentMember, {
      document,
      user: owner,
    });
    if (!existingMember) {
      const ownerMember = new DocumentMember();
      ownerMember.document = document;
      ownerMember.user = owner;
      ownerMember.role = UserRole.OWNER;
      await this.em.persistAndFlush(ownerMember);
    }

    await this.registerFixture('document', document.id, document.title);
    return document;
  }

  private async upsertFixtureUser(
    userDto: {
      id?: string;
      email: string;
      password: string;
      name?: string;
    },
    usersByEmail: Map<string, User>,
  ): Promise<User> {
    const hashed = await this.hasher.hash(userDto.password);
    let user = await this.em.findOne(User, { email: userDto.email });
    if (user) {
      user.password = hashed;
      if (userDto.name !== undefined) {
        user.name = userDto.name;
      }
      user.isApproved = true;
      await this.em.flush();
    } else {
      user = new User();
      if (userDto.id) {
        user.id = userDto.id;
      }
      user.email = userDto.email;
      user.password = hashed;
      user.name = userDto.name;
      user.isApproved = true;
      user.isSuperAdmin = false;
      await this.em.persistAndFlush(user);
    }
    usersByEmail.set(user.email, user);
    if (user.isSuperAdmin !== true) {
      await this.registerFixture('user', user.id, user.email);
    }
    return user;
  }

  private async registerFixture(
    entityType: FixtureEntityType,
    entityId: string,
    fixtureName: string,
  ): Promise<void> {
    const existing = await this.em.findOne(FixtureRegistry, {
      entityType,
      entityId,
    });
    if (existing) {
      return;
    }
    const row = new FixtureRegistry();
    row.entityType = entityType;
    row.entityId = entityId;
    row.fixtureName = fixtureName;
    await this.em.persistAndFlush(row);
  }

  private notesSearchText(notes: DocumentNoteRecord[]): string {
    return notes
      .map((note) => note.body.replace(/\s+/g, ' ').trim())
      .filter((text) => text.length > 0)
      .join(' ');
  }

  private async resolveUser(email: string, usersByEmail: Map<string, User>): Promise<User> {
    const cached = usersByEmail.get(email);
    if (cached) {
      return cached;
    }
    const user = await this.em.findOne(User, { email });
    if (!user) {
      throw new NotFoundException(`User not found: ${email}`);
    }
    usersByEmail.set(email, user);
    return user;
  }
}
