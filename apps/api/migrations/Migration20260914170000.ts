import { Migration } from '@mikro-orm/migrations';

/**
 * Checkpoint timeline metadata for document history.
 * Envelope blobs live in S3-compatible storage (or FS); this table replaces history/index.json.
 */
export class Migration20260914170000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table "document_checkpoints" (
        "id" uuid not null,
        "document_id" uuid not null,
        "revision" int not null,
        "created_at" timestamptz not null,
        "created_by_user_id" uuid null,
        "kind" varchar(16) not null,
        "label_key" varchar(16) not null,
        "content_hash" varchar(64) not null,
        "parent_checkpoint_id" uuid null,
        "byte_length" int not null,
        constraint "document_checkpoints_pkey" primary key ("id"),
        constraint "document_checkpoints_document_id_revision_unique" unique ("document_id", "revision"),
        constraint "document_checkpoints_kind_check" check ("kind" in ('auto', 'manual', 'restore')),
        constraint "document_checkpoints_label_key_check" check ("label_key" in ('auto', 'manual', 'restore'))
      );
    `);

    this.addSql(`
      create index "document_checkpoints_document_id_revision_index"
      on "document_checkpoints" ("document_id", "revision");
    `);

    this.addSql(`
      alter table "document_checkpoints"
      add constraint "document_checkpoints_document_id_foreign"
      foreign key ("document_id") references "documents" ("id")
      on update cascade on delete cascade;
    `);
  }

  override async down(): Promise<void> {
    this.addSql(`
      alter table "document_checkpoints"
      drop constraint if exists "document_checkpoints_document_id_foreign";
    `);
    this.addSql(`drop table if exists "document_checkpoints";`);
  }
}
