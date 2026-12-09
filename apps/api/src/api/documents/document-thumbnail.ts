import type { Document } from '@/domain/entities/document.entity';
import type { ThumbnailVariant } from '@/app/document/ports/thumbnail-store.port';

export interface DocumentListThumbnailFields {
  hasListThumbnail: boolean;
  listThumbnailLightUrl: string | null;
  listThumbnailDarkUrl: string | null;
}

export function hasDocumentListThumbnail(document: Document): boolean {
  return Boolean(document.listThumbnailLightKey && document.listThumbnailDarkKey);
}

export function documentListThumbnailPath(documentId: string, variant: ThumbnailVariant): string {
  return `/api/documents/${documentId}/thumbnail/${variant}`;
}

export function documentListThumbnailFields(document: Document): DocumentListThumbnailFields {
  const hasListThumbnail = hasDocumentListThumbnail(document);
  return {
    hasListThumbnail,
    listThumbnailLightUrl: hasListThumbnail
      ? documentListThumbnailPath(document.id, 'light')
      : null,
    listThumbnailDarkUrl: hasListThumbnail ? documentListThumbnailPath(document.id, 'dark') : null,
  };
}
