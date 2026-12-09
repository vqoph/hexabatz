import { Migration } from '@mikro-orm/migrations';

/**
 * locked_by_client_id — opaque X-Client-Id that holds the edit lease.
 * Same user on another tab/device must get 423 (or use take-over), not silent steal.
 */
export class Migration20261009140000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      alter table "documents"
      add column "locked_by_client_id" varchar(128) null;
    `);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "documents" drop column if exists "locked_by_client_id";`);
  }
}
