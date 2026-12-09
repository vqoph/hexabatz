import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { canDocumentHaveCodex, suggestCodexTags, type CodexFile } from 'ts-shared';
import { Document } from '@/domain/entities/document.entity';
import { DocumentRepositoryPort } from '../ports/document.repository.port';
import { DocumentFileStorePort } from '../ports/document-file-store.port';
import { DocumentLockUseCases } from '../collaboration/document-lock.use-cases';
import { DocumentEventsPublisher } from '../collaboration/document-events.publisher';
import { DocumentCheckpointUseCases } from '../history/document-checkpoint.use-cases';
import { readDocumentContent } from '../write/document-content.helpers';
import { assertExpectedRevision } from '../write/document-revision.helpers';
import { emptyCodexFile } from './codex.types';
import { normalizeCodexFile, pruneCodexForDocumentType, validateCodex } from './codex.support';
import { extractRakeKeywords } from './rake-keyword-extractor';
import type { CheckpointMode } from '../history/document-checkpoint-policy';

export type SuggestCodexTagsCommand = {
  cardId: string;
  title?: string;
  body?: string;
  tags?: string[];
  kind?: string;
};

export type PutCodexOptions = {
  expectedRevision: number;
  checkpointMode?: CheckpointMode;
  /** Opaque client instance id from `X-Client-Id` (events stream echo suppression). */
  actorClientId?: string;
};

export type PutCodexResult = {
  document: Document;
  codex: CodexFile;
};

@Injectable()
export class DocumentCodexUseCases {
  constructor(
    private readonly documentRepository: DocumentRepositoryPort,
    private readonly fileStore: DocumentFileStorePort,
    private readonly locks: DocumentLockUseCases,
    private readonly checkpoints: DocumentCheckpointUseCases,
    private readonly events: DocumentEventsPublisher,
  ) {}

  /** Load Codex for a document. */
  async getCodex(documentId: string): Promise<CodexFile> {
    const document = await this.requireDocument(documentId);
    if (!canDocumentHaveCodex(document.documentType)) {
      return emptyCodexFile();
    }
    return normalizeCodexFile(await this.fileStore.readCodex(documentId));
  }

  /**
   * Replace Codex with the same concurrency / checkpoint mechanics as manuscript PUT:
   * If-Match → revision++ → maybeCreateCheckpoint(body+notes+codex) → writeCodex only.
   */
  async putCodex(
    documentId: string,
    userId: string,
    codex: CodexFile,
    options: PutCodexOptions,
  ): Promise<PutCodexResult> {
    const { expectedRevision, checkpointMode = 'auto', actorClientId } = options;
    const document = await this.requireDocument(documentId);
    const lockHolderChanged = this.locks.ensureLockForWrite(document, userId, actorClientId);
    assertExpectedRevision(document, expectedRevision);

    const stored = await readDocumentContent(this.fileStore, documentId);
    const previous = { ...stored, codex: normalizeCodexFile(stored.codex) };
    const normalized = normalizeCodexFile(codex);
    validateCodex(document.documentType, normalized);

    document.revision += 1;
    await this.documentRepository.save(document);

    await this.checkpoints.maybeCreate({
      documentId,
      revision: document.revision,
      userId,
      mode: checkpointMode,
      next: { ...previous, codex: normalized },
      previous,
    });

    await this.fileStore.writeCodex(documentId, normalized);
    this.events.publishUpdated(document, userId, actorClientId);
    if (lockHolderChanged) {
      this.locks.publishLockChanged(document, userId, actorClientId);
    }
    return { document, codex: normalized };
  }

  async suggestTags(documentId: string, command: SuggestCodexTagsCommand) {
    const document = await this.requireDocument(documentId);
    if (!canDocumentHaveCodex(document.documentType)) {
      return { suggestions: [] };
    }

    const manuscript = await this.fileStore.readContent(documentId);
    const codex = await this.getCodex(documentId);
    const card = codex.cards.find((c) => c.id === command.cardId);
    if (!card) {
      throw new BadRequestException('Codex card not found');
    }

    const currentCard = {
      ...card,
      title: command.title ?? card.title,
      body: command.body ?? card.body,
      tags: command.tags ?? card.tags,
      kind: command.kind !== undefined ? command.kind : card.kind,
    };

    const suggestions = suggestCodexTags({
      manuscript,
      cards: codex.cards.map((c) => (c.id === currentCard.id ? currentCard : c)),
      currentCard,
      extractKeywords: extractRakeKeywords,
    });

    return { suggestions };
  }

  /** Copy sidecar Codex when duplicating a document. */
  async copyCodexFromSource(
    sourceId: string,
    targetId: string,
    documentType: Document['documentType'],
  ): Promise<void> {
    if (!canDocumentHaveCodex(documentType)) {
      return;
    }
    const codex = pruneCodexForDocumentType(
      documentType,
      normalizeCodexFile(await this.fileStore.readCodex(sourceId)),
    );
    if (codex.cards.length === 0 && codex.relations.length === 0) {
      return;
    }
    await this.fileStore.writeCodex(targetId, codex);
  }

  async pruneCodexIfNeeded(
    documentId: string,
    documentType: Document['documentType'],
  ): Promise<void> {
    const codex = normalizeCodexFile(await this.fileStore.readCodex(documentId));
    const pruned = pruneCodexForDocumentType(documentType, codex);
    if (
      pruned.cards.length !== codex.cards.length ||
      pruned.relations.length !== codex.relations.length
    ) {
      await this.fileStore.writeCodex(documentId, pruned);
    }
  }

  private async requireDocument(documentId: string): Promise<Document> {
    const document = await this.documentRepository.findById(documentId);
    if (!document) throw new NotFoundException('Document not found');
    return document;
  }
}
