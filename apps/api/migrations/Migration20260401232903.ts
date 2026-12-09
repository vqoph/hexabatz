import { Migration } from '@mikro-orm/migrations';

export class Migration20260401232903 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table "passage_versions" ("id" uuid not null default gen_random_uuid(), "passage_id" uuid not null, "content" text not null, "version" int not null, "created_at" timestamptz not null, constraint "passage_versions_pkey" primary key ("id"));`,
    );
    this.addSql(
      `create index "passage_versions_passage_id_version_index" on "passage_versions" ("passage_id", "version");`,
    );

    this.addSql(
      `alter table "passage_versions" add constraint "passage_versions_passage_id_foreign" foreign key ("passage_id") references "passages" ("id") on update cascade on delete cascade;`,
    );

    this.addSql(`alter table "passages" drop column "content", drop column "last_edit";`);

    this.addSql(`alter table "passages" add column "active_version_id" uuid null;`);
    this.addSql(
      `alter table "passages" add constraint "passages_active_version_id_foreign" foreign key ("active_version_id") references "passage_versions" ("id") on update cascade on delete set null;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "passages" drop constraint "passages_active_version_id_foreign";`);

    this.addSql(`alter table "passages" drop column "active_version_id";`);

    this.addSql(
      `alter table "passages" add column "content" text null, add column "last_edit" timestamptz null;`,
    );
  }
}
