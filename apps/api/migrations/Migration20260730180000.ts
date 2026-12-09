import { Migration } from '@mikro-orm/migrations';

export class Migration20260730180000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table "users" add column "is_approved" boolean not null default false;`);
    this.addSql(`alter table "users" add column "is_super_admin" boolean not null default false;`);
    // Existing accounts keep working; new registrations stay pending until approved.
    this.addSql(`update "users" set "is_approved" = true;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "users" drop column "is_super_admin";`);
    this.addSql(`alter table "users" drop column "is_approved";`);
  }
}
