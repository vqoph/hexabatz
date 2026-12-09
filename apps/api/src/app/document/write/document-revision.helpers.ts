import { ConflictException } from '@nestjs/common';
import type { Document } from '@/domain/entities/document.entity';
import type { DocumentRevisionConflict } from '../types/document.types';

function buildRevisionConflict({
  id,
  revision,
  updatedAt,
}: Pick<Document, 'id' | 'revision' | 'updatedAt'>): DocumentRevisionConflict {
  return {
    message: 'Document revision conflict',
    serverRevision: revision,
    serverUpdatedAt: updatedAt instanceof Date ? updatedAt.toISOString() : String(updatedAt),
    snapshotUrl: `/documents/${id}/raw`,
  };
}

/** If-Match guard shared by every write path: throws a structured 409 when the client is stale. */
export function assertExpectedRevision(document: Document, expectedRevision: number): void {
  if (document.revision !== expectedRevision) {
    throw new ConflictException(buildRevisionConflict(document));
  }
}
