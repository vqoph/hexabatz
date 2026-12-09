import { Migration } from '@mikro-orm/migrations';

/**
 * Lease-based document edit locks (Wave 6 simplified).
 * locked_by / locked_at / lock_expires_at — short TTL heartbeats while editor is open.
 */
export class Migration20260731200000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table "documents" add column "locked_by" uuid null;`);
    this.addSql(`alter table "documents" add column "locked_at" timestamptz null;`);
    this.addSql(`alter table "documents" add column "lock_expires_at" timestamptz null;`);
    this.addSql(
      `alter table "documents" add constraint "documents_locked_by_foreign" foreign key ("locked_by") references "users" ("id") on update cascade on delete set null;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "documents" drop constraint if exists "documents_locked_by_foreign";`);
    this.addSql(`alter table "documents" drop column if exists "lock_expires_at";`);
    this.addSql(`alter table "documents" drop column if exists "locked_at";`);
    this.addSql(`alter table "documents" drop column if exists "locked_by";`);
  }
}
