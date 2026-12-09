import { Entity, PrimaryKey, Property, ManyToOne, Unique, Index } from '@mikro-orm/core';
import { Document } from './document.entity';
import type { DocumentCheckpointKind } from '@/domain/enums/document-checkpoint-kind';

@Entity({ tableName: 'document_checkpoints' })
@Unique({ properties: ['document', 'revision'] })
@Index({ properties: ['document', 'revision'] })
export class DocumentCheckpoint {
  @PrimaryKey({ type: 'uuid' })
  id!: string;

  @ManyToOne(() => Document, {
    deleteRule: 'cascade',
    fieldName: 'document_id',
  })
  document!: Document;

  @Property({ type: 'int' })
  revision!: number;

  @Property({ type: 'timestamptz', fieldName: 'created_at' })
  createdAt!: Date;

  @Property({
    type: 'uuid',
    nullable: true,
    fieldName: 'created_by_user_id',
  })
  createdByUserId?: string | null;

  @Property({ type: 'varchar', length: 16 })
  kind!: DocumentCheckpointKind;

  /** Machine label key; clients localize. Mirrors kind in v1. */
  @Property({ type: 'varchar', length: 16, fieldName: 'label_key' })
  labelKey!: DocumentCheckpointKind;

  @Property({ type: 'varchar', length: 64, fieldName: 'content_hash' })
  contentHash!: string;

  @Property({
    type: 'uuid',
    nullable: true,
    fieldName: 'parent_checkpoint_id',
  })
  parentCheckpointId?: string | null;

  @Property({ type: 'int', fieldName: 'byte_length' })
  byteLength!: number;
}
