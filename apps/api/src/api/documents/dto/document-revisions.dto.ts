import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import type { DocumentBibliography } from 'ts-shared';
import { DocumentCodexDto } from './document-codex.dto';
import { DocumentBiblioItemDto } from './document-biblio.dto';

export class DocumentRevisionCheckpointDto {
  @Expose()
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @Expose()
  @ApiProperty({ description: 'Document revision captured by this checkpoint' })
  revision!: number;

  @Expose()
  @ApiProperty({ description: 'ISO-8601 timestamp' })
  createdAt!: string;

  @Expose()
  @ApiPropertyOptional()
  createdByUserId?: string;

  @Expose()
  @ApiProperty({ enum: ['auto', 'manual', 'restore'] })
  kind!: 'auto' | 'manual' | 'restore';

  @Expose()
  @ApiProperty({
    enum: ['auto', 'manual', 'restore'],
    description: 'i18n key for UI label',
  })
  labelKey!: 'auto' | 'manual' | 'restore';

  @Expose()
  @ApiProperty({ description: 'SHA-256 of the content-addressed envelope' })
  contentHash!: string;

  @Expose()
  @ApiPropertyOptional()
  parentCheckpointId?: string;

  @Expose()
  @ApiProperty()
  byteLength!: number;
}

export class DocumentRevisionsResponseDto {
  @Expose()
  @Type(() => DocumentRevisionCheckpointDto)
  @ApiProperty({ type: [DocumentRevisionCheckpointDto] })
  checkpoints!: DocumentRevisionCheckpointDto[];
}

export class DocumentRevisionSnapshotResponseDto {
  @Expose()
  @Type(() => DocumentRevisionCheckpointDto)
  @ApiProperty({ type: DocumentRevisionCheckpointDto })
  checkpoint!: DocumentRevisionCheckpointDto;

  @Expose()
  @ApiProperty({ description: 'Markdown body (plaintext encoding only)' })
  body!: string;

  @Expose()
  @ApiProperty({ description: 'Notes sidecar payload' })
  notes!: unknown[];

  @Expose()
  @ApiPropertyOptional({
    type: DocumentCodexDto,
    description:
      'Codex sidecar captured in the envelope. Absent on legacy checkpoints written before Codex entered history.',
  })
  codex?: DocumentCodexDto;

  @Expose()
  @ApiPropertyOptional({
    type: [DocumentBiblioItemDto],
    description:
      'CSL-JSON bibliography sidecar captured in the envelope. Absent on legacy checkpoints written before biblio entered history.',
  })
  biblio?: DocumentBibliography;

  @Expose()
  @ApiProperty({
    enum: ['utf8-plain'],
    description: 'Envelope encoding. v1 stores plaintext bodies the API can read (FTS, restore).',
  })
  payloadEncoding!: 'utf8-plain';
}
