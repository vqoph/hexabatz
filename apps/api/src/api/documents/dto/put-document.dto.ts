import {
  IsString,
  IsOptional,
  IsIn,
  MaxLength,
  IsArray,
  ValidateNested,
  Validate,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { DOCUMENT_TYPOGRAPHY_IDS, type DocumentTypographyId } from './patch-document.dto';
import { DocumentPageLayoutDto, type DocumentPageLayout } from './document-page-layout.dto';
import { DocumentEditorAddonsDto, type DocumentEditorAddons } from './document-editor-addons.dto';
import { DocumentNoteDto } from './document-note.dto';
import { DocumentCodexDto } from './document-codex.dto';
import { DocumentBiblioItemDto, IsCslBibliographyConstraint } from './document-biblio.dto';
import type { DocumentBibliography, DocumentType } from 'ts-shared';

const DOCUMENT_TYPES: readonly DocumentType[] = ['plain', 'publication', 'poem'] as const;

export class PutDocumentDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  author?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  language?: string;

  @ApiPropertyOptional({
    description: 'Stable OFL family id for editor body font',
    enum: DOCUMENT_TYPOGRAPHY_IDS,
  })
  @IsOptional()
  @IsString()
  @IsIn([...DOCUMENT_TYPOGRAPHY_IDS])
  @MaxLength(32)
  typography?: DocumentTypographyId;

  @ApiPropertyOptional({
    description: 'Document type controlling feature availability',
    enum: DOCUMENT_TYPES,
  })
  @IsOptional()
  @IsString()
  @IsIn([...DOCUMENT_TYPES])
  documentType?: DocumentType;

  @ApiPropertyOptional({
    description: 'Destination page format for reader-preview layout',
    type: DocumentPageLayoutDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => DocumentPageLayoutDto)
  pageLayout?: DocumentPageLayout;

  @ApiPropertyOptional({
    description: 'Editor toolbar addons persisted on the document',
    type: DocumentEditorAddonsDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => DocumentEditorAddonsDto)
  editorAddons?: DocumentEditorAddons;

  @IsString()
  body!: string;

  @ApiPropertyOptional({
    type: [DocumentNoteDto],
    description: 'Sidecar notes for this document (stored in notes.json)',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DocumentNoteDto)
  notes?: DocumentNoteDto[];

  @ApiPropertyOptional({
    type: DocumentCodexDto,
    description: 'Narrative Codex sidecar (stored in codex.json)',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => DocumentCodexDto)
  codex?: DocumentCodexDto;

  @ApiPropertyOptional({
    type: [DocumentBiblioItemDto],
    description:
      'CSL-JSON bibliography sidecar for this document (stored in biblio.json, distinct from notes.json)',
  })
  @IsOptional()
  @IsArray()
  @Validate(IsCslBibliographyConstraint)
  /** Runtime: plain CSL-JSON items (validated by IsCslBibliographyConstraint). */
  biblio?: DocumentBibliography;

  @ApiPropertyOptional({
    description: 'Opaque client id for sync hints (persisted in meta.json)',
    maxLength: 128,
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  clientId?: string;

  @ApiPropertyOptional({
    description:
      'History checkpoint policy for this write. `auto` checkpoints at most every 3 minutes while content changed; `manual` always checkpoints; `skip` never does.',
    enum: ['auto', 'manual', 'skip'],
    default: 'auto',
  })
  @IsOptional()
  @IsString()
  @IsIn(['auto', 'manual', 'skip'])
  checkpointMode?: 'auto' | 'manual' | 'skip';
}
