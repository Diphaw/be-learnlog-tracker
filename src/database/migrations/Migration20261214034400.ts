import { Migration } from '@mikro-orm/migrations';

export class Migration20261214034400 extends Migration {

  override name = 'Migration20261214034400';

  override up(): void | Promise<void> {
    this.addSql(`create table "tags" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "user_id" uuid not null, "name" varchar(50) not null, "slug" varchar(64) not null, "color" varchar(20) not null default '#6366f1', primary key ("id"));`);
    this.addSql(`alter table "tags" add constraint "tags_user_id_slug_unique" unique ("user_id", "slug");`);

    this.addSql(`create table "notes" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "user_id" uuid not null, "title" varchar(255) not null, "content" text not null, "summary" varchar(500) null, "source_url" varchar(1000) null, "is_pinned" boolean not null default false, "status" text not null default 'PUBLISHED', primary key ("id"));`);
    this.addSql(`create index "notes_user_id_created_at_index" on "notes" ("user_id", "created_at");`);
    this.addSql(`create index "notes_user_id_status_is_pinned_index" on "notes" ("user_id", "status", "is_pinned");`);

    this.addSql(`create table "note_tags" ("note_id" uuid not null, "tag_id" uuid not null, primary key ("note_id", "tag_id"));`);

    this.addSql(`create table "habits" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "deleted_at" timestamptz null, "user_id" uuid not null, "name" varchar(120) not null, "description" varchar(500) null, "target_frequency" jsonb not null, "color" varchar(20) not null default '#10b981', "is_active" boolean not null default true, primary key ("id"));`);
    this.addSql(`create index "habits_user_id_is_active_index" on "habits" ("user_id", "is_active");`);

    this.addSql(`create table "habit_logs" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "habit_id" uuid not null, "user_id" uuid not null, "log_date" date not null, "duration_minutes" int null, "notes" varchar(500) null, primary key ("id"));`);
    this.addSql(`create index "habit_logs_user_id_log_date_index" on "habit_logs" ("user_id", "log_date");`);
    this.addSql(`alter table "habit_logs" add constraint "habit_logs_habit_id_log_date_unique" unique ("habit_id", "log_date");`);

    this.addSql(`alter table "users" add "timezone" varchar(64) not null default 'Asia/Jakarta';`);

    this.addSql(`alter table "tags" add constraint "tags_user_id_foreign" foreign key ("user_id") references "users" ("id") on delete cascade;`);

    this.addSql(`alter table "notes" add constraint "notes_user_id_foreign" foreign key ("user_id") references "users" ("id") on delete cascade;`);
    this.addSql(`alter table "notes" add constraint "notes_status_check" check ("status" in ('DRAFT', 'PUBLISHED', 'ARCHIVED'));`);

    this.addSql(`alter table "note_tags" add constraint "note_tags_note_id_foreign" foreign key ("note_id") references "notes" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "note_tags" add constraint "note_tags_tag_id_foreign" foreign key ("tag_id") references "tags" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "habits" add constraint "habits_user_id_foreign" foreign key ("user_id") references "users" ("id") on delete cascade;`);

    this.addSql(`alter table "habit_logs" add constraint "habit_logs_habit_id_foreign" foreign key ("habit_id") references "habits" ("id") on delete cascade;`);
    this.addSql(`alter table "habit_logs" add constraint "habit_logs_user_id_foreign" foreign key ("user_id") references "users" ("id") on delete cascade;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "note_tags" drop constraint "note_tags_tag_id_foreign";`);
    this.addSql(`alter table "note_tags" drop constraint "note_tags_note_id_foreign";`);
    this.addSql(`alter table "habit_logs" drop constraint "habit_logs_habit_id_foreign";`);

    this.addSql(`drop table if exists "tags" cascade;`);
    this.addSql(`drop table if exists "notes" cascade;`);
    this.addSql(`drop table if exists "note_tags" cascade;`);
    this.addSql(`drop table if exists "habits" cascade;`);
    this.addSql(`drop table if exists "habit_logs" cascade;`);

    this.addSql(`alter table "users" drop column "timezone";`);
  }

}
