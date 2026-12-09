import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@mikro-orm/nestjs';
import { EntityRepository } from '@mikro-orm/postgresql';
import { DocumentCheckpoint } from '@/domain/entities/document-checkpoint.entity';
import { Document } from '@/domain/entities/document.entity';
import { DocumentCheckpointRepositoryPort } from '@/app/document/ports/document-checkpoint.repository.port';
import type { DocumentCheckpointMeta } from '@/app/document/types/document-history.types';

@Injectable()
export class DocumentCheckpointRepository extends DocumentCheckpointRepositoryPort {
  constructor(
    @InjectRepository(DocumentCheckpoint)
    private readonly checkpointRepository: EntityRepository<DocumentCheckpoint>,
  ) {
    super();
  }

  private toMeta(row: DocumentCheckpoint): DocumentCheckpointMeta {
    return {
      id: row.id,
      revision: row.revision,
      createdAt: row.createdAt.toISOString(),
      createdByUserId: row.createdByUserId ?? undefined,
      kind: row.kind,
      labelKey: row.labelKey,
      contentHash: row.contentHash,
      parentCheckpointId: row.parentCheckpointId ?? undefined,
      byteLength: row.byteLength,
    };
  }

  private applyMeta(
    row: DocumentCheckpoint,
    document: Document,
    meta: DocumentCheckpointMeta,
  ): void {
    row.id = meta.id;
    row.document = document;
    row.revision = meta.revision;
    row.createdAt = new Date(meta.createdAt);
    row.createdByUserId = meta.createdByUserId ?? null;
    row.kind = meta.kind;
    row.labelKey = meta.labelKey;
    row.contentHash = meta.contentHash;
    row.parentCheckpointId = meta.parentCheckpointId ?? null;
    row.byteLength = meta.byteLength;
  }

  async listByDocumentId(documentId: string): Promise<DocumentCheckpointMeta[]> {
    const rows = await this.checkpointRepository.find(
      { document: documentId },
      { orderBy: { revision: 'ASC' } },
    );
    return rows.map((row) => this.toMeta(row));
  }

  async findByRevision(
    documentId: string,
    revision: number,
  ): Promise<DocumentCheckpointMeta | null> {
    const row = await this.checkpointRepository.findOne({
      document: documentId,
      revision,
    });
    return row ? this.toMeta(row) : null;
  }

  async upsert(documentId: string, meta: DocumentCheckpointMeta): Promise<DocumentCheckpointMeta> {
    const em = this.checkpointRepository.getEntityManager();
    const document = await em.findOneOrFail(Document, { id: documentId });

    let row = await this.checkpointRepository.findOne({
      document: documentId,
      revision: meta.revision,
    });

    if (!row) {
      row = new DocumentCheckpoint();
    }

    this.applyMeta(row, document, meta);
    await em.persist(row).flush();
    return this.toMeta(row);
  }

  async replaceAll(documentId: string, checkpoints: DocumentCheckpointMeta[]): Promise<void> {
    const em = this.checkpointRepository.getEntityManager();
    const document = await em.findOneOrFail(Document, { id: documentId });
    const existing = await this.checkpointRepository.find({
      document: documentId,
    });
    for (const row of existing) {
      em.remove(row);
    }
    for (const meta of checkpoints) {
      const row = new DocumentCheckpoint();
      this.applyMeta(row, document, meta);
      em.persist(row);
    }
    await em.flush();
  }

  async deleteAll(documentId: string): Promise<void> {
    const em = this.checkpointRepository.getEntityManager();
    const existing = await this.checkpointRepository.find({
      document: documentId,
    });
    for (const row of existing) {
      em.remove(row);
    }
    await em.flush();
  }

  async countByDocumentId(documentId: string): Promise<number> {
    return this.checkpointRepository.count({ document: documentId });
  }
}
