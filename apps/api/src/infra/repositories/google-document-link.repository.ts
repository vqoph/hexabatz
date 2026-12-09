import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { GoogleDocumentLink } from '@/domain/entities/google-document-link.entity';
import {
  GoogleDocumentLinkRepositoryPort,
  CreateGoogleDocumentLinkData,
} from '@/app/integrations/google-docs/ports/google-document-link.repository.port';

@Injectable()
export class GoogleDocumentLinkRepository extends GoogleDocumentLinkRepositoryPort {
  constructor(
    @InjectRepository(GoogleDocumentLink)
    private readonly repo: EntityRepository<GoogleDocumentLink>,
  ) {
    super();
  }

  async findByUserId(userId: string): Promise<GoogleDocumentLink[]> {
    return this.repo.find(
      { user: userId },
      { populate: ['document'], orderBy: { updatedAt: 'DESC' } },
    );
  }

  async findByGoogleFileId(googleFileId: string): Promise<GoogleDocumentLink | null> {
    return this.repo.findOne({ googleFileId }, { populate: ['document', 'user'] });
  }

  async findByDocumentId(documentId: string): Promise<GoogleDocumentLink | null> {
    return this.repo.findOne({ document: documentId }, { populate: ['document', 'user'] });
  }

  async findByUserAndGoogleFileId(
    userId: string,
    googleFileId: string,
  ): Promise<GoogleDocumentLink | null> {
    return this.repo.findOne({ user: userId, googleFileId }, { populate: ['document'] });
  }

  async create(data: CreateGoogleDocumentLinkData): Promise<GoogleDocumentLink> {
    const link = new GoogleDocumentLink();
    link.user = data.user;
    link.document = data.document;
    link.googleFileId = data.googleFileId;
    link.direction = data.direction;
    if (data.lastSyncedAt) {
      link.lastSyncedAt = data.lastSyncedAt;
    }
    const em = this.repo.getEntityManager();
    await em.persist(link).flush();
    return link;
  }

  async save(link: GoogleDocumentLink): Promise<GoogleDocumentLink> {
    await this.repo.getEntityManager().persist(link).flush();
    return link;
  }

  async deleteByUserId(userId: string): Promise<void> {
    await this.repo.nativeDelete({ user: userId });
  }

  async deleteByDocumentIdAndUserId(documentId: string, userId: string): Promise<void> {
    await this.repo.nativeDelete({ document: documentId, user: userId });
  }
}
