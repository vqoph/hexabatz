import { Entity, PrimaryKey, Property, Unique } from '@mikro-orm/core';

/** Default lifetime for new invitations when callers do not override expiresAt. */
export const INVITATION_DEFAULT_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export type InvitationStatus = 'pending' | 'used' | 'revoked' | 'expired';

@Entity({ tableName: 'invitations' })
export class Invitation {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  /** SHA-256 hex digest of the raw invite token (never store the raw token). */
  @Property({ type: 'varchar', length: 64 })
  @Unique()
  tokenHash!: string;

  @Property({ type: 'uuid' })
  createdByUserId!: string;

  @Property({ type: 'timestamptz' })
  expiresAt!: Date;

  @Property({ type: 'timestamptz', nullable: true })
  usedAt?: Date | null;

  @Property({ type: 'uuid', nullable: true })
  usedByUserId?: string | null;

  @Property({ type: 'timestamptz', nullable: true })
  revokedAt?: Date | null;

  @Property({ type: 'timestamptz', defaultRaw: 'CURRENT_TIMESTAMP' })
  createdAt!: Date;

  /** Valid invite = unused, not revoked, and not expired. */
  isValid(now: Date = new Date()): boolean {
    return (
      (this.usedAt === null || this.usedAt === undefined) &&
      (this.revokedAt === null || this.revokedAt === undefined) &&
      this.expiresAt > now
    );
  }

  /** Derived admin/list status (used > revoked > expired > pending). */
  status(now: Date = new Date()): InvitationStatus {
    if (this.usedAt !== null && this.usedAt !== undefined) return 'used';
    if (this.revokedAt !== null && this.revokedAt !== undefined) return 'revoked';
    if (this.expiresAt <= now) return 'expired';
    return 'pending';
  }
}

export function defaultInvitationExpiresAt(now: Date = new Date()): Date {
  return new Date(now.getTime() + INVITATION_DEFAULT_TTL_MS);
}
