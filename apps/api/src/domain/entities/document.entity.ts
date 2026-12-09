import type {
  DocumentEditorAddons,
  DocumentPageLayout,
  DocumentTypographyId,
  DocumentType,
} from 'ts-shared';
import { DEFAULT_DOCUMENT_EDITOR_ADDONS, DEFAULT_DOCUMENT_PAGE_LAYOUT } from 'ts-shared';
import { Entity, PrimaryKey, Property, ManyToOne, OneToMany, Collection } from '@mikro-orm/core';
import { User } from './user.entity';
import { DocumentMember } from './document-member.entity';

/** Persisted page-break positions (UTF-16) for destination pagination. */
export type DocumentPageBreak = {
  pos: number;
  trailingSpacePx: number;
};

@Entity({ tableName: 'documents' })
export class Document {
  @PrimaryKey({ type: 'uuid', defaultRaw: 'gen_random_uuid()' })
  id!: string;

  @ManyToOne(() => User, { deleteRule: 'cascade', fieldName: 'owner_id' })
  owner!: User;

  @Property({ type: 'varchar', length: 255 })
  title!: string;

  /** Logical object prefix, e.g. documents/{id} */
  @Property({ type: 'varchar', length: 512 })
  path!: string;

  @Property({ type: 'int', default: 1 })
  revision: number = 1;

  @Property({ type: 'varchar', length: 255, nullable: true })
  author?: string;

  @Property({ type: 'varchar', length: 10, default: 'en' })
  language: string = 'en';

  /** Default editor body font id (OFL family): literata | source-serif-4 | … */
  @Property({ type: 'varchar', length: 32, default: 'literata' })
  typography: DocumentTypographyId = 'literata';

  /** Document type controlling feature availability: plain | publication | poem */
  @Property({
    type: 'varchar',
    length: 20,
    default: 'publication',
    fieldName: 'document_type',
  })
  documentType: DocumentType = 'publication';

  /** Destination page format for reader-preview layout (pocket | a4 | custom). */
  @Property({
    type: 'json',
    fieldName: 'page_layout',
    defaultRaw: `'{"preset":"pocket"}'::jsonb`,
  })
  pageLayout: DocumentPageLayout = { ...DEFAULT_DOCUMENT_PAGE_LAYOUT };

  /** Editor toolbar addons (e.g. Math insert controls). */
  @Property({
    type: 'json',
    fieldName: 'editor_addons',
    defaultRaw: `'{"math":false}'::jsonb`,
  })
  editorAddons: DocumentEditorAddons = { ...DEFAULT_DOCUMENT_EDITOR_ADDONS };

  /**
   * Destination page count from shared measure + paginateDocument.
   * Recomputed on create / put / patch when body, pageLayout, or typography changes.
   */
  @Property({ type: 'int', fieldName: 'page_count', default: 1 })
  pageCount: number = 1;

  /**
   * Destination page breaks (`pos` UTF-16 + trailingSpacePx).
   * Endnotes-specific break fields are omitted in v1.
   */
  @Property({ type: 'json', fieldName: 'page_breaks', nullable: true })
  pageBreaks?: DocumentPageBreak[] | null;

  /** Truncated body text for list snippets and search indexing */
  @Property({ type: 'text', nullable: true })
  bodyExcerpt?: string;

  /** S3 object key for light-theme list thumbnail PNG. */
  @Property({
    type: 'varchar',
    length: 512,
    nullable: true,
    fieldName: 'list_thumbnail_light_key',
  })
  listThumbnailLightKey?: string | null;

  /** S3 object key for dark-theme list thumbnail PNG. */
  @Property({
    type: 'varchar',
    length: 512,
    nullable: true,
    fieldName: 'list_thumbnail_dark_key',
  })
  listThumbnailDarkKey?: string | null;

  /** SHA-256 of preview inputs; used for skip-regen and thumbnail ETag. */
  @Property({
    type: 'varchar',
    length: 64,
    nullable: true,
    fieldName: 'list_preview_input_hash',
  })
  listPreviewInputHash?: string | null;

  @Property({ type: 'timestamp', nullable: true })
  lastOpen?: Date;

  /** User currently holding the edit lease (null when unlocked / expired). */
  @Property({ type: 'uuid', nullable: true, fieldName: 'locked_by' })
  lockedBy?: string | null;

  /**
   * Opaque `X-Client-Id` of the client that holds the lease (tab / device).
   * When set, same-user acquire from another client is rejected (423) unless take-over.
   */
  @Property({
    type: 'varchar',
    length: 128,
    nullable: true,
    fieldName: 'locked_by_client_id',
  })
  lockedByClientId?: string | null;

  @Property({ type: 'timestamp', nullable: true, fieldName: 'locked_at' })
  lockedAt?: Date | null;

  @Property({ type: 'timestamp', nullable: true, fieldName: 'lock_expires_at' })
  lockExpiresAt?: Date | null;

  @Property({ type: 'timestamp', defaultRaw: 'CURRENT_TIMESTAMP' })
  createdAt!: Date;

  @Property({
    type: 'timestamp',
    defaultRaw: 'CURRENT_TIMESTAMP',
    onUpdate: () => new Date(),
  })
  updatedAt!: Date;

  /**
   * Opaque token for “anyone with the link” read-only access.
   * Access is gated by `publicShareEnabled`; MinIO objects stay private.
   */
  @Property({
    type: 'varchar',
    length: 64,
    nullable: true,
    unique: true,
    fieldName: 'public_share_token',
  })
  publicShareToken?: string | null;

  @Property({
    type: 'boolean',
    default: false,
    fieldName: 'public_share_enabled',
  })
  publicShareEnabled: boolean = false;

  @OneToMany(() => DocumentMember, (member) => member.document)
  members = new Collection<DocumentMember>(this);
}
