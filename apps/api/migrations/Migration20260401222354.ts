import { Migration } from '@mikro-orm/migrations';

export class Migration20260401222354 extends Migration {
  override async up(): Promise<void> {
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
