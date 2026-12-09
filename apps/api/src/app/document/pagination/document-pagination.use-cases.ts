import { Injectable, Logger } from '@nestjs/common';
import {
  requireHexabatzCoreWasm,
  resolveDocumentTypographyId,
  type DocumentTypographyId,
  type DocumentPageLayout,
} from 'ts-shared';
import { Document, type DocumentPageBreak } from '@/domain/entities/document.entity';
import { DocumentRepositoryPort } from '../ports/document.repository.port';
import { DocumentFileStorePort } from '../ports/document-file-store.port';
import { ThumbnailStorePort } from '../ports/thumbnail-store.port';
import { ListThumbnailGeneratorPort } from '../ports/list-thumbnail-generator.port';
import { buildListPreviewBlocks } from '../preview/list-preview-blocks';
import { computePreviewInputHash } from '../preview/preview-input-hash';
import { loadFontAdvanceMetrics } from './load-font-advance-metrics';
import { sanitizePageLayout } from '../write/document-sanitize.helpers';

export interface PaginateDocumentInput {
  body: string;
  pageLayout?: DocumentPageLayout;
  typography?: DocumentTypographyId;
}

export interface PaginationSnapshot {
  pageCount: number;
  breaks: DocumentPageBreak[];
}

@Injectable()
export class DocumentPaginationUseCases {
  private readonly logger = new Logger(DocumentPaginationUseCases.name);

  constructor(
    private readonly documentRepository: DocumentRepositoryPort,
    private readonly fileStore: DocumentFileStorePort,
    private readonly thumbnailStore: ThumbnailStorePort,
    private readonly thumbnailGenerator: ListThumbnailGeneratorPort,
  ) {}

  /**
   * Live destination pagination (mobile debounce / preview) — auth only, no persist.
   */
  paginate(data: PaginateDocumentInput): PaginationSnapshot {
    return this.recomputePagination(
      data.body,
      sanitizePageLayout(data.pageLayout),
      resolveDocumentTypographyId(data.typography),
    );
  }

  /**
   * Destination page count + breaks via core measure (metrics from
   * shared-assets) + core paginateDocument.
   * Persists only pos + trailingSpacePx (endnotes kind omitted in v1).
   */
  recomputePagination(
    body: string,
    pageLayout: DocumentPageLayout,
    typography: DocumentTypographyId | string | null | undefined,
  ): PaginationSnapshot {
    const core = requireHexabatzCoreWasm();
    const measured = core.measureMarkdownPageBoxes(
      body,
      pageLayout,
      loadFontAdvanceMetrics(typography),
    );
    const result = core.paginateDocument({
      boxes: measured.boxes,
      contentHeightPx: measured.contentHeightPx,
      linesFor: measured.linesFor,
    });
    const breaks: DocumentPageBreak[] = result.breaks.map(({ pos, trailingSpacePx }) => ({
      pos,
      trailingSpacePx,
    }));
    return { pageCount: result.pageCount, breaks };
  }

  /** Recompute from the row's own layout + typography and store the result on the entity. */
  repaginate(document: Document, body: string): PaginationSnapshot {
    const pagination = this.recomputePagination(
      body,
      sanitizePageLayout(document.pageLayout),
      resolveDocumentTypographyId(document.typography),
    );
    document.pageCount = pagination.pageCount;
    document.pageBreaks = pagination.breaks;
    return pagination;
  }

  async regenerateAllListThumbnails(): Promise<{
    processed: number;
    failed: number;
    errors: string[];
  }> {
    const documents = await this.documentRepository.findAll();
    let processed = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const document of documents) {
      try {
        const body = await this.fileStore.readContent(document.id);
        const { breaks } = this.repaginate(document, body);
        document.listPreviewInputHash = null;
        await this.regenerateListThumbnail(document, body, breaks);
        processed += 1;
      } catch (error) {
        failed += 1;
        const message = error instanceof Error ? error.message : String(error);
        errors.push(`${document.id}: ${message}`);
      }
    }

    return { processed, failed, errors };
  }

  /** Best-effort wrapper: never fails document create/update on thumbnail errors. */
  async maybeRegenerateListThumbnail(
    document: Document,
    body: string,
    breaks: DocumentPageBreak[],
  ): Promise<void> {
    try {
      await this.regenerateListThumbnail(document, body, breaks);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`List thumbnail regeneration skipped for ${document.id}: ${message}`);
    }
  }

  private async regenerateListThumbnail(
    document: Document,
    body: string,
    breaks: DocumentPageBreak[],
  ): Promise<void> {
    const pageLayout = sanitizePageLayout(document.pageLayout);
    const typography = resolveDocumentTypographyId(document.typography);
    const inputHash = computePreviewInputHash(body, pageLayout, typography, breaks, {
      documentType: document.documentType,
      title: document.title,
      author: document.author,
    });
    if (inputHash === document.listPreviewInputHash) {
      return;
    }

    await this.thumbnailStore.delete(document.id);

    const core = requireHexabatzCoreWasm();
    const firstPageEndUtf16 = breaks[0]?.pos ?? core.utf16Len(body);
    const listPreview = buildListPreviewBlocks(firstPageEndUtf16, body);

    const [lightPng, darkPng] = await Promise.all([
      this.thumbnailGenerator.render(listPreview, {
        variant: 'light',
        pageLayout,
        typography,
        documentType: document.documentType,
        title: document.title,
        author: document.author,
      }),
      this.thumbnailGenerator.render(listPreview, {
        variant: 'dark',
        pageLayout,
        typography,
        documentType: document.documentType,
        title: document.title,
        author: document.author,
      }),
    ]);

    await this.thumbnailStore.put(document.id, 'light', lightPng);
    await this.thumbnailStore.put(document.id, 'dark', darkPng);

    document.listPreviewInputHash = inputHash;
    document.listThumbnailLightKey = this.thumbnailStore.keyFor(document.id, 'light');
    document.listThumbnailDarkKey = this.thumbnailStore.keyFor(document.id, 'dark');
    await this.documentRepository.save(document);
  }
}
