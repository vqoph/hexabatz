import { IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class GetAllDocumentsQueryDto {
  @ApiPropertyOptional({ description: 'Full-text search' })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({
    description: 'ISO-8601 timestamp or sync cursor — incremental registry changes for pull',
  })
  @IsOptional()
  @IsString()
  since?: string;
}
