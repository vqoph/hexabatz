import { Entity, PrimaryKey, Property, ManyToOne, Enum, Unique } from '@mikro-orm/core';
import { User } from './user.entity';
import { Document } from './document.entity';
import { GoogleSyncDirection } from '../enums/google-sync-direction';

@Entity({ tableName: 'google_document_links' })
export class GoogleDocumentLink {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => User, { deleteRule: 'cascade', fieldName: 'user_id' })
  user!: User;

  @ManyToOne(() => Document, {
    deleteRule: 'cascade',
    fieldName: 'document_id',
  })
  document!: Document;

  @Property({ type: 'varchar', length: 255, fieldName: 'google_file_id' })
  @Unique()
  googleFileId!: string;

  @Enum({ items: () => GoogleSyncDirection })
  direction: GoogleSyncDirection = GoogleSyncDirection.NEWEST;

  @Property({ type: 'timestamp', nullable: true, fieldName: 'last_synced_at' })
  lastSyncedAt?: Date;

  @Property({ type: 'timestamp', defaultRaw: 'CURRENT_TIMESTAMP' })
  createdAt!: Date;

  @Property({
    type: 'timestamp',
    defaultRaw: 'CURRENT_TIMESTAMP',
    onUpdate: () => new Date(),
  })
  updatedAt!: Date;
}
