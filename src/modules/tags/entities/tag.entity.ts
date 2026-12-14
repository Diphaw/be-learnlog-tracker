import type { Opt } from '@mikro-orm/core';
import { Entity, ManyToOne, Property, Unique } from '@mikro-orm/decorators/legacy';
import { BaseEntity } from '../../../database/entities/base.entity.js';
import { User } from '../../users/entities/user.entity.js';

export const DEFAULT_TAG_COLOR = '#6366f1' as const;

@Entity({ tableName: 'tags' })
@Unique({ properties: ['user', 'slug'] })
export class Tag extends BaseEntity {
  @ManyToOne(() => User, { deleteRule: 'cascade' })
  user: User;

  @Property({ type: 'varchar', length: 50 })
  name: string;

  @Property({ type: 'varchar', length: 64 })
  slug: string;

  @Property({ type: 'varchar', length: 20, default: DEFAULT_TAG_COLOR })
  color: Opt<string> = DEFAULT_TAG_COLOR;
}
