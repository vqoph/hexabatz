import { Injectable, NotFoundException } from '@nestjs/common';
import {
  requireHexabatzCoreWasm,
  resolveDocumentTypographyId,
  type DocumentOutline,
} from 'ts-shared';
import { Document } from '@/domain/entities/document.entity';
import { validateCodex } from './codex/codex.support';
import { DocumentRepositoryPort } from './ports/document.repository.port';
import { DocumentFileStorePort } from './ports/document-file-store.port';
import { DocumentHistoryStorePort } from './ports/document-history-store.port';
import { ThumbnailStorePort } from './ports/thumbnail-store.port';
import { DocumentLockUseCases } from './collaboration/document-lock.use-cases';
import { DocumentEventsPublisher } from './collaboration/document-events.publisher';
import { DocumentCheckpointUseCases } from './history/document-checkpoint.use-cases';
import { DocumentPaginationUseCases } from './pagination/document-pagination.use-cases';
import { DocumentConsistencyUseCases } from './write/document-consistency.use-cases';
import { DocumentCreationUseCases } from './write/document-creation.use-cases';
import { readDocumentContent, writeProvidedContentParts } from './write/document-content.helpers';
import { applyDocumentFields, buildDocumentMeta } from './write/document-meta.helpers';
import { notesSearchText, validateNotes } from './write/document-notes.helpers';
import { assertExpectedRevision } from './write/document-revision.helpers';
import {
  buildBodyExcerpt,
  sanitizeEditorAddons,
  sanitizeLayoutInput,
  sanitizePageLayout,
} from './write/document-sanitize.helpers';
import type {
  CreateDocumentInput,
  DocumentWithBody,
  PatchDocumentInput,
  PutDocumentInput,
  PutDocumentOptions,
} from './types/document.types';

@Injectable()
export class DocumentUseCases {
  constructor(
    private readonly documentRepository: DocumentRepositoryPort,
    private readonly fileStore: DocumentFileStorePort,
    private readonly historyStore: DocumentHistoryStorePort,
    private readonly thumbnailStore: ThumbnailStorePort,
    private readonly locks: DocumentLockUseCases,
    private readonly pagination: DocumentPaginationUseCases,
    private readonly creation: DocumentCreationUseCases,
    private readonly consistency: DocumentConsistencyUseCases,
    private readonly checkpoints: DocumentCheckpointUseCases,
    private readonly events: DocumentEventsPublisher,
  ) {}

  async create(userId: string, data: CreateDocumentInput): Promise<DocumentWithBody> {
    const { body = '', notes = [], biblio = [], documentType = 'publication' } = data;
    validateNotes(documentType, notes, body);

    return this.creation.createOwned(userId, {
      ...data,
      ...sanitizeLayoutInput(data),
      body,
      notes,
      biblio,
    });
  }

  /**
   * Fork a document the caller can read into a new document they own.
   * Copies body + notes + biblio + codex + meta; does not copy members, locks, or Google links.
   */
  async duplicate(userId: string, sourceId: string): Promise<DocumentWithBody> {
    const source = await this.findRegistryById(sourceId);
    const content = await readDocumentContent(this.fileStore, sourceId);
    const { title, author, language, documentType, typography, pageLayout, editorAddons } = source;

    return this.creation.createOwned(userId, {
      ...content,
      title: `${title} (copy)`,
      author,
      language,
      documentType,
      typography: resolveDocumentTypographyId(typography),
      pageLayout: sanitizePageLayout(pageLayout),
      editorAddons: sanitizeEditorAddons(editorAddons),
    });
  }

  async findAll(userId: string, q?: string, since?: Date): Promise<Document[]> {
    if (q && q.trim().length > 0) {
      return this.documentRepository.searchAccessibleByUserId(userId, q.trim());
    }
    if (since) {
      return this.documentRepository.findAccessibleUpdatedSince(userId, since);
    }
    return this.documentRepository.findAccessibleByUserId(userId);
  }

  async findOne(id: string): Promise<DocumentWithBody> {
    const document = await this.findRegistryById(id);

    const lastOpen = new Date();
    await this.documentRepository.touchLastOpen(id, lastOpen);
    document.lastOpen = lastOpen;

    const content = await readDocumentContent(this.fileStore, id);
    await this.consistency.ensureMetaSynced(id, document, content.body);
    return { document, ...content };
  }

  /** Registry row only (no S3 body read). Caller must already authorize. */
  async findRegistryById(id: string): Promise<Document> {
    const document = await this.documentRepository.findById(id);
    if (!document) throw new NotFoundException('Document not found');
    return document;
  }

  /** Raw markdown body for sync workers (no lastOpen bump). */
  async readRaw(id: string): Promise<{ document: Document; body: string }> {
    const document = await this.findRegistryById(id);
    const body = await this.fileStore.readContent(id);
    await this.consistency.ensureMetaSynced(id, document, body);
    return { document, body };
  }

  async put(
    id: string,
    data: PutDocumentInput,
    options: PutDocumentOptions = {},
  ): Promise<DocumentWithBody> {
    const {
      body,
      userId,
      actorClientId,
      clientId,
      expectedRevision,
      checkpointMode = 'auto',
    } = data;
    const document = await this.findRegistryById(id);

    // Reject if another session holds an unexpired lease; otherwise take/renew ours.
    const lockHolderChanged = this.locks.ensureLockForWrite(document, userId, actorClientId);
    assertExpectedRevision(document, expectedRevision);

    const previous = await readDocumentContent(this.fileStore, id);
    const { notes = previous.notes, biblio = previous.biblio, codex = previous.codex } = data;

    const documentType = data.documentType ?? document.documentType;
    validateNotes(documentType, notes, body);
    validateCodex(documentType, codex);

    applyDocumentFields(document, { ...data, ...sanitizeLayoutInput(data) });
    document.bodyExcerpt = buildBodyExcerpt(body);
    document.revision += 1;
    const { breaks } = this.pagination.repaginate(document, body);

    // PUT order (S3 posture): envelope PutObject (if checkpoint) →
    // Postgres revision (+ checkpoint row) → head PutObject → async FTS/thumb.
    // Revision is persisted first so checkpoint FK/revision stay consistent;
    // appendCheckpoint then writes envelope + checkpoint meta before head.
    await this.documentRepository.save(document);

    await this.checkpoints.maybeCreate({
      documentId: id,
      revision: document.revision,
      userId,
      mode: checkpointMode,
      kindOverride: options.checkpointKindOverride,
      next: { body, notes, biblio, codex },
      previous,
    });

    await this.fileStore.write(id, body, buildDocumentMeta(document, { clientId }));
    await writeProvidedContentParts(this.fileStore, id, data);

    await this.documentRepository.refreshSearchVector(id, notesSearchText(notes));
    await this.pagination.maybeRegenerateListThumbnail(document, body, breaks);

    this.events.publishUpdated(document, userId, actorClientId);
    if (lockHolderChanged) {
      this.locks.publishLockChanged(document, userId, actorClientId);
    }
    return { document, body, notes, biblio, codex };
  }

  async patch(id: string, data: PatchDocumentInput): Promise<Document> {
    const { userId, actorClientId, ...fields } = data;
    const document = await this.findRegistryById(id);

    const layoutOrTypographyChanged =
      fields.typography !== undefined || fields.pageLayout !== undefined;
    const documentTypeChanged =
      fields.documentType !== undefined && fields.documentType !== document.documentType;

    const updated = await this.documentRepository.update(document, {
      ...fields,
      ...sanitizeLayoutInput(fields),
    });

    const content = await readDocumentContent(this.fileStore, id);
    const { body } = content;

    if (layoutOrTypographyChanged) {
      const { breaks } = this.pagination.repaginate(updated, body);
      await this.documentRepository.save(updated);
      await this.pagination.maybeRegenerateListThumbnail(updated, body, breaks);
    }

    await this.fileStore.write(id, body, buildDocumentMeta(updated));

    const { notes } = documentTypeChanged
      ? await this.consistency.pruneContentForDocumentType(updated, content)
      : content;

    if (fields.title !== undefined || documentTypeChanged) {
      await this.documentRepository.refreshSearchVector(id, notesSearchText(notes));
    }

    this.events.publishUpdated(updated, userId, actorClientId);
    return updated;
  }

  async remove(id: string): Promise<void> {
    await this.findRegistryById(id);
    await this.thumbnailStore.delete(id);
    await this.historyStore.deleteAll(id);
    await this.fileStore.delete(id);
    await this.documentRepository.delete(id);
    this.events.publishDeleted(id);
  }

  async getOutline(id: string): Promise<DocumentOutline> {
    await this.findRegistryById(id);
    const body = await this.fileStore.readContent(id);
    // Chapter markers by documentType are rendered client-side; the outline only lists headings.
    return requireHexabatzCoreWasm().parseDocumentOutline(body);
  }
}
