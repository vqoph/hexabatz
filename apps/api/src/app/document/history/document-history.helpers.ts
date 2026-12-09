import { createHash, randomUUID } from 'crypto';
import type { CodexFile, DocumentBibliography, DocumentNoteRecord } from 'ts-shared';
import type { CheckpointMode } from './document-checkpoint-policy';
import type {
  DocumentCheckpointKind,
  DocumentCheckpointMeta,
  DocumentHistoryEnvelope,
  DocumentHistoryIndex,
} from '../types/document-history.types';

export function canonicalizeEnvelope(envelope: DocumentHistoryEnvelope): string {
  // Stable key order for hashing — do not pretty-print.
  // Legacy envelopes without `codex` / `biblio` omit those keys so stored contentHash stays valid.
  const canonical: Record<string, unknown> = {
    schemaVersion: envelope.schemaVersion,
    payloadEncoding: envelope.payloadEncoding,
    body: envelope.body,
    notes: envelope.notes,
  };
  if (envelope.codex !== undefined) {
    canonical.codex = envelope.codex;
  }
  if (envelope.biblio !== undefined) {
    canonical.biblio = envelope.biblio;
  }
  return JSON.stringify(canonical);
}

export function hashEnvelope(envelope: DocumentHistoryEnvelope): string {
  return createHash('sha256').update(canonicalizeEnvelope(envelope), 'utf8').digest('hex');
}

export function buildPlainEnvelope(
  body: string,
  notes: DocumentNoteRecord[],
  codex: CodexFile,
  biblio: DocumentBibliography = [],
): DocumentHistoryEnvelope {
  return {
    schemaVersion: 1,
    payloadEncoding: 'utf8-plain',
    body,
    notes,
    codex,
    biblio,
  };
}

export function kindFromCheckpointMode(mode: CheckpointMode): DocumentCheckpointKind {
  return mode === 'manual' ? 'manual' : 'auto';
}

export function createCheckpointMeta(input: {
  revision: number;
  kind: DocumentCheckpointKind;
  contentHash: string;
  byteLength: number;
  createdByUserId?: string;
  parentCheckpointId?: string;
  createdAt?: string;
}): DocumentCheckpointMeta {
  return {
    id: randomUUID(),
    revision: input.revision,
    createdAt: input.createdAt ?? new Date().toISOString(),
    createdByUserId: input.createdByUserId,
    kind: input.kind,
    labelKey: input.kind,
    contentHash: input.contentHash,
    parentCheckpointId: input.parentCheckpointId,
    byteLength: input.byteLength,
  };
}

export function emptyHistoryIndex(): DocumentHistoryIndex {
  return { schemaVersion: 1, checkpoints: [] };
}
