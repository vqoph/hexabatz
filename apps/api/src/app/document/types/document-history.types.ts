import type { CodexFile, DocumentBibliography, DocumentNoteRecord } from 'ts-shared';
import type { DocumentCheckpointKind } from '@/domain/enums/document-checkpoint-kind';

export type { DocumentCheckpointKind } from '@/domain/enums/document-checkpoint-kind';

export type HistoryPayloadEncoding = 'utf8-plain';

export interface DocumentHistoryEnvelope {
  schemaVersion: 1;
  payloadEncoding: HistoryPayloadEncoding;
  body: string;
  notes: DocumentNoteRecord[];
  /**
   * Always present on newly written envelopes (may be empty).
   * Absent on legacy envelopes written before Codex entered history.
   */
  codex?: CodexFile;
  /**
   * CSL-JSON bibliography sidecar. Always present on newly written envelopes
   * (may be empty). Absent on legacy envelopes written before biblio entered history.
   */
  biblio?: DocumentBibliography;
}

export interface DocumentCheckpointMeta {
  id: string;
  /** Document revision immediately after the PUT that produced this content. */
  revision: number;
  createdAt: string;
  createdByUserId?: string;
  kind: DocumentCheckpointKind;
  /** Machine label key; clients localize. */
  labelKey: DocumentCheckpointKind;
  contentHash: string;
  parentCheckpointId?: string;
  byteLength: number;
}

export interface DocumentHistoryIndex {
  schemaVersion: 1;
  checkpoints: DocumentCheckpointMeta[];
}
