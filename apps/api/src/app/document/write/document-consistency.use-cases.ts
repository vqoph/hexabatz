import { Injectable } from '@nestjs/common';
import { resolveDocumentTypographyId } from 'ts-shared';
import { Document } from '@/domain/entities/document.entity';
import { DocumentRepositoryPort } from '../ports/document.repository.port';
import { DocumentFileStorePort } from '../ports/document-file-store.port';
import { normalizeCodexFile, pruneCodexForDocumentType } from '../codex/codex.support';
import { buildDocumentMeta } from './document-meta.helpers';
import { pruneNotesForDocumentType } from './document-notes.helpers';
import { sanitizeEditorAddons, sanitizePageLayout } from './document-sanitize.helpers';
import type { DocumentContent } from '../types/document.types';

const sameJson = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Keeps the stored files consistent with the registry row. */
@Injectable()
export class DocumentConsistencyUseCases {
  constructor(
    private readonly documentRepository: DocumentRepositoryPort,
    private readonly fileStore: DocumentFileStorePort,
  ) {}

  /**
   * Lazy-sync meta.json typography, pageLayout, and editorAddons from the DB row when on-disk
   * meta lags (e.g. docs created before these fields existed).
   * Also normalizes unexpected DB values to known defaults.
   */
  async ensureMetaSynced(id: string, document: Document, body: string): Promise<void> {
    const typography = resolveDocumentTypographyId(document.typography);
    const pageLayout = sanitizePageLayout(document.pageLayout);
    const editorAddons = sanitizeEditorAddons(document.editorAddons);

    const rowNeedsSave =
      document.typography !== typography ||
      !sameJson(document.pageLayout, pageLayout) ||
      !sameJson(document.editorAddons, editorAddons);
    if (rowNeedsSave) {
      Object.assign(document, { typography, pageLayout, editorAddons });
      await this.documentRepository.save(document);
    }

    const meta = await this.fileStore.readMeta(id);
    const metaUpToDate =
      meta?.typography === typography &&
      meta.documentType === document.documentType &&
      sameJson(meta.pageLayout, pageLayout) &&
      sameJson(meta.editorAddons, editorAddons);
    if (metaUpToDate) return;

    await this.fileStore.write(
      id,
      body,
      buildDocumentMeta(document, {
        updatedAt: document.updatedAt?.toISOString() ?? meta?.updatedAt ?? new Date().toISOString(),
        author: document.author ?? meta?.author,
        language: document.language ?? meta?.language,
        clientId: meta?.clientId,
      }),
    );
  }

  /** Apply documentType rules to stored notes + codex and persist only what changed. */
  async pruneContentForDocumentType(
    { id, documentType }: Document,
    content: DocumentContent,
  ): Promise<DocumentContent> {
    const { body, notes, codex } = content;
    const prunedNotes = pruneNotesForDocumentType(documentType, notes, body);
    const prunedCodex = pruneCodexForDocumentType(documentType, normalizeCodexFile(codex));
    const notesChanged = prunedNotes.length !== notes.length;
    const codexChanged =
      prunedCodex.cards.length !== codex.cards.length ||
      prunedCodex.relations.length !== codex.relations.length;

    if (notesChanged) await this.fileStore.writeNotes(id, prunedNotes);
    if (codexChanged) await this.fileStore.writeCodex(id, prunedCodex);

    return {
      ...content,
      notes: notesChanged ? prunedNotes : notes,
      codex: codexChanged ? prunedCodex : codex,
    };
  }
}
