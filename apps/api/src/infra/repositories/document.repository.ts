import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import {
  DEFAULT_DOCUMENT_EDITOR_ADDONS,
  DEFAULT_DOCUMENT_TYPOGRAPHY,
  DEFAULT_DOCUMENT_PAGE_LAYOUT,
} from 'ts-shared';
import { Document } from '@/domain/entities/document.entity';
import { User } from '@/domain/entities/user.entity';
import {
  DocumentRepositoryPort,
  CreateDocumentData,
  UpdateDocumentData,
} from '@/app/document/ports/document.repository.port';

@Injectable()
export class DocumentRepository extends DocumentRepositoryPort {
  constructor(
    @InjectRepository(Document)
    private readonly documentRepository: EntityRepository<Document>,
  ) {
    super();
  }

  async findById(id: string): Promise<Document | null> {
    return this.documentRepository.findOne({ id }, { populate: ['owner'] });
  }

  async findByPublicShareToken(token: string): Promise<Document | null> {
    return this.documentRepository.findOne({ publicShareToken: token }, { populate: ['owner'] });
  }

  async findAll(): Promise<Document[]> {
    return this.documentRepository.find({}, { orderBy: { id: 'ASC' }, populate: ['owner'] });
  }

  async findAccessibleByUserId(userId: string): Promise<Document[]> {
    return this.documentRepository.find(
      { members: { user: userId } },
      {
        orderBy: { updatedAt: 'DESC', id: 'ASC' },
        populate: ['owner'],
      },
    );
  }

  async findAccessibleUpdatedSince(userId: string, since: Date): Promise<Document[]> {
    return this.documentRepository.find(
      {
        members: { user: userId },
        updatedAt: { $gt: since },
      },
      {
        orderBy: { updatedAt: 'ASC' },
        populate: ['owner'],
      },
    );
  }

  async searchAccessibleByUserId(userId: string, query: string): Promise<Document[]> {
    const em = this.documentRepository.getEntityManager();
    const rows = await em.getConnection().execute<{ id: string }[]>(
      `SELECT d.id
       FROM documents d
       INNER JOIN document_members dm ON dm.document_id = d.id
       WHERE dm.user_id = ?
         AND d.search_vector @@ plainto_tsquery('english', ?)
       ORDER BY ts_rank(d.search_vector, plainto_tsquery('english', ?)) DESC,
                d.updated_at DESC`,
      [userId, query, query],
    );
    const ids = rows.map((r) => r.id);
    if (ids.length === 0) {
      return [];
    }
    const docs = await this.documentRepository.find({ id: { $in: ids } }, { populate: ['owner'] });
    const byId = new Map(docs.map((d) => [d.id, d]));
    return ids.map((id) => byId.get(id)).filter((d): d is Document => d !== undefined);
  }

  async create(owner: User, data: CreateDocumentData): Promise<Document> {
    const document = new Document();
    if (data.id) {
      document.id = data.id;
    }
    document.owner = owner;
    document.title = data.title;
    document.path = data.path;
    document.author = data.author;
    document.language = data.language ?? 'en';
    document.typography = data.typography ?? DEFAULT_DOCUMENT_TYPOGRAPHY;
    document.documentType = data.documentType ?? 'publication';
    document.pageLayout = data.pageLayout ?? {
      ...DEFAULT_DOCUMENT_PAGE_LAYOUT,
    };
    document.editorAddons = data.editorAddons ?? { ...DEFAULT_DOCUMENT_EDITOR_ADDONS };
    document.pageCount = data.pageCount ?? 1;
    document.pageBreaks = data.pageBreaks ?? null;
    document.bodyExcerpt = data.bodyExcerpt;
    document.listThumbnailLightKey = data.listThumbnailLightKey ?? null;
    document.listThumbnailDarkKey = data.listThumbnailDarkKey ?? null;
    document.listPreviewInputHash = data.listPreviewInputHash ?? null;
    document.revision = data.revision ?? 1;

    const em = this.documentRepository.getEntityManager();
    await em.persist(document).flush();
    return document;
  }

  async update(document: Document, data: UpdateDocumentData): Promise<Document> {
    if (data.title !== undefined) document.title = data.title;
    if (data.author !== undefined) document.author = data.author;
    if (data.language !== undefined) document.language = data.language;
    if (data.typography !== undefined) document.typography = data.typography;
    if (data.documentType !== undefined) document.documentType = data.documentType;
    if (data.pageLayout !== undefined) document.pageLayout = data.pageLayout;
    if (data.editorAddons !== undefined) document.editorAddons = data.editorAddons;
    if (data.pageCount !== undefined) document.pageCount = data.pageCount;
    if (data.pageBreaks !== undefined) document.pageBreaks = data.pageBreaks;
    if (data.bodyExcerpt !== undefined) document.bodyExcerpt = data.bodyExcerpt;
    if (data.listThumbnailLightKey !== undefined) {
      document.listThumbnailLightKey = data.listThumbnailLightKey;
    }
    if (data.listThumbnailDarkKey !== undefined) {
      document.listThumbnailDarkKey = data.listThumbnailDarkKey;
    }
    if (data.listPreviewInputHash !== undefined) {
      document.listPreviewInputHash = data.listPreviewInputHash;
    }
    if (data.revision !== undefined) document.revision = data.revision;
    if (data.lastOpen !== undefined) document.lastOpen = data.lastOpen;
    await this.documentRepository.getEntityManager().persist(document).flush();
    return document;
  }

  async save(document: Document): Promise<Document> {
    await this.documentRepository.getEntityManager().persist(document).flush();
    return document;
  }

  async touchLastOpen(id: string, at: Date): Promise<void> {
    const em = this.documentRepository.getEntityManager();
    await em.getConnection().execute(`UPDATE documents SET last_open = ? WHERE id = ?`, [at, id]);
  }

  async delete(id: string): Promise<void> {
    const em = this.documentRepository.getEntityManager();
    const document = await this.findById(id);
    if (document) await em.remove(document).flush();
  }

  async refreshSearchVector(documentId: string, notesSearchText = ''): Promise<void> {
    const em = this.documentRepository.getEntityManager();
    await em.getConnection().execute(
      `UPDATE documents
       SET search_vector = to_tsvector(
         'english',
         coalesce(title, '') || ' ' || coalesce(body_excerpt, '') || ' ' || coalesce(?, '')
       )
       WHERE id = ?`,
      [notesSearchText, documentId],
    );
  }
}
