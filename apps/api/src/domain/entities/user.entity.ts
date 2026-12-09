import { Entity, PrimaryKey, Property, Unique } from '@mikro-orm/core';
import { Exclude } from 'class-transformer';

@Entity({ tableName: 'users' })
export class User {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @Property({ type: 'varchar', length: 255 })
  @Unique()
  email!: string;

  @Property({ type: 'varchar', length: 255, nullable: true })
  @Exclude()
  password?: string;

  @Property({ type: 'varchar', length: 255, nullable: true })
  @Unique()
  googleId?: string | null;

  /** Encrypted Google OAuth refresh token (never expose to clients). */
  @Property({ type: 'text', nullable: true })
  @Exclude()
  googleRefreshToken?: string | null;

  /** Space-separated OAuth scopes granted for the linked Google account. */
  @Property({ type: 'text', nullable: true })
  googleScopes?: string | null;

  /** When Google Drive/Docs was last linked (tokens stored). */
  @Property({ type: 'timestamp', nullable: true })
  googleLinkedAt?: Date | null;

  @Property({ type: 'varchar', length: 255, nullable: true })
  name?: string;

  /** False until a super admin approves the account (new registrations). */
  @Property({ type: 'boolean', default: false })
  isApproved: boolean = false;

  /** Global platform admin (approve users, etc.). Not a project role. */
  @Property({ type: 'boolean', default: false })
  isSuperAdmin: boolean = false;

  @Property({ type: 'timestamp', defaultRaw: 'CURRENT_TIMESTAMP' })
  createdAt!: Date;

  @Property({
    type: 'timestamp',
    defaultRaw: 'CURRENT_TIMESTAMP',
    onUpdate: () => new Date(),
  })
  updatedAt!: Date;
}
