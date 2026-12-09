import { Migration } from '@mikro-orm/migrations';

export class Migration20260211221427 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table "sessions" add column "refresh_token_hash" varchar(64) null;`);
    this.addSql(`alter table "sessions" add column "refresh_expires_at" timestamptz null;`);
    this.addSql(`alter table "passages" drop column "title";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "sessions" drop column if exists "refresh_token_hash";`);
    this.addSql(`alter table "sessions" drop column if exists "refresh_expires_at";`);
    this.addSql(`alter table "passages" add column "title" varchar(255) not null;`);
  }
}
