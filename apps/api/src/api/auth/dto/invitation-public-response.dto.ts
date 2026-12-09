import { Expose } from 'class-transformer';

export class InvitationPublicResponseDto {
  /**
   * When this invitation expires
   * @example '2026-10-19T22:00:00.000Z'
   */
  @Expose()
  expiresAt!: Date;
}
