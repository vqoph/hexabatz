import { Migration } from '@mikro-orm/migrations';

/**
 * Add document_type column to support three document types:
 * - plain: basic markdown, no notes/chapters, scroll only
 * - publication: full features (default for backward compatibility)
 * - poem: verse-focused, no headings/links/blockquotes; notes must be cited
 */
export class Migration20260829000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      alter table "documents"
      add column "document_type" varchar(20) not null default 'publication'
      check ("document_type" in ('plain', 'publication', 'poem'));
    `);
  }

  override async down(): Promise<void> {
    this.addSql(`
      alter table "documents"
      drop column if exists "document_type";
    `);
  }
}
