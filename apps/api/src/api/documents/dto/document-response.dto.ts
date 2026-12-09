import { Expose, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DOCUMENT_TYPOGRAPHY_IDS } from './patch-document.dto';
import { DocumentNoteDto } from './document-note.dto';
import { DocumentCodexDto } from './document-codex.dto';
import { DocumentBiblioItemDto } from './document-biblio.dto';
import { DocumentPageBreakDto } from './document-page-break.dto';
import { DocumentPageLayoutDto } from './document-page-layout.dto';
import { DocumentEditorAddonsDto } from './document-editor-addons.dto';
import type { DocumentBibliography, DocumentType } from 'ts-shared';

const DOCUMENT_TYPES: readonly DocumentType[] = ['plain', 'publication', 'poem'] as const;

export class DocumentResponseDto {
  @Expose()
  id!: string;

  @ApiPropertyOptional({
    description: 'Owning user id',
    nullable: true,
  })
  @Expose()
  ownerId?: string | null;

  @Expose()
  title!: string;

  @Expose()
  path!: string;

  @Expose()
  revision!: number;

  @Expose()
  author?: string;

  @Expose()
  language!: string;

  /** Default editor body font id (OFL family), e.g. literata */
  @ApiProperty({
    description: 'Stable OFL family id for editor body font',
    enum: DOCUMENT_TYPOGRAPHY_IDS,
  })
  @Expose()
  typography!: string;

  /** Document type controlling feature availability */
  @ApiProperty({
    description: 'Document type controlling feature availability',
    enum: DOCUMENT_TYPES,
  })
  @Expose()
  documentType!: DocumentType;

  /** Destination page format for reader-preview layout */
  @ApiProperty({
    description: 'Destination page format for reader-preview layout',
    type: DocumentPageLayoutDto,
  })
  @Expose()
  @Type(() => DocumentPageLayoutDto)
  pageLayout!: DocumentPageLayoutDto;

  @ApiProperty({
    description: 'Editor toolbar addons persisted on the document',
    type: DocumentEditorAddonsDto,
  })
  @Expose()
  @Type(() => DocumentEditorAddonsDto)
  editorAddons!: DocumentEditorAddonsDto;

  /** Destination page count (shared measure + paginateDocument). */
  @ApiProperty({
    description: 'Destination page count from shared pagination (recomputed on save)',
  })
  @Expose()
  pageCount!: number;

  /** Destination page breaks (UTF-16 pos + trailingSpacePx). */
  @ApiPropertyOptional({
    type: [DocumentPageBreakDto],
    description: 'Destination page breaks for folio overlays',
  })
  @Expose()
  @Type(() => DocumentPageBreakDto)
  pageBreaks?: DocumentPageBreakDto[] | null;

  @Expose()
  bodyExcerpt?: string;

  @ApiPropertyOptional({
    description: 'Relative URL for the light-theme list thumbnail PNG (auth required)',
    example: '/api/documents/{id}/thumbnail/light',
  })
  @Expose()
  listThumbnailLightUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Relative URL for the dark-theme list thumbnail PNG (auth required)',
    example: '/api/documents/{id}/thumbnail/dark',
  })
  @Expose()
  listThumbnailDarkUrl?: string | null;

  @ApiProperty({
    description: 'Whether pre-rendered list thumbnails are available',
  })
  @Expose()
  hasListThumbnail!: boolean;

  /** Full markdown body (present on get/create/put) */
  @Expose()
  body?: string;

  /** Sidecar notes (present on get/create/put) */
  @ApiPropertyOptional({ type: [DocumentNoteDto] })
  @Expose()
  @Type(() => DocumentNoteDto)
  notes?: DocumentNoteDto[];

  @ApiPropertyOptional({
    description: 'Narrative Codex sidecar (publication only)',
    type: DocumentCodexDto,
  })
  @Expose()
  @Type(() => DocumentCodexDto)
  codex?: DocumentCodexDto;

  /** CSL-JSON bibliography sidecar (present on get/create/put); plain items preserved. */
  @ApiPropertyOptional({
    type: [DocumentBiblioItemDto],
    description: 'CSL-JSON bibliography sidecar (stored in biblio.json, distinct from notes.json)',
  })
  @Expose()
  biblio?: DocumentBibliography;

  @Expose()
  lastOpen?: Date;

  /** User id holding the edit lease, if any (may be expired — check lockExpiresAt). */
  @ApiPropertyOptional()
  @Expose()
  lockedBy?: string | null;

  @Expose()
  lockedAt?: Date | null;

  @Expose()
  lockExpiresAt?: Date | null;

  @ApiProperty({
    description: 'Whether an anyone-with-the-link public URL is currently enabled',
  })
  @Expose()
  publicShareEnabled!: boolean;

  @Expose()
  createdAt!: Date;

  @Expose()
  updatedAt!: Date;
}
