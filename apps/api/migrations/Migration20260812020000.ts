import { Migration } from '@mikro-orm/migrations';

/**
 * Per-document destination page format (reader-preview layout).
 * Presets: pocket (default) | a4 | custom with mm dimensions and margins.
 */
export class Migration20260812020000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      alter table "documents"
      add column "page_layout" jsonb not null default '{"preset":"pocket"}';
    `);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "documents" drop column if exists "page_layout";`);
  }
}
