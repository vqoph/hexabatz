import { Migration } from '@mikro-orm/migrations';

/**
 * Registry of e2e/test fixture rows so local reset does not TRUNCATE
 * real documents / the super-admin account.
 */
export class Migration20260828160000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table "fixture_registry" (
        "id" uuid not null default gen_random_uuid(),
        "entity_type" varchar(32) not null,
        "entity_id" uuid not null,
        "fixture_name" varchar(255) not null,
        "created_at" timestamptz not null default current_timestamp,
        constraint "fixture_registry_pkey" primary key ("id")
      );
    `);
    this.addSql(`
      alter table "fixture_registry"
      add constraint "fixture_registry_entity_type_entity_id_unique"
      unique ("entity_type", "entity_id");
    `);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "fixture_registry" cascade;`);
  }
}
