import { Migration } from '@mikro-orm/migrations';

/**
 * Google Docs sync: store OAuth refresh tokens on users and link table
 * between Hexabatz documents and Google Drive files.
 */
export class Migration20260801220000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table "users" add column "google_refresh_token" text null;`);
    this.addSql(`alter table "users" add column "google_scopes" text null;`);
    this.addSql(`alter table "users" add column "google_linked_at" timestamptz null;`);

    this.addSql(
      `create table "google_document_links" (
        "id" uuid not null default gen_random_uuid(),
        "user_id" uuid not null,
        "document_id" uuid not null,
        "google_file_id" varchar(255) not null,
        "direction" text check ("direction" in ('google_to_app', 'app_to_google', 'newest')) not null default 'newest',
        "last_synced_at" timestamptz null,
        "created_at" timestamptz not null default CURRENT_TIMESTAMP,
        "updated_at" timestamptz not null default CURRENT_TIMESTAMP,
        constraint "google_document_links_pkey" primary key ("id")
      );`,
    );

    this.addSql(
      `alter table "google_document_links" add constraint "google_document_links_google_file_id_unique" unique ("google_file_id");`,
    );

    this.addSql(
      `create index "google_document_links_user_id_index" on "google_document_links" ("user_id");`,
    );

    this.addSql(
      `create index "google_document_links_document_id_index" on "google_document_links" ("document_id");`,
    );

    this.addSql(
      `alter table "google_document_links" add constraint "google_document_links_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade on delete cascade;`,
    );

    this.addSql(
      `alter table "google_document_links" add constraint "google_document_links_document_id_foreign" foreign key ("document_id") references "documents" ("id") on update cascade on delete cascade;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "google_document_links" cascade;`);
    this.addSql(`alter table "users" drop column if exists "google_linked_at";`);
    this.addSql(`alter table "users" drop column if exists "google_scopes";`);
    this.addSql(`alter table "users" drop column if exists "google_refresh_token";`);
  }
}
