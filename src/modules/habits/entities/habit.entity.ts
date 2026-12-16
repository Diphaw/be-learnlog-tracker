import type { Opt } from '@mikro-orm/core';
import { Entity, Index, ManyToOne, Property } from '@mikro-orm/decorators/legacy';
import { SoftDeletableEntity } from '../../../database/entities/soft-deletable.entity.js';
import { User } from '../../users/entities/user.entity.js';

export const DEFAULT_HABIT_COLOR = '#10b981' as const;

export type HabitFrequency = { type: 'DAILY' } | { type: 'WEEKLY'; daysOfWeek: number[] };

@Entity({ tableName: 'habits' })
@Index({ properties: ['user', 'isActive'] })
export class Habit extends SoftDeletableEntity {
  @ManyToOne(() => User, { deleteRule: 'cascade' })
  user: User;

  @Property({ type: 'varchar', length: 120 })
  name: string;

  @Property({ type: 'varchar', length: 500, nullable: true, default: null })
  description: Opt<string> | null = null;

  @Property({ type: 'jsonb' })
  targetFrequency: Opt<HabitFrequency> = { type: 'DAILY' };

  @Property({ type: 'varchar', length: 20, default: DEFAULT_HABIT_COLOR })
  color: Opt<string> = DEFAULT_HABIT_COLOR;

  @Property({ type: 'boolean', default: true })
  isActive: Opt<boolean> = true;
}
