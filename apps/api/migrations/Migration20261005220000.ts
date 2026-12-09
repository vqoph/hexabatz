import { Migration } from '@mikro-orm/migrations';

/**
 * Shareable single-use invitation links (no email binding).
 * Raw tokens are never stored; only SHA-256 hashes.
 */
export class Migration20261005220000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table "invitations" (
        "id" uuid not null default gen_random_uuid(),
        "token_hash" varchar(64) not null,
        "created_by_user_id" uuid not null,
        "expires_at" timestamptz not null,
        "used_at" timestamptz null,
        "used_by_user_id" uuid null,
        "revoked_at" timestamptz null,
        "created_at" timestamptz not null default CURRENT_TIMESTAMP,
        constraint "invitations_pkey" primary key ("id")
      );
    `);
    this.addSql(`
      alter table "invitations"
      add constraint "invitations_token_hash_unique"
      unique ("token_hash");
    `);
    this.addSql(`
      alter table "invitations"
      add constraint "invitations_created_by_user_id_foreign"
      foreign key ("created_by_user_id") references "users" ("id")
      on update cascade on delete cascade;
    `);
    this.addSql(`
      alter table "invitations"
      add constraint "invitations_used_by_user_id_foreign"
      foreign key ("used_by_user_id") references "users" ("id")
      on update cascade on delete set null;
    `);
    this.addSql(`
      create index "invitations_created_at_index"
      on "invitations" ("created_at");
    `);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "invitations" cascade;`);
  }
}
