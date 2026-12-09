import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import type { DocumentBibliography } from 'ts-shared';
import { DocumentNoteDto } from './document-note.dto';
import { DocumentBiblioItemDto } from './document-biblio.dto';
import { DocumentPageBreakDto } from './document-page-break.dto';
import { DocumentPageLayoutDto } from './document-page-layout.dto';

export class PublicShareStatusDto {
  @ApiProperty()
  @Expose()
  enabled!: boolean;

  @ApiPropertyOptional({
    description: 'Opaque share token (present once created; may be inactive)',
    nullable: true,
  })
  @Expose()
  token!: string | null;

  @ApiPropertyOptional({
    description: 'Absolute web URL when sharing is enabled',
    nullable: true,
    example: 'http://localhost:3000/p/abc…',
  })
  @Expose()
  url!: string | null;
}

export class PublicDocumentResponseDto {
  @Expose()
  title!: string;

  @Expose()
  author?: string;

  @Expose()
  language!: string;

  @Expose()
  typography!: string;

  @Expose()
  documentType!: string;

  @ApiProperty({ type: DocumentPageLayoutDto })
  @Expose()
  @Type(() => DocumentPageLayoutDto)
  pageLayout!: DocumentPageLayoutDto;

  @Expose()
  pageCount!: number;

  @ApiPropertyOptional({ type: [DocumentPageBreakDto], nullable: true })
  @Expose()
  @Type(() => DocumentPageBreakDto)
  pageBreaks?: DocumentPageBreakDto[] | null;

  @Expose()
  body!: string;

  @ApiPropertyOptional({ type: [DocumentNoteDto] })
  @Expose()
  @Type(() => DocumentNoteDto)
  notes!: DocumentNoteDto[];

  @ApiPropertyOptional({
    type: [DocumentBiblioItemDto],
    description: 'CSL-JSON bibliography sidecar (stored in biblio.json)',
  })
  @Expose()
  biblio!: DocumentBibliography;

  @Expose()
  updatedAt!: Date;
}
