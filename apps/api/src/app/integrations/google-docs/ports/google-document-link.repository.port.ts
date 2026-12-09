import { GoogleDocumentLink } from '@/domain/entities/google-document-link.entity';
import { GoogleSyncDirection } from '@/domain/enums/google-sync-direction';
import { User } from '@/domain/entities/user.entity';
import { Document } from '@/domain/entities/document.entity';

export type CreateGoogleDocumentLinkData = {
  user: User;
  document: Document;
  googleFileId: string;
  direction: GoogleSyncDirection;
  lastSyncedAt?: Date;
};

export abstract class GoogleDocumentLinkRepositoryPort {
  abstract findByUserId(userId: string): Promise<GoogleDocumentLink[]>;
  abstract findByGoogleFileId(googleFileId: string): Promise<GoogleDocumentLink | null>;
  abstract findByDocumentId(documentId: string): Promise<GoogleDocumentLink | null>;
  abstract findByUserAndGoogleFileId(
    userId: string,
    googleFileId: string,
  ): Promise<GoogleDocumentLink | null>;
  abstract create(data: CreateGoogleDocumentLinkData): Promise<GoogleDocumentLink>;
  abstract save(link: GoogleDocumentLink): Promise<GoogleDocumentLink>;
  abstract deleteByUserId(userId: string): Promise<void>;
  abstract deleteByDocumentIdAndUserId(documentId: string, userId: string): Promise<void>;
}
