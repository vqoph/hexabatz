import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Body returned on PUT 409 when If-Match revision is stale.
 * Clients must not clobber local dirty buffers; fetch snapshotUrl or GET :id.
 */
export class DocumentConflictResponseDto {
  @ApiProperty({ example: 'Document revision conflict' })
  message!: string;

  @ApiProperty({ description: 'Current server revision', example: 12 })
  serverRevision!: number;

  @ApiProperty({
    description: 'Server updatedAt (ISO-8601)',
    example: '2026-07-31T12:00:00.000Z',
  })
  serverUpdatedAt!: string;

  @ApiPropertyOptional({
    description: 'Relative API path to raw content.md for sync workers (append to API base)',
    example: '/documents/7f3a…/raw',
  })
  snapshotUrl?: string;
}
