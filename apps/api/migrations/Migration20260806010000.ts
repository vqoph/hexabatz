import { Migration } from '@mikro-orm/migrations';

/**
 * Constrain documents.typography to the shared DOCUMENT_TYPOGRAPHY_IDS allowlist.
 * Unknown values are normalized to literata before the CHECK is applied.
 */
export class Migration20260806010000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      update "documents" set "typography" = 'literata'
      where "typography" not in (
        'literata',
        'source-serif-4',
        'libre-baskerville',
        'inter',
        'source-sans-3',
        'jetbrains-mono'
      );
    `);
    this.addSql(`
      alter table "documents"
      add constraint "documents_typography_check"
      check (
        "typography" in (
          'literata',
          'source-serif-4',
          'libre-baskerville',
          'inter',
          'source-sans-3',
          'jetbrains-mono'
        )
      );
    `);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "documents" drop constraint if exists "documents_typography_check";`);
  }
}
