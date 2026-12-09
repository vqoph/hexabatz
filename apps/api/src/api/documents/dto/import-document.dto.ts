import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { ExchangeFormat } from '@/app/document-exchange';

const ALL_FORMATS: readonly ExchangeFormat[] = ['docx', 'odt', 'rtf', 'md', 'pdf', 'epub'] as const;

/**
 * Query fields for document import.
 *
 * Bidirectional formats succeed; `pdf` / `epub` are rejected by the use-case
 * with HTTP 415 (Unsupported Media Type).
 */
export class ImportDocumentQueryDto {
  @ApiProperty({
    description:
      'Source file format. Bidirectional: docx, odt, rtf, md. ' +
      'pdf and epub are export-only and return 415.',
    enum: ALL_FORMATS,
    example: 'docx',
  })
  @IsString()
  @IsIn([...ALL_FORMATS])
  format!: ExchangeFormat;

  @ApiPropertyOptional({
    description: 'Optional title override for the created document',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;
}
