import { Migration } from '@mikro-orm/migrations';

/**
 * Per-document default typography (editor body font id).
 * Stable OFL family ids: literata | source-serif-4 | libre-baskerville |
 * inter | source-sans-3 | jetbrains-mono
 */
export class Migration20260805230000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "documents" add column "typography" varchar(32) not null default 'literata';`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "documents" drop column if exists "typography";`);
  }
}
