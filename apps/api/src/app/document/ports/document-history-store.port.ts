import type { DocumentNoteRecord } from 'ts-shared';
import type {
  DocumentCheckpointMeta,
  DocumentHistoryEnvelope,
  DocumentHistoryIndex,
} from '../types/document-history.types';

export abstract class DocumentHistoryStorePort {
  abstract readIndex(documentId: string): Promise<DocumentHistoryIndex>;

  abstract writeIndex(documentId: string, index: DocumentHistoryIndex): Promise<void>;

  abstract putEnvelope(
    documentId: string,
    envelope: DocumentHistoryEnvelope,
  ): Promise<{ contentHash: string; byteLength: number }>;

  abstract readEnvelope(
    documentId: string,
    contentHash: string,
  ): Promise<DocumentHistoryEnvelope | null>;

  abstract findCheckpointByRevision(
    documentId: string,
    revision: number,
  ): Promise<DocumentCheckpointMeta | null>;

  abstract appendCheckpoint(
    documentId: string,
    meta: DocumentCheckpointMeta,
    envelope: DocumentHistoryEnvelope,
  ): Promise<DocumentCheckpointMeta>;

  /** Remove all history envelopes + checkpoint index for a document. */
  abstract deleteAll(documentId: string): Promise<void>;
}

export type { DocumentNoteRecord };
