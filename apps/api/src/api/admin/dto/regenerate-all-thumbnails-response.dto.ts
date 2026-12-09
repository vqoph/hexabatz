import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

export class RegenerateAllThumbnailsResponseDto {
  @ApiProperty({ example: 42 })
  @Expose()
  processed!: number;

  @ApiProperty({ example: 0 })
  @Expose()
  failed!: number;

  @ApiPropertyOptional({ type: [String], example: ['doc-1: file not found'] })
  @Expose()
  errors?: string[];
}
