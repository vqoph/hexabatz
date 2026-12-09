import { IsString, IsOptional, IsIn, MaxLength, ValidateNested } from 'class-validator';
import { Expose, Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DOCUMENT_TYPOGRAPHY_IDS, type DocumentTypographyId } from './patch-document.dto';
import { DocumentPageLayoutDto, type DocumentPageLayout } from './document-page-layout.dto';
import { DocumentPageBreakDto } from './document-page-break.dto';

/** Live pagination request — no persistence. */
export class PaginateDocumentDto {
  @ApiProperty({ description: 'Markdown body to paginate' })
  @IsString()
  body!: string;

  @ApiPropertyOptional({
    description: 'Destination page format (defaults to pocket)',
    type: DocumentPageLayoutDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => DocumentPageLayoutDto)
  pageLayout?: DocumentPageLayout;

  @ApiPropertyOptional({
    description: 'Stable OFL family id for editor body font',
    enum: DOCUMENT_TYPOGRAPHY_IDS,
  })
  @IsOptional()
  @IsString()
  @IsIn([...DOCUMENT_TYPOGRAPHY_IDS])
  @MaxLength(32)
  typography?: DocumentTypographyId;
}

/** Live pagination response. */
export class PaginateDocumentResponseDto {
  @ApiProperty({ description: 'Number of destination pages' })
  @Expose()
  pageCount!: number;

  @ApiProperty({
    type: [DocumentPageBreakDto],
    description: 'Page breaks (pos + trailingSpacePx)',
  })
  @Expose()
  @Type(() => DocumentPageBreakDto)
  breaks!: DocumentPageBreakDto[];
}
