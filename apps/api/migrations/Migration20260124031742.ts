import { Migration } from '@mikro-orm/migrations';

export class Migration20260124031742 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table "passages" ("id" uuid not null default gen_random_uuid(), "title" varchar(255) not null, "content" text null, "last_edit" timestamptz null, "created_at" timestamptz not null default CURRENT_TIMESTAMP, "updated_at" timestamptz not null default CURRENT_TIMESTAMP, constraint "passages_pkey" primary key ("id"));`,
    );

    this.addSql(
      `create table "projects" ("id" uuid not null default gen_random_uuid(), "user_id" uuid not null, "type" text check ("type" in ('story', 'short-story', 'poetry')) not null default 'story', "title" varchar(255) not null, "author" varchar(255) null, "description" text null, "language" varchar(10) not null default 'en', "last_open" timestamptz null, "created_at" timestamptz not null default CURRENT_TIMESTAMP, "updated_at" timestamptz not null default CURRENT_TIMESTAMP, constraint "projects_pkey" primary key ("id"));`,
    );

    this.addSql(
      `create table "project_passages" ("project_id" uuid not null, "passage_id" uuid not null, "order" int not null, "created_at" timestamptz not null default CURRENT_TIMESTAMP, "updated_at" timestamptz not null default CURRENT_TIMESTAMP, constraint "project_passages_pkey" primary key ("project_id", "passage_id"));`,
    );

    this.addSql(
      `create table "poems" ("id" uuid not null default gen_random_uuid(), "project_id" uuid not null, "title" varchar(255) not null, "content" text null, "order" int not null, "last_edit" timestamptz null, "created_at" timestamptz not null default CURRENT_TIMESTAMP, "updated_at" timestamptz not null default CURRENT_TIMESTAMP, constraint "poems_pkey" primary key ("id"));`,
    );

    this.addSql(
      `create table "notes" ("id" uuid not null default gen_random_uuid(), "project_id" uuid not null, "title" varchar(255) not null, "content" text null, "created_at" timestamptz not null default CURRENT_TIMESTAMP, "updated_at" timestamptz not null default CURRENT_TIMESTAMP, constraint "notes_pkey" primary key ("id"));`,
    );

    this.addSql(
      `create table "chapters" ("id" uuid not null default gen_random_uuid(), "project_id" uuid not null, "title" varchar(255) not null, "order" int not null, "created_at" timestamptz not null default CURRENT_TIMESTAMP, "updated_at" timestamptz not null default CURRENT_TIMESTAMP, constraint "chapters_pkey" primary key ("id"));`,
    );

    this.addSql(
      `create table "chapter_passages" ("chapter_id" uuid not null, "passage_id" uuid not null, "order" int not null, "created_at" timestamptz not null default CURRENT_TIMESTAMP, "updated_at" timestamptz not null default CURRENT_TIMESTAMP, constraint "chapter_passages_pkey" primary key ("chapter_id", "passage_id"));`,
    );

    this.addSql(
      `alter table "projects" add constraint "projects_user_id_foreign" foreign key ("user_id") references "users" ("id") on update cascade on delete cascade;`,
    );

    this.addSql(
      `alter table "project_passages" add constraint "project_passages_project_id_foreign" foreign key ("project_id") references "projects" ("id") on update cascade on delete cascade;`,
    );
    this.addSql(
      `alter table "project_passages" add constraint "project_passages_passage_id_foreign" foreign key ("passage_id") references "passages" ("id") on update cascade on delete cascade;`,
    );

    this.addSql(
      `alter table "poems" add constraint "poems_project_id_foreign" foreign key ("project_id") references "projects" ("id") on update cascade on delete cascade;`,
    );

    this.addSql(
      `alter table "notes" add constraint "notes_project_id_foreign" foreign key ("project_id") references "projects" ("id") on update cascade on delete cascade;`,
    );

    this.addSql(
      `alter table "chapters" add constraint "chapters_project_id_foreign" foreign key ("project_id") references "projects" ("id") on update cascade on delete cascade;`,
    );

    this.addSql(
      `alter table "chapter_passages" add constraint "chapter_passages_chapter_id_foreign" foreign key ("chapter_id") references "chapters" ("id") on update cascade on delete cascade;`,
    );
    this.addSql(
      `alter table "chapter_passages" add constraint "chapter_passages_passage_id_foreign" foreign key ("passage_id") references "passages" ("id") on update cascade on delete cascade;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "project_passages" drop constraint "project_passages_passage_id_foreign";`,
    );

    this.addSql(
      `alter table "chapter_passages" drop constraint "chapter_passages_passage_id_foreign";`,
    );

    this.addSql(
      `alter table "project_passages" drop constraint "project_passages_project_id_foreign";`,
    );

    this.addSql(`alter table "poems" drop constraint "poems_project_id_foreign";`);

    this.addSql(`alter table "notes" drop constraint "notes_project_id_foreign";`);

    this.addSql(`alter table "chapters" drop constraint "chapters_project_id_foreign";`);

    this.addSql(
      `alter table "chapter_passages" drop constraint "chapter_passages_chapter_id_foreign";`,
    );
  }
}
