import { Migration } from '@mikro-orm/migrations';

/** Persist per-document editor toolbar addons (e.g. Math insert controls). */
export class Migration20261006100000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      alter table "documents"
      add column "editor_addons" jsonb not null default '{"math":false}'::jsonb;
    `);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "documents" drop column if exists "editor_addons";`);
  }
}
