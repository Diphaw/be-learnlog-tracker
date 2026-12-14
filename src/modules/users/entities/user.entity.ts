import type { Opt } from '@mikro-orm/core';
import { Entity, Enum, Property, Unique } from '@mikro-orm/decorators/legacy';
import { SoftDeletableEntity } from '../../../database/entities/soft-deletable.entity.js';
import { UserRole } from '../enums/user-role.enum.js';

export const DEFAULT_USER_TIMEZONE = 'Asia/Jakarta' as const;

@Entity({ tableName: 'users' })
export class User extends SoftDeletableEntity {
  @Unique()
  @Property({ type: 'varchar', length: 255 })
  email: string;

  @Property({ type: 'varchar', length: 120 })
  name: string;

  @Property({ type: 'varchar', length: 255, hidden: true })
  passwordHash: string;

  @Property({ type: 'varchar', length: 500, nullable: true, default: null })
  avatarUrl: Opt<string> | null = null;

  @Property({ type: 'varchar', length: 64, default: DEFAULT_USER_TIMEZONE })
  timezone: Opt<string> = DEFAULT_USER_TIMEZONE;

  @Enum({ items: () => UserRole, default: UserRole.USER })
  role: Opt<UserRole> = UserRole.USER;
}
