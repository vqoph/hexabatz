import { Migration } from '@mikro-orm/migrations';

/**
 * Greenfield cutover: drop legacy project/chapter/passage/note/poem tables
 * and create documents / document_members with FTS support.
 */
export class Migration20260731190000 extends Migration {
  override async up(): Promise<void> {
    // Drop FK from passages → passage_versions before dropping versions
    this.addSql(
      `alter table if exists "passages" drop constraint if exists "passages_active_version_id_foreign";`,
    );

    this.addSql(`drop table if exists "chapter_passages" cascade;`);
    this.addSql(`drop table if exists "project_passages" cascade;`);
    this.addSql(`drop table if exists "passage_versions" cascade;`);
    this.addSql(`drop table if exists "passages" cascade;`);
    this.addSql(`drop table if exists "notes" cascade;`);
    this.addSql(`drop table if exists "poems" cascade;`);
    this.addSql(`drop table if exists "chapters" cascade;`);
    this.addSql(`drop table if exists "project_members" cascade;`);
    this.addSql(`drop table if exists "projects" cascade;`);

    this.addSql(
      `create table "documents" (
        "id" uuid not null default gen_random_uuid(),
        "owner_id" uuid not null,
        "title" varchar(255) not null,
        "path" varchar(512) not null,
        "revision" int not null default 1,
        "author" varchar(255) null,
        "language" varchar(10) not null default 'en',
        "body_excerpt" text null,
        "search_vector" tsvector null,
        "last_open" timestamptz null,
        "created_at" timestamptz not null default CURRENT_TIMESTAMP,
        "updated_at" timestamptz not null default CURRENT_TIMESTAMP,
        constraint "documents_pkey" primary key ("id")
      );`,
    );

    this.addSql(
      `create index "documents_search_vector_index" on "documents" using gin ("search_vector");`,
    );

    this.addSql(
      `alter table "documents" add constraint "documents_owner_id_foreign" foreign key ("owner_id") references "users" ("id") on update cascade on delete cascade;`,
    );

    this.addSql(
      `create table "document_members" (
        "id" uuid not null default gen_random_uuid(),
        "document_id" uuid not null,
        "user_id" uuid not null,
        "role" text check ("role" in ('owner', 'editor', 'viewer')) not null default 'viewer',
        constraint "document_members_pkey" primary key ("id")
      );`,
    );

    this.addSql(
      `alter table "document_members" add constraint "document_members_document_id_user_id_unique" unique ("document_id", "user_id");`,
    );

    this.addSql(
      `alter table "document_members" add constraint "document_members_document_id_foreign" foreign key ("document_id") references "documents" ("id") on update cascade on delete cascade;`,
    );

    this.addSql(
      `alter table "document_members" add constraint "document_members_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade on delete cascade;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "document_members" cascade;`);
    this.addSql(`drop table if exists "documents" cascade;`);

    // Recreate minimal legacy schema so down is not a no-op (data is not restored).
    this.addSql(
      `create table "projects" ("id" uuid not null default gen_random_uuid(), "user_id" uuid not null, "type" text check ("type" in ('story', 'short-story', 'poetry')) not null default 'story', "title" varchar(255) not null, "author" varchar(255) null, "description" text null, "language" varchar(10) not null default 'en', "last_open" timestamptz null, "created_at" timestamptz not null default CURRENT_TIMESTAMP, "updated_at" timestamptz not null default CURRENT_TIMESTAMP, constraint "projects_pkey" primary key ("id"));`,
    );
    this.addSql(
      `alter table "projects" add constraint "projects_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade on delete cascade;`,
    );
    this.addSql(
      `create table "project_members" ("id" uuid not null default gen_random_uuid(), "project_id" uuid not null, "user_id" uuid not null, "role" text check ("role" in ('owner', 'editor', 'viewer')) not null default 'viewer', constraint "project_members_pkey" primary key ("id"));`,
    );
    this.addSql(
      `alter table "project_members" add constraint "project_members_project_id_user_id_unique" unique ("project_id", "user_id");`,
    );
    this.addSql(
      `alter table "project_members" add constraint "project_members_project_id_foreign" foreign key ("project_id") references "projects" ("id") on update cascade on delete cascade;`,
    );
    this.addSql(
      `alter table "project_members" add constraint "project_members_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade on delete cascade;`,
    );
  }
}
