import { Entity, PrimaryKey, Property, ManyToOne, Unique } from '@mikro-orm/core';
import { User } from './user.entity';

@Entity({ tableName: 'sessions' })
export class Session {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => User, { deleteRule: 'cascade' })
  user!: User;

  /** JWT ID claim - unique per token, used for revocation */
  @Property({ type: 'varchar', length: 255 })
  @Unique()
  jti!: string;

  @Property({ type: 'timestamptz' })
  expiresAt!: Date;

  /** SHA-256 hash of the refresh token (for validation on refresh) */
  @Property({ type: 'varchar', length: 64, nullable: true })
  refreshTokenHash?: string;

  /** Refresh token validity; used for renew flow */
  @Property({ type: 'timestamptz', nullable: true })
  refreshExpiresAt?: Date;

  @Property({ type: 'timestamptz', defaultRaw: 'CURRENT_TIMESTAMP' })
  createdAt!: Date;
}
