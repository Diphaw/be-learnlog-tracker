import { z } from 'zod';
import { isoDateParamSchema } from '../../../common/schemas/uuid-param.schema.js';
import type { HabitLog } from '../entities/habit-log.entity.js';
import { DEFAULT_HABIT_COLOR, type Habit, type HabitFrequency } from '../entities/habit.entity.js';

const hexColorPattern = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const dailyFrequencySchema = z.object({
  type: z.literal('DAILY'),
});

const weeklyFrequencySchema = z.object({
  type: z.literal('WEEKLY'),
  daysOfWeek: z
    .array(z.number().int().min(0).max(6))
    .min(1, 'Select at least one day of the week')
    .max(7)
    .transform((days) => [...new Set(days)].toSorted((a, b) => a - b)),
});

export const habitFrequencySchema = z.discriminatedUnion('type', [
  dailyFrequencySchema,
  weeklyFrequencySchema,
]);

export const createHabitSchema = z.object({
  name: z.string().trim().min(1, 'Habit name is required').max(120),
  description: z.string().trim().max(500).nullable().optional(),
  targetFrequency: habitFrequencySchema.default({ type: 'DAILY' }),
  color: z
    .string()
    .trim()
    .regex(hexColorPattern, 'Color must be a valid hex code (e.g. #10b981)')
    .default(DEFAULT_HABIT_COLOR),
  isActive: z.boolean().default(true),
});

export type CreateHabitInput = z.infer<typeof createHabitSchema>;

export const updateHabitSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    targetFrequency: habitFrequencySchema.optional(),
    color: z
      .string()
      .trim()
      .regex(hexColorPattern, 'Color must be a valid hex code (e.g. #10b981)')
      .optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.description !== undefined ||
      data.targetFrequency !== undefined ||
      data.color !== undefined ||
      data.isActive !== undefined,
    { message: 'At least one field must be provided to update a habit' },
  );

export type UpdateHabitInput = z.infer<typeof updateHabitSchema>;

export const listHabitsQuerySchema = z.object({
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export type ListHabitsQuery = z.infer<typeof listHabitsQuerySchema>;

export const checkInHabitSchema = z.object({
  logDate: isoDateParamSchema.optional(),
  durationMinutes: z.coerce.number().int().min(1).max(1440).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export type CheckInHabitInput = z.infer<typeof checkInHabitSchema>;

export const listHabitLogsQuerySchema = z.object({
  from: isoDateParamSchema.optional(),
  to: isoDateParamSchema.optional(),
});

export type ListHabitLogsQuery = z.infer<typeof listHabitLogsQuerySchema>;

export interface HabitLogDto {
  id: string;
  habitId: string;
  logDate: string;
  durationMinutes: number | null;
  notes: string | null;
  createdAt: Date;
}

export interface HabitDto {
  id: string;
  name: string;
  description: string | null;
  targetFrequency: HabitFrequency;
  color: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface HabitSummaryDto extends HabitDto {
  completedToday: boolean;
  todayLog: HabitLogDto | null;
  currentStreak: number;
  longestStreak: number;
  totalLogs: number;
}

export interface HabitDetailDto extends HabitSummaryDto {
  totalMinutes: number;
  recentLogs: HabitLogDto[];
}

export function toHabitDto(habit: Habit): HabitDto {
  return {
    id: habit.id,
    name: habit.name,
    description: habit.description,
    targetFrequency: habit.targetFrequency,
    color: habit.color,
    isActive: habit.isActive,
    createdAt: habit.createdAt,
    updatedAt: habit.updatedAt,
  };
}

export function toHabitLogDto(log: HabitLog, habitId?: string): HabitLogDto {
  return {
    id: log.id,
    habitId: habitId ?? log.habit.id,
    logDate: log.logDate,
    durationMinutes: log.durationMinutes,
    notes: log.notes,
    createdAt: log.createdAt,
  };
}
