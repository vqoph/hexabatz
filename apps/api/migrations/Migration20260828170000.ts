import { Migration } from '@mikro-orm/migrations';

/**
 * List document thumbnails stored in S3-compatible object storage (PNG grayscale) + input hash for regen skip.
 * Replaces any experimental list_preview JSONB from local stash branches.
 */
export class Migration20260828170000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      alter table "documents"
      drop column if exists "list_preview";
    `);
    this.addSql(`
      alter table "documents"
      add column "list_thumbnail_light_key" varchar(512) null;
    `);
    this.addSql(`
      alter table "documents"
      add column "list_thumbnail_dark_key" varchar(512) null;
    `);
    this.addSql(`
      alter table "documents"
      add column "list_preview_input_hash" varchar(64) null;
    `);
  }

  override async down(): Promise<void> {
    this.addSql(`
      alter table "documents"
      drop column if exists "list_preview_input_hash";
    `);
    this.addSql(`
      alter table "documents"
      drop column if exists "list_thumbnail_dark_key";
    `);
    this.addSql(`
      alter table "documents"
      drop column if exists "list_thumbnail_light_key";
    `);
  }
}
