import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import type { InvitationStatus } from '@/domain/entities/invitation.entity';

const INVITATION_STATUSES = ['pending', 'used', 'revoked', 'expired'] as const;

export class InvitationResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  @Expose()
  id!: string;

  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  @Expose()
  createdByUserId!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  @Expose()
  expiresAt!: Date;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  @Expose()
  usedAt?: Date | null;

  @ApiPropertyOptional({ nullable: true })
  @Expose()
  usedByUserId?: string | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  @Expose()
  revokedAt?: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  @Expose()
  createdAt!: Date;

  @ApiProperty({ enum: INVITATION_STATUSES })
  @Expose()
  status!: InvitationStatus;
}

export class CreateInvitationResponseDto extends InvitationResponseDto {
  @ApiProperty({
    description: 'Raw invitation token (returned only on create; never persisted)',
  })
  @Expose()
  token!: string;

  @ApiProperty({
    description: 'Shareable registration URL embedding the raw token',
    example: 'http://localhost:3000/register?invite=xYz...',
  })
  @Expose()
  inviteUrl!: string;
}
