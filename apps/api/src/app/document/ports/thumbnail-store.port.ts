export type ThumbnailVariant = 'light' | 'dark';

export abstract class ThumbnailStorePort {
  abstract keyFor(documentId: string, variant: ThumbnailVariant): string;

  abstract put(documentId: string, variant: ThumbnailVariant, buffer: Buffer): Promise<void>;

  abstract get(documentId: string, variant: ThumbnailVariant): Promise<Buffer | null>;

  abstract exists(documentId: string, variant: ThumbnailVariant): Promise<boolean>;

  /** Removes both light and dark thumbnails for the document. */
  abstract delete(documentId: string): Promise<void>;
}
