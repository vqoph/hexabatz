import type { ExchangeDocument } from '@/app/document-exchange';

export type GoogleDriveDocMeta = {
  id: string;
  name: string;
  modifiedTime: Date;
};

export type GoogleDocContent = {
  id: string;
  name: string;
  modifiedTime: Date;
  /** Exchange IR (chapters + notes) derived from the Google Doc. */
  document: ExchangeDocument;
};

/**
 * Google Docs sync port.
 *
 * Uses the same {@link ExchangeDocument} IR as file codecs, but stays outside
 * {@link DocumentCodec} (live API, OAuth, not byte streams).
 */
export abstract class GoogleDocsPort {
  abstract listDocuments(refreshToken: string): Promise<GoogleDriveDocMeta[]>;

  abstract getMetadata(refreshToken: string, fileId: string): Promise<GoogleDriveDocMeta>;

  /** Read a Google Doc as exchange IR (structured body + native footnotes → notes). */
  abstract exportDocument(refreshToken: string, fileId: string): Promise<GoogleDocContent>;

  /** Create a Google Doc from exchange IR (H1 chapters + native footnotes). */
  abstract createDocument(
    refreshToken: string,
    title: string,
    document: ExchangeDocument,
  ): Promise<GoogleDriveDocMeta>;

  /** Replace Google Doc body from exchange IR (H1 chapters + native footnotes). */
  abstract updateDocumentContent(
    refreshToken: string,
    fileId: string,
    document: ExchangeDocument,
  ): Promise<GoogleDriveDocMeta>;
}
