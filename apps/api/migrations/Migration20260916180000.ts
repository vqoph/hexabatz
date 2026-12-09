import { Migration } from '@mikro-orm/migrations';

/**
 * Application-level public share links (“anyone with the link” read-only).
 * MinIO objects remain private; the API validates the token then proxies reads.
 */
export class Migration20260916180000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      alter table "documents"
      add column "public_share_token" varchar(64) null,
      add column "public_share_enabled" boolean not null default false;
    `);
    this.addSql(`
      alter table "documents"
      add constraint "documents_public_share_token_unique"
      unique ("public_share_token");
    `);
  }

  override async down(): Promise<void> {
    this.addSql(`
      alter table "documents"
      drop constraint if exists "documents_public_share_token_unique";
    `);
    this.addSql(`
      alter table "documents"
      drop column if exists "public_share_token",
      drop column if exists "public_share_enabled";
    `);
  }
}
