import { IsIn, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import type { ExchangeFormat } from '@/app/document-exchange';

const EXPORT_FORMATS: readonly ExchangeFormat[] = [
  'docx',
  'odt',
  'rtf',
  'md',
  'pdf',
  'epub',
] as const;

export class ExportDocumentQueryDto {
  @ApiProperty({
    description: 'Target export format',
    enum: EXPORT_FORMATS,
    example: 'docx',
  })
  @IsString()
  @IsIn([...EXPORT_FORMATS])
  format!: ExchangeFormat;
}
