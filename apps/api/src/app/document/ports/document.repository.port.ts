import { Document, type DocumentPageBreak } from '@/domain/entities/document.entity';
import { User } from '@/domain/entities/user.entity';
import type {
  DocumentEditorAddons,
  DocumentPageLayout,
  DocumentTypographyId,
  DocumentType,
} from 'ts-shared';

export interface CreateDocumentData {
  id?: string;
  title: string;
  path: string;
  author?: string;
  language?: string;
  typography?: DocumentTypographyId;
  documentType?: DocumentType;
  pageLayout?: DocumentPageLayout;
  editorAddons?: DocumentEditorAddons;
  pageCount?: number;
  pageBreaks?: DocumentPageBreak[] | null;
  bodyExcerpt?: string;
  listThumbnailLightKey?: string | null;
  listThumbnailDarkKey?: string | null;
  listPreviewInputHash?: string | null;
  revision?: number;
}

export interface UpdateDocumentData {
  title?: string;
  author?: string;
  language?: string;
  typography?: DocumentTypographyId;
  documentType?: DocumentType;
  pageLayout?: DocumentPageLayout;
  editorAddons?: DocumentEditorAddons;
  pageCount?: number;
  pageBreaks?: DocumentPageBreak[] | null;
  bodyExcerpt?: string;
  listThumbnailLightKey?: string | null;
  listThumbnailDarkKey?: string | null;
  listPreviewInputHash?: string | null;
  revision?: number;
  lastOpen?: Date;
}

export abstract class DocumentRepositoryPort {
  abstract findById(id: string): Promise<Document | null>;
  /** Lookup for public share links (token must be enabled to serve). */
  abstract findByPublicShareToken(token: string): Promise<Document | null>;
  /** All registry rows (super-admin maintenance). */
  abstract findAll(): Promise<Document[]>;
  abstract findAccessibleByUserId(userId: string): Promise<Document[]>;
  /** Registry rows updated strictly after `since` (incremental pull). */
  abstract findAccessibleUpdatedSince(userId: string, since: Date): Promise<Document[]>;
  abstract searchAccessibleByUserId(userId: string, query: string): Promise<Document[]>;
  abstract create(owner: User, data: CreateDocumentData): Promise<Document>;
  abstract update(document: Document, data: UpdateDocumentData): Promise<Document>;
  abstract save(document: Document): Promise<Document>;
  /**
   * Persist lastOpen without touching updatedAt (opening a doc is not an edit).
   */
  abstract touchLastOpen(id: string, at: Date): Promise<void>;
  abstract delete(id: string): Promise<void>;
  abstract refreshSearchVector(documentId: string, notesSearchText?: string): Promise<void>;
}
