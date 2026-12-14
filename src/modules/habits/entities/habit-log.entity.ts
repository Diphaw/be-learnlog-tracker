import type { Opt } from '@mikro-orm/core';
import { Entity, Index, ManyToOne, Property, Unique } from '@mikro-orm/decorators/legacy';
import { BaseEntity } from '../../../database/entities/base.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { Habit } from './habit.entity.js';

@Entity({ tableName: 'habit_logs' })
@Unique({ properties: ['habit', 'logDate'] })
@Index({ properties: ['user', 'logDate'] })
export class HabitLog extends BaseEntity {
  @ManyToOne(() => Habit, { deleteRule: 'cascade' })
  habit: Habit;

  @ManyToOne(() => User, { deleteRule: 'cascade' })
  user: User;

  @Property({ type: 'date' })
  logDate: string;

  @Property({ type: 'int', nullable: true, default: null })
  durationMinutes: Opt<number> | null = null;

  @Property({ type: 'varchar', length: 500, nullable: true, default: null })
  notes: Opt<string> | null = null;
}
