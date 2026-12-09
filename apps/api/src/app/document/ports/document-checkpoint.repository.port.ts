import type { DocumentCheckpointMeta } from '../types/document-history.types';

export abstract class DocumentCheckpointRepositoryPort {
  abstract listByDocumentId(documentId: string): Promise<DocumentCheckpointMeta[]>;

  abstract findByRevision(
    documentId: string,
    revision: number,
  ): Promise<DocumentCheckpointMeta | null>;

  /** Insert or replace the row for (documentId, revision). */
  abstract upsert(
    documentId: string,
    meta: DocumentCheckpointMeta,
  ): Promise<DocumentCheckpointMeta>;

  /** Replace the full timeline for a document (migration / writeIndex). */
  abstract replaceAll(documentId: string, checkpoints: DocumentCheckpointMeta[]): Promise<void>;

  abstract deleteAll(documentId: string): Promise<void>;

  abstract countByDocumentId(documentId: string): Promise<number>;
}
