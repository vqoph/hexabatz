import { IsString, IsOptional, IsIn, MaxLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  DOCUMENT_TYPOGRAPHY_IDS,
  type DocumentTypographyId,
  DEFAULT_DOCUMENT_TYPOGRAPHY,
  type DocumentType,
} from 'ts-shared';
import { DocumentPageLayoutDto, type DocumentPageLayout } from './document-page-layout.dto';
import { DocumentEditorAddonsDto, type DocumentEditorAddons } from './document-editor-addons.dto';

export { DOCUMENT_TYPOGRAPHY_IDS, DEFAULT_DOCUMENT_TYPOGRAPHY };
export type { DocumentTypographyId };

const DOCUMENT_TYPES: readonly DocumentType[] = ['plain', 'publication', 'poem'] as const;

export class PatchDocumentDto {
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
}
