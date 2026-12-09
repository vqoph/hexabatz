import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { Expose } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  DOCUMENT_PAGE_FORMAT_PRESETS,
  type DocumentPageFormatPreset,
  type DocumentPageLayout,
  DEFAULT_DOCUMENT_PAGE_LAYOUT,
  PAGE_LAYOUT_MAX_MM,
  PAGE_LAYOUT_MIN_MM,
  PAGE_MARGIN_MIN_MM,
  PAGE_MARGIN_MAX_MM,
  PAGE_BODY_SIZE_PT_MIN,
  PAGE_BODY_SIZE_PT_MAX,
} from 'ts-shared';

export { DOCUMENT_PAGE_FORMAT_PRESETS, DEFAULT_DOCUMENT_PAGE_LAYOUT };
export type { DocumentPageFormatPreset, DocumentPageLayout };

/**
 * Nested under DocumentResponseDto with excludeExtraneousValues — every
 * serialized field must carry @Expose() or the client receives `{}` and
 * resolveDocumentPageLayout (core) falls back to pocket.
 */
export class DocumentPageLayoutDto implements DocumentPageLayout {
  @ApiProperty({
    description: 'Destination page format preset',
    enum: DOCUMENT_PAGE_FORMAT_PRESETS,
    example: 'pocket',
  })
  @Expose()
  @IsNotEmpty()
  @IsIn([...DOCUMENT_PAGE_FORMAT_PRESETS])
  preset!: DocumentPageFormatPreset;

  @ApiPropertyOptional({
    description: 'Page width in mm (required when preset is custom)',
    minimum: PAGE_LAYOUT_MIN_MM,
    maximum: PAGE_LAYOUT_MAX_MM,
  })
  @Expose()
  @ValidateIf((o: DocumentPageLayoutDto) => o.preset === 'custom')
  @IsInt()
  @Min(PAGE_LAYOUT_MIN_MM)
  @Max(PAGE_LAYOUT_MAX_MM)
  widthMm?: number;

  @ApiPropertyOptional({
    description: 'Page height in mm (required when preset is custom)',
    minimum: PAGE_LAYOUT_MIN_MM,
    maximum: PAGE_LAYOUT_MAX_MM,
  })
  @Expose()
  @ValidateIf((o: DocumentPageLayoutDto) => o.preset === 'custom')
  @IsInt()
  @Min(PAGE_LAYOUT_MIN_MM)
  @Max(PAGE_LAYOUT_MAX_MM)
  heightMm?: number;

  @ApiPropertyOptional({
    description: 'Top margin in mm (required when preset is custom)',
    minimum: PAGE_MARGIN_MIN_MM,
    maximum: PAGE_MARGIN_MAX_MM,
  })
  @Expose()
  @ValidateIf((o: DocumentPageLayoutDto) => o.preset === 'custom')
  @IsInt()
  @Min(PAGE_MARGIN_MIN_MM)
  @Max(PAGE_MARGIN_MAX_MM)
  marginTopMm?: number;

  @ApiPropertyOptional({
    description: 'Bottom margin in mm (required when preset is custom)',
    minimum: PAGE_MARGIN_MIN_MM,
    maximum: PAGE_MARGIN_MAX_MM,
  })
  @Expose()
  @ValidateIf((o: DocumentPageLayoutDto) => o.preset === 'custom')
  @IsInt()
  @Min(PAGE_MARGIN_MIN_MM)
  @Max(PAGE_MARGIN_MAX_MM)
  marginBottomMm?: number;

  @ApiPropertyOptional({
    description: 'Left margin in mm (required when preset is custom)',
    minimum: PAGE_MARGIN_MIN_MM,
    maximum: PAGE_MARGIN_MAX_MM,
  })
  @Expose()
  @ValidateIf((o: DocumentPageLayoutDto) => o.preset === 'custom')
  @IsInt()
  @Min(PAGE_MARGIN_MIN_MM)
  @Max(PAGE_MARGIN_MAX_MM)
  marginLeftMm?: number;

  @ApiPropertyOptional({
    description: 'Right margin in mm (required when preset is custom)',
    minimum: PAGE_MARGIN_MIN_MM,
    maximum: PAGE_MARGIN_MAX_MM,
  })
  @Expose()
  @ValidateIf((o: DocumentPageLayoutDto) => o.preset === 'custom')
  @IsInt()
  @Min(PAGE_MARGIN_MIN_MM)
  @Max(PAGE_MARGIN_MAX_MM)
  marginRightMm?: number;

  @ApiPropertyOptional({
    description:
      'Body text size in points for destination layout and pagination (independent of page trim)',
    minimum: PAGE_BODY_SIZE_PT_MIN,
    maximum: PAGE_BODY_SIZE_PT_MAX,
    example: 9,
  })
  @Expose()
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(PAGE_BODY_SIZE_PT_MIN)
  @Max(PAGE_BODY_SIZE_PT_MAX)
  bodySizePt?: number;
}
