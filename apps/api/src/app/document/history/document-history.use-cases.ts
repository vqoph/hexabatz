import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import type { CodexFile, DocumentBibliography, DocumentNoteRecord } from 'ts-shared';
import { DocumentRepositoryPort } from '../ports/document.repository.port';
import { DocumentHistoryStorePort } from '../ports/document-history-store.port';
import { DocumentFileStorePort } from '../ports/document-file-store.port';
import { buildPlainEnvelope, createCheckpointMeta } from './document-history.helpers';
import type {
  DocumentCheckpointMeta,
  DocumentHistoryEnvelope,
} from '../types/document-history.types';
import { DocumentUseCases } from '../document.use-cases';
import type { DocumentWithBody } from '../types/document.types';
import { emptyCodexFile } from '../codex/codex.types';

export interface ListDocumentRevisionsResult {
  checkpoints: DocumentCheckpointMeta[];
}

export interface DocumentRevisionSnapshot {
  checkpoint: DocumentCheckpointMeta;
  body: string;
  notes: DocumentNoteRecord[];
  /** Present when the envelope captured Codex; absent on legacy history. */
  codex?: CodexFile;
  /** Present when the envelope captured biblio; absent on legacy history. */
  biblio?: DocumentBibliography;
  payloadEncoding: DocumentHistoryEnvelope['payloadEncoding'];
}

@Injectable()
export class DocumentHistoryUseCases {
  constructor(
    private readonly documentRepository: DocumentRepositoryPort,
    private readonly historyStore: DocumentHistoryStorePort,
    private readonly fileStore: DocumentFileStorePort,
    private readonly documents: DocumentUseCases,
  ) {}

  async list(documentId: string): Promise<ListDocumentRevisionsResult> {
    await this.requireDocument(documentId);
    const index = await this.historyStore.readIndex(documentId);
    const checkpoints = [...index.checkpoints].sort((a, b) => b.revision - a.revision);
    return { checkpoints };
  }

  async getSnapshot(documentId: string, revision: number): Promise<DocumentRevisionSnapshot> {
    await this.requireDocument(documentId);
    const checkpoint = await this.historyStore.findCheckpointByRevision(documentId, revision);
    if (!checkpoint) {
      throw new NotFoundException('Document revision not found');
    }
    const envelope = await this.historyStore.readEnvelope(documentId, checkpoint.contentHash);
    if (!envelope) {
      throw new NotFoundException('Document revision payload missing');
    }
    return {
      checkpoint,
      body: envelope.body,
      notes: envelope.notes,
      ...(envelope.codex !== undefined ? { codex: envelope.codex } : {}),
      ...(envelope.biblio !== undefined ? { biblio: envelope.biblio } : {}),
      payloadEncoding: envelope.payloadEncoding,
    };
  }

  /**
   * Ensure the live document is checkpointed before a destructive restore.
   */
  async ensureSafetyCheckpoint(input: {
    documentId: string;
    revision: number;
    userId: string;
  }): Promise<void> {
    const body = await this.fileStore.readContent(input.documentId);
    const notes = await this.fileStore.readNotes(input.documentId);
    const biblio = await this.fileStore.readBiblio(input.documentId);
    const codex = await this.fileStore.readCodex(input.documentId);
    const index = await this.historyStore.readIndex(input.documentId);
    const existing = index.checkpoints.find((checkpoint) => checkpoint.revision === input.revision);
    if (existing) return;

    const last = index.checkpoints[index.checkpoints.length - 1];
    await this.historyStore.appendCheckpoint(
      input.documentId,
      createCheckpointMeta({
        revision: input.revision,
        kind: 'restore',
        contentHash: '',
        byteLength: 0,
        createdByUserId: input.userId,
        parentCheckpointId: last?.id,
      }),
      buildPlainEnvelope(body, notes, codex ?? emptyCodexFile(), biblio),
    );
  }

  async restore(
    documentId: string,
    revision: number,
    input: {
      expectedRevision: number;
      userId: string;
    },
  ): Promise<DocumentWithBody> {
    const snapshot = await this.getSnapshot(documentId, revision);
    if (snapshot.payloadEncoding !== 'utf8-plain') {
      throw new BadRequestException('Encrypted revisions cannot be restored by the server yet');
    }

    const document = await this.requireDocument(documentId);

    await this.ensureSafetyCheckpoint({
      documentId,
      revision: document.revision,
      userId: input.userId,
    });

    // Re-read revision after safety checkpoint (unchanged) and put.
    // put() enforces If-Match / lock and archives the restored HEAD.
    // Legacy envelopes without codex/biblio omit those fields so put() leaves head sidecars alone.
    return this.documents.put(
      documentId,
      {
        body: snapshot.body,
        notes: snapshot.notes,
        ...(snapshot.codex !== undefined ? { codex: snapshot.codex } : {}),
        ...(snapshot.biblio !== undefined ? { biblio: snapshot.biblio } : {}),
        expectedRevision: input.expectedRevision,
        userId: input.userId,
        checkpointMode: 'manual',
      },
      { checkpointKindOverride: 'restore' },
    );
  }

  private async requireDocument(documentId: string) {
    const document = await this.documentRepository.findById(documentId);
    if (!document) throw new NotFoundException('Document not found');
    return document;
  }
}
