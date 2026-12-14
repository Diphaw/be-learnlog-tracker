import { Migration } from '@mikro-orm/migrations';

export class Migration20261124082221 extends Migration {

  override name = 'Migration20261124082221';

  override up(): void | Promise<void> {
    this.addSql(`create table "refresh_tokens" ("id" varchar(64) not null, "family_id" varchar(64) not null, "user_id" uuid not null, "created_at" timestamptz not null, "expires_at" timestamptz not null, "family_expires_at" timestamptz not null, "used_at" timestamptz null, "claims" jsonb null, primary key ("id"));`);
    this.addSql(`create index "refresh_tokens_family_id_index" on "refresh_tokens" ("family_id");`);
    this.addSql(`create index "refresh_tokens_user_id_index" on "refresh_tokens" ("user_id");`);
    this.addSql(`create index "refresh_tokens_family_expires_at_index" on "refresh_tokens" ("family_expires_at");`);

    this.addSql(`create table "revoked_refresh_token_families" ("family_id" varchar(64) not null, "revoked_at" timestamptz not null, primary key ("family_id"));`);

    this.addSql(`create table "users" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "email" varchar(255) not null, "name" varchar(120) not null, "password_hash" varchar(255) not null, "avatar_url" varchar(500) null, "role" text not null default 'user', primary key ("id"));`);
    this.addSql(`alter table "users" add constraint "users_email_unique" unique ("email");`);

    this.addSql(`alter table "users" add constraint "users_role_check" check ("role" in ('user', 'admin'));`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "refresh_tokens" cascade;`);
    this.addSql(`drop table if exists "revoked_refresh_token_families" cascade;`);
    this.addSql(`drop table if exists "users" cascade;`);
  }

}
