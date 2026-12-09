import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';

/** Current edit lease on a document. */
export class DocumentLockResponseDto {
  @ApiProperty()
  @Expose()
  documentId!: string;

  @ApiProperty({ description: 'User id holding the lease' })
  @Expose()
  lockedBy!: string;

  @ApiProperty()
  @Expose()
  lockedAt!: string;

  @ApiProperty()
  @Expose()
  lockExpiresAt!: string;

  @ApiProperty({ description: 'True when the caller holds this lease' })
  @Expose()
  heldByMe!: boolean;
}

/** 423 body when another session (user or client) holds an unexpired lease. */
export class DocumentLockedResponseDto {
  @ApiProperty()
  @Expose()
  message!: string;

  @ApiProperty()
  @Expose()
  lockedBy!: string;

  @ApiPropertyOptional()
  @Expose()
  lockedAt?: string;

  @ApiProperty()
  @Expose()
  lockExpiresAt!: string;
}
