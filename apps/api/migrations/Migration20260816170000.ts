import { Migration } from '@mikro-orm/migrations';

/**
 * Persist destination page count and breaks (shared measure + paginateDocument).
 * Clients display this as the source of truth for folio overlays.
 */
export class Migration20260816170000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      alter table "documents"
      add column "page_count" int not null default 1;
    `);
    this.addSql(`
      alter table "documents"
      add column "page_breaks" jsonb null;
    `);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "documents" drop column if exists "page_breaks";`);
    this.addSql(`alter table "documents" drop column if exists "page_count";`);
  }
}
