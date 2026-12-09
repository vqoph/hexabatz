import { Migration } from '@mikro-orm/migrations';

/**
 * Remap temporary typography ids (serif|sans|rounded|mono|georgia) to stable OFL
 * family ids, and set default to literata.
 *
 * Temp ids never shipped to production. `down()` keeps OFL ids (valid
 * DOCUMENT_TYPOGRAPHY_IDS) and only restores the literata default — it does not
 * write legacy values outside the allowlist or collapse distinct families.
 */
export class Migration20260806001500 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      update "documents" set "typography" = case "typography"
        when 'serif' then 'literata'
        when 'georgia' then 'libre-baskerville'
        when 'sans' then 'inter'
        when 'rounded' then 'source-sans-3'
        when 'mono' then 'jetbrains-mono'
        else "typography"
      end;
    `);
    this.addSql(`alter table "documents" alter column "typography" set default 'literata';`);
  }

  override async down(): Promise<void> {
    // Keep OFL family ids; remapping to serif|sans|… would leave values outside
    // DOCUMENT_TYPOGRAPHY_IDS and is lossy (literata + source-serif-4 → serif).
    this.addSql(`alter table "documents" alter column "typography" set default 'literata';`);
  }
}
