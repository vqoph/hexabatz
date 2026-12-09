import type {
  CodexFile,
  DocumentBibliography,
  DocumentNoteRecord,
  DocumentEditorAddons,
  DocumentPageLayout,
  DocumentTypographyId,
  DocumentType,
} from 'ts-shared';
import type { Document } from '@/domain/entities/document.entity';
import type { CheckpointMode } from '../history/document-checkpoint-policy';
import type { DocumentCheckpointKind } from './document-history.types';

/** Registry fields a client may set on create, patch, or put. */
export interface DocumentFields {
  title?: string;
  author?: string;
  language?: string;
  typography?: DocumentTypographyId;
  documentType?: DocumentType;
  pageLayout?: DocumentPageLayout;
  editorAddons?: DocumentEditorAddons;
}

export interface CreateDocumentInput extends DocumentFields {
  title: string;
  body?: string;
  notes?: DocumentNoteRecord[];
  biblio?: DocumentBibliography;
  codex?: CodexFile;
}

/** Normalized by the facade (`create` / `duplicate`) before the owner row is built. */
export interface CreateOwnedDocumentInput extends DocumentFields {
  title: string;
  body: string;
  notes: DocumentNoteRecord[];
  biblio?: DocumentBibliography;
  codex?: CodexFile;
}

export interface PatchDocumentInput extends DocumentFields {
  /** Actor user for events stream payloads (optional). */
  userId?: string;
  /** Opaque client instance id from `X-Client-Id` (events stream echo suppression). */
  actorClientId?: string;
}

export interface PutDocumentInput extends DocumentFields {
  body: string;
  notes?: DocumentNoteRecord[];
  biblio?: DocumentBibliography;
  codex?: CodexFile;
  /** Expected revision from If-Match */
  expectedRevision: number;
  /** Opaque client id written to meta.json (sync hint). */
  clientId?: string;
  /** Opaque client instance id from `X-Client-Id` (events stream echo suppression). */
  actorClientId?: string;
  /** Caller must hold an unexpired edit lease. */
  userId: string;
  /**
   * History checkpoint policy for this write.
   * Defaults to `auto` (smart threshold). Manual saves should pass `manual`.
   */
  checkpointMode?: CheckpointMode;
}

export interface PutDocumentOptions {
  /** Override checkpoint kind (e.g. restore flow). */
  checkpointKindOverride?: DocumentCheckpointKind;
}

/** Structured 409 payload for stale If-Match (Wave 5 sync contract). */
export interface DocumentRevisionConflict {
  message: string;
  serverRevision: number;
  serverUpdatedAt: string;
  snapshotUrl: string;
}

/** Everything stored beside the registry row (S3 / disk files). */
export interface DocumentContent {
  body: string;
  notes: DocumentNoteRecord[];
  biblio: DocumentBibliography;
  codex: CodexFile;
}

export interface DocumentWithBody extends DocumentContent {
  document: Document;
}
